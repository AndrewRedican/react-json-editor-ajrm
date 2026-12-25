// A consumer that bundles ES modules only. React is left to the page; the package is bundled.
import React from 'react'
import { createRoot } from 'react-dom/client'
import JSONInput from 'react-json-editor-ajrm'
import locale from 'react-json-editor-ajrm/es/locale/en'

createRoot(document.getElementById('app')).render(React.createElement(JSONInput, { id: 'editor', placeholder: { a: 1 }, locale }))
