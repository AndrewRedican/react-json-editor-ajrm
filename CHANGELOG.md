# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/en/1.0.0/)
and this project adheres to [Semantic Versioning](http://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.5.17]
No code change is needed to upgrade.

### Fixed
- A paste no longer holds the page. 2,000 formatted lines held it for about 22 s in Chromium and 6 s in WebKit; they now take about 0.4 s. Pasted runs of spaces stay ordinary spaces, text indented with tabs is read, and Windows line endings are read in WebKit (#143, #152, #229).
- The caret stays with its text. When the application passes the reported value back as `placeholder`, at once or later, the caret no longer goes to the start of the content, and an update that changes the indentation before the caret no longer leaves it a few characters away (#88, #155).
- A double quote inside a string or a key of `placeholder` is kept. The string was cut at the quote, `'say "hi" twice'` was shown as `'say \'' twice'`, and the first update reported an error (#142, #137, #144, #195, #212, and the rest of #87). A double quote typed inside a string in single quotes is read as part of the string.
- A string that ends with a backslash, as in `"c:\\"`, is read; its closing quote was taken for an escaped one (#188, #200).
- A number with an exponent, as in `4.2424e-10` or `5.123E+7`, is read as one number (#141, #153).
- `true`, `false` and `null` inside a key in quotes, as in `{ "null": 1 }`, are part of the key.
- White space before an array at the root is accepted.
- An edit made without a key press reaches `onChange`: a cut, a drop, an undo or a redo, and text entered through an input method. Nothing was reported until the next key or until the editor lost the focus (#102). An update no longer falls inside a composition, where it doubled or misplaced the composed text.
- In a window opened by the page, with the editor rendered into it through a portal, Tab and paste insert their text and the caret keeps its place (#159).
- `reset` renders the placeholder once. After a valid edit it rendered without end, until React stopped it with "Maximum update depth exceeded" (#85).
- An editor from which everything was deleted reports an empty text, no value and no error. `onChange` and `onBlur` received undefined for every value, or a line break as the text, depending on the browser (#100).
- A custom `error` without a `line` shows its reason alone; it showed "at line {line}" after it (#187, #208).
- A property passed as `undefined` is read as if it had been left out. `colors` and `style` made the constructor throw; `onChange` and `onBlur` made the update or the blur throw; `confirmGood`, `onKeyPressUpdate` and `waitAfterKeyPress` were read as switched off or as no wait.
- A change to `height`, `width`, `colors`, `style`, `theme` or `confirmGood` shows in the render that brings it, not one render later.
- Under `viewOnly`, text dropped into the editor and a cut from the browser's menu are refused, as keys and paste are; both went through. `onChange` is no longer called for a paste that `viewOnly` refused.
- Errors that only `JSON.parse` finds name the token that is wrong: "Unexpected '012' token found" for `[012]`, where every such error read "Unexpected '\' token found", and the token before the wrong one was marked.
- A dollar sign in a token or in the reason of a custom error is shown as it was written; `$&` and the like were read as patterns.

### Not fixed yet
- In Firefox, undo does nothing once an update has printed the content again (#233), so the steps of #102 end there with nothing brought back. Before the update, and in Chromium and WebKit, an undo works and is reported like any other edit.
- Two spaces typed in a row inside a string, or Tab inside a string, put a non-breaking space into the value.
- Line numbers do not follow a line that wraps (#8, #145).

### Behaviour changes
- `onChange` is called after a cut, a drop, an undo and composed text, one `waitAfterKeyPress` later, where it was not called until the next key. With `onKeyPressUpdate={false}` nothing changes.
- The page hears one `input` event for a paste, where it heard one for each line; in WebKit it hears no `beforeinput` event for it.
- In the component's `state`, `json` and `jsObject` are cleared when a placeholder is rendered after an update; they kept the values of that update.
- Still accepted, though not JSON: strings and keys in single quotes, keys without quotes, and numbers as keys.
- The bundle is about 47.5 kB minified and 13.9 kB gzipped; 2.5.16 was 43.2 kB and 12.7 kB.
- Every change is listed in `compat/INTENTIONAL-DELTAS.md`.

### Tested with
- React 16.2, 16, 17, 18 and 19, in development and production builds; Chromium, Firefox and WebKit.

### Thanks
- To those whose reports led to these fixes: @WillFr (#85), @sunpar (#87), @pascal-codetaal (#88), @minbelapps (#100, #102), @caopengau (#137), @mason-cognitiv (#141), @ksinas (#142), @CMonjo (#143), @kopax (#144), @faizan-tariq (#152), @wwitekk (#153), @cha0s (#155), @mpeula (#159, who also found the cause), @brunogenaro (#187), @merlich9 (#188), @zakariametal (#195), @wu-ctrl (#200), @IdoWeitzman (#208), @FDUS105301 (#212) and @MrArun005 (#229).

## [2.5.16]
No code change is needed to upgrade. What changes for you, by the version you come from, is in [UPGRADING.md](https://github.com/AndrewRedican/react-json-editor-ajrm/blob/main/UPGRADING.md).

### Fixed
- React 18 and 19: under `StrictMode` in a development build, or beside a component that suspends, on a root made with `createRoot`, no edit reached `onChange` and no error was shown. Edits are reported again (#218, #222). A render on a server no longer leaves a timer running in the server process.
- An edit is no longer lost when the application renders again within the wait after a key press.
- Pasted text of several lines is read once. It was read once for every line of it, so valid content was reported as an error, "Non-alphanumeric token '' is not allowed outside string notation", or made the editor throw (#149, #157, #207).
- An opening bracket straight after a closing one, as in `{a: 1}{`, is reported as an error. It made the editor throw "Cannot read property 'string' of undefined", then and on every later update (#117, #167).
- A text that only `JSON.parse` refuses, such as `[,1]`, is reported as an error. It made the editor throw "Error parsing failed", then and on every later update.
- The caret stays where the user was typing when the editor renders its content again, on a root made with `createRoot`, and after a paste on every root. It jumped to the start of the content.
- The caret stays inside the editor when an update prints the content shorter than it was typed or pasted. It was put after the editor, and nothing typed or pasted arrived until a click.
- Text inside an element the editor did not create is read: what a browser leaves where text is dropped into the editor, and what the bold, italic and underline shortcuts wrap a selection in. Such text disappeared at the next update, or made every update throw. Dropped lines stay separate lines.
- No console warning is printed when `locale` is omitted. English is the default and stays the default.
- Every file that `es/index.js` loads is an ES module, so Rollup without its CommonJS plugin and Node's own `import` can load it.
- Reading the content no longer takes time that grows with the square of its size. On one machine an update of 10,000 lines held the page for 3.7 s in Chromium, 1.5 s in Firefox and 2.7 s in WebKit; it now takes about 0.2 s in each. A paste of 700 formatted lines in Chromium took about 30 s and then failed; it takes about 2.5 s.

### Not fixed yet
- A paste of several thousand lines still holds the page in Chromium and WebKit, for about 20 s at 2,000 lines in Chromium: the time goes into the browser's own insertion of the text (#143, #152, #229).
- When the application passes the reported value back as `placeholder`, the caret still goes to the start of the content (#88, #155), and an update that changes the indentation before the caret can leave it a few characters away.
- 2.5.15 lists #87 as fixed. Its `<` and `>` are, but its example also has a double quote inside a string, which the editor still cuts the string at (#142).
- In WebKit, the engine of Safari, pasted text with Windows line endings is still reported as an error.

### Behaviour changes
- The timer that reports edits starts when the editor is mounted and stops when it is unmounted; it started when the component was constructed and never stopped.
- The component no longer calls the functions of `mitsuketa`, so replacing one on that object no longer changes what the editor does. Every import path resolves as before and returns what it returned.
- Relative imports inside the package name their file, as in `require("./themes.js")`.
- The bundle is smaller: about 43 kB minified and 12.7 kB gzipped, from 49.7 kB and 14.3 kB.
- Every change is listed in `compat/INTENTIONAL-DELTAS.md`.

### Tested with
- React 16.2, 16, 17, 18 and 19, in development and production builds; Chromium, Firefox and WebKit.

### Thanks
- To those whose reports led to these fixes: @RonWang21 (#117), @wwitekk (#149), @eemorozov (#157), @GregLafranceBG (#167), @nahidshahin (#207), @raymondKelly (#218) and @hodasalah (#222).

## [2.5.15] - 2026-12-29
No code change is needed to upgrade.

### Security
- Text and colours are escaped where the editor writes its content into the page. Before, markup inside a key, a string, pasted text or a colour was parsed by the browser, so content written by someone else could add elements and scripts to the page that showed it. Every earlier version is affected: see the advisory GHSA-8598-mrcr-8q95. Thanks to @sunpar (#87), @jurmann (#91), @vernak2539 (#113), @eemorozov (#156) and @jluxenberg (#206), whose reports led to it; @eemorozov also proposed escaping the content (#158).

### Fixed
- Tags and entities inside strings are displayed and reported as they were written: `'<b>bold</b>'` no longer becomes an element, and `'&amp;'` no longer comes back as `'&'` (#87, #91, #113, #156, #206).

### Changed
- The README says what the component is and does. The notice of 2023 that announced the deprecation of the package is withdrawn: the package is maintained again.
- The manifest gives the repository by its HTTPS address, which npm needs to link a release to the commit it was built from.

### Behaviour changes
- `markupText` and the HTML of the content hold `&lt;`, `&gt;` and `&amp;` for `<`, `>` and `&`, and `&quot;` for a double quote inside the `value` attribute of a token, which every key or string typed in double quotes has. A token with `<` or `>` in it is no longer wrapped in an `xmp` element. A test that compares `markupText` or a snapshot of such content needs its expectation renewed. `plainText`, `json`, `jsObject`, `lines` and `error` are unchanged. Every change is listed in `compat/INTENTIONAL-DELTAS.md`.

## [2.5.14] - 2023-01-29
### Changed
- The README announced that the package would be deprecated. The code is that of 2.5.13.

## [2.5.13] - 2020-10-15
### Fix
- Re-published project to fix import issue introduced on version `2.5.10`. @andrewredican

## [2.5.12] - 2020-10-15 - DO NOT USE

## [2.5.11] - 2020-10-12
### Added
- onBlur property. @tonynguyenit18.

## [2.5.10] - 2020-08-25
### Added
- Custom errors can now be displayed on editor from props. @rm-hull.

### Changed
- Newline is now accepted in strings @terencehuynh.

## [2.5.9] - 2018-12-08
### Added
- EsLint added to project @JustFly1984.

## [2.5.8] - 2018-10-13
### Added
- Japanese translation for warnings @Adityaperiwal.
- Tamil translation for warnings @vasind.

## [2.5.7] - 2018-10-10
### Added
- Hindi translation for warnings @shehbazjafri.

### Changed
- `id` property is no longer mandatory @PatrickSachs.
- Project is now server-side rendering/testing friendly @PatrickSachs.

## [2.5.6] - 2018-10-07
### Added
- Reset option @AndrewRedican.
- Russian translation for warnings @askesis.
- French translation for warnings @cbonaudo.
- Bahasa Indonesia translation for warnings @radityasurya.

### Fixed
- Issue where component did not compare new and previous `placeholder` object correctly. 

## [2.5.5] - 2018-09-19
### Added
- Simplified Chinese translation for warnings @ADirtyCat.
- Missing Portuguese terms translation for warnings @AllanKDeveloper.
- Specfic backslash-related incorrect syntax warning @AndrewRedican.

## [2.5.4] - 2018-09-06
### Added
- Additional terms for locale support, and spanish translation @AndrewRedican.
- Portuguese translation for warnings @AllanKDeveloper.
- IE 11 Support @PatrickSachs @AndrewRedican.

### Fixed
- Pressing the "Tab" key in the editor no longer switches focus @PatrickSachs @ankitr.
- Text can now be copied in `viewOnly` mode @rickbrunstedt.
- Correct line is now provided for incomplete property/value assignment warning @AndrewRedican.

## [2.5.3] - 2018-08-13
### Added
- `@babel/runtime` as dependency @PatrickSachs.

## [2.5.2] - 2018-08-04
### Changed
- Switched build system from webpack to babel @PatrickSachs.
- Overhauled test structure & system @AndrewRedican.
- `locale` import statement made shorter @PatrickSachs.

### Added
- New build output: `/build/es` using the latest ES features @PatrickSachs.
- New syntax logic tests @AndrewRedican.
- New locale tests @PatrickSachs.

## [2.5.1] - 2018-07-27
### Changed
- Documentation and example/src/index.js with correct locale import statement @AndrewRedican.

## [2.5.0] - 2018-07-26
### Added
- CHANGELOG.md @AndrewRedican.
- Locale Support System @PatrickSachs.
- German translation for warnings @PatrickSachs.
- Spanish translation for warnings @AndrewRedican.
- Contributors list @AndrewRedican.

### Changed
- Some original warning texts in English @PatrickSachs.

### Fixed
- React depency module casing warning due to webpack's bundle configuation of external peer dependencies @AndrewRedican.

## [2.4.9] - 2018-07-24
### Added
- `modifyErrorText` property to customize warnings @AndrewRedican.

### Fixed
- Shorthand properties `width` and `height` not properly working with percentages @AndrewRedican.

...

## [2.3.3] - 2018-05-25
### Added
- Re-render on KeyPress feature @AndrewRedican.

## [2.2.2] - 2018-05-14
### Added
- Added more customization options @AndrewRedican.

## [2.0.3] - 2018-05-09
### Added
- New logic for syntax recognition and rendering by @AndrewRedican.