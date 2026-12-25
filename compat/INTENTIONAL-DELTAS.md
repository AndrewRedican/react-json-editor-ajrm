# Intentional changes of behaviour

Every place where a release answers an input differently from 2.5.14, the last version published
before the restoration. Written from `intentional-deltas.json` by `npm run differential -- --render`; do
not edit it. A difference that is not here is a regression, and the differential test fails on it.

## 2.5.16

| Change | Input | Before | After | Why | Issues | Test |
| --- | --- | --- | --- | --- | --- | --- |
| `bracket-after-closed-reported` | a text in which an opening bracket comes straight after a closing one, such as {a: 1}{ or [][] | the update throws "Cannot read properties of undefined (reading 'string')", then and on every later update, and nothing is reported | the error "'}' token cannot be followed by '{' token(s)" is reported at the second bracket, with the closing bracket that precedes it named | the message was built by using a boolean as the position of the preceding token | #117, #167 | `e2e/contract/tests/content.test.cjs`<br>`contract:bracket-after-closed-throws` |
| `updates-survive-remount` | an editor under StrictMode in a development build, or beside a component that suspends, on a root made with createRoot; and an editor rendered on a server | the interval that reports edits is started when the component is constructed and never started again, so once React has unmounted and mounted the editor again no edit reaches onChange; a component that is constructed and never mounted, as on a server, leaves its interval running | the interval is started when the editor is mounted and stopped when it is unmounted, each time, so edits are reported after a remount and nothing is left running | React 18 and later unmount and mount a component again under StrictMode and after a Suspense boundary has suspended, and construct components they never mount | #218, #222 | `e2e/contract/tests/environments.test.cjs`<br>`contract:strict-mode-stops-updates`<br>`contract:strict-mode-leaves-interval`<br>`contract:suspense-stops-updates`<br>`contract:server-render-leaves-interval`<br>`browser:strict-mode-stops-updates` |
