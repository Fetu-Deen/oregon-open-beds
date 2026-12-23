import { defineConfig } from '@playwright/test';

// Tests run on the production build, the same files Vercel would publish.
export default defineConfig({
  testDir: 'tests/web',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173' },
});
