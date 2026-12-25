/*
 * What the editor offers a user who does not use a mouse or does not see the screen: the
 * roles and names of its parts, whether the keyboard can reach it and leave it, and the
 * contrast of each colour of the two themes.
 */
'use strict'

const { test } = require('../lib/suite.cjs')
const { round, write } = require('../lib/measure.cjs')

// One token of each kind the editor colours.
const placeholder = { key: 'string', number: 1, primitive: true }

/** The contrast ratio of two colours given as `rgb(r, g, b)`, as WCAG 2 defines it. */
function contrast(foreground, background) {
  const luminance = (colour) => {
    const [red, green, blue] = colour
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map((channel) => {
        const value = Number(channel) / 255
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return round((lighter + 0.05) / (darker + 0.05))
}

test('accessibility', async ({ editor, page, context, browserName }) => {
  const result = {}

  await editor.mount({ placeholder })
  result.contentElement = await editor.content.evaluate((content) => ({
    element: content.nodeName.toLowerCase(),
    attributes: Object.fromEntries(
      content
        .getAttributeNames()
        .filter((name) => name !== 'style')
        .map((name) => [name, content.getAttribute(name)])
    ),
  }))
  // The tree of roles and names as Playwright computes it from the DOM, in every browser alike.
  result.rolesAndNames = (await page.locator('[name="outer-box"]').ariaSnapshot()).split('\n')
  if (browserName === 'chromium') {
    // What Chromium itself hands to assistive technology for the content element.
    const client = await context.newCDPSession(page)
    const { root } = await client.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#editor' })
    const { nodes } = await client.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
    const [own] = nodes
    const properties = Object.fromEntries((own.properties || []).map((property) => [property.name, property.value.value]))
    result.exposedByChromium = {
      role: own.role && own.role.value,
      name: own.name && own.name.value,
      editable: properties.editable,
      multiline: properties.multiline,
      focusable: properties.focusable,
    }
  }
  result.statusIcons = await page.locator('[name="outer-box"] svg').evaluateAll((icons) => ({
    count: icons.length,
    named: icons.filter((icon) => icon.getAttribute('aria-label') || icon.getAttribute('aria-labelledby') || icon.querySelector('title'))
      .length,
  }))

  // The keyboard: Tab from the control before the editor, then every way out a user would try.
  const focused = () => page.evaluate(() => document.activeElement.id || document.activeElement.nodeName.toLowerCase())
  await page.focus('#open-window')
  await page.keyboard.press('Tab')
  result.keyboard = { tabReachesTheEditor: (await focused()) === 'editor' }
  await page.keyboard.press('Tab')
  result.keyboard.tabLeavesIt = (await focused()) !== 'editor'
  await page.keyboard.press('Shift+Tab')
  result.keyboard.shiftTabLeavesIt = (await focused()) !== 'editor'
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  result.keyboard.escapeThenTabLeavesIt = (await focused()) !== 'editor'

  // An error: how it is shown, and whether anything ties the message to the content.
  await editor.mount({ placeholder, error: { reason: 'an example of a message', line: 2 } })
  result.error = await page.evaluate(() => {
    const message = document.querySelector('[name="warning-box"] p')
    const content = document.getElementById('editor')
    return {
      messageElement: message ? message.nodeName.toLowerCase() : null,
      messageRole: message ? message.getAttribute('role') : null,
      messageLive: message ? message.getAttribute('aria-live') : null,
      contentInvalid: content.getAttribute('aria-invalid'),
      contentDescribedBy: content.getAttribute('aria-describedby'),
    }
  })

  // Contrast, for each theme: every colour of text against what is behind it.
  result.contrast = {}
  for (const theme of ['dark_vscode_tribute', 'light_mitsuketa_tribute']) {
    await editor.mount({ placeholder, theme, error: { reason: 'an example of a message', line: 2 } })
    const colours = await page.evaluate(() => {
      const colourOf = (element) => getComputedStyle(element).color
      const behind = (element) => {
        for (let node = element; node; node = node.parentElement) {
          const colour = getComputedStyle(node).backgroundColor
          if (colour !== 'rgba(0, 0, 0, 0)' && colour !== 'transparent') return colour
        }
        return 'rgb(255, 255, 255)'
      }
      const pairs = {}
      for (const token of document.querySelectorAll('#editor span[type]')) {
        const kind = token.getAttribute('type') === 'symbol' && token.textContent === ':' ? 'colon' : token.getAttribute('type')
        pairs[kind] = [colourOf(token), behind(token)]
      }
      const labels = document.querySelectorAll('[name="labels"] > div')
      pairs['line number'] = [colourOf(labels[0]), behind(labels[0])]
      pairs['line number of the error'] = [colourOf(labels[1]), behind(labels[1])]
      const message = document.querySelector('[name="warning-box"] p')
      pairs['error message'] = [colourOf(message), behind(message)]
      return pairs
    })
    result.contrast[theme] = Object.fromEntries(
      Object.entries(colours).map(([kind, [foreground, background]]) => [
        kind,
        { text: foreground, behind: background, ratio: contrast(foreground, background) },
      ])
    )
  }

  write(browserName, 'accessibility', result)
})
