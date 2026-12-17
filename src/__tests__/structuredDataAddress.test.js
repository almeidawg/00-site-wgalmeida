import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { SCHEMAS, composePageSchemas } from '../data/schemaConfig'

describe('structured data composition', () => {
  const fallback = SCHEMAS.breadcrumbAbout
  it('does not claim unverified prices or availability for software and uses the canonical Moodboard entity', () => {
    for (const schema of [SCHEMAS.softwareBuildTech, SCHEMAS.softwareMoodboard, SCHEMAS.softwareRoomVisualizer]) {
      expect(schema.offers).toBeUndefined()
    }
    const url = 'https://wgalmeida.com.br/moodboard'
    expect(SCHEMAS.softwareMoodboard.url).toBe(url)
    expect(SCHEMAS.softwareMoodboard['@id']).toBe(url + '#softwareapplication')
    const graph = SCHEMAS.knowledgeGraph['@graph']
    expect(graph.find(node => node['@id'] === url + '#softwareapplication')?.url).toBe(url)
    expect(JSON.stringify(graph)).not.toContain('/moodboard-generator#softwareapplication')
  })
  it('does not advertise a search endpoint not implemented by the Blog', () => {
    expect(SCHEMAS.website.potentialAction).toBeUndefined()
  })

  it('adds a fallback without modifying a frozen caller array or its entries', () => {
    const entry = Object.freeze({ '@type': 'WebPage' })
    const original = Object.freeze([entry])
    const first = composePageSchemas(original, fallback)
    const second = composePageSchemas(original, fallback)
    expect(first).toEqual([entry, fallback])
    expect(second).toEqual(first)
    expect(first).not.toBe(original)
    expect(original).toEqual([entry])
  })

  it.each([
    SCHEMAS.breadcrumbAbout,
    { '@graph': [{ '@type': ['Thing', 'https://schema.org/BreadcrumbList'] }] },
    { '@graph': [{ '@graph': [{ '@type': 'http://schema.org/BreadcrumbList' }] }] },
  ])('preserves authored breadcrumb nodes instead of appending another', (schema) => {
    const original = Object.freeze([schema])
    expect(composePageSchemas(original, fallback)).toEqual([schema])
  })

  it('accepts single schema and empty input without fabricating a home breadcrumb', () => {
    expect(composePageSchemas(null)).toEqual([])
    expect(composePageSchemas(SCHEMAS.website)).toEqual([SCHEMAS.website])
    expect(composePageSchemas(null, fallback)).toEqual([fallback])
  })
})

const root = path.resolve(process.cwd())
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')

const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)]
  .map((match) => JSON.parse(match[1]))

const findByType = (type) => jsonLd.find((entry) => entry?.['@type'] === type)

describe('public structured-data address', () => {
  it('uses the canonical WG address without stale postal or geo data', () => {
    const organization = findByType('Organization')
    const professionalService = findByType('ProfessionalService')

    expect(organization?.address).toMatchObject({
      '@type': 'PostalAddress',
      streetAddress: 'Rua Guararapes, 305',
      addressLocality: 'São Paulo',
      addressRegion: 'SP',
      addressCountry: 'BR',
    })

    expect(professionalService?.address).toMatchObject({
      '@type': 'PostalAddress',
      streetAddress: 'Rua Guararapes, 305',
      addressLocality: 'São Paulo',
      addressRegion: 'SP',
      addressCountry: 'BR',
    })

    expect(organization?.address?.postalCode).toBe('04561-000')
    expect(professionalService?.address?.postalCode).toBe('04561-000')
    expect(professionalService?.geo).toBeUndefined()
    expect(professionalService?.name).toBe('Grupo WG Almeida')
    expect(professionalService?.alternateName).toBe('WG Almeida Arquitetura')

    expect(html).not.toContain('Arquitetura Premium SP')
    expect(html).not.toContain('Escritório Arquitetura Jardins')

    expect(html).not.toContain('Brooklin Novo')
    expect(html).not.toContain('04571-000')
    expect(html).not.toContain('-23.6167')
    expect(html).not.toContain('-46.6945')
  })
})
