# Intentional changes of behaviour

Every place where a release answers an input differently from 2.5.14, the last version published
before the restoration. Written from `intentional-deltas.json` by `npm run differential -- --render`; do
not edit it. A difference that is not here is a regression, and the differential test fails on it.

## 2.5.15

| Change | Input | Before | After | Why | Issues | Test |
| --- | --- | --- | --- | --- | --- | --- |
| `markup-shown-as-text` | a placeholder, or a text typed or pasted, in which a key, a string or any other token holds &lt;, > or &amp;, such as { a: '&lt;b>bold&lt;/b>' } or { a: '&amp;amp;' } | a token with &lt; or > in it is wrapped in an xmp element and written as it is, so a closing tag in it ends the wrapper and what follows becomes elements of the page; an entity is decoded, so '&amp;amp;' is displayed as '&amp;' and reported as '&amp;' from the next update on | the three characters are written as &amp;lt;, &amp;gt; and &amp;amp; in the text of the token and in its attributes, and there is no wrapper: the content element holds token spans and line breaks only, and the token is displayed and reported as it was written | content must not become elements of the page that shows it, and must be reported as it was written | #87, #91, #113, #156, #206 | `e2e/contract/tests/dom.test.cjs` |
| `double-quote-kept-inside-attribute` | a text typed or pasted in which a key or a string is written with double quotes, such as { "a": "b c" }; and a colour with a double quote in it | the span of the token is written as value=""b c"": the attribute ends at the first double quote, so value is empty and the words of the string become attributes of the span; markupText holds the same text | a double quote inside an attribute is written as &amp;quot;, so value holds the text of the token and the span has no attribute but type, value, depth and style; what is displayed, plainText, json, jsObject, lines and error are unchanged | a text must not be able to end the attribute it is written into: a string with a space in it gave the span attributes of its own | none | `e2e/contract/tests/dom.test.cjs` |
