/*
 * Contract, section 3: each property of the component, its default and its effect.
 */
'use strict'

const assert = require('node:assert/strict')
const { describe, test } = require('node:test')

const harness = require('../lib/harness.cjs')
const { errorBoundary, flush, keyDown, keyPress, knownDefect, load, mountEditor, paste, plain, printed, recordExecCommand, setText } =
  harness

harness.installDom()

const { format } = load('/locale')
const english = load('/locale/en').default
const spanish = load('/locale/es').default

/** Mount, run the body, and unmount whatever happened. */
const withEditor = (props, body, options) => {
  const editor = mountEditor(props, options)
  try {
    return body(editor)
  } finally {
    editor.unmount()
  }
}

/** Make the content invalid in a way every version reports the same: a colon with no value. */
const breakContent = (editor) => {
  setText(editor.content, '{ a: }')
  return flush(() => editor.instance.update())
}

describe('locale', () => {
  test('without it the messages are English', () => {
    const changes = []
    withEditor({ locale: undefined, onChange: (values) => changes.push(values) }, (editor) => {
      breakContent(editor)
      assert.equal(changes[0].error.reason, 'A colon can only be followed by a value')
    })
  })

  test('without it nothing is printed about it', { expectFailure: knownDefect('locale-warning-printed') }, () => {
    const before = printed.length
    withEditor({ locale: undefined }, () => {
      assert.deepEqual(
        printed.slice(before).filter(({ text }) => /locale/i.test(text)),
        []
      )
    })
  })

  test('a shipped locale changes the messages', () => {
    const changes = []
    withEditor({ locale: spanish, onChange: (values) => changes.push(values) }, (editor) => {
      breakContent(editor)
      const expected = format(spanish.invalidToken.termSequence.permitted, {
        firstTerm: spanish.symbols.colon,
        secondTerm: spanish.types.value,
      })
      assert.equal(changes[0].error.reason, expected)
      assert.notEqual(expected, 'A colon can only be followed by a value')
    })
  })

  test("a consumer's own locale object is used as given", () => {
    const own = JSON.parse(JSON.stringify(english))
    own.format = 'line {line}: {reason}'
    own.invalidToken.termSequence.permitted = '{firstTerm} wants {secondTerm}'
    own.symbols.colon = 'COLON'
    own.types.value = 'VALUE'
    const changes = []
    withEditor({ id: 'own', locale: own, onChange: (values) => changes.push(values) }, (editor) => {
      breakContent(editor)
      assert.equal(changes[0].error.reason, 'COLON wants VALUE')
      assert.equal(editor.find('#own-warning-box').textContent, 'line 1: COLON wants VALUE')
    })
  })
})

describe('placeholder', () => {
  test('an object is rendered as text', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      assert.equal(
        plain(editor.content.innerHTML.replace(/<br>/g, '\n').replace(/<[^>]+>|&nbsp;/g, (tag) => (tag === '&nbsp;' ? ' ' : ''))),
        '{\n  a: 1\n}'
      )
    })
  })

  test('an array is rendered as text', () => {
    withEditor({ placeholder: [1, 'two'] }, (editor) => {
      assert.equal(plain(editor.content.textContent), "[    1,    'two']".replace(/ {4}/g, '  '))
    })
  })

  test('a new value re-renders the content', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      editor.rerender({ placeholder: { b: 2 } })
      assert.equal(plain(editor.content.textContent), '{  b: 2}')
    })
  })

  test('without it the content is empty', () => {
    withEditor({}, (editor) => assert.equal(editor.content.innerHTML, ''))
  })

  for (const value of [null, undefined]) {
    test(`${value} is accepted and renders nothing`, () => {
      withEditor({ placeholder: value }, (editor) => assert.equal(editor.content.innerHTML, ''))
    })
  }

  for (const [label, value] of [
    ['a string', 'text'],
    ['a number', 5],
    ['a boolean', true],
  ]) {
    test(`${label} throws a string from a lifecycle method`, () => {
      const boundary = errorBoundary()
      const editor = mountEditor({ placeholder: value }, { wrap: boundary.wrap })
      editor.unmount()
      assert.equal(boundary.caught.length, 1)
      assert.equal(typeof boundary.caught[0], 'string')
      assert.match(boundary.caught[0], /placeholder/)
    })
  }
})

