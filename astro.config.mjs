import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import { readdirSync } from 'node:fs';
import { routes } from './src/lib/routes.ts';

const pairs = Object.values(routes).map(({ es, en }) => [es, en]);
const esAdrs = readdirSync(new URL('./src/content/adr/es/', import.meta.url));
const enAdrs = readdirSync(new URL('./src/content/adr/en/', import.meta.url));
for (const es of esAdrs.filter((file) => file.endsWith('.md'))) {
  const en = enAdrs.find((file) => file.slice(0, 8) === es.slice(0, 8));
  if (!en) throw new Error(`Missing English ADR for ${es}`);
  pairs.push([`/proyecto/adr/${es.slice(0, -3)}`, `/en/project/adr/${en.slice(0, -3)}`]);
}

export default defineConfig({
  site: 'https://jparmstrong.vercel.app',
  integrations: [tailwind(), sitemap({
    filter: (page) => !/\/(?:og|og-plaid|cv\/print)\/?$/.test(new URL(page).pathname),
    serialize: (item) => {
      const pair = pairs.find((paths) => paths.some((path) => new URL(path, 'https://jparmstrong.vercel.app').href.replace(/\/$/, '') === item.url.replace(/\/$/, '')));
      if (pair) item.links = pair.map((path, i) => ({ lang: ['es', 'en'][i], url: new URL(path, 'https://jparmstrong.vercel.app').href }));
      return item;
    },
  })],
  output: 'static',
  markdown: { syntaxHighlight: false },
  adapter: vercel(),
});
