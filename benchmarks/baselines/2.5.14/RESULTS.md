# Browser results: react-json-editor-ajrm 2.5.14

Written by `e2e/browser/run.cjs --record` from the JSON files beside it. Do not edit it; run it again.

|  |  |
| --- | --- |
| Package | 2.5.14, as published on npm; a bundler takes `es/index.js` |
| Browsers | Chromium 161.0.8219.4, Firefox 162.0.1, WebKit 27.2 |
| React | 16.14.0, 17.0.2, 18.3.1, 19.3.1 |

## What holds and what does not

One row for each test of `e2e/browser/tests/`. A test states what a user is entitled to. `holds` means the
package delivers it; `defect:` names the entry of `e2e/browser/lib/defects.cjs` that the test demonstrates.
Each browser was run with every React and each way of mounting; where those agree the result is given once.

### Caret

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| the caret stays where the user typed after an update | defect: caret-lost-on-update on React 18 with createRoot, React 19; holds elsewhere | defect: caret-lost-on-update on React 18 with createRoot, React 19; holds elsewhere | defect: caret-lost-on-update on React 18 with createRoot, React 19; holds elsewhere |
| the next key after an update lands where the last one did | defect: caret-lost-on-update on React 18 with createRoot, React 19; holds elsewhere | defect: caret-lost-on-update on React 18 with createRoot, React 19; holds elsewhere | defect: caret-lost-on-update on React 18 with createRoot, React 19; holds elsewhere |
| the caret stays with its text when an update removes white space before it | defect: caret-lost-on-update on React 18 with createRoot, React 19; defect: caret-drifts-when-reindented elsewhere | defect: caret-lost-on-update on React 18 with createRoot, React 19; defect: caret-drifts-when-reindented elsewhere | holds on React 18 with createRoot, React 19; defect: caret-drifts-when-reindented elsewhere |
| the caret stays with its text when an update indents a new line | defect: caret-lost-on-update on React 18 with createRoot, React 19; defect: caret-drifts-when-reindented elsewhere | defect: caret-lost-on-update on React 18 with createRoot, React 19; defect: caret-drifts-when-reindented elsewhere | defect: caret-lost-on-update on React 18 with createRoot, React 19; defect: caret-drifts-when-reindented elsewhere |
| the caret stays after a paste inside a value | defect: caret-lost-after-paste | defect: caret-lost-after-paste | defect: caret-lost-after-paste |
| the caret stays when the application hands the reported value back as placeholder | defect: caret-lost-when-controlled | defect: caret-lost-when-controlled | defect: caret-lost-when-controlled |

### Foreign

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| the bold shortcut over a selection does not lose the content | defect: formatting-shortcut-erases-content | holds | defect: formatting-shortcut-erases-content |
| the italic shortcut over a selection does not lose the content | defect: formatting-shortcut-erases-content | holds | defect: formatting-shortcut-erases-content |
| the underline shortcut over a selection does not lose the content | defect: formatting-shortcut-erases-content | holds | defect: formatting-shortcut-erases-content |
| text dropped between two tokens is read as text | defect: span-without-type-throws | holds | defect: span-without-type-throws |
| text dropped inside a value reaches onChange | defect: edit-without-key-unreported | defect: edit-without-key-unreported | defect: edit-without-key-unreported |

### Hydration

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| the markup of the server is hydrated without a warning | defect: hydration-style-mismatch on React 18 with render, React 18 with createRoot; holds elsewhere | defect: hydration-style-mismatch on React 18 with render, React 18 with createRoot; holds elsewhere | defect: hydration-style-mismatch on React 18 with render, React 18 with createRoot; holds elsewhere |
| after hydration the content is shown and an edit reaches onChange | holds | holds | holds |

### Layout

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| each line has its number beside it | holds | holds | holds |
| the numbers stay beside their lines after a line that wraps | defect: labels-ignore-wrapping | defect: labels-ignore-wrapping | defect: labels-ignore-wrapping |
| the numbers scroll with the content to its end | holds | holds | holds |
| the numbers scroll to the end of a content whose lines wrap | defect: labels-ignore-wrapping | defect: labels-ignore-wrapping | defect: labels-ignore-wrapping |

