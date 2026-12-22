import assert from 'node:assert/strict'
import test from 'node:test'
import { renderJsonLdScript, serializeJsonLd } from './jsonld.mjs'

// امنیت و اعتبار تگ JSON-LD: هیچ ورودی کاربر نباید تگ script را ببندد.

const article = {
  '@context': 'https://schema.org',
  '@type': 'NewsArticle',
  headline: 'خبر',
}

test('serializeJsonLd keeps valid JSON and escapes script-breaking characters', () => {
  const payload = serializeJsonLd({
    ...article,
    headline: '</script><img src=x onerror=1>',
    description: 'A & B \u2028 line',
  })

  assert.ok(!payload.includes('</script>'))
  assert.ok(!payload.includes('<img'))
  assert.ok(payload.includes('\\u003c'))
  assert.ok(payload.includes('\\u0026'))
  assert.ok(payload.includes('\\u2028'))

  const parsed = JSON.parse(payload)
  assert.equal(parsed.headline, '</script><img src=x onerror=1>')
  assert.equal(parsed.description, 'A & B \u2028 line')
})

test('renderJsonLdScript emits one script tag per node', () => {
  const html = renderJsonLdScript([
    article,
    { ...article, '@type': 'BreadcrumbList' },
    { '@context': 'https://schema.org', '@type': ['Organization', 'NewsMediaOrganization'], name: 'Hamvatan' },
  ])
  assert.equal((html.match(/<script type="application\/ld\+json">/g) ?? []).length, 3)
  assert.ok(html.includes('"@type":"NewsArticle"'))
  assert.ok(html.includes('"@type":"BreadcrumbList"'))
  assert.ok(html.includes('"@type":["Organization","NewsMediaOrganization"]'))
})

test('renderJsonLdScript skips invalid nodes and handles empty input', () => {
  assert.equal(renderJsonLdScript([]), '')
  assert.equal(renderJsonLdScript(null), '')
  assert.equal(
    renderJsonLdScript([null, 'x', {}, { '@type': 'Thing' }, { '@context': 'https://schema.org' }, { '@context': 'https://schema.org', '@type': [] }, article])
      .split('application/ld+json').length - 1,
    1,
  )
})
