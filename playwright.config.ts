import fs from 'node:fs';
import { defineConfig } from '@playwright/test';
/** Set SITE_URL to test a site that is already running somewhere, such as the live one. */
const live = process.env.SITE_URL;
const system = '/opt/pw-browsers/chromium';
export default defineConfig({
  testDir: 'tests/site', fullyParallel: true, timeout: 90_000, reporter: 'list', workers: process.env.CI ? 2 : 3,
  use: { baseURL: live || 'http://localhost:4401', viewport: { width: 1280, height: 720 }, launchOptions: fs.existsSync(system) ? { executablePath: system } : {} },
  webServer: live ? undefined : { command: 'npx astro preview --port 4401', url: 'http://localhost:4401', reuseExistingServer: true, env: { ASTRO_PREVIEW_BACKGROUND: '0' } },
});