describe('viewOnly', () => {
  test('by default keys are left to the browser, except Tab', (context) => {
    recordExecCommand(context)
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      for (const key of ['x', 'Backspace', 'Delete', 'ArrowLeft'])
        assert.equal(keyDown(editor.content, { key }).defaultPrevented, false, key)
      assert.equal(keyPress(editor.content, 'x').defaultPrevented, false)
      assert.equal(keyDown(editor.content, { key: 'Tab' }).defaultPrevented, true)
    })
  })

  test('blocks typing, Backspace, Delete and Tab', (context) => {
    const commands = recordExecCommand(context)
    withEditor({ placeholder: { a: 1 }, viewOnly: true }, (editor) => {
      for (const key of ['x', 'a', 'c', 'Enter', 'Backspace', 'Delete', 'Tab'])
        assert.equal(keyDown(editor.content, { key }).defaultPrevented, true, key)
      assert.equal(keyPress(editor.content, 'x').defaultPrevented, true)
      assert.deepEqual(commands, [])
    })
  })

  test('allows Ctrl or Cmd with A and C, and the arrow keys', () => {
    withEditor({ placeholder: { a: 1 }, viewOnly: true }, (editor) => {
      assert.equal(keyDown(editor.content, { key: 'a', ctrlKey: true }).defaultPrevented, false)
      assert.equal(keyDown(editor.content, { key: 'c', ctrlKey: true }).defaultPrevented, false)
      assert.equal(keyDown(editor.content, { key: 'a', metaKey: true }).defaultPrevented, false)
      assert.equal(keyDown(editor.content, { key: 'c', metaKey: true }).defaultPrevented, false)
      for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])
        assert.equal(keyDown(editor.content, { key }).defaultPrevented, false, key)
    })
  })

  test('blocks paste', (context) => {
    const commands = recordExecCommand(context)
    withEditor({ placeholder: { a: 1 }, viewOnly: true }, (editor) => {
      assert.equal(paste(editor.content, '{ b: 2 }').defaultPrevented, true)
      assert.deepEqual(commands, [])
    })
  })

  const refused = (content, type) => {
    const event = new window.Event(type, { bubbles: true, cancelable: true })
    content.dispatchEvent(event)
    return event.defaultPrevented
  }

  test(
    'blocks a drop, a cut and every other edit the browser announces',
    { expectFailure: knownDefect('view-only-refuses-keys-and-paste-only') },
    () => {
      withEditor({ placeholder: { a: 1 }, viewOnly: true }, (editor) => {
        for (const type of ['drop', 'cut', 'beforeinput']) assert.equal(refused(editor.content, type), true, type)
      })
    }
  )

  test('without it a drop, a cut and the edits the browser announces are left to the browser', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      for (const type of ['drop', 'cut', 'beforeinput']) assert.equal(refused(editor.content, type), false, type)
    })
  })

  test('a refused paste does not call onChange', { expectFailure: knownDefect('change-on-refused-paste') }, (context) => {
    recordExecCommand(context)
    const changes = []
    withEditor({ placeholder: { a: 1 }, viewOnly: true, onChange: (values) => changes.push(values) }, (editor) => {
      paste(editor.content, '{ b: 2 }')
      assert.equal(changes.length, 0)
    })
  })

  test('onBlur is not called', () => {
    const blurs = []
    withEditor({ placeholder: { a: 1 }, viewOnly: true, onBlur: (values) => blurs.push(values) }, (editor) => {
      editor.content.focus()
      editor.content.blur()
      assert.equal(blurs.length, 0)
    })
  })

  test('the element stays contentEditable', () => {
    withEditor({ placeholder: { a: 1 }, viewOnly: true }, (editor) => assert.equal(editor.content.getAttribute('contenteditable'), 'true'))
  })
})

