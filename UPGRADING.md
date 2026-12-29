# Upgrading

Within 2.x no release asks you to change your code. This page says what you will see change
when you move from an older version to the current one, version by version.

It is measured, not remembered: every version from 2.5.3 on was run over the same 1,364
inputs, the [corpus](compat/corpus/README.md), and what it rendered and reported was compared
with 2.5.14. Changes made after 2.5.14 are listed, each with its reason, in
[compat/INTENTIONAL-DELTAS.md](compat/INTENTIONAL-DELTAS.md).

## Every version before 2.5.15

Upgrade. Every version before 2.5.15 wrote the content into the page without escaping it, so
markup inside a key, a string, pasted text or a colour became part of the page that showed
it: a cross-site scripting vulnerability, described in the advisory
[GHSA-8598-mrcr-8q95](https://github.com/AndrewRedican/react-json-editor-ajrm/security/advisories/GHSA-8598-mrcr-8q95).
No code change is needed. What you will see change:

- `markupText` and the HTML of the content hold `&lt;`, `&gt;` and `&amp;` for `<`, `>` and
  `&`, and `&quot;` for a double quote inside the `value` attribute of a token, which every
  key or string typed in double quotes has. A token with `<` or `>` in it is no longer
  wrapped in an `xmp` element. A test that compares `markupText` or a snapshot of such
  content needs its expectation renewed.
- Tags and entities inside strings are shown and reported as they were written: `'&amp;'` no
  longer comes back as `'&'`.

`plainText`, `json`, `jsObject`, `lines` and `error` are unchanged for all other content.

## Find your version

The rows below say what else changes, by the version you come from.

| You are on             | What changes when you upgrade                                                                                       | Code to change                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 2.5.10, 2.5.13, 2.5.14 | Nothing up to 2.5.14: these versions answer every input alike                                                       | None                                   |
| 2.5.11, 2.5.12         | They were published without their entry file and cannot be imported; any later version can                          | None                                   |
| 2.5.7, 2.5.8, 2.5.9    | [Strings with a quote, a backslash, a line break or a tab](#strings-with-a-quote-a-backslash-a-line-break-or-a-tab) | None                                   |
| 2.5.3 to 2.5.6         | The above, and [the tokens lose their `id`](#the-tokens-lose-their-id)                                              | None, unless you select tokens by `id` |
| 2.5.2                  | It does not load on a new install; any later version does                                                           | None                                   |
| 2.5.1 and earlier      | The above, [the import path of a locale](#the-import-path-of-a-locale), and `id` is no longer required              | The locale's import                    |

## Strings with a quote, a backslash, a line break or a tab

Versions 2.5.7 to 2.5.9 differ from 2.5.10 and later on 62 of the 1,364 inputs. All 62 are
values passed as `placeholder` in which a string holds a double quote, a backslash, a line
break or a tab; every other input is answered alike.

- **A backslash, a line break or a tab** is kept from 2.5.10 on. Before, the editor dropped the
  backslash when it showed the value: `{ text: 'first\nsecond' }` was shown and reported as
  `firstnsecond`, and a path such as `C:\Users\name` was reported as an error.
- **A double quote inside a string** was shown as written up to 2.5.9. From 2.5.10 on the
  string is cut at the quote: `{ a: 'say "hi" twice' }` is no longer reported whole. This is
  a defect, and it is open: issues
  [#142](https://github.com/AndrewRedican/react-json-editor-ajrm/issues/142) and
  [#137](https://github.com/AndrewRedican/react-json-editor-ajrm/issues/137). If your
  content holds double quotes inside strings, test it before you upgrade from 2.5.9 or
  earlier.

## The tokens lose their `id`

Versions 2.5.3 to 2.5.6 gave every token of the content an `id` and a `key` attribute made
of a random string, the editor's `id` and the token's number, for example
`AJRM-JSON-EDITOR-W2fRUNuhww-editor-token-0-rc-2`. From 2.5.7 on a token carries `type`,
`value`, `depth` and `style` only.

Because the string was random, `markupText` and the HTML of the content differed from one
run to the next in those versions, and no test could compare them. A selector that finds a
token by its `id` no longer matches; select by `type`, for example `span[type="key"]`.

Some error messages were reworded in those versions too, among them the spelling of
"alphanumeric". A test that compares `error.reason` with a sentence copied from 2.5.3 to
2.5.5 may need the sentence of the current version.

## The import path of a locale

Up to 2.5.1 the files were under `dist/`. From 2.5.2 on they are at the root of the package:

```diff
  import JSONInput from 'react-json-editor-ajrm'
- import locale from 'react-json-editor-ajrm/dist/locale/en'
+ import locale from 'react-json-editor-ajrm/locale/en'
```

The import of the component itself is unchanged. Versions up to 2.5.1 refused to render
without the `id` property; from 2.5.2 on it is optional.

Versions before 2.5.3 were not run over the corpus: 2.5.2 does not load, and the earlier
ones have another layout. What else differs between them and the current version is in the
[changelog](CHANGELOG.md).

## Which version to install

The latest. Security fixes go to the latest published version only, as the
[security policy](SECURITY.md) says, and every 2.x release installs over the one before it
without a change to your code.
