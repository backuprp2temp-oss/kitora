// Vercel Routing Middleware entrypoint. Reproduces server.js at request time:
// mirrored HTML and RSC payloads in mirror/ are read-only; Kitora chrome and
// exact-length metadata cleanup are applied to the response only.

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { next } from '@vercel/functions'
import { findTarget, prepareFile, redirectFor } from './kitora-core.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const STATIC_PASSTHROUGH = new Set(['/favicon.svg', '/share.jpg', '/sw.js'])

// Root files served statically by Vercel; mirrored pages are read from the
// copy of mirror/ bundled with this function via includeFiles.
async function findMirror() {
  const candidates = [
    path.join(process.cwd(), 'mirror'),
    path.join(HERE, 'mirror'),
    path.join(HERE, '..', 'mirror'),
  ]
  for (const candidate of candidates) {
    try {
      const st = await fs.stat(candidate)
      if (st.isDirectory()) return candidate
    } catch { /* try next */ }
  }
  return null
}

let mirrorPromise
function mirrorDir() {
  if (!mirrorPromise) mirrorPromise = findMirror()
  return mirrorPromise
}

export default async function proxy(request) {
  const url = new URL(request.url)
  const pathname = url.pathname

  // Landing page, its root assets, and /assets/* are served statically by
  // Vercel. The matcher skips /assets/*; these checks keep direct invocations
  // safe as well.
  if (pathname === '/' || pathname === '/index.html' || STATIC_PASSTHROUGH.has(pathname)) {
    return next()
  }
  if (pathname === '/assets' || pathname.startsWith('/assets/')) return next()

  // Old direct /mirror/... URLs from the previous static deployment.
  if (pathname === '/mirror' || pathname.startsWith('/mirror/')) {
    let stripped = pathname.slice('/mirror'.length) || '/'
    if (stripped === '/index.html') stripped = '/'
    return new Response(null, {
      status: 308,
      headers: { Location: stripped + url.search, 'Cache-Control': 'no-store' },
    })
  }

  const redirect = redirectFor(pathname, url.search)
  if (redirect) {
    return new Response(null, {
      status: redirect.status,
      headers: { Location: redirect.location, 'Cache-Control': 'no-store' },
    })
  }

  const mirror = await mirrorDir()
  if (!mirror) {
    return new Response('Mirror files are unavailable', {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  const target = await findTarget({
    baseDir: path.dirname(mirror),
    mirrorDir: mirror,
    landingFile: null,
    pathname,
  })
  if (!target) {
    return new Response('Not found: ' + pathname, {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  const isHead = request.method === 'HEAD'
  const ext = path.extname(target).toLowerCase()
  let cacheControl = 'no-store'
  if (pathname.startsWith('/_next/static/')) {
    cacheControl = 'public, max-age=31536000, immutable'
  } else if (ext && ext !== '.html' && ext !== '.txt' && ext !== '.json') {
    cacheControl = 'public, max-age=86400'
  }
  try {
    const { buf, headers } = await prepareFile(target, { cacheControl })
    return new Response(isHead ? null : new Uint8Array(buf), { status: 200, headers })
  } catch (e) {
    return new Response(String(e), {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
}
