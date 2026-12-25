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
  'non-breaking-space-enters-value': {
    summary: 'of two spaces in a row the browser makes one a non-breaking space, and inside a string it reaches the value as one; Tab inside a string does the same',
    issues: [],
    fixedIn: null,
  },
  'edit-without-key-unreported': {
    summary: 'an edit made without a plain key press (a cut, a drop, text from an input method) never reaches onChange',
    issues: [102],
    fixedIn: null,
  },
  'update-breaks-composition': {
    summary: 'an update that falls inside an input-method composition ends it, and the text being composed is entered twice or in the wrong place',
    issues: [],
    fixedIn: null,
  },
}
