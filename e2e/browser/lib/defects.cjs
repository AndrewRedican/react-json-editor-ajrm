/*
 * Defects of the published package that a browser test demonstrates.
 *
 * A test names one with the `defect` fixture, just before the assertion the defect breaks.
 * The test states what a user is entitled to; while the defect is present it is expected to
 * fail from that line on.
 *
 *   issues   the issue numbers that report it, when there are any
 *   fixedIn  null while no release has the fix. The commit that fixes the defect sets it to the
 *            version that will carry the fix: from then on a packed candidate must pass the
 *            test, and so must that version and every later one from the registry, while
 *            older published versions are still expected to fail it.
 */
'use strict'

module.exports = {
  'strict-mode-stops-updates': {
    summary: 'under StrictMode in a development build, on a root made with createRoot, nothing the user types reaches onChange',
    issues: [218, 222],
    fixedIn: '2.5.16',
  },
  'rerender-cancels-update': {
    summary: 'when the application renders again inside the wait, what the user typed is never reported',
    issues: [],
    fixedIn: '2.5.16',
  },
  'caret-lost-on-update': {
    summary:
      'on a root made with createRoot every update moves the caret away from where the user was typing: to the start of the content, or in WebKit to the start of the token',
    issues: [],
    fixedIn: '2.5.16',
  },
  'caret-lost-after-paste': {
    summary: 'after a paste the caret is moved away from the pasted text, on every kind of root',
    issues: [],
    fixedIn: '2.5.16',
  },
  'caret-leaves-editor': {
    summary:
      'when an update prints the text before the caret shorter than it was, as after a paste of several lines at the end of the content, the caret is put after the editor, and nothing typed or pasted arrives until a click',
    issues: [],
    fixedIn: '2.5.16',
  },
  'caret-drifts-when-reindented': {
    summary:
      'the caret is put back by a count of characters, so an update that changes the white space before it leaves it beside other text',
    issues: [88, 155],
    fixedIn: '2.5.17',
  },
  'caret-lost-when-controlled': {
    summary: 'when the application passes the reported value back as placeholder, the caret goes to the start of the content',
    issues: [88, 155],
    fixedIn: '2.5.17',
  },
  'empty-content-misreported': {
    summary:
      'after everything is deleted onChange receives undefined for every value where the browser leaves nothing behind, and a line break as the text where it leaves one',
    issues: [100],
    fixedIn: '2.5.17',
  },
  'view-only-open-to-drop': {
    summary: 'under viewOnly, text dropped into the editor is inserted: only keys and paste are refused',
    issues: [],
    fixedIn: '2.5.17',
  },
  'undo-lost-on-update': {
    summary: 'once an update has rendered the content again, undo and redo do nothing',
    issues: [233],
    fixedIn: null,
  },
  'adjacent-text-nodes-multiply': {
    summary:
      'each of several text nodes side by side is read as the whole run of them; a pasted text of several lines is such a run in every browser, so it is read several times over and what is reported is not what was pasted',
    issues: [149, 157, 207],
    fixedIn: '2.5.16',
  },
  'paste-holds-page': {
    summary:
      "a paste goes in through the browser's insertText command, whose time grows with the square of the lines pasted in Chromium and WebKit: 2,000 lines hold the page for 6 to 20 seconds",
    issues: [143, 152, 229],
    fixedIn: '2.5.17',
  },
  'pasted-spaces-become-non-breaking': {
    summary:
      'of a run of spaces in pasted text the browser makes some non-breaking spaces, which reach plainText and, in Firefox, the value of a string',
    issues: [],
    fixedIn: '2.5.17',
  },
  'carriage-returns-rejected': {
    summary: 'a carriage return that the browser leaves in pasted text is reported as a token that is not allowed',
    issues: [157, 207],
    fixedIn: '2.5.17',
  },
  'zero-width-space-rejected': {
    summary: 'a zero-width space in pasted text is not read as white space',
    issues: [],
    fixedIn: null,
  },
  'non-breaking-space-enters-value': {
    summary:
      'of two spaces in a row the browser makes one a non-breaking space, and inside a string it reaches the value as one; Tab inside a string does the same',
    issues: [],
    fixedIn: null,
  },
  'edit-without-key-unreported': {
    summary: 'an edit made without a plain key press (a cut, a drop, text from an input method) never reaches onChange',
    issues: [102],
    fixedIn: '2.5.17',
  },
  'update-breaks-composition': {
    summary:
      'an update that falls inside an input-method composition ends it, and the text being composed is entered twice or in the wrong place',
    issues: [],
    fixedIn: '2.5.17',
  },
  'global-document-in-other-window': {
    summary:
      "rendered through a portal into another window, Tab and paste insert nothing and the caret is not put back, because the page's own document and selection are used",
    issues: [159],
    fixedIn: '2.5.17',
  },
  'formatting-shortcut-erases-content': {
    summary:
      'the bold, italic and underline shortcuts wrap the selection in an element the editor does not read, and the next update drops that text',
    issues: [],
    fixedIn: '2.5.16',
  },
  'span-without-type-throws': {
    summary: 'a span the editor did not create, such as the one a drop leaves between tokens, makes every update throw',
    issues: [],
    fixedIn: '2.5.16',
  },
  'block-loses-line-break': {
    summary:
      'the lines of a div or a paragraph the editor did not create, such as the ones a drop of several lines leaves, are read as one line',
    issues: [],
    fixedIn: '2.5.16',
  },
  'parse-error-throws': {
    summary: 'content that only JSON.parse refuses, such as [,1], makes every update throw "Error parsing failed"',
    issues: [],
    fixedIn: '2.5.16',
  },
  'update-time-quadratic': {
    summary:
      'the time of an update grows with the square of the content: reading 20,000 lines takes several times as long as showing them did',
    issues: [75, 143, 146, 152, 185, 229],
    fixedIn: '2.5.16',
  },
  'hydration-style-mismatch': {
    summary: 'React 18 in a development build reports that the style of the content element differs from the server markup',
    issues: [],
    fixedIn: null,
  },
  'colours-need-inline-style': {
    summary: 'the colour of a token is a style attribute in markup, which a content policy without inline styles refuses',
    issues: [],
    fixedIn: null,
  },
  'markup-assigned-as-string': {
    summary:
      'the content is assigned as a string of markup, which a page that requires trusted types refuses, so the editor does not render',
    issues: [],
    fixedIn: null,
  },
  'markup-not-escaped': {
    summary:
      'text and colours are written into the markup as they are, so a tag in them becomes an element and a double quote ends an attribute',
    issues: [87, 91, 113, 156, 206],
    fixedIn: '2.5.15',
  },
  'labels-ignore-wrapping': {
    summary: 'a line that wraps pushes the lines after it down while their numbers stay where they were',
    issues: [8, 145, 219],
    fixedIn: null,
  },
}
