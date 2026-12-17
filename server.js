// Local server for the offline Kitora site (landing + mirrored app pages).
// Usage: node server.js [port]   (default 3000)
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { findTarget, prepareFile, redirectFor } from './kitora-core.mjs'

const BASE = path.dirname(fileURLToPath(import.meta.url))
const MIRROR = path.join(BASE, 'mirror')
const LANDING = path.join(BASE, 'index.html')
const PORT = Number(process.argv[2] || 3000)

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  const pathname = url.pathname

  const redirect = redirectFor(pathname, url.search)
  if (redirect) {
    res.writeHead(redirect.status, { Location: redirect.location })
    res.end()
    return
  }

  const target = await findTarget({ baseDir: BASE, mirrorDir: MIRROR, landingFile: LANDING, pathname })
  if (!target) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not found: ' + pathname)
    return
  }

  const transform = target !== LANDING
  if (req.method === 'HEAD') {
    const prepared = await prepareFile(target, { transform }).catch(() => null)
    if (!prepared) {
      res.writeHead(500)
      res.end()
      return
    }
    res.writeHead(200, prepared.headers)
    res.end()
    return
  }

  try {
    const { buf, headers } = await prepareFile(target, { transform })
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
