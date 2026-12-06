import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  isMentoriaPrelaunchRoute, isMentoriaPrelaunchTrackingBlocked,
} from '@/lib/analytics'

describe('no-tracking de Vercel Insights nas rotas de pre-lancamento', () => {
  it('identifica site da mentoria e rotas compatíveis sem bloquear site institucional', () => {
    expect(isMentoriaPrelaunchTrackingBlocked('mentoria.wgalmeida.com.br')).toBe(true)
    expect(isMentoriaPrelaunchTrackingBlocked('mentoria.wgalmeida.com.br.attacker.test')).toBe(false)
    for (const p of [
      '/mentoria-construcao',
      '/mentoria-construcao/abordagens',
      '/mentoria-construcao/proposta-modelo',
    ]) expect(isMentoriaPrelaunchRoute(p)).toBe(true)
    for (const p of ['/', '/sobre', '/mentoria-construcao-evil', '/contato']) {
      expect(isMentoriaPrelaunchRoute(p)).toBe(false)
    }
  })
  it('gates Analytics and filters every outgoing event; holds Speed Insights pending homologation', () => {
    const code = readFileSync('src/components/DeferredClientEnhancements.jsx', 'utf8')
    expect(code).toContain('browserAnalyticsAllowed()')
    expect(code).toContain('beforeSend={filterVercelEvent}')
    expect(code).toContain('subscribeConsent')
    expect(code).not.toContain('<SpeedInsights')
  })
})
