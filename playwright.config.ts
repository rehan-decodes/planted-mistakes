import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4317/planted-mistakes/' },
  webServer: { command: 'npx vite preview --port 4317 --strictPort', url: 'http://localhost:4317/planted-mistakes/' },
});
