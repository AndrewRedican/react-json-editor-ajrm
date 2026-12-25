/*
 * Write RESULTS.md from the JSON files of a baseline folder, so that the tables a person reads
 * are never typed by hand. Each section is written only when its file is there.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const browserNames = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit' }

const readJson = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null)

const row = (cells) => `| ${cells.join(' | ')} |`
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n')

/** `chromium-react18-concurrent` as a reader would say it, without the browser. */
function mounting(project) {
  const [, react, root] = project.split('-')
  const major = react.slice('react'.length)
  if (major !== '18') return `React ${major}`
  return root === 'concurrent' ? 'React 18 with createRoot' : 'React 18 with render'
}

/** One browser's results for one test, as few words as say it. */
function cell(results, projects) {
  const groups = new Map()
  for (const project of projects) {
    const result = results[project]
    if (result === undefined) continue
    if (!groups.has(result)) groups.set(result, [])
    groups.get(result).push(project)
  }
  if (groups.size === 0) return ''
  if (groups.size === 1) return Array.from(groups.keys())[0]
  // The result most projects share is said once; the others are named.
  const sorted = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length)
  const [common] = sorted[0]
  const others = sorted.slice(1).map(([result, where]) => `${result} on ${where.map(mounting).join(', ')}`)
  return `${others.join('; ')}; ${common} elsewhere`
}

function behaviourSection(behaviour) {
  const browsers = Object.keys(behaviour.browsers)
  const lines = ['## What holds and what does not', '']
  lines.push(
    'One row for each test of `e2e/browser/tests/`. A test states what a user is entitled to. `holds` means the',
    'package delivers it; `defect:` names the entry of `e2e/browser/lib/defects.cjs` that the test demonstrates.',
    'Each browser was run with every React and each way of mounting; where those agree the result is given once.',
    ''
  )
  const files = Array.from(new Set(behaviour.tests.map((test) => test.file)))
  for (const file of files) {
    const title = path.basename(file, '.spec.cjs')
    lines.push(`### ${title[0].toUpperCase()}${title.slice(1)}`, '')
    const rows = behaviour.tests
      .filter((test) => test.file === file)
      .map((test) => [
        test.title,
        ...browsers.map((browser) =>
          cell(
            test.results,
            behaviour.projects.filter((project) => project.startsWith(`${browser}-`))
          )
        ),
      ])
    lines.push(table(['Test', ...browsers.map((browser) => browserNames[browser])], rows), '')
  }

  lines.push('## The defects demonstrated', '')
  const rows = Object.entries(behaviour.defects).map(([id, defect]) => {
    const where = browsers.filter((browser) =>
      behaviour.tests.some((test) =>
        Object.entries(test.results).some(
          ([project, result]) => project.startsWith(`${browser}-`) && result.startsWith('defect:') && result.includes(id)
        )
      )
    )
    return [
      `\`${id}\``,
      defect.summary,
      defect.issues.map((number) => `#${number}`).join(', '),
      where.map((browser) => browserNames[browser]).join(', '),
    ]
  })
  lines.push(table(['Defect', 'What happens', 'Issues', 'Seen in'], rows), '')
  return lines
}

const number = (value) => (value === null || value === undefined ? '' : value.toLocaleString('en-GB'))
const code = (value) => `\`${String(value).replace(/\|/g, '\\|')}\``
const yes = (value) => (value ? 'yes' : 'no')

/** The measurements of one name, by size, of one browser. */
const bySize = (measured, name) =>
  Object.entries(measured.measurements)
    .filter(([key]) => key.startsWith(`${name}-`))
    .map(([, value]) => value)
    .sort((a, b) => a.lines - b.lines)