### Paste

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| one line pasted into an empty editor is parsed | holds | holds | holds |
| several lines pasted into an empty editor are parsed | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply |
| several lines with Windows line endings are parsed | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply, carriage-returns-rejected |
| after a paste of several lines the editor still follows the typing | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply |
| one line pasted over the whole content replaces it | holds | holds | holds |
| several lines pasted over the whole content replace it | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply |
| text pasted inside a value is inserted there | holds | holds | holds |
| a non-breaking space in pasted text is read as white space | holds | holds | holds |
| a zero-width space in pasted text is read as white space | defect: zero-width-space-rejected | defect: zero-width-space-rejected | defect: zero-width-space-rejected |
| what is copied from the editor is its text with ordinary spaces | holds | holds | holds |
| what is cut from the editor can be pasted back | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply | defect: adjacent-text-nodes-multiply |

### Policy

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| where inline styles are refused the editor still follows the typing | holds | holds | holds |
| where inline styles are refused the tokens keep their colours | defect: colours-need-inline-style | defect: colours-need-inline-style | defect: colours-need-inline-style |
| on a page that requires trusted types the editor renders its content | defect: markup-assigned-as-string | defect: markup-assigned-as-string | defect: markup-assigned-as-string |

### Portal

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| typing in the other window reaches onChange | holds | holds | holds |
| Tab inserts two spaces in the other window | defect: global-document-in-other-window | defect: global-document-in-other-window | defect: global-document-in-other-window |
| a paste lands in the editor of the other window | defect: global-document-in-other-window | defect: global-document-in-other-window | defect: global-document-in-other-window |
| the caret stays where the user typed in the other window | defect: caret-lost-on-update, global-document-in-other-window on React 18 with createRoot, React 19; defect: global-document-in-other-window elsewhere | defect: caret-lost-on-update, global-document-in-other-window on React 18 with createRoot, React 19; defect: global-document-in-other-window elsewhere | defect: caret-lost-on-update, global-document-in-other-window on React 18 with createRoot, React 19; defect: global-document-in-other-window elsewhere |

### Typing

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| a typed character reaches onChange in the value | holds | holds | holds |
| Backspace and Delete remove a character each | holds | holds | holds |
| Tab inserts two spaces and keeps the focus | holds | holds | holds |
| spaces typed one after another inside a string reach the value as spaces | defect: non-breaking-space-enters-value | defect: non-breaking-space-enters-value | defect: non-breaking-space-enters-value |
| Enter starts a line, and what is typed on it is kept | holds | holds | holds |
| a syntax error is reported with its line | holds | holds | holds |
| typing into an empty editor is read as the user wrote it | holds | holds | holds |
| under viewOnly neither keys nor a cut nor a paste change the content | holds | holds | holds |
| under viewOnly the content can still be selected and copied | holds | holds | holds |
| a cut reaches onChange | defect: edit-without-key-unreported | defect: edit-without-key-unreported | defect: edit-without-key-unreported |
| with an input method: composed text reaches onChange | defect: edit-without-key-unreported | skipped: a composition can be driven in Chromium only | skipped: a composition can be driven in Chromium only |
| with an input method: an update that falls inside a composition leaves it whole | defect: update-breaks-composition | skipped: a composition can be driven in Chromium only | skipped: a composition can be driven in Chromium only |

### Undo

| Test | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| undo before the update takes back the last key | holds | holds | holds |
| redo before the update puts the key back | holds | holds | holds |
| undo after an update takes back the last edit | defect: undo-lost-on-update | defect: undo-lost-on-update | defect: undo-lost-on-update |

## The defects demonstrated