describe('onChange and onBlur', () => {
  const keys = ['plainText', 'markupText', 'json', 'jsObject', 'lines', 'error']

  test('onChange receives the six content values after an update', () => {
    const changes = []
    withEditor({ placeholder: { a: 1 }, onChange: (values) => changes.push(values) }, (editor) => {
      setText(editor.content, '{ a: 2 }')
      flush(() => editor.instance.update())
      assert.equal(changes.length, 1)
      assert.deepEqual(Object.keys(changes[0]), keys)
      assert.deepEqual(changes[0].jsObject, { a: 2 })
    })
  })

  test('onChange is called after a paste', (context) => {
    recordExecCommand(context)
    const changes = []
    withEditor({ placeholder: { a: 1 }, onChange: (values) => changes.push(values) }, (editor) => {
      paste(editor.content, 'ignored: jsdom does not insert it')
      assert.equal(changes.length, 1)
      assert.deepEqual(Object.keys(changes[0]), keys)
    })
  })

  test('onBlur receives the six content values on blur', () => {
    const blurs = []
    withEditor({ placeholder: { a: 1 }, onBlur: (values) => blurs.push(values) }, (editor) => {
      editor.content.focus()
      editor.content.blur()
      assert.equal(blurs.length, 1)
      assert.deepEqual(Object.keys(blurs[0]), keys)
      assert.deepEqual(blurs[0].jsObject, { a: 1 })
    })
  })

  test(
    'an explicit undefined for either is the same as leaving it out',
    { expectFailure: knownDefect('explicit-undefined-not-default') },
    () => {
      withEditor({ placeholder: { a: 1 }, onChange: undefined, onBlur: undefined }, (editor) => {
        setText(editor.content, '{ a: 2 }')
        flush(() => editor.instance.update())
        assert.equal(plain(editor.content.textContent), '{  a: 2}')
        editor.content.focus()
        editor.content.blur()
      })
    }
  )

  for (const [name, markup] of [
    ['with nothing in it', ''],
    ['with a line break alone', '<br>'],
    ['with white space alone', ' \n '],
  ]) {
    test(
      `an editor ${name} is reported as empty, with no value and no error`,
      { expectFailure: knownDefect('empty-content-misreported') },
      () => {
        const changes = []
        const blurs = []
        const props = { placeholder: { a: 1 }, onChange: (values) => changes.push(values), onBlur: (values) => blurs.push(values) }
        withEditor(props, (editor) => {
          editor.content.innerHTML = markup
          editor.content.focus()
          editor.content.blur()
          flush(() => editor.instance.update())
          const empty = { plainText: '', markupText: '', json: '', jsObject: undefined, lines: 1, error: false }
          assert.deepEqual(blurs, [empty])
          assert.deepEqual(changes, [empty])
          assert.equal(editor.instance.state.plainText, '')
          assert.equal(editor.instance.state.lines, 1)
        })
      }
    )
  }

  test('neither is required', (context) => {
    recordExecCommand(context)
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      flush(() => editor.instance.update())
      editor.content.focus()
      editor.content.blur()
      paste(editor.content, '')
    })
  })
})

describe('confirmGood', () => {
  const checkMark = (editor) => editor.find('[name="outer-box"] > div:not([name])')

  test('by default a green check mark shows while there is no error', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      assert.ok(checkMark(editor))
      assert.equal(checkMark(editor).querySelector('path').getAttribute('fill'), 'green')
      assert.equal(checkMark(editor).style.opacity, '1')
    })
  })

  test('the check mark hides while there is an error', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      breakContent(editor)
      assert.equal(checkMark(editor).style.opacity, '0')
    })
  })

  test('false leaves the check mark out', () => {
    withEditor({ placeholder: { a: 1 }, confirmGood: false }, (editor) => assert.equal(checkMark(editor), null))
  })

  test('an explicit undefined is the same as leaving it out', { expectFailure: knownDefect('explicit-undefined-not-default') }, () => {
    withEditor({ placeholder: { a: 1 }, confirmGood: undefined }, (editor) => assert.ok(checkMark(editor)))
  })
})