function timeSection(measurements) {
  const lines = ['### Time', '']
  lines.push(
    'Medians, in milliseconds, with nothing slowing the processor down. **Content appears**: from the call that',
    'mounts the editor to the frame that shows the content. **A key shows**: from a key going down to the frame',
    'that shows its character. **`onChange` after a key**: from one key going down to the call of `onChange`; one',
    'second of it is the wait the component makes by default. **Update holds the page**: how long the update that',
    'follows the wait runs without a break; no key shows and nothing else runs meanwhile. **Update shown**: from',
    'the start of the update to the frame that shows what it rendered. A measurement that gave no result in the',
    'time allowed was given up, and says so.',
    ''
  )
  for (const [browser, measured] of Object.entries(measurements)) {
    const sizes = bySize(measured, 'performance')
    if (sizes.length === 0) continue
    const rows = sizes.map(({ lines: size, nodes, milliseconds: ms, patienceSeconds }) => [
      number(size),
      number(nodes),
      ...[ms.mountToPaint, ms.keyToPaint, ms.keyToChange, ms.updateBlocked, ms.updateToPaint].map((time) =>
        time === null ? `none in ${patienceSeconds} s` : number(time)
      ),
    ])
    lines.push(`**${browserNames[browser]}**`, '')
    lines.push(
      table(
        [
          'Lines',
          'Nodes in the content',
          'Content appears',
          'A key shows',
          '`onChange` after a key',
          'Update holds the page',
          'Update shown',
        ],
        rows
      ),
      ''
    )
  }
  const [{ machine, repetitions }] = Object.values(measurements).flatMap((measured) => bySize(measured, 'performance').slice(-1))
  lines.push(
    `Machine: ${machine.cpu}, ${machine.cores} cores, ${machine.memoryGb} GB, ${machine.platform}; each browser headless. The largest size was`,
    `mounted ${repetitions.keys} times and updated ${repetitions.update === 1 ? 'once' : `${repetitions.update} times`}; the samples are in the JSON files.`,
    ''
  )
  return lines
}

function memorySection(measurements) {
  const lines = ['### Memory', '']
  const reporting = Object.entries(measurements).filter(([, measured]) => bySize(measured, 'memory').length > 0)
  const silent = Object.keys(measurements).filter((browser) => !reporting.some(([name]) => name === browser))
  lines.push(
    'The script heap after a collection and the nodes of the document, above the same page with no editor in it.',
    `${reporting.map(([browser]) => browserNames[browser]).join(' and ')} reports them through its debugging protocol${
      silent.length > 0
        ? `; ${silent.map((browser) => browserNames[browser]).join(' and ')} ${silent.length === 1 ? 'gives' : 'give'} a page nothing to measure with`
        : ''
    }.`,
    ''
  )
  for (const [browser, measured] of reporting) {
    const rows = bySize(measured, 'memory').map((size) =>
      [
        size.lines,
        size.textCharacters,
        size.markupCharacters,
        size.afterMount.heapMb,
        size.afterMount.domNodes,
        size.afterOneUpdate.heapMb,
        size.afterOneUpdate.domNodes,
      ].map(number)
    )
    lines.push(`**${browserNames[browser]}**`, '')
    lines.push(
      table(
        [
          'Lines',
          'Characters of text',
          'Characters of markup',
          'Heap when mounted, MB',
          'DOM nodes',
          'Heap after one update, MB',
          'DOM nodes',
        ],
        rows
      ),
      ''
    )
  }
  return lines
}

/** A table with one row for each observation and one column for each browser. */
function observations(measurements, name, labels, pick) {
  const browsers = Object.keys(measurements).filter((browser) => measurements[browser].measurements[name])
  const show = (value) => {
    if (value === undefined || value === null) return 'none'
    if (typeof value === 'boolean') return yes(value)
    if (Array.isArray(value)) return value.map(code).join('<br>')
    return code(value)
  }
  const rows = Object.entries(labels).map(([key, label]) => [
    label,
    ...browsers.map((browser) => show(pick(measurements[browser].measurements[name], key))),
  ])
  return table(['', ...browsers.map((browser) => browserNames[browser])], rows)
}

