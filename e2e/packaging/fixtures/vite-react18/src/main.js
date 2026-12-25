// What a consumer writes: the default import and the documented path of a locale.
import React from 'react'
import { createRoot } from 'react-dom/client'
import JSONInput from 'react-json-editor-ajrm'
import locale from 'react-json-editor-ajrm/locale/en'

createRoot(document.getElementById('app')).render(React.createElement(JSONInput, { id: 'editor', placeholder: { a: 1 }, locale }))
