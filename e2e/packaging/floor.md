# Which consumers work with react-json-editor-ajrm 2.5.14

Written by `e2e/packaging/run.cjs --record`; do not edit it. One row for each fixture of
`e2e/packaging/fixtures/`: a small consumer with the toolchain its row names.

| Fixture | The consumer | Works | What happened |
| --- | --- | --- | --- |
| `cra5-react18` | Create React App 5 (webpack 5 with its own Babel and Terser), React 18 with createRoot | yes | the editor mounts and shows its content |
| `esbuild-react19` | esbuild, bundled and minified for the browser, React 19 with createRoot | yes | the editor mounts and shows its content |
| `jest-react18` | Jest with jsdom, CommonJS and no transform; fake timers drive the wait after a key; React 18 | yes | the consumer's tests pass |
| `next-app-react19` | Next.js, app router, the editor in a client component, built and rendered on the server, React 19 | yes | the server renders the editor into the page |
| `next-pages-react19` | Next.js, pages router, built and rendered on the server, React 19 | yes | the server renders the editor into the page |
| `rollup-commonjs-react18` | Rollup with the node-resolve and commonjs plugins, React 18 with createRoot | yes | the editor mounts and shows its content |
| `rollup-no-commonjs-documented-paths-react18` | Rollup with node-resolve and no commonjs plugin, React 18 from the page, the locale from its documented path, which is a CommonJS file | **no** | At build: [!] RollupError: node_modules/react-json-editor-ajrm/es/err.js (1:9): "getType" is not exported by "node_modules/react-json-editor-ajrm/es/mitsuketa/index.js", imported by "node_modules/react-json-editor-ajrm/es/err.js". |
| `rollup-no-commonjs-es-paths-react18` | Rollup with node-resolve and no commonjs plugin, React 18 from the page, the locale from the es/ tree | **no** | At build: [!] RollupError: node_modules/react-json-editor-ajrm/es/err.js (1:9): "getType" is not exported by "node_modules/react-json-editor-ajrm/es/mitsuketa/index.js", imported by "node_modules/react-json-editor-ajrm/es/err.js". |
| `vite-react18` | Vite, an application built from index.html, React 18 with createRoot | yes | the editor mounts and shows its content |
| `vitest-react19` | Vitest with jsdom, ES module imports; fake timers drive the wait after a key; React 19 | yes | the consumer's tests pass |
| `webpack4-react16` | webpack 4 in production mode, node_modules not transpiled, React 16 with ReactDOM.render | yes | the editor mounts and shows its content |
| `webpack5-react17` | webpack 5 in production mode, React 17 with ReactDOM.render | yes | the editor mounts and shows its content |
