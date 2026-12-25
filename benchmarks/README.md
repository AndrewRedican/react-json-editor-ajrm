# Benchmarks

What the package does in real browsers, recorded so that a later version can be compared with
it. A baseline is taken from a packed tarball, never from `src/`, by the browser suite in
`e2e/browser/`; that folder's `README.md` says how the suite works.

## What a baseline holds

`baselines/<version>/` is one version of the package:

| File | What it is |
| --- | --- |
| `RESULTS.md` | Everything below as tables. Written from the JSON files; read this first |
| `behaviour.json` | Every test of the browser suite, and in each browser, React and way of mounting whether what it states holds or which known defect it demonstrates |
| `measurements.<browser>.json` | Time and memory at four sizes of document, what the browser leaves in the content after each kind of edit, and what the editor offers to assistive technology |

`baselines/2.5.14/` is the last version published before the restoration began, and the
reference everything later is compared with.

## Taking one

```
npm run browser -- --package 2.5.14 --record benchmarks/baselines/2.5.14
npm run browser -- --package 2.5.14 --reuse --measure --record benchmarks/baselines/2.5.14
```

The first command runs the tests, about six minutes. The second takes the measurements, about
twenty minutes for 2.5.14, nearly all of it at the largest size. For a candidate, give the path
of the tarball packed from `dist/` in place of the version.

To see what a change did, compare two folders: `git diff --no-index` on the two
`behaviour.json` files shows each test whose result moved.

## Reading the measurements

**Where they are taken.** Once in each browser, on React 18 mounted with `createRoot`, in
React's production build, headless, one measurement at a time. Nothing slows the processor
down. The machine is written into each result; a time means something only beside another
time from the same machine, so a comparison needs both baselines taken in one sitting.

**The sizes.** Documents that the editor displays in 100, 1,000, 10,000 and 50,000 lines: a
list of small records, about five tokens a line.

**Time.** Each figure is a median. The small sizes are measured five times, 10,000 lines
three times, and at 50,000 lines the update is measured once, because one update of 2.5.14
there takes minutes. A measurement that has given no result after five minutes is given up
and written down as such; for 2.5.14 that is the update at 50,000 lines in WebKit. The
samples are kept beside the medians. A key is timed with the update
switched off, so that an update which begins between two keys is not counted as the time of
a key; the update is timed from a single key.

The update is the figure that matters to a user. It runs when typing has paused for the wait
the component makes, one second by default, and for as long as it runs the page does nothing
else: no key shows, nothing scrolls.

**Memory.** Chromium only, through its debugging protocol: the script heap after a collection
and the count of DOM nodes, above the same page with no editor in it. Firefox and WebKit give
a page nothing to measure with.

**What the browser leaves in the content.** The editor is an element the browser edits, and
it reads the result back. This part records what each browser puts there for a Tab, a line
break, a paste of several lines, a drop and a formatting shortcut. The browsers differ, and
those differences are what a fix has to be tested against.

**Accessibility.** The role and name of each part, whether the keyboard reaches the editor
and can leave it, how an error is announced, and the contrast of every colour of the two
built-in themes against its background.

## Reports that the baseline does not confirm

Looked for in 2.5.14 on Chromium 161, Firefox 162 and WebKit 27.2, and not found. Each has a
test that passes; if one of them appears, that test fails.

| Report | What was found |
| --- | --- |
| A hydration warning about `autoCapitalize` (#196) | No such warning on React 16.14, 17.0, 18.3 or 19.3. React 18 in development reports a different mismatch, in `style`, which is recorded as a defect |
| A paste over a full selection fails (#5) | A paste of one line over the whole content replaces it and is reported. A paste of several lines fails whether or not anything is selected, which is recorded as a defect |
| A copy from the editor carries non-breaking spaces | The content is indented with them, but the plain text every browser puts on the clipboard has ordinary spaces |
| Line numbers lose their place in a long document (#219) | They stay beside their lines to the end of a long document as long as no line wraps. After a line that wraps they do not, which is recorded as a defect (#8, #145) |
