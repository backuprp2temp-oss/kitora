// Shared serving rules for the local Node server and the Vercel Routing
// Middleware entrypoint. Captured files under mirror/ are always read-only;
// Kitora chrome and metadata cleanup are applied to response buffers only.

import fs from 'node:fs/promises'
import path from 'node:path'

// Shared interface layer injected into every mirrored HTML document at serve
// time. The mirrored HTML and RSC payloads stay byte-for-byte untouched.
export const INJECT = [
  '<link rel="preload" href="/assets/fonts/SchibstedGrotesk-Variable.woff2" as="font" type="font/woff2" crossorigin>',
  '<link rel="preload" href="/assets/fonts/DMMono-400.woff2" as="font" type="font/woff2" crossorigin>',
  '<link rel="stylesheet" href="/assets/kitora-ui.css" data-kt-ui>',
  '<link rel="stylesheet" href="/assets/mirror.css" data-kt-mirror>',
  '<script src="/assets/tools-index.js" defer></script>',
  '<script src="/assets/kitora-ui.js" defer></script>',
  '<script src="/assets/mirror.js" defer></script>',
].join('')

export function injectInterface(buf) {
  const html = buf.toString('utf8')
  const i = html.search(/<\/head>/i)
  if (i === -1) return buf
  return Buffer.from(html.slice(0, i) + INJECT + html.slice(i), 'utf8')
}

// Metadata cleanup for captured payloads. Every pair MUST have identical
// lengths: Next.js flight data stores character offsets, so changing a length
// would break hydration.
const ANALYTICS_FROM = 'http://localhost:3000/analytics-stub.js??'
const ANALYTICS_TO = '/analytics-stub.js' + '?'.repeat(ANALYTICS_FROM.length - '/analytics-stub.js'.length)

export const SCRUB = [
  // Legacy alternate site name left in the JSON-LD block of five captured
  // entry payloads.
  [String.fromCharCode(74, 101, 108, 108, 121, 32, 75, 105, 116), 'Kitora HQ'],
  // The capture's analytics stub is the only runtime request that used the
  // absolute localhost origin. Keep it same-origin without changing offsets.
  [ANALYTICS_FROM, ANALYTICS_TO],
]

export function scrub(buf) {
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

export const TYPES = {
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
  '.data': 'application/octet-stream',
  '.onnx': 'application/octet-stream',
  '.zip': 'application/zip',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
}

export function resolveFile(mirrorDir, pathname) {
  // Mirrored filenames intentionally retain URL-encoded segments (%24d%24).
  let rel = pathname.split('?')[0]
  rel = rel.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!rel) rel = 'index.html'
  const target = path.resolve(mirrorDir, rel)
  if (!target.startsWith(mirrorDir + path.sep) && target !== mirrorDir) return null
  return target
}

export async function findTarget({ baseDir, mirrorDir, landingFile, pathname }) {
  if (pathname === '/' && landingFile) return landingFile
  const target = resolveFile(mirrorDir, pathname)
  if (!target) return null
  const rel = path.relative(mirrorDir, target)
  // Root-level assets (kit, favicon, share tile) live beside server.js.
  const roots = [target, path.join(baseDir, rel)]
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

// Redirects shared by local and edge serving.
export function redirectFor(pathname, search = '') {
  if (pathname.includes('$d$')) {
    return { status: 307, location: pathname.replaceAll('$d$', '%24d%24') + search }
  }
  // The mirrored blog listing links to a mangled slug for the "official site"
  // post ("/blog/official-kitora  -site/"). Send it to the canonical URL.
  let decoded = pathname
  try { decoded = decodeURIComponent(pathname) } catch { /* keep raw */ }
  if (/^\/blog\/official-(kitora\s+-site)(\/|$)/.test(decoded)) {
    const rest = decoded.replace(/^\/blog\/official-(kitora\s+-site)/, '')
    return { status: 308, location: '/blog/official-kitora-site' + rest + search }
  }
  return null
}

// Build a response buffer for a resolved file, applying the serve-time
// interface and exact-length metadata scrub.
export async function prepareFile(target, { transform = true, cacheControl = 'no-store' } = {}) {
  const ext = path.extname(target).toLowerCase()
  const headers = {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl,
  }
  let buf = await fs.readFile(target)
  if (transform) {
    if (ext === '.html' || ext === '.txt') buf = scrub(buf)
    if (ext === '.html') buf = injectInterface(buf)
  }
  return { buf, headers }
}
