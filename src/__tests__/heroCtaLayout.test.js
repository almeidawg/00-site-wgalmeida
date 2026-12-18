import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const home = readFileSync('src/pages/Home.jsx', 'utf8')
const heroStart = home.indexOf('home-hero-title')
const hero = home.slice(heroStart, home.indexOf('</section>', heroStart))

describe('home hero layout', () => {
  it('keeps the two CTAs on one row on mobile', () => {
    expect(hero).toContain('absolute inset-x-0 bottom-[3.25rem]')
    expect(hero).toContain('flex flex-row flex-nowrap items-center justify-center gap-3 px-4 sm:gap-8')
    // short viewports (phone in landscape): CTAs return to normal flow so they never cover the subtitle
    expect(hero).toContain('[@media(max-height:720px)]:relative')
    expect(hero).toContain('[@media(max-height:720px)]:bottom-auto')
    expect(hero).not.toContain('ring-white/50')
    expect(hero).not.toContain('flex flex-col sm:flex-row items-center justify-center gap-8 pt-4')
  })

  it('renders the title with one colour dot per unit and no trailing period', () => {
    expect(hero).toContain("t('home.hero.title').replace(/[.。]\\s*$/, '')")
    expect(hero).toContain(".split('·')")
    expect(hero).toContain("['bg-wg-green', 'bg-wg-blue', 'bg-wg-brown']")
  })

  it('does not render the support paragraph under the subtitle', () => {
    expect(hero).toContain("t('home.hero.subtitle'")
    expect(hero).not.toContain("t('home.hero.support')")
  })
})