describe('height and width', () => {
  test('default to 610px and 479px', () => {
    withEditor({ id: 'size' }, (editor) => {
      for (const selector of ['#size-outer-box', '#size-container']) {
        assert.equal(editor.find(selector).style.height, '610px')
        assert.equal(editor.find(selector).style.width, '479px')
      }
    })
  })

  test('are applied to the outer box and the container', () => {
    withEditor({ id: 'size', height: '200px', width: '100%' }, (editor) => {
      for (const selector of ['#size-outer-box', '#size-container']) {
        assert.equal(editor.find(selector).style.height, '200px')
        assert.equal(editor.find(selector).style.width, '100%')
      }
    })
  })
})

describe('onKeyPressUpdate and waitAfterKeyPress', () => {
  /** Mount under fake timers, change the text, press a key, and report how many updates each wait produced. */
  const updatesAfter = (context, props, waits, press = (content) => keyPress(content, '2')) => {
    context.mock.timers.enable({ apis: ['setInterval', 'Date'] })
    const changes = []
    return withEditor({ placeholder: { a: 1 }, onChange: (values) => changes.push(values), ...props }, (editor) => {
      setText(editor.content, '{ a: 2 }')
      press(editor.content)
      return waits.map((wait) => {
        context.mock.timers.tick(wait)
        return changes.length
      })
    })
  }

  test('by default an update follows one second after a key press', (context) => {
    assert.deepEqual(updatesAfter(context, {}, [900, 200, 5000]), [0, 1, 1])
  })

  test('each further key press restarts the wait', (context) => {
    context.mock.timers.enable({ apis: ['setInterval', 'Date'] })
    const changes = []
    withEditor({ placeholder: { a: 1 }, onChange: (values) => changes.push(values) }, (editor) => {
      setText(editor.content, '{ a: 2 }')
      keyPress(editor.content, '2')
      context.mock.timers.tick(800)
      keyPress(editor.content, '3')
      context.mock.timers.tick(800)
      assert.equal(changes.length, 0)
      context.mock.timers.tick(300)
      assert.equal(changes.length, 1)
    })
  })

  for (const key of ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    test(`${key} arms an update too`, (context) => {
      assert.deepEqual(
        updatesAfter(context, {}, [900, 200], (content) => keyDown(content, { key })),
        [0, 1]
      )
    })
  }

  test('Tab arms an update too', (context) => {
    recordExecCommand(context)
    assert.deepEqual(
      updatesAfter(context, {}, [900, 200], (content) => keyDown(content, { key: 'Tab' })),
      [0, 1]
    )
  })

  test('a key pressed with Ctrl or Cmd arms nothing', (context) => {
    const press = (content) => {
      const code = 'c'.charCodeAt(0)
      content.dispatchEvent(
        new window.KeyboardEvent('keypress', { bubbles: true, cancelable: true, key: 'c', charCode: code, keyCode: code, ctrlKey: true })
      )
    }
    assert.deepEqual(updatesAfter(context, {}, [5000], press), [0])
  })

  test('waitAfterKeyPress sets the wait in milliseconds', (context) => {
    assert.deepEqual(updatesAfter(context, { waitAfterKeyPress: 300 }, [200, 100, 5000]), [0, 1, 1])
  })

  test('a wait shorter than the 100 ms poll fires at the next poll', (context) => {
    assert.deepEqual(updatesAfter(context, { waitAfterKeyPress: 10 }, [99, 1]), [0, 1])
  })

  test('onKeyPressUpdate false stops the automatic update', (context) => {
    assert.deepEqual(updatesAfter(context, { onKeyPressUpdate: false }, [5000]), [0])
  })

  test(
    'an explicit undefined for either is the same as leaving it out',
    { expectFailure: knownDefect('explicit-undefined-not-default') },
    (context) => {
      assert.deepEqual(updatesAfter(context, { onKeyPressUpdate: undefined, waitAfterKeyPress: undefined }, [900, 200, 5000]), [0, 1, 1])
    }
  )

  test('with onKeyPressUpdate false the content still updates on paste', (context) => {
    recordExecCommand(context)
    const changes = []
    withEditor({ placeholder: { a: 1 }, onKeyPressUpdate: false, onChange: (values) => changes.push(values) }, (editor) => {
      setText(editor.content, '{ a: 2 }')
      paste(editor.content, '')
      assert.equal(changes.length, 1)
      assert.deepEqual(changes[0].jsObject, { a: 2 })
    })
  })
})

