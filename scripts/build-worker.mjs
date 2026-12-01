import { readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import { createHash } from 'node:crypto'
import { join, relative, sep } from 'node:path'

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : join(dir, entry.name))),
  )
  return nested
    .flat()
    .filter((path) => !path.endsWith('sw.js'))
    .sort()
}
// Build in place so local previews can keep reading the previous bundle until
// the new one is ready. Remove only superseded Vite bundles after the write.
const built = await build({ build: { emptyOutDir: false } })
const bundles = (Array.isArray(built) ? built : [built]).flatMap((result) => result.output)
const current = new Set(bundles.map((file) => file.fileName))
for (const name of await readdir('dist/assets')) {
  if (/^(?:index|main)-[\w-]+\.(js|css)$/.test(name) && !current.has('assets/' + name)) {
    await unlink(join('dist', 'assets', name))
  }
}
const files = [
  ...[...current].map((name) => join('dist', name)),
  ...(await walk('public')).map((path) => join('dist', relative('public', path))),
].sort()
const hash = createHash('sha256')
for (const path of files) hash.update(await readFile(path))
const cacheName = 'tidewarden-' + hash.digest('hex').slice(0, 16)
const urls = files.map((path) => '/' + relative('dist', path).split(sep).join('/'))
const source = `
const cacheName = ${JSON.stringify(cacheName)}
const assets = ${JSON.stringify(urls)}
self.addEventListener('install', event => {
  // Keep an open voyage on its matching HTML, boot loader and lazy game bundle.
  // The browser activates this release when clients of the previous one close.
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets.map(url => new Request(url, {cache:'reload'})))))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('tidewarden-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  const key = event.request.mode === 'navigate' ? '/index.html' : url.pathname
  if (!assets.includes(key)) return
  event.respondWith(caches.open(cacheName).then(async cache => {
    const match = await cache.match(key)
    return match || fetch(event.request)
  }))
})
`
await writeFile('dist/sw.js', source)
console.log('Offline cache ready:', urls.length, 'files')
