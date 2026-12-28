import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createStaticHandler } from './staticFiles.mjs'

function mockRes() {
  return {
    status: null,
    headers: null,
    body: null,
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
      return this
    },
    end(payload) {
      this.body = payload ?? null
    },
  }
}

test('createStaticHandler blocks path traversal, NUL bytes, and hidden dotfiles', async () => {
  const distDir = await mkdtemp(path.join(os.tmpdir(), 'hv-static-'))
  try {
    await mkdir(path.join(distDir, '.vite'), { recursive: true })
    await mkdir(path.join(distDir, 'assets'), { recursive: true })
    await writeFile(path.join(distDir, '.vite', 'manifest.json'), '{"secret":true}')
    await writeFile(path.join(distDir, 'assets', 'clip.mp4'), Buffer.from('0123456789abcdef'))

    const { serveStatic } = createStaticHandler({ distDir })

    // Traversal outside distDir
    const rTraversal = mockRes()
    assert.equal(await serveStatic({ method: 'GET', headers: {} }, rTraversal, '/%2e%2e/package.json'), true)
    assert.equal(rTraversal.status, 403)

    // NUL byte rejected with 400
    const rNul = mockRes()
    assert.equal(await serveStatic({ method: 'GET', headers: {} }, rNul, '/assets/clip.mp4%00.png'), true)
    assert.equal(rNul.status, 400)

    // Malformed percent encoding -> 400
    const rBadPct = mockRes()
    assert.equal(await serveStatic({ method: 'GET', headers: {} }, rBadPct, '/%E0%A4%A'), true)
    assert.equal(rBadPct.status, 400)

    // Hidden dotfile (.vite/manifest.json) is never served
    const rHidden = mockRes()
    assert.equal(await serveStatic({ method: 'GET', headers: {} }, rHidden, '/.vite/manifest.json'), false)

    // Missing /assets/* returns 404
    const rMissingAsset = mockRes()
    assert.equal(await serveStatic({ method: 'GET', headers: {} }, rMissingAsset, '/assets/missing.js'), true)
    assert.equal(rMissingAsset.status, 404)

    // Valid binary asset supports Byte-Range (206), invalid range (416), and ETag (304)
    const rFull = mockRes()
    assert.equal(await serveStatic({ method: 'GET', headers: {} }, rFull, '/assets/clip.mp4'), true)
    assert.equal(rFull.status, 200)
    assert.equal(rFull.headers['Accept-Ranges'], 'bytes')
    const etag = rFull.headers.ETag

    const r304 = mockRes()
    assert.equal(
      await serveStatic({ method: 'GET', headers: { 'if-none-match': etag } }, r304, '/assets/clip.mp4'),
      true,
    )
    assert.equal(r304.status, 304)

    const r206 = mockRes()
    assert.equal(
      await serveStatic({ method: 'GET', headers: { range: 'bytes=2-5' } }, r206, '/assets/clip.mp4'),
      true,
    )
    assert.equal(r206.status, 206)
    assert.equal(r206.headers['Content-Range'], 'bytes 2-5/16')
    assert.equal(r206.body.toString('utf8'), '2345')

    const r416 = mockRes()
    assert.equal(
      await serveStatic({ method: 'GET', headers: { range: 'bytes=99-120' } }, r416, '/assets/clip.mp4'),
      true,
    )
    assert.equal(r416.status, 416)
  } finally {
    await rm(distDir, { recursive: true, force: true })
  }
})
