import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: [
    'src/index.ts',
    // Apart, so the main entry never imports `tab-election`, an optional peer
    // a consumer without `useActiveTab` doesn't install.
    'src/active-tab.ts',
    // Apart, so the main entry never imports `@use-gesture/react`, an optional
    // peer a consumer without the gesture hooks doesn't install.
    'src/gestures/index.ts',
    'src/test-support/index.ts',
  ],
  format: 'esm',
  // Unbundled, so a consumer's bundler tree-shakes per module rather than
  // through one file.
  unbundle: true,
  deps: {
    // Bundled rather than depended on, so a consumer installs nothing more for
    // a helper or two.
    onlyBundle: ['ts-extras'],
  },
  outputOptions: {
    // A bundled dependency's modules go under `vendor/`, not the `node_modules/`
    // path they'd otherwise keep, which some tools skip.
    entryFileNames: (chunk) =>
      `${chunk.name.replace(/^node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?/, 'vendor/')}.mjs`,
  },
  dts: true,
  clean: true,
})