| Defect | What happens | Issues | Seen in |
| --- | --- | --- | --- |
| `adjacent-text-nodes-multiply` | each of several text nodes side by side is read as the whole run of them; a pasted text of several lines is such a run in every browser, and the update then throws, at once and on every later attempt | #117, #167 | Chromium, Firefox, WebKit |
| `caret-drifts-when-reindented` | the caret is put back by a count of characters, so an update that changes the white space before it leaves it beside other text | #88, #155 | Chromium, Firefox, WebKit |
| `caret-lost-after-paste` | after a paste the caret is moved away from the pasted text, on every kind of root |  | Chromium, Firefox, WebKit |
| `caret-lost-on-update` | on a root made with createRoot every update moves the caret away from where the user was typing: to the start of the content, or in WebKit to the start of the token | #88, #155 | Chromium, Firefox, WebKit |
| `caret-lost-when-controlled` | when the application passes the reported value back as placeholder, the caret goes to the start of the content | #88, #155 | Chromium, Firefox, WebKit |
| `carriage-returns-rejected` | a carriage return that the browser leaves in pasted text is reported as a token that is not allowed | #157, #207 | WebKit |
| `colours-need-inline-style` | the colour of a token is a style attribute in markup, which a content policy without inline styles refuses |  | Chromium, Firefox, WebKit |
| `edit-without-key-unreported` | an edit made without a plain key press (a cut, a drop, text from an input method) never reaches onChange | #102 | Chromium, Firefox, WebKit |
| `formatting-shortcut-erases-content` | the bold, italic and underline shortcuts wrap the selection in an element the editor does not read, and the next update drops that text |  | Chromium, WebKit |
| `global-document-in-other-window` | rendered through a portal into another window, Tab and paste insert nothing and the caret is not put back, because the page's own document and selection are used | #159 | Chromium, Firefox, WebKit |
| `hydration-style-mismatch` | React 18 in a development build reports that the style of the content element differs from the server markup |  | Chromium, Firefox, WebKit |
| `labels-ignore-wrapping` | a line that wraps pushes the lines after it down while their numbers stay where they were | #8, #145 | Chromium, Firefox, WebKit |
| `markup-assigned-as-string` | the content is assigned as a string of markup, which a page that requires trusted types refuses, so the editor does not render |  | Chromium, Firefox, WebKit |
| `non-breaking-space-enters-value` | of two spaces in a row the browser makes one a non-breaking space, and inside a string it reaches the value as one; Tab inside a string does the same |  | Chromium, Firefox, WebKit |
| `span-without-type-throws` | a span the editor did not create, such as the one a drop leaves between tokens, makes every update throw |  | Chromium, WebKit |
| `undo-lost-on-update` | once an update has rendered the content again, undo and redo do nothing | #233 | Chromium, Firefox, WebKit |
| `update-breaks-composition` | an update that falls inside an input-method composition ends it, and the text being composed is entered twice or in the wrong place |  | Chromium |
| `zero-width-space-rejected` | a zero-width space in pasted text is not read as white space |  | Chromium, Firefox, WebKit |

## Measurements

Taken by `e2e/browser/measure/`, once in each browser, on React 18.3.1 mounted with
`createRoot`, in React's production build.

### Time

Medians, in milliseconds, with nothing slowing the processor down. **Content appears**: from the call that
mounts the editor to the frame that shows the content. **A key shows**: from a key going down to the frame
that shows its character. **`onChange` after a key**: from one key going down to the call of `onChange`; one
second of it is the wait the component makes by default. **Update holds the page**: how long the update that
follows the wait runs without a break; no key shows and nothing else runs meanwhile. **Update shown**: from
the start of the update to the frame that shows what it rendered. A measurement that gave no result in the
time allowed was given up, and says so.

**Chromium**

| Lines | Nodes in the content | Content appears | A key shows | `onChange` after a key | Update holds the page | Update shown |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 531 | 13.7 | 6.2 | 1,062.1 | 3.3 | 7.4 |
| 1,000 | 5,391 | 39.3 | 16.8 | 1,055 | 24.4 | 38.9 |
| 10,000 | 53,991 | 431.8 | 128.3 | 4,659.6 | 3,658.1 | 3,973.5 |
| 50,000 | 269,991 | 4,973.1 | 723.8 | 116,208.9 | 114,586.7 | 117,078.1 |

**Firefox**

| Lines | Nodes in the content | Content appears | A key shows | `onChange` after a key | Update holds the page | Update shown |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 531 | 14 | 2 | 1,056 | 6 | 15 |
| 1,000 | 5,391 | 54 | 5 | 1,112 | 66 | 115 |
| 10,000 | 53,991 | 776 | 21 | 2,551 | 1,546 | 2,023 |
| 50,000 | 269,991 | 12,383 | 133 | 185,674 | 184,152 | 187,085 |