describe('modifyErrorText', () => {
  test('receives the reason and its return value becomes the reason', () => {
    const received = []
    const changes = []
    const modifyErrorText = (reason) => {
      received.push(reason)
      return `changed: ${reason}`
    }
    withEditor({ id: 'modify', modifyErrorText, onChange: (values) => changes.push(values) }, (editor) => {
      breakContent(editor)
      assert.deepEqual(received, ['A colon can only be followed by a value'])
      assert.equal(changes[0].error.reason, 'changed: A colon can only be followed by a value')
      assert.equal(editor.find('#modify-warning-box').textContent, 'changed: A colon can only be followed by a value at line 1')
    })
  })

  test('is not called while there is no error', () => {
    const received = []
    withEditor({ placeholder: { a: 1 }, modifyErrorText: (reason) => received.push(reason) }, (editor) => {
      flush(() => editor.instance.update())
      assert.deepEqual(received, [])
    })
  })
})

describe('error', () => {
  test('a custom error is shown, formatted by the locale', () => {
    withEditor({ id: 'custom', placeholder: { a: 1 }, error: { reason: 'Not allowed', line: 2 } }, (editor) => {
      assert.equal(editor.find('#custom-warning-box').textContent, 'Not allowed at line 2')
      assert.equal(editor.find('#custom-warning-box').style.height, '60px')
    })
  })

  test('a custom error hides the check mark and marks its line number', () => {
    withEditor({ id: 'custom', placeholder: { a: 1 }, error: { reason: 'Not allowed', line: 2 } }, (editor) => {
      assert.equal(editor.find('[name="outer-box"] > div:not([name])').style.opacity, '0')
      const labels = editor.findAll('#custom-labels div')
      assert.deepEqual(
        labels.map((label) => label.style.color),
        ['rgb(212, 212, 212)', 'red', 'rgb(212, 212, 212)']
      )
    })
  })

  test('a custom error overrides the internal one', () => {
    withEditor({ id: 'custom', error: { reason: 'Not allowed', line: 9 } }, (editor) => {
      breakContent(editor)
      assert.equal(editor.find('#custom-warning-box').textContent, 'Not allowed at line 9')
    })
  })

  test('a custom error without a line shows its reason alone', { expectFailure: knownDefect('custom-error-without-line') }, () => {
    for (const error of [
      { reason: 'Not allowed' },
      { reason: 'Not allowed', line: undefined },
      { reason: 'Not allowed', line: null },
      { reason: 'Not allowed', line: 0 },
    ])
      withEditor({ id: 'custom', placeholder: { a: 1 }, error }, (editor) => {
        assert.equal(editor.find('#custom-warning-box').textContent, 'Not allowed')
        assert.equal(editor.find('#custom-warning-box').style.height, '60px')
      })
    withEditor({ id: 'custom', placeholder: { a: 1 }, locale: spanish, error: { reason: 'No permitido' } }, (editor) => {
      assert.equal(editor.find('#custom-warning-box').textContent, 'No permitido')
    })
  })

  test('a custom error with a line still names it in the words of the locale', () => {
    withEditor({ id: 'custom', placeholder: { a: 1 }, locale: spanish, error: { reason: 'No permitido', line: 3 } }, (editor) => {
      assert.equal(editor.find('#custom-warning-box').textContent, format(spanish.format, { reason: 'No permitido', line: 3 }))
    })
  })

  test('a reason with a dollar sign in it is shown as it is', { expectFailure: knownDefect('replacement-pattern-in-message') }, () => {
    withEditor({ id: 'custom', placeholder: { a: 1 }, error: { reason: 'Costs $& and $$ more', line: 2 } }, (editor) => {
      assert.equal(editor.find('#custom-warning-box').textContent, 'Costs $& and $$ more at line 2')
    })
  })

  test('without an error the warning box is closed', () => {
    withEditor({ id: 'custom', placeholder: { a: 1 } }, (editor) => {
      assert.equal(editor.find('#custom-warning-box').style.height, '0px')
      assert.equal(editor.find('#custom-warning-box').textContent, '')
    })
  })
})

