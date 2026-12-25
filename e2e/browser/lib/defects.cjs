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

module.exports = {}
