// What a consumer writes: the default import and the documented path of a locale.
import React from 'react'
import ReactDOM from 'react-dom'
import JSONInput from 'react-json-editor-ajrm'
import locale from 'react-json-editor-ajrm/locale/en'

ReactDOM.render(React.createElement(JSONInput, { id: 'editor', placeholder: { a: 1 }, locale }), document.getElementById('app'))