describe('theme', () => {
  const background = (editor) => editor.find('[name="body"]').style.backgroundColor

  test('defaults to dark_vscode_tribute', () => {
    withEditor({}, (editor) => assert.equal(background(editor), 'rgb(30, 30, 30)'))
    withEditor({ theme: 'dark_vscode_tribute' }, (editor) => assert.equal(background(editor), 'rgb(30, 30, 30)'))
  })

  test('light_mitsuketa_tribute is the other built-in', () => {
    withEditor({ theme: 'light_mitsuketa_tribute' }, (editor) => assert.equal(background(editor), 'rgb(252, 253, 253)'))
  })

  test('an unknown name falls back to the default without complaint', () => {
    withEditor({ theme: 'no_such_theme' }, (editor) => assert.equal(background(editor), 'rgb(30, 30, 30)'))
    withEditor({ theme: 5 }, (editor) => assert.equal(background(editor), 'rgb(30, 30, 30)'))
  })

  test(
    'a name that every object has a member for is an unknown name too',
    { expectFailure: knownDefect('theme-named-like-object-member') },
    () => {
      for (const theme of ['toString', 'constructor', 'hasOwnProperty'])
        withEditor({ theme }, (editor) => assert.equal(background(editor), 'rgb(30, 30, 30)'))
    }
  )

  test('the built-in themes hold these colours', () => {
    assert.deepEqual(load('/themes').default, {
      dark_vscode_tribute: {
        default: '#D4D4D4',
        background: '#1E1E1E',
        background_warning: '#1E1E1E',
        string: '#CE8453',
        number: '#B5CE9F',
        colon: '#49B8F7',
        keys: '#9CDCFE',
        keys_whiteSpace: '#AF74A5',
        primitive: '#6392C6',
      },
      light_mitsuketa_tribute: {
        default: '#D4D4D4',
        background: '#FCFDFD',
        background_warning: '#FEECEB',
        string: '#FA7921',
        number: '#70CE35',
        colon: '#49B8F7',
        keys: '#59A5D8',
        keys_whiteSpace: '#835FB6',
        primitive: '#386FA4',
      },
    })
  })
})

