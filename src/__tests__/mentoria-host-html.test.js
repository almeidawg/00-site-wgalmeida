import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { buildMentoriaHostHtml, landingPreloadTags, MENTORIA_OG_IMAGE, MENTORIA_HERO } from '../../tools/build-mentoria-host-html.mjs'

const root = process.cwd()
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8')

describe('HTML estatico do host da mentoria', () => {
  const html = buildMentoriaHostHtml(indexHtml)

  it('troca titulo, canonical e cartao de compartilhamento para a mentoria', () => {
    expect(html).toContain('<title>Mentoria Estratégica Individual | Grupo WG Almeida</title>')
    expect(html).toContain('<link rel="canonical" id="dynamic-canonical" href="https://mentoria.wgalmeida.com.br/" />')
    expect(html).toContain(`<meta property="og:image" content="${MENTORIA_OG_IMAGE}" />`)
    expect(html).not.toContain('og-home-1200x630.jpg')
    expect(html).not.toMatch(/og:title" content="Grupo WG Almeida \|/)
  })

  it('mantem noindex e pre-carrega a foto principal', () => {
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(html).toContain(`<link rel="preload" as="image" href="${MENTORIA_HERO}" fetchpriority="high" type="image/webp" />`)
  })

  it('aceita o canonical sem id que o build-seo-routes deixa no dist', () => {
    const dist = indexHtml.replace(' id="dynamic-canonical"', '')
    expect(dist).not.toContain('dynamic-canonical" href')
    expect(buildMentoriaHostHtml(dist)).toContain('href="https://mentoria.wgalmeida.com.br/"')
  })

  it('falha alto se o modelo perder uma tag esperada', () => {
    expect(() => buildMentoriaHostHtml('<html><head></head></html>')).toThrow(/tag nao encontrada/)
  })
})

describe('pre-carga dos chunks da landing', () => {
  const landing = 'MentoriaConstrucaoLanding-AbC123.js'
  const files = ['index-a.js', landing, 'MentoriaConstrucaoLanding-AbC123.css', 'MentoriaConstrucaoLanding-AbC123.js.br', 'SEO-Xy9.js', 'useNoindexBaseMeta-Q1.js']
  const sources = {
    [landing]: 'import "./SEO-Xy9.js"; import "./useNoindexBaseMeta-Q1.js"; import "./index-a.js";',
    'SEO-Xy9.js': 'export const seo = true;',
    'useNoindexBaseMeta-Q1.js': 'export const noindex = true;',
    'index-a.js': 'export const app = true;',
  }
  const readAsset = (file) => sources[file]
  const entryHtml = '<script type="module" src="/assets/index-a.js"></script>'
  it('precarrega os imports reais, sem duplicar o entrypoint nem incluir css/compactados', () => {
    const tags = landingPreloadTags(files, readAsset, entryHtml)
    expect(tags).toHaveLength(3)
    expect(tags.every((t) => t.startsWith('<link rel="modulepreload" crossorigin href="/assets/'))).toBe(true)
    expect(tags.join('')).not.toMatch(/\.css|\.br|index-a\.js/)
  })
  it('entra no head logo apos a foto', () => {
    const html = buildMentoriaHostHtml(indexHtml, landingPreloadTags(files, readAsset, entryHtml))
    expect(html.indexOf('rel="preload" as="image"')).toBeLessThan(html.indexOf(landing))
  })
  it('aceita SEO absorvido pelo entrypoint sem inventar um chunk separado', () => {
    const merged = { ...sources, [landing]: 'import "./index-a.js"; import "./useNoindexBaseMeta-Q1.js";' }
    const tags = landingPreloadTags(files.filter((f) => f !== 'SEO-Xy9.js'), (f) => merged[f], entryHtml)
    expect(tags).toHaveLength(2)
    expect(tags.join('')).not.toContain('SEO-')
  })
  it('falha alto se a landing ou qualquer import real sumir ou duplicar', () => {
    expect(() => landingPreloadTags(['index-a.js'], readAsset)).toThrow(/esperado 1 arquivo/)
    expect(() => landingPreloadTags([...files, landing], readAsset)).toThrow(/esperado 1 arquivo/)
    expect(() => landingPreloadTags(files.filter((f) => f !== 'SEO-Xy9.js'), readAsset, entryHtml)).toThrow(/esperado 1 arquivo/)
    expect(() => landingPreloadTags([...files, 'SEO-Xy9.js'], readAsset, entryHtml)).toThrow(/esperado 1 arquivo/)
  })
  it('valida imports transitivos e rejeita caminhos externos ou inseguros', () => {
    const nested = { ...sources, 'SEO-Xy9.js': 'export * from "./missing.js";' }
    expect(() => landingPreloadTags(files, (f) => nested[f], entryHtml)).toThrow(/missing\.js/)
    const unsafe = { ...sources, [landing]: 'import "../outside.js";' }
    expect(() => landingPreloadTags(files, (f) => unsafe[f], entryHtml)).toThrow(/import estático não local/)
  })
})

describe('vercel.json da mentoria', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'))
  it('reescreve a raiz do host da mentoria para mentoria.html antes do catch-all', () => {
    const idx = cfg.rewrites.findIndex((r) => r.destination === '/mentoria.html')
    expect(idx).toBeGreaterThanOrEqual(0)
    expect(cfg.rewrites[idx].source).toBe('/')
    expect(cfg.rewrites[idx].has[0].value).toBe('mentoria.wgalmeida.com.br')
    expect(idx).toBeLessThan(cfg.rewrites.findIndex((r) => r.destination === '/index.html'))
  })
  it('imagens e midias revalidam so depois de 1 dia, sem immutable', () => {
    for (const src of ['/images/(.*)', '/media/(.*)']) {
      const h = cfg.headers.find((x) => x.source === src)
      expect(h.headers[0].value).toMatch(/max-age=86400/)
      expect(h.headers[0].value).not.toMatch(/immutable/)
    }
  })
})