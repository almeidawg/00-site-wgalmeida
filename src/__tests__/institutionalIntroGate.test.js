import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

const source = readFileSync('src/App.jsx', 'utf8')
const component = source.match(/function HomeWithIntro\(\) \{([\s\S]*?)\n\}\r?\n/)?.[1]
const initializer = component?.match(/useState\(\(\) => \{([\s\S]*?)\n {2}\}\)/)?.[1]

function initialIntro(search) {
  expect(initializer).toBeTruthy()
  const context = { URLSearchParams }
  if (search !== undefined) context.window = { location: { search } }
  // A denied storage API must not prevent institutional acquisition.
  Object.defineProperty(context, 'sessionStorage', {
    get() { throw new Error('Storage must not be required') },
  })
  return runInNewContext(`(() => {${initializer}})()`, context)
}

describe('institutional home acquisition gate', () => {
  it.each(['', '?utm_source=google', '?intro=0', '?intro=true', '?intro='])(
    'renders home by default for %s, including a fresh or storage-blocked session',
    search => expect(initialIntro(search)).toBe(false),
  )
  it('preserves explicit film opt-in', () => {
    expect(initialIntro('?intro=1')).toBe(true)
    expect(initialIntro('?utm_source=campaign&intro=1')).toBe(true)
  })
  it('does not gate server rendering on a browser', () => {
    expect(initialIntro(undefined)).toBe(false)
  })
  it('returns to home after the opt-in film and keeps the route wired', () => {
    expect(component).toMatch(/<PremiumCinematicIntro onComplete=\{\(\) => setShowIntro\(false\)\} \/>/)
    expect(component).toMatch(/return <Home \/>/)
    expect(component).not.toMatch(/sessionStorage|localStorage/)
    expect(source).toMatch(/<Route path="\/" element=\{isBuildTechHost \? <BuildTech \/> : <HomeWithIntro \/>\} \/>/)
  })
})
