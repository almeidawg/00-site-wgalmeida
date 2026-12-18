import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync('src/components/PremiumCinematicIntro.jsx', 'utf8')
const skip = source.match(/<button onClick=\{handleComplete\}[^>]*>/)?.[0] ?? ''
const replay = source.match(/<button[^>]*type="button"[^>]*onClick=\{\(event\)[\s\S]*?className="([^"]*)"/)?.[1] ?? ''

describe('intro skip button', () => {
  it('sits at the bottom centre, large enough to tap and readable', () => {
    expect(skip).toContain('absolute bottom-9 left-1/2')
    expect(skip).toContain('-translate-x-1/2')
    expect(skip).toContain('min-h-11')
    expect(skip).toContain('text-white/90')
    expect(skip).not.toContain('text-white/30')
    expect(skip).not.toContain('right-8 top-8')
  })

  it('moves the replay button above it so they never overlap', () => {
    expect(replay).toContain('bottom-28')
    expect(replay).not.toContain('bottom-14')
  })
})
