import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('committed style images', () => {
  it('has one distinct image per style (no duplicated files)', () => {
    const total = readdirSync('src/content/estilos').filter((f) => f.endsWith('.md')).length
    const hashes = readdirSync('public/images/estilos')
      .filter((f) => f.endsWith('.webp'))
      .map((f) => createHash('sha1').update(readFileSync('public/images/estilos/' + f)).digest('hex'))
    expect(new Set(hashes).size).toBe(hashes.length)
    expect(hashes.length).toBe(total)
  })
})
