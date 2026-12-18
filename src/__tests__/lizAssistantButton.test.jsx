import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync('src/components/LizAssistant.jsx', 'utf8')
const button = source.slice(source.indexOf('aria-label="Falar com a Liz"') - 700, source.indexOf('aria-label="Falar com a Liz"'))

describe('Liz floating button', () => {
  it('is orange in both the closed and the open state', () => {
    expect(button.match(/bg-wg-orange/g)?.length).toBeGreaterThanOrEqual(2)
    expect(button).not.toContain('from-slate-900')
    expect(button).not.toContain('bg-slate-900')
  })

  it('stays in the bottom right corner', () => {
    expect(source).toContain('fixed bottom-6 right-6 z-[100]')
  })
})
