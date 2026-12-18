import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { getCommercialPackages, getCommercialPackageNumericRange, resolveCommercialTokens } from '../data/commercialGovernance.js'
import {
  buildCanonicalRouteSet,
  isDirectExecution,
  removeRejectedRouteArtifacts,
  resolveCommercialTokensInHtml,
  rewriteSitemapXml,
  postprocessSeoBuild,
} from '../../tools/seo-postprocess.mjs'

import { validateSeoDist } from '../../tools/seo-validate-dist.mjs'

import { applySeo } from '../../build-seo-routes.mjs'

import { createElement } from 'react'
import { render, cleanup } from '@testing-library/react'
import { Helmet, HelmetProvider } from 'react-helmet-async'

describe('installed Helmet canonical ownership contract', () => {
  const canonical = () => [...document.head.querySelectorAll('link[rel="canonical"]')]
  const href = 'https://wgalmeida.com.br/sobre'
  const mount = (url) => createElement(HelmetProvider, null,
    createElement(Helmet, { defer: false }, url
      ? createElement('link', { rel: 'canonical', href: url })
      : createElement('meta', { name: 'description', content: 'Route without SEO canonical' })))
  function withHead(callback) {
    const previous = document.head.innerHTML
    document.head.innerHTML = ''
    try { callback() } finally { cleanup(); document.head.innerHTML = previous }
  }

  it('reproduces duplicate canonical when static fallback is not Helmet-owned', () => {
    withHead(() => {
      document.head.innerHTML = '<link id="dynamic-canonical" rel="canonical" href="' + href + '">'
      render(mount(href))
      expect(canonical()).toHaveLength(2)
      expect(canonical().map(node => node.hasAttribute('data-rh'))).toEqual([false, true])
    })
  })

  it('adopts the native ownership marker and changes the canonical on route transition', () => {
    withHead(() => {
      document.head.innerHTML = '<link id="dynamic-canonical" rel="canonical" data-rh="true" href="' + href + '">'
      const view = render(mount(href))
      expect(canonical()).toHaveLength(1)
      expect(canonical()[0].getAttribute('href')).toBe(href)
      view.rerender(mount('https://wgalmeida.com.br/blog'))
      expect(canonical()).toHaveLength(1)
      expect(canonical()[0].getAttribute('href')).toBe('https://wgalmeida.com.br/blog')
    })
  })

  it('documents the fallback loss when ownership is transferred and the next route has no canonical', () => {
    withHead(() => {
      document.head.innerHTML = '<link id="dynamic-canonical" rel="canonical" data-rh="true" href="' + href + '">'
      const view = render(mount(href))
      expect(canonical()).toHaveLength(1)
      view.rerender(mount(null))
      expect(canonical()).toHaveLength(0)
      view.rerender(mount(href))
      expect(canonical()).toHaveLength(1)
    })
  })
})

import { canonicalForSiteHost } from '../lib/mentoriaDomain.js'

describe('proposed persistent canonical owner contract', () => {
  const base = 'https://wgalmeida.com.br'
  const canonical = () => [...document.head.querySelectorAll('link[rel="canonical"]')].map(node => node.getAttribute('href'))
  const helmet = (url) => createElement(Helmet, { defer: false }, createElement('link', { rel: 'canonical', href: url }))
  const tree = (host, route, override) => createElement(HelmetProvider, null,
    createElement('div', null,
      helmet(canonicalForSiteHost(host, route)),
      override ? helmet(override) : null))
  function withBootstrap(url, callback) {
    const previous = document.head.innerHTML
    document.head.innerHTML = '<link rel="canonical" id="dynamic-canonical" href="' + url + '"><meta name="robots" content="noindex, nofollow"><meta name="googlebot" content="noindex, nofollow">'
    // Transfer only the canonical, after the static host bootstrap has run.
    document.getElementById('dynamic-canonical').setAttribute('data-rh', 'true')
    try { callback() } finally { cleanup(); document.head.innerHTML = previous }
  }

  it('preserves a single canonical across override, route without SEO and remount', () => {
    withBootstrap(base + '/sobre', () => {
      expect(canonical()).toEqual([base + '/sobre'])
      const view = render(tree('wgalmeida.com.br', '/sobre', base + '/sobre'))
      expect(canonical()).toEqual([base + '/sobre'])
      view.rerender(tree('wgalmeida.com.br', '/product/fixture', base + '/product/fixture-canonical'))
      expect(canonical()).toEqual([base + '/product/fixture-canonical'])
      view.rerender(tree('wgalmeida.com.br', '/account', null))
      expect(canonical()).toEqual([base + '/account'])
      view.rerender(tree('wgalmeida.com.br', '/blog', base + '/blog'))
      expect(canonical()).toEqual([base + '/blog'])
    })
  })

  it('preserves Mentoria host canonical and does not assume ownership of base noindex metadata', () => {
    const host = 'mentoria.wgalmeida.com.br'
    const origin = 'https://' + host
    withBootstrap(origin + '/', () => {
      const view = render(tree(host, '/', origin + '/'))
      expect(canonical()).toEqual([origin + '/'])
      view.rerender(tree(host, '/mentoria-construcao/proposta-360', null))
      expect(canonical()).toEqual([origin + '/abordagens'])
      for (const name of ['robots', 'googlebot']) {
        const node = document.querySelector('meta[name="' + name + '"]')
        expect(node.getAttribute('content')).toBe('noindex, nofollow')
        expect(node.hasAttribute('data-rh')).toBe(false)
      }
    })
  })
})

