import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isLoopbackAddress,
  isTrustedProxyPeer,
  parseOriginTrustProxy,
  parseTrustProxyHops,
  resolveForwardedClientIp,
} from './forwardedIp.mjs'

test('ignores X-Forwarded-For even on loopback when TRUST_PROXY is disabled', () => {
  const trustConfig = parseOriginTrustProxy('')
  assert.equal(
    resolveForwardedClientIp({
      peer: '127.0.0.1',
      forwardedFor: '203.0.113.9, 198.51.100.4',
      trustConfig,
    }),
    '127.0.0.1',
  )
  assert.equal(
    resolveForwardedClientIp({
      peer: '::1',
      forwardedFor: '1.2.3.4',
      trustConfig: parseOriginTrustProxy('false'),
    }),
    '::1',
  )
})

test('selects rightmost proxy-appended IP instead of spoofable leftmost IP when trusted', () => {
  const trustConfig = parseOriginTrustProxy('loopback')
  // Spoofed client header "1.2.3.4" + real IP appended by reverse proxy "198.51.100.42"
  assert.equal(
    resolveForwardedClientIp({
      peer: '127.0.0.1',
      forwardedFor: '1.2.3.4, 198.51.100.42',
      trustConfig,
      hops: 1,
    }),
    '198.51.100.42',
  )

  // Non-loopback peer is rejected under TRUST_PROXY=loopback
  assert.equal(
    resolveForwardedClientIp({
      peer: '198.51.100.7',
      forwardedFor: '1.2.3.4',
      trustConfig,
      hops: 1,
    }),
    '198.51.100.7',
  )
})

test('supports multi-hop reverse proxies and explicit peer allow-lists', () => {
  const trustConfig = parseOriginTrustProxy('10.0.0.2, 10.0.0.3')
  assert.equal(isTrustedProxyPeer('::ffff:10.0.0.2', trustConfig), true)
  assert.equal(isTrustedProxyPeer('10.0.0.9', trustConfig), false)
  assert.equal(
    resolveForwardedClientIp({
      peer: '::ffff:10.0.0.2',
      forwardedFor: '9.9.9.9, 198.51.100.55, 172.68.10.1',
      trustConfig,
      hops: 2,
    }),
    '198.51.100.55',
  )
  assert.equal(parseTrustProxyHops('2'), 2)
  assert.equal(parseTrustProxyHops('0'), 1)
  assert.equal(isLoopbackAddress('::ffff:127.0.0.1'), true)
})
