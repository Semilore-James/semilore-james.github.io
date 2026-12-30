import fs from 'node:fs';
import { defineConfig } from '@playwright/test';
const system = '/opt/pw-browsers/chromium';
export default defineConfig({
  testDir: 'tests/site', fullyParallel: true, timeout: 90_000, reporter: 'list', workers: process.env.CI ? 2 : 3,
  use: { baseURL: 'http://localhost:4401', viewport: { width: 1280, height: 720 }, launchOptions: fs.existsSync(system) ? { executablePath: system } : {} },
  webServer: { command: 'npx astro preview --port 4401', url: 'http://localhost:4401', reuseExistingServer: true, env: { ASTRO_DEV_BACKGROUND: '0' } },
});