**WebKit**

| Lines | Nodes in the content | Content appears | A key shows | `onChange` after a key | Update holds the page | Update shown |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 531 | 16 | 15 | 1,073 | 5 | 25 |
| 1,000 | 5,391 | 76 | 41 | 1,142 | 80 | 194 |
| 10,000 | 53,991 | 921 | 328 | 3,714 | 2,689 | 9,442 |
| 50,000 | 269,991 | 10,363 | 1,763 | none in 300 s | none in 300 s | none in 300 s |

Machine: AMD EPYC 7763 64-Core Processor, 4 cores, 16 GB, Linux 6.8.0-1073-azure; each browser headless. The largest size was
mounted 3 times and updated once; the samples are in the JSON files.

### Memory

The script heap after a collection and the nodes of the document, above the same page with no editor in it.
Chromium reports them through its debugging protocol; Firefox and WebKit give a page nothing to measure with.

**Chromium**

| Lines | Characters of text | Characters of markup | Heap when mounted, MB | DOM nodes | Heap after one update, MB | DOM nodes |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 1,144 | 23,205 | 0.8 | 2,263 | 1.5 | 2,269 |
| 1,000 | 12,142 | 237,261 | 3.6 | 22,423 | 5.4 | 22,429 |
| 10,000 | 125,740 | 2,385,057 | 22.6 | 224,023 | 33.4 | 224,029 |
| 50,000 | 637,740 | 11,945,057 | 140.7 | 1,120,023 | 159.3 | 1,120,029 |

### What the browser leaves in the content

The editor reads the content back from the nodes the browser leaves, so these are what a fix for typing,
paste or a drop is written against. `[nbsp]` is a non-breaking space, `[lf]` a line feed, `[cr]` a carriage
return; `span.key` is a token the editor rendered, `#text` a text node of the browser's own.

|  | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| The Tab key inside a string leaves | `'valu[nbsp] ` | `'valu[nbsp] ` | `'valu [nbsp]` |
| Two spaces typed inside a string leave | `'valua[nbsp] b` | `'valua[nbsp] b` | `'valua [nbsp]b` |
| The Enter key at the end of a line, then `x`, leaves | `span.string "'value'"`<br>`span.symbol ",[lf]"`<br>`#text "x"` | `span.string "'value'"`<br>`span.symbol ",[lf]x"`<br>`br` | `span.string "'value'"`<br>`span.symbol ",[lf]"`<br>`#text "x"` |
| Three lines put in with `insertText` become | `#text "{"`<br>`#text "[lf]"`<br>`#text ""a": 1"`<br>`#text "[lf]"`<br>`#text "}"` | `#text "{"`<br>`#text "[lf]"`<br>`#text ""a": 1"`<br>`#text "[lf]"`<br>`#text "}"` | `#text "{"`<br>`#text "[lf]"`<br>`#text ""a": 1"`<br>`#text "[lf]"`<br>`#text "}"` |
| The same with Windows line endings | `#text "{"`<br>`#text "[lf]"`<br>`#text ""a": 1"`<br>`#text "[lf]"`<br>`#text "}"` | `#text "{[nbsp]"`<br>`#text "[lf]"`<br>`#text ""a": 1[nbsp]"`<br>`#text "[lf]"`<br>`#text "}"` | `#text "{[cr]"`<br>`#text "[lf]"`<br>`#text ""a": 1[cr]"`<br>`#text "[lf]"`<br>`#text "}"` |
| A copy of the content puts on the clipboard | `text/html, text/plain` | `text/html, text/plain` | `text/html, text/plain` |
| The plain text of that copy | `{[lf]  name: 'value',[lf]  count: 12[lf]}` | `{[lf]  name: 'value',[lf]  count: 12[lf]}` | `{[lf]  name: 'value',[lf]  count: 12[lf]}` |
| The content itself is indented with non-breaking spaces | yes | yes | yes |
| After the shortcut for bold, the content is made of | `b` | `span`<br>`br`<br>`#text`<br>`span`<br>`span`<br>`#text`<br>`span`<br>`span`<br>`br`<br>`#text`<br>`span`<br>`span`<br>`#text`<br>`span`<br>`br`<br>`span` | `b` |
| Text dropped at the end of a line arrives as | `span with style` | `#text` | `span with style` |
| After an update the caret is | `after ""` | `after ""` | `after "{[nbsp][nbsp]name:[nbsp]"` |