const editingLabels = {
  tabInsideString: 'The Tab key inside a string leaves',
  twoSpacesTyped: 'Two spaces typed inside a string leave',
  enterThenText: 'The Enter key at the end of a line, then `x`, leaves',
  threeLinesInserted: 'Three lines put in with `insertText` become',
  threeLinesInsertedWindows: 'The same with Windows line endings',
  copyFlavours: 'A copy of the content puts on the clipboard',
  copyText: 'The plain text of that copy',
  contentHoldsNonBreakingSpaces: 'The content itself is indented with non-breaking spaces',
  boldOverTheContent: 'After the shortcut for bold, the content is made of',
  dropAtTheEndOfALine: 'Text dropped at the end of a line arrives as',
  caretAfterAnUpdate: 'After an update the caret is',
}

function editingSection(measurements) {
  const lines = ['### What the browser leaves in the content', '']
  lines.push(
    'The editor reads the content back from the nodes the browser leaves, so these are what a fix for typing,',
    'paste or a drop is written against. `[nbsp]` is a non-breaking space, `[lf]` a line feed, `[cr]` a carriage',
    "return; `span.key` is a token the editor rendered, `#text` a text node of the browser's own.",
    ''
  )
  lines.push(
    observations(measurements, 'editing', editingLabels, (editing, key) => {
      if (key === 'copyFlavours') return editing.copyOfTheContent.flavours.join(', ')
      if (key === 'copyText') return editing.copyOfTheContent.text
      return editing[key]
    }),
    ''
  )
  return lines
}

const keyboardLabels = {
  tabReachesTheEditor: 'Tab from the control before it reaches the editor',
  tabLeavesIt: 'Tab then leaves it',
  shiftTabLeavesIt: 'Shift+Tab leaves it',
  escapeThenTabLeavesIt: 'Escape, then Tab, leaves it',
}

const exposedLabels = {
  element: 'The element that is edited',
  role: 'Its `role` attribute',
  label: 'Its `aria-label` or `aria-labelledby`',
  multiline: 'Its `aria-multiline`',
  tree: 'Roles and names of the whole component',
  icons: 'Status icons, and how many have a name',
  message: 'The element of the error message',
  messageRole: 'Its `role` or `aria-live`',
  invalid: '`aria-invalid` on the content when there is an error',
  describedBy: '`aria-describedby` from the content to the message',
}

function accessibilitySection(measurements) {
  const lines = ['### Accessibility', '']
  lines.push('**What is offered to assistive technology**', '')
  lines.push(
    observations(measurements, 'accessibility', exposedLabels, (found, key) => {
      const attributes = found.contentElement.attributes
      if (key === 'element') return `${found.contentElement.element}, contenteditable`
      if (key === 'role') return attributes.role
      if (key === 'label') return attributes['aria-label'] || attributes['aria-labelledby']
      if (key === 'multiline') return attributes['aria-multiline']
      if (key === 'tree') return found.rolesAndNames
      if (key === 'icons') return `${found.statusIcons.count}, ${found.statusIcons.named} named`
      if (key === 'message') return found.error.messageElement
      if (key === 'messageRole') return found.error.messageRole || found.error.messageLive
      if (key === 'invalid') return found.error.contentInvalid
      return found.error.contentDescribedBy
    }),
    ''
  )
  const chromium = measurements.chromium && measurements.chromium.measurements.accessibility
  if (chromium && chromium.exposedByChromium) {
    const { role, name, editable, multiline } = chromium.exposedByChromium
    lines.push(
      `Chromium's own accessibility tree gives the edited element the role ${code(role)}, the name ${name ? code(name) : 'none'},`,
      `editable ${code(editable)} and multiline ${code(multiline === undefined ? 'not set' : multiline)}.`,
      ''
    )
  }
  lines.push('**The keyboard**', '')
  lines.push(
    observations(measurements, 'accessibility', keyboardLabels, (found, key) => found.keyboard[key]),
    ''
  )

  lines.push('**Contrast**', '')
  lines.push(
    'The ratio of each colour of text to what is behind it, as WCAG 2 computes it. Level AA asks for 4.5 for text',
    'of this size.',
    ''
  )
  const all = Object.entries(measurements).filter(([, measured]) => measured.measurements.accessibility)
  const same = all.every(
    ([, measured]) =>
      JSON.stringify(measured.measurements.accessibility.contrast) === JSON.stringify(all[0][1].measurements.accessibility.contrast)
  )
  for (const [browser, measured] of same ? all.slice(0, 1) : all) {
    for (const [theme, kinds] of Object.entries(measured.measurements.accessibility.contrast)) {
      lines.push(
        same
          ? `Theme ${code(theme)}, the same in ${all.map(([name]) => browserNames[name]).join(', ')}:`
          : `Theme ${code(theme)} in ${browserNames[browser]}:`,
        ''
      )
      const rows = Object.entries(kinds).map(([kind, { text, behind, ratio }]) => [
        kind,
        code(text),
        code(behind),
        ratio.toFixed(1),
        ratio >= 4.5 ? 'yes' : 'no',
      ])
      lines.push(table(['Text', 'Colour', 'Behind it', 'Ratio', 'Meets AA'], rows), '')
    }
  }
  return lines
}

