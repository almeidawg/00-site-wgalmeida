import React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import i18n from '@/i18n'
import WGConsentBanner from '@/components/WGConsentBanner'
import { readBrowserConsent } from '@/lib/wgConsent'

const mount = () => render(<BrowserRouter><WGConsentBanner /></BrowserRouter>)
beforeEach(async () => {
  window.history.replaceState(null, '', '/')
  window.localStorage.clear()
  await i18n.changeLanguage('pt-BR')
})
afterEach(() => cleanup())

describe('WGConsentBanner', () => {
  it('shows independent unchecked optional choices and remembers rejection', () => {
    mount()
    expect(screen.getByRole('checkbox', { name:'Análise de desempenho' }).checked).toBe(false)
    expect(screen.getByRole('checkbox', { name:'Marketing e publicidade' }).checked).toBe(false)
    fireEvent.click(screen.getByRole('button', { name:'Recusar opcionais' }))
    expect(readBrowserConsent()).toMatchObject({ analytics:false, marketing:false })
    expect(screen.getByRole('button', { name:'Preferências de privacidade' })).toBeTruthy()
  })
  it('supports analytics-only then revocation through preferences', () => {
    mount()
    fireEvent.click(screen.getByRole('checkbox', { name:'Análise de desempenho' }))
    fireEvent.click(screen.getByRole('button', { name:'Salvar preferências' }))
    expect(readBrowserConsent()).toMatchObject({ analytics:true, marketing:false })
    fireEvent.click(screen.getByRole('button', { name:'Preferências de privacidade' }))
    fireEvent.click(screen.getByRole('button', { name:'Recusar opcionais' }))
    expect(readBrowserConsent()).toMatchObject({ analytics:false, marketing:false })
  })
  it('does not mount the consent banner in the private Moodboard document', () => {
    window.history.replaceState(null, '', '/moodboard/share')
    mount()
    expect(screen.queryByRole('complementary')).toBeNull()
  })
  it.each(['pt-BR','en','es','fr','zh-CN'])('renders localized choices in %s', async language => {
    await i18n.changeLanguage(language)
    mount()
    expect(screen.getByRole('button', { name:i18n.t('consent.reject') })).toBeTruthy()
    expect(screen.getByRole('button', { name:i18n.t('consent.accept') })).toBeTruthy()
    expect(screen.queryByText('consent.title')).toBeNull()
  })
})
