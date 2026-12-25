# Intentional changes of behaviour

Every place where a release answers an input differently from 2.5.14, the last version published
before the restoration. Written from `intentional-deltas.json` by `npm run differential -- --render`; do
not edit it. A difference that is not here is a regression, and the differential test fails on it.

## 2.5.16

| Change | Input | Before | After | Why | Issues | Test |
| --- | --- | --- | --- | --- | --- | --- |
| `bracket-after-closed-reported` | a text in which an opening bracket comes straight after a closing one, such as {a: 1}{ or [][] | the update throws "Cannot read properties of undefined (reading 'string')", then and on every later update, and nothing is reported | the error "'}' token cannot be followed by '{' token(s)" is reported at the second bracket, with the closing bracket that precedes it named | the message was built by using a boolean as the position of the preceding token | #117, #167 | `e2e/contract/tests/content.test.cjs`<br>`contract:bracket-after-closed-throws` |
