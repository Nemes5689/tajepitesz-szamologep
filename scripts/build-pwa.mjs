import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist-web');
const expo = join(root, 'node_modules', 'expo', 'bin', 'cli');
const build = spawnSync(process.execPath, [expo, 'export', '--platform', 'web', '--output-dir', 'dist-web'], {
  cwd: root,
  stdio: 'inherit',
});
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const manifest = {
  id: './',
  name: 'Tájépítész számológép',
  short_name: 'Terepnapló',
  lang: 'hu',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#FFF7FA',
  theme_color: '#FFF7FA',
  icons: [192, 512].map((size) => ({
    src: `./imola-${size}.png`, sizes: `${size}x${size}`, type: 'image/png',
  })),
};
await writeFile(join(output, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');

const entry = join(output, 'index.html');
const html = await readFile(entry, 'utf8');
const metadata = [
  '<link rel="manifest" href="./manifest.webmanifest">',
  '<link rel="apple-touch-icon" sizes="180x180" href="./imola-180.png">',
  '<link rel="icon" type="image/png" href="./imola-192.png">',
  '<meta name="theme-color" content="#FFF7FA">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Terepnapló">',
].join('\n    ');
const registration = `<script>
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((registration) => {
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              void registration.update().catch(() => {});
            }
          });
        })
        .catch((error) => {
          console.warn('Az offline gyorsítótár nem indult el.', error);
        });
    });
  }
</script>`;
await writeFile(entry, html
  .replace('<html lang="en">', '<html lang="hu">')
  .replace('</head>', `  ${metadata}\n  </head>`)
  .replace('</body>', `  ${registration}\n</body>`));

const filenames = (await readdir(output, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !['sw.js', 'metadata.json'].includes(entry.name))
  .map((entry) => join(entry.parentPath, entry.name).slice(output.length + 1).replaceAll('\\', '/'))
  .sort();
const hash = createHash('sha256');
for (const file of filenames) {
  hash.update(file);
  hash.update(await readFile(join(output, file)));
}
const version = hash.digest('hex').slice(0, 16);
await writeFile(join(output, 'sw.js'), `const cachePrefix = 'terepnaplo:' + self.registration.scope;
const cacheName = cachePrefix + '${version}';
const files = ${JSON.stringify(filenames)};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.url === new URL('daily-quote.json', self.registration.scope).href) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response.ok) {
          await cache.put(request, response.clone()).catch(() => {});
          return response;
        }
        return (await cache.match(request)) || response;
      } catch {
        return (await cache.match(request)) || Response.error();
      }
    })());
    return;
  }
  const key = request.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : request;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(key)) || fetch(request);
  })());
});
`);