describe('colors', () => {
  const sample = { key: 'text', n: 1, flag: true }
  const colorOf = (editor, type, value) =>
    editor.findAll(`[contenteditable] span[type="${type}"]`).find((span) => value === undefined || span.textContent === value).style.color

  for (const [name, type, value] of [
    ['string', 'string', undefined],
    ['number', 'number', undefined],
    ['primitive', 'primitive', undefined],
    ['keys', 'key', undefined],
    ['colon', 'symbol', ':'],
    ['default', 'symbol', '{'],
  ]) {
    test(`${name} colours its tokens`, () => {
      withEditor({ placeholder: sample, colors: { [name]: 'rgb(1, 2, 3)' } }, (editor) =>
        assert.equal(colorOf(editor, type, value), 'rgb(1, 2, 3)')
      )
    })
  }

  test('default colours the line numbers', () => {
    withEditor({ id: 'c', placeholder: sample, colors: { default: 'rgb(1, 2, 3)' } }, (editor) => {
      assert.equal(editor.find('#c-labels div').style.color, 'rgb(1, 2, 3)')
    })
  })

  test('error colours the token an error is found at', () => {
    withEditor({ colors: { error: 'rgb(1, 2, 3)' } }, (editor) => {
      breakContent(editor)
      assert.equal(colorOf(editor, 'error'), 'rgb(1, 2, 3)')
    })
  })

  test('background and background_warning colour the body and the warning box', () => {
    withEditor({ id: 'c', colors: { background: 'rgb(1, 2, 3)', background_warning: 'rgb(4, 5, 6)' } }, (editor) => {
      assert.equal(editor.find('#c-body').style.backgroundColor, 'rgb(1, 2, 3)')
      assert.equal(editor.find('#c-warning-box').style.backgroundColor, 'rgb(4, 5, 6)')
    })
  })

  test('a colour that is not given comes from the theme', () => {
    withEditor({ id: 'c', placeholder: sample, theme: 'light_mitsuketa_tribute', colors: { string: 'rgb(1, 2, 3)' } }, (editor) => {
      assert.equal(colorOf(editor, 'number'), 'rgb(112, 206, 53)')
      assert.equal(editor.find('#c-body').style.backgroundColor, 'rgb(252, 253, 253)')
    })
  })

  test('keys_whiteSpace is accepted', () => {
    withEditor({ placeholder: sample, colors: { keys_whiteSpace: 'rgb(1, 2, 3)' } }, (editor) =>
      assert.ok(editor.content.innerHTML.length > 0)
    )
  })

  test('neither built-in theme has an error colour', () => {
    const themes = load('/themes').default
    assert.equal('error' in themes.dark_vscode_tribute, false)
    assert.equal('error' in themes.light_mitsuketa_tribute, false)
  })

  test('an explicit undefined is the same as leaving it out', { expectFailure: knownDefect('explicit-undefined-throws') }, () => {
    const boundary = errorBoundary()
    const editor = mountEditor({ placeholder: sample, colors: undefined }, { wrap: boundary.wrap })
    try {
      assert.deepEqual(boundary.caught, [])
      assert.equal(colorOf(editor, 'number'), 'rgb(181, 206, 159)')
    } finally {
      editor.unmount()
    }
  })
})

describe('style', () => {
  const targets = {
    outerBox: (editor) => editor.find('#s-outer-box'),
    container: (editor) => editor.find('#s-container'),
    warningBox: (editor) => editor.find('#s-warning-box'),
    errorMessage: (editor) => editor.find('#s-warning-box p'),
    body: (editor) => editor.find('#s-body'),
    labelColumn: (editor) => editor.find('#s-labels'),
    labels: (editor) => editor.find('#s-labels div'),
    contentBox: (editor) => editor.find('#s'),
  }

  for (const [name, target] of Object.entries(targets)) {
    test(`${name} adds to the inline style of its element`, () => {
      withEditor(
        { id: 's', placeholder: { a: 1 }, error: { reason: 'r', line: 1 }, style: { [name]: { letterSpacing: '3px' } } },
        (editor) => {
          assert.equal(target(editor).style.letterSpacing, '3px')
        }
      )
    })
  }

  for (const [name, property, value] of [
    ['outerBox', 'height', '7px'],
    ['container', 'height', '7px'],
    ['warningBox', 'height', '7px'],
    ['errorMessage', 'height', '7px'],
    ['body', 'fontSize', '7px'],
    ['labelColumn', 'width', '7px'],
    ['contentBox', 'padding', '7px'],
  ]) {
    test(`${name} is applied last, over the component's own ${property}`, () => {
      withEditor(
        { id: 's', placeholder: { a: 1 }, error: { reason: 'r', line: 1 }, style: { [name]: { [property]: value } } },
        (editor) => {
          assert.equal(targets[name](editor).style[property], value)
        }
      )
    })
  }

  test('an explicit undefined is the same as leaving it out', { expectFailure: knownDefect('explicit-undefined-throws') }, () => {
    const boundary = errorBoundary()
    const editor = mountEditor({ id: 's', style: undefined }, { wrap: boundary.wrap })
    try {
      assert.deepEqual(boundary.caught, [])
      assert.equal(editor.find('#s-outer-box').style.height, '610px')
    } finally {
      editor.unmount()
    }
  })
})

