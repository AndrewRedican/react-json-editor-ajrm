// One classic script with a fixed name, so that the check can load it; nothing else is set.
export default {
  build: {
    rollupOptions: {
      output: { format: 'iife', entryFileNames: 'main.js' },
    },
  },
}
