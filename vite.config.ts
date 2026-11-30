import { defineConfig } from 'vitest/config';
import { buildIdentity } from './tools/build-identity.ts';

export default defineConfig(({ command }) => ({
  define: { __BUILD_LABEL__: JSON.stringify(command === 'build' ? `v${buildIdentity()}` : 'dev') },
  base: './',
  build: { assetsDir: 'bundle' },
  resolve: { tsconfigPaths: true },
  test: {
    include: ['tests/{unit,integration}/**/*.test.ts'],
    passWithNoTests: false,
  },
}));
