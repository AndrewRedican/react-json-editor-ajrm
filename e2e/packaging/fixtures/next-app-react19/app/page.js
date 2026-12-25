'use client'

import JSONInput from 'react-json-editor-ajrm'
import locale from 'react-json-editor-ajrm/locale/en'

export default function Page() {
  return <JSONInput id="editor" placeholder={{ a: 1 }} locale={locale} />
}
