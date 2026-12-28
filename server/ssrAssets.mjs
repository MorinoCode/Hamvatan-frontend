/**
 * بارگذاری قالب HTML، مانیفست Vite و تولید بلوک CSS درون‌خطی برای SSR.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { escapeHtml } from './head.mjs'

export function createSsrAssetLoader({ distDir }) {
  const templatePath = path.join(distDir, 'index.html')
  const manifestPath = path.join(distDir, '.vite', 'manifest.json')

  let template = ''
  let templateBuffer = Buffer.alloc(0)
  let ssrTemplate = null
  let baseCssFiles = new Set()
  let baseCssText = ''
  let viteManifest = null
  const manifestCssText = new Map()

  async function readDistCss(file) {
    const rel = String(file).replace(/^\/+/, '')
    const resolved = path.resolve(distDir, rel)
    if (!resolved.startsWith(distDir + path.sep)) return null
    try {
      return (await readFile(resolved, 'utf8')).replace(/<\/style/gi, '<\\/style')
    } catch {
      return null
    }
  }

  async function loadTemplate() {
    template = await readFile(templatePath, 'utf8')
    templateBuffer = Buffer.from(template, 'utf8')
    const matchedFiles = new Set()
    const cssParts = []
    let stripped = template
    for (const match of template.matchAll(/<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>\s*/gi)) {
      const css = await readDistCss(match[1])
      if (css === null) continue
      matchedFiles.add(match[1].replace(/^\/+/, ''))
      cssParts.push(css)
      stripped = stripped.replace(match[0], '')
    }
    baseCssFiles = matchedFiles
    stripped = stripped.replace(/<link\s+rel="modulepreload"[^>]*>\s*/gi, '')
    const entrySources = []
    stripped = stripped.replace(
      /<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>\s*/gi,
      (_full, src) => {
        entrySources.push(src)
        return ''
      },
    )
    if (entrySources.length) {
      const srcsJson = JSON.stringify(entrySources)
      const loader = `<script>(function(){var s=${srcsJson},d=0;function go(){if(d)return;d=1;for(var i=0;i<s.length;i++){var el=document.createElement('script');el.type='module';el.crossOrigin='anonymous';el.src=s[i];document.body.appendChild(el)}}function arm(){if('PerformanceObserver'in window){try{var o=new PerformanceObserver(function(l){var e=l.getEntries();for(var i=0;i<e.length;i++){if(e[i].name==='first-contentful-paint'){o.disconnect();setTimeout(go,0);return}}});o.observe({type:'paint',buffered:true})}catch(x){}}setTimeout(go,350)}if(document.readyState==='complete')arm();else addEventListener('load',arm,{once:true});addEventListener('pointerdown',go,{once:true,passive:true});addEventListener('keydown',go,{once:true,passive:true})})()</script>`
      stripped = stripped.replace('</body>', () => `    ${loader}\n  </body>`)
    }
    baseCssText = cssParts.join('\n')
    ssrTemplate = stripped
  }

  async function loadManifest() {
    manifestCssText.clear()
    try {
      viteManifest = JSON.parse(await readFile(manifestPath, 'utf8'))
      const allCss = new Set()
      for (const entry of Object.values(viteManifest)) {
        for (const file of Array.isArray(entry?.css) ? entry.css : []) {
          allCss.add(file)
        }
      }
      await Promise.all(
        [...allCss].map(async (file) => {
          const css = await readDistCss(file)
          if (css !== null) manifestCssText.set(file, css)
        }),
      )
    } catch {
      viteManifest = null
    }
    return Boolean(viteManifest)
  }

  function collectManifestDeps(key, seen, cssFiles, jsFiles) {
    if (!viteManifest || !key || seen.has(key)) return
    seen.add(key)
    const entry = viteManifest[key]
    if (!entry || typeof entry !== 'object') return
    if (typeof entry.file === 'string' && entry.file.endsWith('.js')) {
      jsFiles.add(entry.file.replace(/^\/+/, ''))
    }
    for (const dep of Array.isArray(entry.imports) ? entry.imports : []) {
      collectManifestDeps(dep, seen, cssFiles, jsFiles)
    }
    for (const file of Array.isArray(entry.css) ? entry.css : []) {
      cssFiles.add(file)
    }
  }

  function routeStylesHtml(pageFile) {
    const inlineParts = baseCssText ? [baseCssText] : []
    const inlinedUrls = [...baseCssFiles].map((f) => '/' + String(f).replace(/^\/+/, ''))
    const fallbackLinks = []
    if (viteManifest && pageFile) {
      const cssFiles = new Set()
      const jsFiles = new Set()
      collectManifestDeps(pageFile, new Set(), cssFiles, jsFiles)
      for (const file of cssFiles) {
        const normalized = String(file).replace(/^\/+/, '')
        if (baseCssFiles.has(normalized)) continue
        const css = manifestCssText.get(file)
        if (css !== undefined) {
          inlineParts.push(css)
          inlinedUrls.push('/' + normalized)
        } else {
          fallbackLinks.push(
            `<link rel="stylesheet" crossorigin href="${escapeHtml('/' + normalized)}">`,
          )
        }
      }
    }
    const blocks = []
    if (inlineParts.length) {
      blocks.push(
        `<style data-ssr-css data-css="${escapeHtml(inlinedUrls.join(','))}">${inlineParts.join('\n')}</style>`,
      )
    }
    blocks.push(...fallbackLinks)
    return blocks.length ? `    ${blocks.join('\n    ')}\n` : ''
  }

  return {
    loadTemplate,
    loadManifest,
    routeStylesHtml,
    getSsrTemplate: () => ssrTemplate ?? template,
    getTemplateBuffer: () => templateBuffer,
  }
}