describe('static SEO canonical generation', () => {
  const template = fs.readFileSync(path.resolve('index.html'), 'utf8')
  const config = { title: 'Pagina QA', description: 'Descricao QA' }
  const links = html => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('link[rel="canonical"]')]
  it('preserves actual privacy and host bootstrap scripts and critical head tags', () => {
    const output = applySeo(template, '/sobre', config)
    const scripts = [...template.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)].map(match => match[0])
    const protectedScripts = scripts.filter(script => script.includes('moodboardPath') || script.includes("getElementById('dynamic-canonical')"))
    expect(protectedScripts).toHaveLength(2)
    for (const script of protectedScripts) expect(output).toContain(script)
    const doc = new DOMParser().parseFromString(output, 'text/html')
    expect(doc.title).toBe(config.title)
    expect(doc.querySelector('meta[charset]')).not.toBeNull()
    expect(doc.querySelector('meta[name="viewport"]')).not.toBeNull()
    expect(doc.querySelector('meta[name="robots"]')).not.toBeNull()
    expect(links(output)).toHaveLength(1)
    expect(links(output)[0].getAttribute('href')).toBe('https://wgalmeida.com.br/sobre')
    expect(links(output)[0].id).toBe('dynamic-canonical')
  })

  it('inserts a missing static canonical and normalizes duplicate canonical tags', () => {
    const stripped = template.replace(/<link rel="canonical"[^>]*>/i, '')
    const inserted = applySeo(stripped, '/', config)
    expect(links(inserted)).toHaveLength(1)
    expect(links(inserted)[0].getAttribute('href')).toBe('https://wgalmeida.com.br/')
    expect(inserted.indexOf('id="dynamic-canonical"')).toBeLessThan(inserted.indexOf("getElementById('dynamic-canonical')"))
    const duplicate = template.replace('</head>', '<link href="https://example.invalid" rel="canonical"></head>')
    const output = applySeo(duplicate, '/blog', config)
    expect(links(output)).toHaveLength(1)
    expect(links(output)[0].getAttribute('href')).toBe('https://wgalmeida.com.br/blog')
  })
})

describe('SEO dist read-only gate', () => {
  const ns = 'http://www.sitemaps.org/schemas/sitemap/0.9'
  const base = 'https://wgalmeida.com.br'
  const page = (href, extra = '') => '<html><head><link rel="canonical" href="' + href + '">' + extra + '</head><body></body></html>'
  const sitemap = urls => '<urlset xmlns="' + ns + '">' + urls.map(url => '<url><loc>' + url + '</loc></url>').join('') + '</urlset>'
  async function withArtifact(run) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-seo-artifact-'))
    try {
      for (const folder of ['blog', 'estilos', 'sobre']) fs.mkdirSync(path.join(root, folder))
      fs.writeFileSync(path.join(root, 'index.html'), page(base + '/'))
      fs.writeFileSync(path.join(root, 'sobre', 'index.html'), page(base + '/sobre', '<script type="application/ld+json">{"@type":"WebPage"}</script>'))
      fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap([base, base + '/sobre']))
      fs.writeFileSync(path.join(root, 'sitemap-index.xml'), '<sitemapindex xmlns="' + ns + '"><sitemap><loc>' + base + '/sitemap.xml</loc></sitemap></sitemapindex>')
      await run(root)
    } finally { fs.rmSync(root, { recursive: true, force: true }) }
  }

  it('accepts a valid artifact without mutating it', async () => {
    await withArtifact(async root => {
      const file = path.join(root, 'sitemap.xml')
      const before = fs.readFileSync(file)
      expect(await validateSeoDist(root)).toMatchObject({ ok: true, routeCount: 2, errors: [] })
      expect(fs.readFileSync(file)).toEqual(before)
    })
  })

  it('rejects malformed XML and a missing indexed child', async () => {
    await withArtifact(async root => {
      fs.writeFileSync(path.join(root, 'sitemap.xml'), '<urlset>')
      fs.writeFileSync(path.join(root, 'sitemap-index.xml'), '<sitemapindex xmlns="' + ns + '"><sitemap><loc>' + base + '/sitemap.xml</loc></sitemap><sitemap><loc>' + base + '/video-sitemap.xml</loc></sitemap></sitemapindex>')
      const result = await validateSeoDist(root)
      expect(result.ok).toBe(false)
      expect(result.errors).toContain('invalid urlset XML: sitemap.xml')
      expect(result.errors).toContain('missing or unsafe: video-sitemap.xml')
    })
  })

  it('rejects duplicates, noncanonical destinations, missing HTML, noindex and invalid JSON-LD', async () => {
    await withArtifact(async root => {
      fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap([base, base + '/', base + '/sobre', base + '/missing', 'https://example.invalid/sobre']))
      fs.writeFileSync(path.join(root, 'sobre', 'index.html'), page(base + '/other', '<meta name="robots" content="noindex, follow"><script type="application/ld+json">{bad}</script>'))
      const result = await validateSeoDist(root)
      expect(result.ok).toBe(false)
      expect(result.errors).toEqual(expect.arrayContaining([
        'duplicate sitemap route: /', 'invalid canonical sitemap URL', 'missing or unsafe: missing/index.html',
        'canonical mismatch: /sobre', 'noindex route in sitemap: /sobre', 'invalid JSON-LD: /sobre',
      ]))
    })
  })
})

