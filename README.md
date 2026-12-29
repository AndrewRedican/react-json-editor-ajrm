<p align="center">
  <img src="https://i.imgur.com/ewtebIW.gif" alt="react-json-editor-ajrm in use">
</p>

# react-json-editor-ajrm

![npm](https://img.shields.io/npm/v/react-json-editor-ajrm.svg) ![npm](https://img.shields.io/npm/dm/react-json-editor-ajrm.svg) [![All Contributors](https://img.shields.io/badge/all_contributors-47-orange.svg?style=flat-square)](#contributors) ![license](https://img.shields.io/npm/l/react-json-editor-ajrm.svg)

A React component for viewing and editing JSON as text, with syntax colouring and error messages in eleven languages.

> This package was once announced as deprecated and went unmaintained for a time. It is maintained again.

## What is react-json-editor-ajrm?

`JSONInput` shows a JavaScript value as coloured, editable text. While the user types it checks the syntax, marks the token that is wrong and says why, and hands the content back as text, as JSON and as a JavaScript value. It reads what people write by hand, keys without quotes and strings in single quotes included.

### Key Features

- **Editing as in a text editor** - the content is one editable text, with line numbers beside it
- **Syntax feedback** - the offending token is marked and a message names the line and the reason; an error of your own can be shown through `error`
- **Content values** - every change reports `plainText`, `markupText`, `json` and `jsObject`
- **Themes and colours** - two built-in themes, and each colour can be set through `colors`
- **Styling** - each part of the component takes a style of its own through `style`
- **Eleven locales** - English, German, Spanish, French, Hindi, Indonesian, Japanese, Portuguese, Russian, Tamil and Chinese
- **View only** - the same display without editing, through `viewOnly`

## Installation

```bash
npm install react-json-editor-ajrm
```

### TypeScript

The package has no type declarations of its own. Install the community ones as well:

```bash
npm install --save-dev @types/react-json-editor-ajrm
```

They describe the component and not the locale modules. Add this line to a declaration file of your project, for example `global.d.ts`, so that a locale can be imported:

```ts
declare module 'react-json-editor-ajrm/locale/*'
```

## Quick Start

```jsx
import JSONInput from 'react-json-editor-ajrm'
import locale from 'react-json-editor-ajrm/locale/en'

const Editor = () => (
  <JSONInput
    id="a_unique_id"
    placeholder={{ name: 'value', count: 12 }}
    locale={locale}
    height="550px"
    onChange={({ jsObject, error }) => {
      if (!error) console.log(jsObject)
    }}
  />
)
```

## API Overview

### Properties

| Name                          | Description                                                                                                                                                                                                                                                                                     |   Type   | Required  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | :-------: |
| [locale]()                    | The language of the editor's messages; English when omitted. Import locales like this: `import locale from 'react-json-editor-ajrm/locale/en'`. [Learn More](https://github.com/AndrewRedican/react-json-editor-ajrm/wiki/Locale-Support)                                                                    |  object  | Optional  |
| [id]()                        | An optional `id` to assign to the actual text input DOM node. Asides the from the text input, the following nodes will also receive an id: `{id}-outer-box`, `{id}-container`, `{id}-warning-box`, `{id}-labels`                                                                             |  string  | Optional  |
| [placeholder]()               | Send a valid javascript object to be shown once the component is mounted. Assign a different value to have the component's initial content re-rendered.                                                                                                                                     |  object  | Optional  |
| [reset]()                     | Send `true` to have component always re-render or 'reset' to the value provided on the `placeholder` property.                                                                                                                                                                                  |  boolean | Optional  |
| [viewOnly]()                  | Send `true` if you would like for content shown not to be editable.                                                                                                                                                                                                                             | boolean  | Optional  |
| [onChange]()                  | Whenever `onKeyPress` event take place, it will return content values.                                                                                                                                                                                                                          |  object  | Optional  |
| [onBlur]()                    | Whenever `onBlur` event take place, it will return content values.                                                                                                                                                                                                                              |  object  | Optional  |
| [confirmGood]()               | Send `false` if you would like for the checkmark to confirm good syntax to be hidden.                                                                                                                                                                                                           | boolean  | Optional  |
| [height]()                    | A shorthand property to set a specific height for the entire component.                                                                                                                                                                                                                         |  string  | Optional  |
| [width]()                     | A shorthand property to set a specific width for the entire component.                                                                                                                                                                                                                          |  string  | Optional  |
| [onKeyPressUpdate]()          | Send `false` if you would like for component not to automatically update on key press.                                                                                                                                                                                                          | boolean  | Optional  |
| [waitAfterKeyPress]()         | Amount of milliseconds to wait before re-rendering content after keypress. Value defaults to `1000` when not specified. In other words, component will update if there is no additional keystroke after the last one within 1 second. Less than `100` milliseconds does not makes a difference. |  number  | Optional  |
| [modifyErrorText]()           | A custom function to modify the component's original warning text. This function will receive a single parameter of type `string` and must equally return a `string`.                                                                                                                           | function | Optional  |
| [error]()                     | **Contains the following properties:**                                                                                                                                                                                                                                                          |  object  | Optional  |
| error.[reason]()              | A string containing a custom error messsage                                                                                                                                                                                                                                                     |  string  | Optional  |
| error.[line]()                | A number indicating the line number related to the custom error message                                                                                                                                                                                                                         |  number  | Optional  |
| [theme]()                     | Specify which [built-in theme](https://github.com/AndrewRedican/react-json-editor-ajrm/wiki/Built-In-Themes) to use.                                                                                                                                                                            |  string  | Optional  |
| [colors]()                    | **Contains the following properties:**                                                                                                                                                                                                                                                          |  object  | Optional  |
| colors.[default]()            | Hex color code for any symbols, like curly `braces`, and `comma`.                                                                                                                                                                                                                               |  string  | Optional  |
| colors.[string]()             | Hex color code for tokens identified as `string` values.                                                                                                                                                                                                                                        |  string  | Optional  |
| colors.[number]()             | Hex color code for tokens identified as `integeter`, `double`, or `float` values.                                                                                                                                                                                                               |  string  | Optional  |
| colors.[colon]()              | Hex color code for tokens identified as `colon`.                                                                                                                                                                                                                                                |  string  | Optional  |
| colors.[keys]()               | Hex color code for tokens identified as `keys` or property names.                                                                                                                                                                                                                               |  string  | Optional  |
| colors.[keys_whiteSpace]()    | Hex color code for tokens identified as `keys` wrapped in quotes.                                                                                                                                                                                                                               |  string  | Optional  |
| colors.[primitive]()          | Hex color code for tokens identified as `boolean` values and null.                                                                                                                                                                                                                              |  string  | Optional  |
| colors.[error]()              | Hex color code for tokens marked with an `error` tag.                                                                                                                                                                                                                                           |  string  | Optional  |
| colors.[background]()         | Hex color code for component's background.                                                                                                                                                                                                                                                      |  string  | Optional  |
| colors.[background_warning]() | Hex color code for warning message displaying at the top in component.                                                                                                                                                                                                                          |  string  | Optional  |
| [style]()                     | **Contains the following properties:**                                                                                                                                                                                                                                                          |  object  | Optional  |
| style.[outerBox]()            | Property to modify the default style of the outside container div of component.                                                                                                                                                                                                                 |  object  | Optional  |
| style.[container]()           | Property to modify the default style of the `container` of component.                                                                                                                                                                                                                           |  object  | Optional  |
| style.[warningBox]()          | Property to modify the default style of the container div of the warning message.                                                                                                                                                                                                               |  object  | Optional  |
| style.[errorMessage]()        | Property to modify the default style of the warning message.                                                                                                                                                                                                                                    |  object  | Optional  |
| style.[body]()                | Property to modify the default style of the container div of row labels and code.                                                                                                                                                                                                               |  object  | Optional  |
| style.[labelColumn]()         | Property to modify the default style of the container div of row labels.                                                                                                                                                                                                                        |  object  | Optional  |
| style.[labels]()              | Property to modify the default style of each row label.                                                                                                                                                                                                                                         |  object  | Optional  |
| style.[contentBox]()          | Property to modify the default style of the container div of the code.                                                                                                                                                                                                                          |  object  | Optional  |

### Sections

The names `style` takes, as the component nests them:

```
    outerBox
    +-- container
        +--- warningBox
             +---- errorMessage
        +--- body
             +---- labelColumn
                   +----- labels
             +---- contentBox
                   +----- auto generated markup
```

### Content Values

Whenever RJEA re-renders its content, any function passed onto `onChange` property will receive a single object parameter with the following keys and values:

| Key        | Description                                                                                                                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| plainText  | A string representation of then content which includes linebreaks and indentation. Great to console.log()                                                                                             |
| markupText | A string representation of the auto-generated markup used to render content.                                                                                                                          |
| json       | A JSON.stringify version of content.                                                                                                                                                                  |
| jsObject   | A `javascript object` version of content. Will return `undefined` if the content's syntax is incorrect.                                                                                               |
| lines      | Number of lines rendered for content to be displayed.                                                                                                                                                 |
| error      | Returns `false` unless the content's syntax is incorrect, in which case returns an object with a `token` and a `line` number which corresponds to the location at which error occurred and a `reason` |

### Themes

`theme` takes the name of a built-in theme:

| Name                      | Background                        |
| ------------------------- | --------------------------------- |
| `dark_vscode_tribute`     | Dark; used when no theme is given |
| `light_mitsuketa_tribute` | Light                             |

### Locales

A locale is imported by its name, `react-json-editor-ajrm/locale/<name>`:

| Name    | Language   |
| ------- | ---------- |
| `de`    | German     |
| `en`    | English    |
| `es`    | Spanish    |
| `fr`    | French     |
| `hin`   | Hindi      |
| `id`    | Indonesian |
| `jpn`   | Japanese   |
| `pt`    | Portuguese |
| `ru`    | Russian    |
| `ta`    | Tamil      |
| `zh-cn` | Chinese    |

## Compatibility

### Peer Dependencies

| Package   | Version   |
| --------- | --------- |
| react     | >= 16.2.0 |
| react-dom | >= 16.2.0 |

### Output Formats

| Import                      | Syntax | Polyfilled |
| --------------------------- | ------ | :--------: |
| `react-json-editor-ajrm`    | ES5    |     ✅     |
| `react-json-editor-ajrm/es` | ES2015 |     ❌     |

If you are unsure which one you need, use the first: it works with the most tools and browsers. The locales of the second are under `react-json-editor-ajrm/es/locale/<name>`.

## Upgrading

No 2.x release asks you to change your code. What you will see change when you come from an older version is in the [upgrading notes](https://github.com/AndrewRedican/react-json-editor-ajrm/blob/main/UPGRADING.md).

## Security

To report a vulnerability, follow the [security policy](https://github.com/AndrewRedican/react-json-editor-ajrm/blob/main/SECURITY.md). Do not open an issue for it.

## Contributing

See the [contributing guide](https://github.com/AndrewRedican/react-json-editor-ajrm/blob/main/CONTRIBUTING.md).

## Contributors

Thanks goes to these wonderful people :smile::

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tr>
    <td align="center"><a href="https://github.com/AndrewRedican"><img src="https://avatars2.githubusercontent.com/u/24832471?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Andrew Redican</b></sub></a><br /><a href="#talk-AndrewRedican" title="Talks">📢</a> <a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=AndrewRedican" title="Code">💻</a> <a href="#translation-AndrewRedican" title="Translation">🌍</a> <a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=AndrewRedican" title="Tests">⚠️</a></td>
    <td align="center"><a href="https://patrick-sachs.de/"><img src="https://avatars3.githubusercontent.com/u/7840502?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Patrick Sachs</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=PatrickSachs" title="Code">💻</a> <a href="#translation-PatrickSachs" title="Translation">🌍</a> <a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=PatrickSachs" title="Tests">⚠️</a></td>
    <td align="center"><a href="https://allankehl.com"><img src="https://avatars3.githubusercontent.com/u/37770361?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Allan Kehl</b></sub></a><br /><a href="#translation-AllanKDeveloper" title="Translation">🌍</a></td>
    <td align="center"><a href="https://github.com/esbenvb"><img src="https://avatars3.githubusercontent.com/u/426051?v=4?s=100" width="100px;" alt=""/><br /><sub><b>esbenvb</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=esbenvb" title="Documentation">📖</a></td>
    <td align="center"><a href="http://markus-petrykowski.de"><img src="https://avatars2.githubusercontent.com/u/5831420?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Markus Petrykowski</b></sub></a><br /><a href="#example-PetrykowskiM" title="Examples">💡</a></td>
    <td align="center"><a href="https://github.com/rickbrunstedt"><img src="https://avatars0.githubusercontent.com/u/5797143?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Rick Brunstedt</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=rickbrunstedt" title="Code">💻</a></td>
    <td align="center"><a href="https://github.com/ADirtyCat"><img src="https://avatars3.githubusercontent.com/u/20251640?v=4?s=100" width="100px;" alt=""/><br /><sub><b>ADirtyCat</b></sub></a><br /><a href="#translation-ADirtyCat" title="Translation">🌍</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/cbonaudo"><img src="https://avatars0.githubusercontent.com/u/13097851?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Cédric</b></sub></a><br /><a href="#translation-cbonaudo" title="Translation">🌍</a></td>
    <td align="center"><a href="http://radityasurya.com"><img src="https://avatars3.githubusercontent.com/u/6660141?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Radit</b></sub></a><br /><a href="#translation-radityasurya" title="Translation">🌍</a></td>
    <td align="center"><a href="https://github.com/askesis"><img src="https://avatars2.githubusercontent.com/u/23220242?v=4?s=100" width="100px;" alt=""/><br /><sub><b>asketes</b></sub></a><br /><a href="#translation-askesis" title="Translation">🌍</a></td>
    <td align="center"><a href="https://github.com/cgvedant"><img src="https://avatars2.githubusercontent.com/u/40763859?v=4?s=100" width="100px;" alt=""/><br /><sub><b>C.G.Vedant</b></sub></a><br /><a href="#ideas-cgvedant" title="Ideas, Planning, & Feedback">🤔</a></td>
    <td align="center"><a href="https://github.com/shehbazjafri"><img src="https://avatars2.githubusercontent.com/u/19728508?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Shehbaz Jafri</b></sub></a><br /><a href="#translation-shehbazjafri" title="Translation">🌍</a></td>
    <td align="center"><a href="https://www.linkedin.com/in/vasanthakumarbe"><img src="https://avatars0.githubusercontent.com/u/5652920?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Vasantha Kumar R B</b></sub></a><br /><a href="#translation-vasind" title="Translation">🌍</a></td>
    <td align="center"><a href="https://github.com/Adityaperiwal"><img src="https://avatars1.githubusercontent.com/u/35131225?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Aditya Periwal</b></sub></a><br /><a href="#translation-Adityaperiwal" title="Translation">🌍</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/JustFly1984"><img src="https://avatars3.githubusercontent.com/u/2255993?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Alexey Lyakhov</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=JustFly1984" title="Code">💻</a></td>
    <td align="center"><a href="http://terencehuynh.com/"><img src="https://avatars1.githubusercontent.com/u/1747517?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Terence Huynh</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=terencehuynh" title="Code">💻</a></td>
    <td align="center"><a href="https://github.com/rm-hull"><img src="https://avatars3.githubusercontent.com/u/1915543?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Richard Hull</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=rm-hull" title="Code">💻</a></td>
    <td align="center"><a href="https://github.com/tonynguyenit18"><img src="https://avatars2.githubusercontent.com/u/37351890?v=4?s=100" width="100px;" alt=""/><br /><sub><b>tonynguyenit18</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=tonynguyenit18" title="Code">💻</a></td>
    <td align="center"><a href="https://github.com/sunpar"><img src="https://avatars.githubusercontent.com/u/2080734?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Sundeep Paruchuri</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Asunpar" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/jurmann"><img src="https://avatars.githubusercontent.com/u/23388989?v=4?s=100" width="100px;" alt=""/><br /><sub><b>jurmann</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Ajurmann" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://byvernacchia.com"><img src="https://avatars.githubusercontent.com/u/521270?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Alex Vernacchia</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Avernak2539" title="Bug reports">🐛</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/eemorozov"><img src="https://avatars.githubusercontent.com/u/37378163?v=4?s=100" width="100px;" alt=""/><br /><sub><b>eemorozov</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Aeemorozov" title="Bug reports">🐛</a> <a href="https://github.com/AndrewRedican/react-json-editor-ajrm/commits?author=eemorozov" title="Code">💻</a></td>
    <td align="center"><a href="http://www.jaredlux.com"><img src="https://avatars.githubusercontent.com/u/450478?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Jared Luxenberg</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Ajluxenberg" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/RonWang21"><img src="https://avatars.githubusercontent.com/u/55907020?v=4?s=100" width="100px;" alt=""/><br /><sub><b>litttle W</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3ARonWang21" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/wwitekk"><img src="https://avatars.githubusercontent.com/u/4947059?v=4?s=100" width="100px;" alt=""/><br /><sub><b>wwitekk</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Awwitekk" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/GregLafranceBG"><img src="https://avatars.githubusercontent.com/u/81984827?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Greg Lafrance</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3AGregLafranceBG" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://www.insight-centre.org/users/nahid-mahbub"><img src="https://avatars.githubusercontent.com/u/1224995?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Nahid Mahbub</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Anahidshahin" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/raymondKelly"><img src="https://avatars.githubusercontent.com/u/44653931?v=4?s=100" width="100px;" alt=""/><br /><sub><b>raymondKelly</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3AraymondKelly" title="Bug reports">🐛</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/hodasalah"><img src="https://avatars.githubusercontent.com/u/37372736?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Hoda Salah</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Ahodasalah" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/WillFr"><img src="https://avatars.githubusercontent.com/u/17147224?v=4?s=100" width="100px;" alt=""/><br /><sub><b>WillFr</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3AWillFr" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/pascal-codetaal"><img src="https://avatars.githubusercontent.com/u/42676840?v=4?s=100" width="100px;" alt=""/><br /><sub><b>pascal-codetaal</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Apascal-codetaal" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/minbelapps"><img src="https://avatars.githubusercontent.com/u/17129475?v=4?s=100" width="100px;" alt=""/><br /><sub><b>minbelapps</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Aminbelapps" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/caopengau"><img src="https://avatars.githubusercontent.com/u/18650321?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Cao Peng</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Acaopengau" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/mason-cognitiv"><img src="https://avatars.githubusercontent.com/u/42151351?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Mason Halstead</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Amason-cognitiv" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/ksinas"><img src="https://avatars.githubusercontent.com/u/12547221?v=4?s=100" width="100px;" alt=""/><br /><sub><b>ksinas</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Aksinas" title="Bug reports">🐛</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/CMonjo"><img src="https://avatars.githubusercontent.com/u/31744890?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Camille</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3ACMonjo" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/kopax"><img src="https://avatars.githubusercontent.com/u/1866564?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Dimitri KOPRIWA</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Akopax" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/faizan-tariq"><img src="https://avatars.githubusercontent.com/u/5156205?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Faizan Tariq</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Afaizan-tariq" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/cha0s"><img src="https://avatars.githubusercontent.com/u/298123?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Ruben R</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Acha0s" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/mpeula"><img src="https://avatars.githubusercontent.com/u/11667252?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Miguel Monteagudo</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Ampeula" title="Bug reports">🐛</a> <a href="#ideas-mpeula" title="Ideas, Planning, & Feedback">🤔</a></td>
    <td align="center"><a href="https://github.com/brunogenaro"><img src="https://avatars.githubusercontent.com/u/3578942?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Bruno Genaro</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Abrunogenaro" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/merlich9"><img src="https://avatars.githubusercontent.com/u/43143678?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Michael Erlich</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Amerlich9" title="Bug reports">🐛</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/zakariametal"><img src="https://avatars.githubusercontent.com/u/32070637?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Muhammad Zakaria Musa</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Azakariametal" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/wu-ctrl"><img src="https://avatars.githubusercontent.com/u/56463086?v=4?s=100" width="100px;" alt=""/><br /><sub><b>wu-ctrl</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3Awu-ctrl" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/IdoWeitzman"><img src="https://avatars.githubusercontent.com/u/69632138?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Ido Weitzman</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3AIdoWeitzman" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/FDUS105301"><img src="https://avatars.githubusercontent.com/u/103139340?v=4?s=100" width="100px;" alt=""/><br /><sub><b>FDUS105301</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3AFDUS105301" title="Bug reports">🐛</a></td>
    <td align="center"><a href="https://github.com/MrArun005"><img src="https://avatars.githubusercontent.com/u/62166323?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Arun Mallikarjun</b></sub></a><br /><a href="https://github.com/AndrewRedican/react-json-editor-ajrm/issues?q=author%3AMrArun005" title="Bug reports">🐛</a></td>
  </tr>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->
<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/kentcdodds/all-contributors) specification. Contributions of any kind welcome!

## License

[MIT](https://github.com/AndrewRedican/react-json-editor-ajrm/blob/main/LICENSE.md)
