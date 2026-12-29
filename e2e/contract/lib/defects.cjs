/*
 * Defects of the published package that a contract test demonstrates.
 *
 * A test names one with `knownDefect(id)` from harness.cjs. The test states what a consumer is
 * entitled to; while the defect is present it is expected to fail.
 *
 *   issues   the issue numbers that report it, when there are any
 *   fixedIn  null while no release has the fix. The commit that fixes the defect sets it to the
 *            version that will carry the fix: from then on a packed candidate must pass the
 *            test, and so must that version and every later one from the registry, while
 *            older published versions are still expected to fail it.
 */
'use strict'

module.exports = {
  'es-tree-not-es-modules': {
    summary: 'es/index.js and es/err.js import a CommonJS file, and relative imports in es/ carry no extension',
    issues: [],
    fixedIn: '2.5.16',
  },
  'reset-loops': {
    summary: 'with reset set, one valid edit re-renders until React stops it with "Maximum update depth exceeded"',
    issues: [85],
    fixedIn: '2.5.17',
  },
  'custom-error-without-line': {
    summary: 'a custom error given without a line is shown with the words for the line and no number: "Not allowed at line {line}"',
    issues: [187, 208],
    fixedIn: '2.5.17',
  },
  'state-stale-after-placeholder': {
    summary:
      'a placeholder rendered after an update leaves the json and the jsObject of that update in the state, beside the new content; with reset set, that difference is what renders without end',
    issues: [85],
    fixedIn: '2.5.17',
  },
  'empty-content-misreported': {
    summary:
      'an editor with nothing in it gives onChange and onBlur undefined for every value, and one with only a line break or white space gives that white space as its text',
    issues: [100],
    fixedIn: '2.5.17',
  },
  'view-only-refuses-keys-and-paste-only': {
    summary: 'under viewOnly only keys and paste are refused: a drop, a cut from the menu and any other edit the browser offers go through',
    issues: [],
    fixedIn: '2.5.17',
  },
  'change-on-refused-paste': {
    summary: 'under viewOnly a paste is refused and onChange is called all the same',
    issues: [],
    fixedIn: '2.5.17',
  },
  'explicit-undefined-throws': {
    summary: 'colors or style passed as an explicit undefined throws from the constructor',
    issues: [],
    fixedIn: '2.5.17',
  },
  'explicit-undefined-not-default': {
    summary:
      'an explicit undefined is not read as the default: for confirmGood the check mark is left out, for onKeyPressUpdate no update follows a key, for waitAfterKeyPress there is no wait, and for onChange or onBlur the update or the blur throws',
    issues: [],
    fixedIn: '2.5.17',
  },
  'theme-named-like-object-member': {
    summary:
      'a theme named as every object has a member, such as "toString" or "constructor", is taken for a theme, and every colour is undefined',
    issues: [],
    fixedIn: '2.5.17',
  },
  'replacement-pattern-in-message': {
    summary:
      'a dollar sign followed by &, a digit, a quote or another dollar sign, in a token or in a custom reason, is read as a pattern while the message is put together, and other text appears in its place',
    issues: [],
    fixedIn: '2.5.17',
  },
  'rerender-cancels-update': {
    summary: 'a re-render of the parent inside the wait cancels the pending update, so onChange never fires for that edit',
    issues: [],
    fixedIn: '2.5.16',
  },
  'properties-one-render-late': {
    summary: 'a change to height, colors, style or theme shows one render after the one that brought it',
    issues: [],
    fixedIn: '2.5.17',
  },
  'strict-mode-stops-updates': {
    summary: 'under StrictMode in a development build, on a root made with createRoot, no edit reaches onChange',
    issues: [218, 222],
    fixedIn: '2.5.16',
  },
  'strict-mode-leaves-interval': {
    summary: 'under StrictMode in a development build an interval is still running after the editor is unmounted',
    issues: [],
    fixedIn: '2.5.16',
  },
  'suspense-stops-updates': {
    summary:
      'on a root made with createRoot, once a sibling in the same Suspense boundary has suspended and resumed, no edit reaches onChange',
    issues: [],
    fixedIn: '2.5.16',
  },
  'server-render-leaves-interval': {
    summary: 'each render on the server leaves an interval running in the server process',
    issues: [],
    fixedIn: '2.5.16',
  },
  'hydration-style-mismatch': {
    summary: 'React 18 in a development build reports that the style of the content element differs from the server markup',
    issues: [],
    fixedIn: null,
  },
  'adjacent-text-nodes-multiply': {
    summary: 'each of several text nodes side by side is read as the whole run of them, so the text is read several times over',
    issues: [149, 157, 207],
    fixedIn: '2.5.16',
  },
  'foreign-element-unread': {
    summary: 'a span without a type makes the update throw, and the text inside any other element the editor did not create is dropped',
    issues: [],
    fixedIn: '2.5.16',
  },
  'block-loses-line-break': {
    summary: 'the lines of a div or a paragraph the editor did not create are read as one line',
    issues: [],
    fixedIn: '2.5.16',
  },
  'parse-error-throws': {
    summary: 'content that only JSON.parse refuses makes the update throw unless the engine names a position above 0 in its message',
    issues: [],
    fixedIn: '2.5.16',
  },
  'null-selection-throws': {
    summary: 'an update throws where the window has no selection to give, as Firefox has none in a frame that is not displayed',
    issues: [],
    fixedIn: '2.5.16',
  },
  'bracket-after-closed-throws': {
    summary: 'an opening bracket straight after a closing one makes the update throw, on that update and on every later one',
    issues: [117, 167],
    fixedIn: '2.5.16',
  },
  'locale-warning-printed': {
    summary: 'without the locale property every editor prints a warning that the property will be required, which no 2.x release may do',
    issues: [],
    fixedIn: '2.5.16',
  },
  'tab-rejected': {
    summary: 'a tab between tokens, as in a text indented with tabs, is read as part of a token and reported as an error',
    issues: [],
    fixedIn: '2.5.17',
  },
  'escaped-quote-ends-placeholder-string': {
    summary:
      'a double quote inside a string or a key of the placeholder ends the string where the quote is: the rest is shown as other tokens or not at all, and the first update reports an error',
    issues: [142, 137, 87, 144, 195, 212],
    fixedIn: '2.5.17',
  },
  'word-ends-quoted-key': {
    summary:
      'inside a quoted key the words true, false, null and undefined are read as values, so the key ends there: valid JSON such as { "null": 1 } or { "is true": 1 } is reported as an error',
    issues: [],
    fixedIn: '2.5.17',
  },
  'backslash-before-closing-quote': {
    summary:
      'a quote after a backslash is taken for an escaped quote even when the backslash is itself escaped, so a string that ends in a backslash, such as "c:\\\\", never ends and is reported as an error',
    issues: [188, 200],
    fixedIn: '2.5.17',
  },
  'double-quote-in-single-quoted-string': {
    summary:
      'a double quote typed inside a string in single quotes, which is how the editor displays every string, is written into the JSON unescaped: the content is reported as an error, "Unexpected \'\\\\\' token found"',
    issues: [],
    fixedIn: '2.5.17',
  },
  'exponent-rejected': {
    summary:
      'a number with an exponent, such as 4.2424e-10 or 5.123E+7, is read as a number followed by text and reported as an error, "Strings must be wrapped by quotes"; a placeholder with a number that JSON prints with an exponent becomes an error at the first update',
    issues: [141, 153],
    fixedIn: '2.5.17',
  },
  'space-before-root-array': {
    summary:
      'white space before an array at the root is taken for a token before it, so " [1]" is reported as an error, "\'[\' token can only be followed by \':, [, ,\' token(s)"; before an object it is accepted',
    issues: [],
    fixedIn: '2.5.17',
  },
  'digit-after-line-break': {
    summary:
      'a digit that follows a line break in the same text node is read as text, so a number at the start of a line is reported as an error, "Strings must be wrapped by quotes"',
    issues: [],
    fixedIn: '2.5.17',
  },
  'parse-refusal-misreported': {
    summary:
      'what only JSON.parse refuses, such as [012] or a comma after the root, is reported as "Unexpected \'\\\\\' token found" whatever was wrong; and where the engine names a position, the token is found by counting the characters of the content, so the token before the refused one is marked',
    issues: [],
    fixedIn: '2.5.17',
  },
  'paste-left-to-insert-text': {
    summary:
      "pasted text is handed to the browser's insertText command, which holds the page for seconds on a large text and changes its spaces and line endings on the way in",
    issues: [143, 152, 229],
    fixedIn: '2.5.17',
  },
  'markup-not-escaped': {
    summary:
      'text and colours are written into the markup as they are, so a tag in them becomes an element and a double quote ends an attribute',
    issues: [87, 91, 113, 156, 206],
    fixedIn: '2.5.15',
  },
  'repository-not-https': {
    summary: 'the manifest gives the repository by its SSH address, and npm compares a provenance statement with the HTTPS one',
    issues: [],
    fixedIn: '2.5.15',
  },
}
