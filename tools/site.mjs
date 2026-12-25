// Copies only what players need into dist/, the folder that goes online.
import {cp, rm, writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const root = new URL('../', import.meta.url), dist = new URL('dist/', root), path = u => fileURLToPath(u)
await rm(path(dist), {recursive: true, force: true})
for (const f of ['index.html', 'snowfall.mjs', 'game', 'vendor']) await cp(path(new URL(f, root)), path(new URL(f, dist)), {recursive: true})
await writeFile(path(new URL('_headers', dist)), '/*\n  X-Robots-Tag: noindex\n  Referrer-Policy: strict-origin-when-cross-origin\n/game/assets/*\n  Cache-Control: public, max-age=86400\n/game/textures/*\n  Cache-Control: public, max-age=86400\n/vendor/*\n  Cache-Control: public, max-age=86400\n')
console.log('dist ready')
