// No loader at all: webpack 4 parses the package's files as they are published.
module.exports = {
  mode: 'production',
  entry: './src/main.js',
  output: { path: `${__dirname}/dist`, filename: 'main.js' },
  performance: { hints: false },
}