### Accessibility

**What is offered to assistive technology**

|  | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| The element that is edited | `span, contenteditable` | `span, contenteditable` | `span, contenteditable` |
| Its `role` attribute | none | none | none |
| Its `aria-label` or `aria-labelledby` | none | none | none |
| Its `aria-multiline` | none | none | none |
| Roles and names of the whole component | `- img`<br>`- img`<br>`- text: "1 2 3 4 5 { key: 'string', number: 1, primitive: true }"` | `- img`<br>`- img`<br>`- text: "1 2 3 4 5 { key: 'string', number: 1, primitive: true }"` | `- img`<br>`- img`<br>`- text: "1 2 3 4 5 { key: 'string', number: 1, primitive: true }"` |
| Status icons, and how many have a name | `2, 0 named` | `2, 0 named` | `2, 0 named` |
| The element of the error message | `p` | `p` | `p` |
| Its `role` or `aria-live` | none | none | none |
| `aria-invalid` on the content when there is an error | none | none | none |
| `aria-describedby` from the content to the message | none | none | none |

Chromium's own accessibility tree gives the edited element the role `generic`, the name none,
editable `richtext` and multiline `not set`.

**The keyboard**

|  | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| Tab from the control before it reaches the editor | yes | yes | yes |
| Tab then leaves it | no | no | no |
| Shift+Tab leaves it | no | no | no |
| Escape, then Tab, leaves it | no | no | no |

**Contrast**

The ratio of each colour of text to what is behind it, as WCAG 2 computes it. Level AA asks for 4.5 for text
of this size.

Theme `dark_vscode_tribute`, the same in Chromium, Firefox, WebKit:

| Text | Colour | Behind it | Ratio | Meets AA |
| --- | --- | --- | --- | --- |
| symbol | `rgb(212, 212, 212)` | `rgb(30, 30, 30)` | 11.2 | yes |
| key | `rgb(156, 220, 254)` | `rgb(30, 30, 30)` | 11.2 | yes |
| colon | `rgb(73, 184, 247)` | `rgb(30, 30, 30)` | 7.5 | yes |
| string | `rgb(206, 132, 83)` | `rgb(30, 30, 30)` | 5.6 | yes |
| number | `rgb(181, 206, 159)` | `rgb(30, 30, 30)` | 9.8 | yes |
| primitive | `rgb(99, 146, 198)` | `rgb(30, 30, 30)` | 5.1 | yes |
| line number | `rgb(212, 212, 212)` | `rgb(30, 30, 30)` | 11.2 | yes |
| line number of the error | `rgb(255, 0, 0)` | `rgb(30, 30, 30)` | 4.2 | no |
| error message | `rgb(255, 0, 0)` | `rgb(30, 30, 30)` | 4.2 | no |

Theme `light_mitsuketa_tribute`, the same in Chromium, Firefox, WebKit:

| Text | Colour | Behind it | Ratio | Meets AA |
| --- | --- | --- | --- | --- |
| symbol | `rgb(212, 212, 212)` | `rgb(252, 253, 253)` | 1.5 | no |
| key | `rgb(89, 165, 216)` | `rgb(252, 253, 253)` | 2.6 | no |
| colon | `rgb(73, 184, 247)` | `rgb(252, 253, 253)` | 2.2 | no |
| string | `rgb(250, 121, 33)` | `rgb(252, 253, 253)` | 2.6 | no |
| number | `rgb(112, 206, 53)` | `rgb(252, 253, 253)` | 1.9 | no |
| primitive | `rgb(56, 111, 164)` | `rgb(252, 253, 253)` | 5.2 | yes |
| line number | `rgb(212, 212, 212)` | `rgb(252, 253, 253)` | 1.5 | no |
| line number of the error | `rgb(255, 0, 0)` | `rgb(252, 253, 253)` | 3.9 | no |
| error message | `rgb(255, 0, 0)` | `rgb(254, 236, 235)` | 3.5 | no |
