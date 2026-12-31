import fs from 'node:fs';
import { defineConfig } from '@playwright/test';
/** Set SITE_URL to test a site that is already running somewhere, such as the live one. */
const live = process.env.SITE_URL;
const system = '/opt/pw-browsers/chromium';
export default defineConfig({
  testDir: 'tests/site', fullyParallel: true, timeout: process.env.CI ? 240_000 : 90_000, reporter: 'list', 
  // GitHub's machines have no graphics chip. Two shelves at once would starve each other, so each machine draws one
  workers: process.env.CI ? 1 : 3, expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  use: { baseURL: live || 'http://localhost:4401', viewport: { width: 1280, height: 720 }, launchOptions: fs.existsSync(system) ? { executablePath: system } : {} },
  webServer: live ? undefined : { command: 'npx astro preview --port 4401', url: 'http://localhost:4401', reuseExistingServer: true, env: { ASTRO_PREVIEW_BACKGROUND: '0' } },
});
