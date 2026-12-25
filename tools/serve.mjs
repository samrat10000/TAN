// Local server. "npm start" is private to this computer. "npm run phone" also lets devices on your Wi-Fi connect.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname, join, normalize, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {networkInterfaces} from 'node:os'
const root = fileURLToPath(new URL('../', import.meta.url)), port = +(process.env.PORT || 5180), lan = process.argv.includes('--lan')
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
const open = /^(index\.html|snowfall\.mjs|(game|vendor)[\\/].+)$/
createServer(async (q, r) => {
  try {
    if (q.url === '/ws') { r.writeHead(204); return r.end() } // No live rooms here: see "npm run together"
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), file = normalize(join(root, path === '/' ? 'index.html' : path)), base = root.endsWith(sep) ? root : root + sep
    if (!file.startsWith(base) || !open.test(file.slice(base.length))) throw 0
    const body = await readFile(file); r.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache'}); r.end(body)
  } catch { r.writeHead(404); r.end('Not found') }
}).listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => { console.log(`Snowfall: http://localhost:${port}`); if (lan) for (const n of Object.values(networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`On your phone: http://${n.address}:${port}`) })
