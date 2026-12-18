import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { getStyleImageUrl } from '@/data/styleImageManifest'

const home = readFileSync('src/pages/Home.jsx', 'utf8')
const transformer = readFileSync('src/components/home/HomeColorTransformer.jsx', 'utf8')
const SLUGS = ['minimalismo', 'moderno', 'industrial', 'contemporaneo', 'japandi', 'classico']

describe('home featured styles use the moodboard image source', () => {
  it.each(SLUGS)('card %s resolves through getStyleImageUrl, like the moodboard StyleCard', (slug) => {
    expect(home).toContain(`${slug}: buildHomeStyleCardImage('${slug}')`)
    expect(getStyleImageUrl({ slug, variant: 'card' })).toMatch(new RegExp(`/images/estilos/${slug}\\.webp$`))
  })

  it('no longer hardcodes Unsplash photos for the style cards', () => {
    const block = home.slice(home.indexOf('const HOME_STYLE_CARD_IMAGES'), home.indexOf('const logosNucleos'))
    expect(block).not.toContain('unsplash.com')
  })
})

describe('home styles label and image set', () => {
  const total = readdirSync('src/content/estilos').filter((f) => f.endsWith('.md')).length
  const locales = ['pt-BR', 'en', 'es', 'fr', 'zh-CN']

  it.each(locales)('%s "view all styles" label states the real catalogue size', (locale) => {
    const json = JSON.parse(readFileSync(`src/i18n/locales/${locale}.json`, 'utf8'))
    expect(json.homeUi.styles.all).toContain(String(total))
  })
})

describe('home colour comparer', () => {
  it('exposes the comparer as a keyboard-operable slider', () => {
    expect(transformer).toContain('role="slider"')
    expect(transformer).toContain('aria-valuenow')
    expect(transformer).toContain("event.key === 'ArrowRight'")
  })

  it('defaults to the real Cloudinary cloud and unsigned preset, never the demo account', () => {
    expect(transformer).toContain("VITE_CLOUDINARY_CLOUD_NAME || 'dwukfmgrd'")
    expect(transformer).toContain("VITE_CLOUDINARY_UPLOAD_PRESET || 'wg_unsigned'")
    expect(transformer).not.toContain("|| 'demo'")
  })

  it('previews the palette by tint when Cloudinary did not recolour the image', () => {
    expect(transformer).toContain('!recolorReady')
    expect(transformer).toContain('RECOLOR_MAX_ATTEMPTS')
    expect(transformer).toContain('probe.onload')
    expect(transformer).toContain("mixBlendMode: 'color'")
    expect(transformer).toContain('data-palette-preview')
  })
})