describe('seo postprocess', () => {
  it('preserves existing lastmod without inventing missing dates', () => {
    const routes = new Set(['/sobre', '/arquitetura'])
    const xml = '<urlset><url><loc>https://wgalmeida.com.br/sobre</loc><lastmod>2025-05-04</lastmod></url><url><loc>https://wgalmeida.com.br/arquitetura</loc></url></urlset>'
    const output = rewriteSitemapXml(xml, routes)
    expect(output).toContain('<lastmod>2025-05-04</lastmod>')
    expect(output.match(/<lastmod>/g)).toHaveLength(1)
  })

  it('retains only unique exact canonical URLs from the institutional origin', () => {
    const routes = new Set(['/', '/sobre'])
    const urls = [
      'https://example.invalid/sobre',
      'http://wgalmeida.com.br/sobre',
      'https://www.wgalmeida.com.br/sobre',
      'https://wgalmeida.com.br/sobre?ref=legacy',
      'https://wgalmeida.com.br/sobre#section',
      'https://wgalmeida.com.br/sobre/',
      'https://wgalmeida.com.br/sobre',
      'https://wgalmeida.com.br/sobre',
      'https://wgalmeida.com.br',
      'https://wgalmeida.com.br/',
    ]
    const xml = '<urlset>' + urls.map(url => '<url><loc>' + url + '</loc></url>').join('') + '</urlset>'
    const result = rewriteSitemapXml(xml, routes)
    expect([...result.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1])).toEqual([
      'https://wgalmeida.com.br/sobre', 'https://wgalmeida.com.br',
    ])
  })

  it('preserves public XML bytes while filtering generated sitemap', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-seo-source-regression-'))
    try {
      for (const dir of ['src', 'public', 'dist-qa']) fs.mkdirSync(path.join(root, dir))
      fs.writeFileSync(path.join(root, 'src', 'App.jsx'), '<Route path="/sobre" />')
      const original = Buffer.from('<urlset><url><loc>https://wgalmeida.com.br/legacy</loc></url></urlset>')
      const index = Buffer.from('<sitemapindex><sitemap><loc>https://wgalmeida.com.br/sitemap.xml</loc></sitemap></sitemapindex>')
      fs.writeFileSync(path.join(root, 'public', 'sitemap.xml'), original)
      fs.writeFileSync(path.join(root, 'public', 'sitemap-index.xml'), index)
      fs.writeFileSync(path.join(root, 'dist-qa', 'sitemap.xml'), '<urlset><url><loc>https://wgalmeida.com.br/sobre</loc><lastmod>2025-05-04</lastmod></url><url><loc>https://wgalmeida.com.br/legacy</loc></url></urlset>')
      expect(postprocessSeoBuild({ root, outDir: 'dist-qa' }).sitemapRoutes).toBe(1)
      const output = fs.readFileSync(path.join(root, 'dist-qa', 'sitemap.xml'), 'utf8')
      expect(output).toContain('<lastmod>2025-05-04</lastmod>')
      expect(output).not.toContain('/legacy')
      expect(fs.readFileSync(path.join(root, 'public', 'sitemap.xml'))).toEqual(original)
      expect(fs.readFileSync(path.join(root, 'public', 'sitemap-index.xml'))).toEqual(index)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })

  it('rejects missing generated sitemap rather than writing into public', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-seo-missing-regression-'))
    try {
      fs.mkdirSync(path.join(root, 'public'))
      fs.mkdirSync(path.join(root, 'dist-qa'))
      const original = '<urlset/>'
      fs.writeFileSync(path.join(root, 'public', 'sitemap.xml'), original)
      expect(() => postprocessSeoBuild({ root, outDir: 'dist-qa' })).toThrow('Generated sitemap.xml is missing')
      expect(fs.readFileSync(path.join(root, 'public', 'sitemap.xml'), 'utf8')).toBe(original)
      expect(fs.existsSync(path.join(root, 'dist-qa', 'sitemap.xml'))).toBe(false)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })

  it('runs SEO postprocess as part of verify:full', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'))

    expect(pkg.scripts['verify:full']).toContain('node ./tools/seo-postprocess.mjs dist')
  })
  it('detects direct CLI execution from a filesystem path and module URL', () => {
    const argvPath = path.resolve('tools/seo-postprocess.mjs')
    const moduleUrl = pathToFileURL(argvPath).href

    expect(isDirectExecution(argvPath, moduleUrl)).toBe(true)
  })
  it('resolves commercial governance tokens in generated HTML', () => {
    const html = '<p>{{COMMERCIAL_RANGE:iccri-reforma-civil-sp:essencial}}</p>'
    const resolved = resolveCommercialTokensInHtml(html)

    expect(resolved).toContain('Em homologação')
    expect(resolved).not.toMatch(/R\$\s*\d/)
    expect(getCommercialPackageNumericRange('iccri-reforma-civil-sp', 'essencial')).toEqual({ minValue: null, maxValue: null })
    expect(getCommercialPackages('iccri-reforma-civil-sp')).toHaveLength(4)
    expect(resolveCommercialTokens('{{COMMERCIAL_SUMMARY:iccri-reforma-civil-sp:essencial}}')).toContain('Em homologação')
    expect(resolveCommercialTokens('{{COMMERCIAL_RANGE:marcenaria-sob-medida:essencial}}')).toMatch(/R\$\s*\d/)
    expect(resolved).not.toContain('{{COMMERCIAL_RANGE:')
  })

  it('drops stale sitemap URLs that are not implemented routes or content routes', () => {
    const routes = buildCanonicalRouteSet({
      appSource: '<Route path="/" /><Route path="/sobre" /><Route\n path="/arquitetura" /><Route path="/blog/:slug" />',
      blogSlugs: ['custo-reforma-m2-sao-paulo'],
      styleSlugs: [],
    })

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://wgalmeida.com.br/sobre</loc></url>\n  <url><loc>https://wgalmeida.com.br/arquitetura</loc></url>\n  <url><loc>https://wgalmeida.com.br/blog/custo-reforma-m2-sao-paulo</loc></url>\n  <url><loc>https://wgalmeida.com.br/url-antiga-sem-rota</loc></url>\n</urlset>`

    const rewritten = rewriteSitemapXml(sitemap, routes, '2026-09-08')

    expect(rewritten).toContain('https://wgalmeida.com.br/sobre')
    expect(rewritten).toContain('https://wgalmeida.com.br/arquitetura')
    expect(rewritten).toContain('https://wgalmeida.com.br/blog/custo-reforma-m2-sao-paulo')
    expect(rewritten).not.toContain('url-antiga-sem-rota')
  })

  it('excludes redirect-only React routes from canonical sitemap routes', () => {
    const routes = buildCanonicalRouteSet({
      appSource: `
        <Route path="/moodboard" element={<MoodboardStudio />} />
        <Route path="/moodboard-generator" element={<Navigate to="/moodboard" replace />} />
      `,
      blogSlugs: [],
      styleSlugs: [],
    })

    expect(routes.has('/moodboard')).toBe(true)
    expect(routes.has('/moodboard-generator')).toBe(false)
  })

  it('removes generated 200 HTML artifacts for rejected sitemap routes', () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-seo-postprocess-'))
    const staleDir = path.join(outDir, 'url-antiga-sem-rota')
    fs.mkdirSync(staleDir, { recursive: true })
    fs.writeFileSync(path.join(staleDir, 'index.html'), '<html>stale</html>')
    fs.writeFileSync(path.join(outDir, 'url-antiga-sem-rota.html'), '<html>stale alias</html>')

    const removed = removeRejectedRouteArtifacts(outDir, ['/url-antiga-sem-rota'])

    expect(removed).toBe(2)
    expect(fs.existsSync(path.join(staleDir, 'index.html'))).toBe(false)
    expect(fs.existsSync(path.join(outDir, 'url-antiga-sem-rota.html'))).toBe(false)
  })
})