describe('a property that changes after mount', () => {
  test('height, colors, style and theme show in the same render', { expectFailure: knownDefect('properties-one-render-late') }, () => {
    const first = {
      id: 'late',
      placeholder: { a: 1 },
      height: '100px',
      colors: { background: 'rgb(1, 1, 1)' },
      style: { body: { letterSpacing: '1px' } },
    }
    const second = {
      id: 'late',
      placeholder: { a: 1 },
      height: '200px',
      colors: { background: 'rgb(2, 2, 2)' },
      style: { body: { letterSpacing: '2px' } },
    }
    withEditor(first, (editor) => {
      editor.rerender(second)
      assert.equal(editor.find('#late-outer-box').style.height, '200px')
      assert.equal(editor.find('#late-body').style.backgroundColor, 'rgb(2, 2, 2)')
      assert.equal(editor.find('#late-body').style.letterSpacing, '2px')
    })
  })

  test('onKeyPressUpdate can be switched off and on again', (context) => {
    context.mock.timers.enable({ apis: ['setInterval', 'Date'] })
    const changes = []
    const props = { placeholder: { a: 1 }, onChange: (values) => changes.push(values) }
    withEditor(props, (editor) => {
      setText(editor.content, '{ a: 2 }')
      editor.rerender({ ...props, onKeyPressUpdate: false })
      keyPress(editor.content, '2')
      context.mock.timers.tick(5000)
      assert.equal(changes.length, 0)
      editor.rerender({ ...props, onKeyPressUpdate: true })
      keyPress(editor.content, '2')
      context.mock.timers.tick(1100)
      assert.equal(changes.length, 1)
    })
  })
})

// Last in the file: on a React older than 16.3 the loop that reset-loops demonstrates leaves
// React refusing every later render in the process.
describe('reset', () => {
  test('by default an edit that differs from placeholder stays', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      setText(editor.content, '{ a: 2 }')
      flush(() => editor.instance.update())
      assert.equal(plain(editor.content.textContent), '{  a: 2}')
    })
  })

  test('when true, content that is an error is left as it is', () => {
    withEditor({ placeholder: { a: 1 }, reset: true }, (editor) => {
      breakContent(editor)
      assert.equal(plain(editor.content.textContent), '{ a: }')
    })
  })

  test('when true, an edit that differs from placeholder is replaced by placeholder', { expectFailure: knownDefect('reset-loops') }, () => {
    const boundary = errorBoundary()
    const editor = mountEditor({ placeholder: { a: 1 }, reset: true }, { wrap: boundary.wrap })
    try {
      setText(editor.content, '{ a: 2 }')
      flush(() => editor.instance.update())
      assert.deepEqual(boundary.caught, [])
      assert.equal(plain(editor.content.textContent), '{  a: 1}')
    } finally {
      editor.unmount()
    }
  })

  test('switched on for one render, it puts the placeholder back once', { expectFailure: knownDefect('reset-loops') }, () => {
    const boundary = errorBoundary()
    const props = { placeholder: { a: 1 } }
    const editor = mountEditor(props, { wrap: boundary.wrap })
    try {
      setText(editor.content, '{ a: 2 }')
      flush(() => editor.instance.update())
      assert.equal(plain(editor.content.textContent), '{  a: 2}')
      editor.rerender({ ...props, reset: true })
      assert.deepEqual(boundary.caught, [])
      assert.equal(plain(editor.content.textContent), '{  a: 1}')
      editor.rerender(props)
      assert.equal(plain(editor.content.textContent), '{  a: 1}')
    } finally {
      editor.unmount()
    }
  })
})
