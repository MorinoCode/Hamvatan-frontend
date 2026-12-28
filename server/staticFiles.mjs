/**
 * سرو فایل‌های استاتیک `dist/` با کش حافظه، ETag، Byte-Range و گارد پیمایش مسیر.
 */
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import {
  MIME_TYPES,
  SECURITY_HEADERS,
  cacheControlFor,
  etagMatches,
  isCompressible,
  parseByteRange,
  sendBuffer,
} from './httpUtil.mjs'

export function createStaticHandler({ distDir }) {
  const fileCache = new Map() // مسیر -> { body, type, etag }

  async function loadFile(filePath) {
    const cached = fileCache.get(filePath)
    if (cached) return cached

    const info = await stat(filePath)
    if (!info.isFile()) throw new Error('not a file')
    const body = await readFile(filePath)
    const record = {
      body,
      type: MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      etag: `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`,
    }
    fileCache.set(filePath, record)
    return record
  }

  async function serveStatic(req, res, pathname) {
    let relative
    try {
      relative = decodeURIComponent(pathname).replace(/^\/+/, '')
    } catch {
      res
        .writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
        .end('bad request')
      return true
    }
    if (relative.includes('\0')) {
      res
        .writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
        .end('bad request')
      return true
    }
    const filePath = path.resolve(distDir, relative)
    if (!filePath.startsWith(distDir + path.sep) && filePath !== distDir) {
      res.writeHead(403, SECURITY_HEADERS).end('forbidden')
      return true
    }
    if (relative.split(/[\\/]/).some((segment) => segment.startsWith('.'))) {
      return false
    }

    let record
    try {
      record = await loadFile(filePath)
    } catch {
      if (pathname.startsWith('/assets/')) {
        res
          .writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
          .end('asset not found')
        return true
      }
      return false
    }

    const cacheControl = cacheControlFor(pathname)
    const supportsRange = !isCompressible(record.type)
    const rangeHeader = req.headers.range
    const ifRange = req.headers['if-range']
    const rangeAllowed =
      supportsRange && rangeHeader && (!ifRange || etagMatches(ifRange, record.etag))

    if (etagMatches(req.headers['if-none-match'], record.etag) && !rangeAllowed) {
      res
        .writeHead(304, { ...SECURITY_HEADERS, ETag: record.etag, 'Cache-Control': cacheControl })
        .end()
      return true
    }

    if (rangeAllowed) {
      const range = parseByteRange(rangeHeader, record.body.length)
      if (range === null) {
        res
          .writeHead(416, {
            ...SECURITY_HEADERS,
            'Content-Range': `bytes */${record.body.length}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': cacheControl,
          })
          .end()
        return true
      }
      if (range !== 'ignore') {
        const slice = record.body.subarray(range.start, range.end + 1)
        sendBuffer(req, res, {
          status: 206,
          headers: {
            'Content-Type': record.type,
            'Cache-Control': cacheControl,
            'Accept-Ranges': 'bytes',
            'Content-Range': `bytes ${range.start}-${range.end}/${record.body.length}`,
          },
          body: slice,
          etag: record.etag,
          compress: false,
        })
        return true
      }
    }

    sendBuffer(req, res, {
      headers: {
        'Content-Type': record.type,
        'Cache-Control': cacheControl,
        ...(supportsRange ? { 'Accept-Ranges': 'bytes' } : {}),
      },
      body: record.body,
      etag: record.etag,
    })
    return true
  }

  return { serveStatic }
}
