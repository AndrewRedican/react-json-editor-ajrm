import resolve from '@rollup/plugin-node-resolve'

// No commonjs plugin: whatever is bundled has to be an ES module already.
export default {
  input: 'src/main.js',
  external: ['react', 'react-dom', 'react-dom/client'],
  output: { file: 'dist/main.js', format: 'iife', globals: { react: 'React', 'react-dom': 'ReactDOM', 'react-dom/client': 'ReactDOM' } },
  plugins: [resolve({ browser: true })],
}