function measurementSections(measurements) {
  const [first] = Object.values(measurements)
  const lines = ['## Measurements', '']
  lines.push(
    `Taken by \`e2e/browser/measure/\`, once in each browser, on React ${first.measuredOn.react} mounted with`,
    `\`${first.measuredOn.root === 'concurrent' ? 'createRoot' : 'ReactDOM.render'}\`, in React's production build.`,
    ''
  )
  const has = (name) =>
    Object.values(measurements).some((measured) =>
      Object.keys(measured.measurements).some((key) => key === name || key.startsWith(`${name}-`))
    )
  if (has('performance')) lines.push(...timeSection(measurements))
  if (has('memory')) lines.push(...memorySection(measurements))
  if (has('editing')) lines.push(...editingSection(measurements))
  if (has('accessibility')) lines.push(...accessibilitySection(measurements))
  return lines
}

/** Write RESULTS.md into a baseline folder from the JSON files beside it. Returns its path. */
function write(folder) {
  const behaviour = readJson(path.join(folder, 'behaviour.json'))
  const measurements = Object.fromEntries(
    Object.keys(browserNames)
      .map((browser) => [browser, readJson(path.join(folder, `measurements.${browser}.json`))])
      .filter(([, value]) => value !== null)
  )
  const any = behaviour || Object.values(measurements)[0]
  const browsers = {
    ...(behaviour ? behaviour.browsers : {}),
    ...Object.assign({}, ...Object.values(measurements).map((value) => value.browsers)),
  }

  const lines = [`# Browser results: react-json-editor-ajrm ${any.package}`, '']
  lines.push('Written by `e2e/browser/run.cjs --record` from the JSON files beside it. Do not edit it; run it again.', '')
  lines.push(
    table(
      ['', ''],
      [
        [
          'Package',
          `${any.package}, ${any.kind === 'published' ? 'as published on npm' : 'a candidate packed from the repository'}; a bundler takes \`${any.entry}\``,
        ],
        [
          'Browsers',
          Object.entries(browsers)
            .map(([name, version]) => `${browserNames[name]} ${version}`)
            .join(', '),
        ],
        ['React', Object.values(any.react).join(', ')],
      ]
    ),
    ''
  )
  if (behaviour) lines.push(...behaviourSection(behaviour))
  if (Object.keys(measurements).length > 0) lines.push(...measurementSections(measurements))

  const file = path.join(folder, 'RESULTS.md')
  fs.writeFileSync(file, `${lines.join('\n').trimEnd()}\n`)
  return file
}

module.exports = { browserNames, table, write }
