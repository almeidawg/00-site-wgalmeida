import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { isMentoriaPrelaunchTrackingBlocked, isMentoriaPrelaunchRoute, pushDataLayerEvent, trackEvent } from '@/lib/analytics'
import { track } from '@vercel/analytics'
import { saveBrowserConsent } from '@/lib/wgConsent'

vi.mock('@vercel/analytics', () => ({ track: vi.fn() }))
afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

function executeInitialTrackerScript(hostname, pathname = '/') {
  const html = readFileSync('index.html', 'utf8')
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
  expect(script).toBeTruthy()
  const listeners = []
  runInNewContext(script, {
    globalThis: {
      location: { hostname, pathname, protocol: 'https:' },
      addEventListener: (name) => listeners.push(name),
      removeEventListener: () => {},
    },
    document: {},
  })
  return listeners
}
describe('mentoria analytics: trava LGPD antes da aprovação', () => {
  it('bloqueia GTM e Pinterest do HTML no host dedicado antes de interação', () => {
    expect(executeInitialTrackerScript('mentoria.wgalmeida.com.br')).toEqual([])
    expect(executeInitialTrackerScript('mentoria.wgalmeida.com.br.')).toEqual([])
  })
  it('bloqueia também rastreadores das rotas legadas da mentoria no site institucional', () => {
    for (const pathname of ['/mentoria-construcao', '/mentoria-construcao/abordagens', '/mentoria-construcao/proposta-modelo']) {
      expect(executeInitialTrackerScript('wgalmeida.com.br', pathname)).toEqual([])
      expect(isMentoriaPrelaunchRoute(pathname)).toBe(true)
    }
    expect(isMentoriaPrelaunchRoute('/mentoria-construcao-evil')).toBe(false)
  })
  it('mantém dataLayer e Vercel Analytics bloqueados no legado da mentoria', () => {
    vi.stubGlobal('window', { location: {hostname:'wgalmeida.com.br', pathname:'/mentoria-construcao'}, dataLayer: [] })
    trackEvent('whatsapp_click', { target:'fundador' })
    expect(window.dataLayer).toHaveLength(0)
    expect(track).not.toHaveBeenCalled()
  })
  it('não instala rastreadores implícitos no domínio institucional antes do consentimento', () => {
    expect(executeInitialTrackerScript('wgalmeida.com.br')).toEqual([])
    expect(executeInitialTrackerScript('www.wgalmeida.com.br')).toEqual([])
    expect(executeInitialTrackerScript('localhost')).toEqual([])
    const html = readFileSync('index.html', 'utf8')
    expect(html).not.toMatch(/googletagmanager[.]com|s[.]pinimg[.]com|ct[.]pinterest[.]com/)
  })
  it('nao inclui pixels de terceiros no HTML noscript quando JavaScript esta desativado', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).not.toMatch(/<noscript>.*(?:googletagmanager[.]com|ct[.]pinterest[.]com)/is)
  })
  it('protege a indexacao via header HTTP, sem depender do React ou JavaScript', () => {
    const rules = JSON.parse(readFileSync('vercel.json', 'utf8')).headers
    const noindexRules = rules.filter((rule) => rule.headers.some((header) =>
      header.key === 'X-Robots-Tag' && header.value === 'noindex, nofollow'))
    expect(noindexRules.find((rule) => rule.source === '/(.*)' &&
      rule.has?.some((item) => item.type === 'host' && item.value === 'mentoria.wgalmeida.com.br'))).toBeDefined()
    expect(noindexRules.some((rule) => rule.source === '/mentoria-construcao')).toBe(true)
    expect(noindexRules.some((rule) => rule.source === '/mentoria-construcao/:path*')).toBe(true)
    expect(noindexRules.every((rule) => rule.source !== '/(.*)' || rule.has?.length)).toBe(true)
  })
  it('identifica somente host exato e rejeita domínios com sufixo malicioso', () => {
    expect(isMentoriaPrelaunchTrackingBlocked('MENTORIA.WGALMEIDA.COM.BR')).toBe(true)
    expect(isMentoriaPrelaunchTrackingBlocked('mentoria.wgalmeida.com.br.evil.example')).toBe(false)
    expect(isMentoriaPrelaunchTrackingBlocked('wgalmeida.com.br')).toBe(false)
  })
  it('não envia eventos para dataLayer nem Vercel Analytics no subdomínio', () => {
    vi.stubGlobal('window', { location: { hostname:'mentoria.wgalmeida.com.br', pathname:'/' }, dataLayer: [] })
    trackEvent('whatsapp_click', { target:'fundador' })
    pushDataLayerEvent('cta_click', { context:'mentoria' })
    expect(window.dataLayer).toHaveLength(0)
    expect(track).not.toHaveBeenCalled()
  })
  it('mede somente depois de escolha explícita e mantém GTM em hold', () => {
    const storage = () => {
      const values = new Map()
      return { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) }
    }
    const win = {
      location: { href:'https://wgalmeida.com.br/sobre', hostname:'wgalmeida.com.br', pathname:'/sobre' },
      localStorage:storage(), sessionStorage:storage(), dispatchEvent:vi.fn(), dataLayer:[]
    }
    vi.stubGlobal('window', win)
    trackEvent('cta_click', { source:'cta' })
    expect(track).not.toHaveBeenCalled()
    expect(saveBrowserConsent({ analytics:true, marketing:false }, win)).toBe(true)
    trackEvent('cta_click', { source:'cta' })
    expect(window.dataLayer).toHaveLength(0)
    expect(track).toHaveBeenCalledWith('cta_click', { page_path:'/sobre' })
    expect(saveBrowserConsent({ analytics:false, marketing:false }, win)).toBe(true)
    trackEvent('cta_click')
    expect(track).toHaveBeenCalledTimes(1)
  })
})
