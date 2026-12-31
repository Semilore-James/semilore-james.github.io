import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://semilore-james.github.io',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (p) => !/\/(cv|404)\//.test(p), customPages: ['https://semilore-james.github.io/cases/', 'https://semilore-james.github.io/cases/case-01-the-palmridge-problem/'] })],
  build: { inlineStylesheets: 'always' },
  vite: { build: { chunkSizeWarningLimit: 700 } },
});
