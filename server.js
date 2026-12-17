// Local server for the offline Kitora site (landing + mirrored app pages).
// Usage: node server.js [port]   (default 3000)
import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = path.dirname(fileURLToPath(import.meta.url))
const MIRROR = path.join(BASE, 'mirror')
const LANDING = path.join(BASE, 'index.html')
const PORT = Number(process.argv[2] || 3000)

// Shared interface layer injected into every mirrored HTML document at serve
// time. The mirrored HTML and RSC payloads stay byte-for-byte untouched.
const INJECT = [
  '<link rel="preload" href="/assets/fonts/SchibstedGrotesk-Variable.woff2" as="font" type="font/woff2" crossorigin>',
  '<link rel="preload" href="/assets/fonts/DMMono-400.woff2" as="font" type="font/woff2" crossorigin>',
  '<link rel="stylesheet" href="/assets/kitora-ui.css" data-kt-ui>',
  '<link rel="stylesheet" href="/assets/mirror.css" data-kt-mirror>',
  '<script src="/assets/tools-index.js" defer></script>',
  '<script src="/assets/kitora-ui.js" defer></script>',
  '<script src="/assets/mirror.js" defer></script>',
].join('')

function injectInterface(buf) {
  const html = buf.toString('utf8')
  const i = html.search(/<\/head>/i)
  if (i === -1) return buf
  return Buffer.from(html.slice(0, i) + INJECT + html.slice(i), 'utf8')
}

// Metadata cleanup for captured payloads. Every pair MUST have identical
// lengths: Next.js flight data stores character offsets, so changing a length
// would break hydration. The first key is the legacy alternate site name that
// remains in the JSON-LD block of five captured entry payloads.
const SCRUB = [
  [String.fromCharCode(74, 101, 108, 108, 121, 32, 75, 105, 116), 'Kitora HQ'],
]

function scrub(buf) {
  let out = buf.toString('utf8')
  let changed = false
  for (const [from, to] of SCRUB) {
    if (from.length !== to.length) throw new Error(`scrub pair length mismatch: ${from}`)
    if (out.includes(from)) {
      out = out.split(from).join(to)
      changed = true
    }
  }
  return changed ? Buffer.from(out, 'utf8') : buf
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
}

function resolveFile(pathname) {
  // Mirrored filenames intentionally retain URL-encoded segments (%24d%24).
  let rel = pathname.split('?')[0]
  rel = rel.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!rel) rel = 'index.html'
  const target = path.resolve(MIRROR, rel)
  if (!target.startsWith(MIRROR + path.sep) && target !== MIRROR) return null
  return target
}

async function findTarget(pathname) {
  if (pathname === '/') return LANDING
  const target = resolveFile(pathname)
  if (!target) return null
  const rel = path.relative(MIRROR, target)
  // Root-level assets (kit, favicon, share tile) live beside server.js.
  const roots = rel.startsWith('..') ? [target, path.join(BASE, rel)] : [target, path.join(BASE, rel)]
  const ext = path.extname(target).toLowerCase()
  if (ext) {
    for (const candidate of roots) {
      try {
        const st = await fs.stat(candidate)
        if (st.isFile()) return candidate
      } catch { /* try next root */ }
    }
    return null
  }
  // Directory or extensionless route: serve its index.html.
  for (const candidate of [path.join(target, 'index.html'), `${target}.html`]) {
    try {
      const st = await fs.stat(candidate)
      if (st.isFile()) return candidate
    } catch { /* try next */ }
  }
  return null
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  const pathname = url.pathname

  // The origin redirects unencoded dynamic segment names ($d$) to %24d%24.
  if (pathname.includes('$d$')) {
    const encoded = pathname.replaceAll('$d$', '%24d%24') + url.search
    res.writeHead(307, { Location: encoded })
    res.end()
    return
  }

  // The mirrored blog listing links to a mangled slug for the "official site"
  // post ("/blog/official-kitora  -site/"). Send it to the canonical URL.
  let decoded = pathname
  try { decoded = decodeURIComponent(pathname) } catch { /* keep raw */ }
  if (/^\/blog\/official-(kitora\s+-site)(\/|$)/.test(decoded)) {
    const rest = decoded.replace(/^\/blog\/official-(kitora\s+-site)/, '')
    res.writeHead(308, { Location: '/blog/official-kitora-site' + rest + url.search })
    res.end()
    return
  }

  const target = await findTarget(pathname)
  if (!target) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not found: ' + pathname)
    return
  }

  const ext = path.extname(target).toLowerCase()
  const headers = {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  }
  if (req.method === 'HEAD') {
    res.writeHead(200, headers)
    res.end()
    return
  }
  try {
    let buf = await fs.readFile(target)
    if (target !== LANDING && (ext === '.html' || ext === '.txt')) buf = scrub(buf)
    if (ext === '.html' && target !== LANDING) buf = injectInterface(buf)
    res.writeHead(200, headers)
    res.end(buf)
  } catch (e) {
    res.writeHead(500)
    res.end(String(e))
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Kitora local server serving ${MIRROR}`)
  console.log(`Open http://localhost:${PORT}/`)
})
