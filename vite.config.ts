import { defineConfig } from 'vitest/config';

// The policy is added to the built page. The dev server needs a socket for
// live reload, which "connect-src 'none'" would block.
const POLICY = [
  "default-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export default defineConfig({
  base: '/planted-mistakes/',
  define: { __LINKS_LIVE__: 'true' },
  build: {
    target: 'es2023',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
  plugins: [
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
          injectTo: 'head-prepend',
        },
      ],
    },
  ],
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
