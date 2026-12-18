import { readFileSync } from 'node:fs'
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

describe('home colour comparer', () => {
  it('previews the palette by tint when Cloudinary did not recolour the image', () => {
    expect(transformer).toContain('!imageData?.publicId')
    expect(transformer).toContain("mixBlendMode: 'color'")
    expect(transformer).toContain('data-palette-preview')
  })
})
