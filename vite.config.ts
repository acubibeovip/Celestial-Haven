import { defineConfig } from 'vitest/config';
import { buildIdentity } from './tools/build-identity.ts';
import { inlineUiTokens } from './tools/inline-ui-tokens.ts';

export default defineConfig(({ command }) => ({
  define: { __BUILD_LABEL__: JSON.stringify(command === 'build' ? `v${buildIdentity()}` : 'dev') },
  base: './',
  ...(command === 'build' ? { css: { postcss: { plugins: [inlineUiTokens()] } } } : {}),
  build: { assetsDir: 'bundle' },
  resolve: { tsconfigPaths: true },
  test: {
    include: ['tests/{unit,integration}/**/*.test.ts'],
    passWithNoTests: false,
  },
}));
