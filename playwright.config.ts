import { defineConfig } from '@playwright/test';

// Two servers on purpose, so Vite's check for a second one is switched off.
const site = (port: number, dir: string) => ({
  command: `npx vite preview --port ${port} --strictPort --bypass-lock --outDir ${dir}`,
  url: `http://localhost:${port}/planted-mistakes/`,
});

// The same tests run on the tool and on the one-file page for the Claude artifact.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  projects: [
    { name: 'tool', testMatch: 'drill.spec.ts', use: { baseURL: 'http://localhost:4317/planted-mistakes/' } },
    { name: 'artifact', use: { baseURL: 'http://localhost:4319/planted-mistakes/' } },
  ],
  webServer: [site(4317, 'dist'), site(4319, 'dist-artifact')],
});
