import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseConsent, readConsent, saveConsent, effectiveConsent, institutionalTrackingAllowed, googleConsentSignals, SITE_WG_POLICY, safeMeasurementUrl, readBrowserConsent, saveBrowserConsent, browserAnalyticsAllowed, filterVercelEvent } from '@/lib/wgConsent'
import { trackEvent, pushDataLayerEvent } from '@/lib/analytics'
import { track } from '@vercel/analytics'

vi.mock('@vercel/analytics', () => ({ track: vi.fn() }))
const now = Date.parse('2026-12-06T18:00:00Z')
const site = 'https://wgalmeida.com.br/'
const p = SITE_WG_POLICY
const reject = { analytics:false, marketing:false }
const accept = { analytics:true, marketing:true }
const analyticsOnly = { analytics:true, marketing:false }
function store() {
  const values = new Map()
  return { getItem:k=>values.get(k) ?? null, setItem:(k,v)=>values.set(k,v), removeItem:k=>values.delete(k) }
}
function fakeWindow(href=site, storage=store()) {
  return { location:{href,pathname:new URL(href).pathname}, localStorage:storage, sessionStorage:store(), dispatchEvent:vi.fn() }
}
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); vi.useRealTimers() })

describe('WG consent institutional policy', () => {
  it('defaults to denied', () => expect(effectiveConsent(null,site,p,now)).toEqual(reject))
  it('persists independent purpose choices', () => {
    const s=store()
    expect(saveConsent(analyticsOnly,s,p,now).persisted).toBe(true)
    expect(effectiveConsent(readConsent(s,p,now),site,p,now)).toEqual(analyticsOnly)
  })
  it('maps independent Google signals without loading any tag', () => {
    expect(googleConsentSignals(analyticsOnly)).toEqual({analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
    expect(googleConsentSignals({analytics:false,marketing:true})).toEqual({analytics_storage:'denied',ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'})
  })
  it('rejects malformed, expired, future and wrong-policy records', () => {
    const r=saveConsent(accept,undefined,p,now).record
    for(const raw of [null,'','{','[]','null',JSON.stringify({...r,analytics:'true'}),JSON.stringify({...r,userId:'test'}),JSON.stringify({...r,version:2})]) expect(parseConsent(raw,p,now)).toBeNull()
    expect(parseConsent(JSON.stringify(r),p,now-1)).toBeNull()
    expect(parseConsent(JSON.stringify(r),p,now+p.maxAgeMs)).toBeNull()
    expect(parseConsent(JSON.stringify(r),{...p,id:'different'},now)).toBeNull()
  })
  it.each(['https://mentoria.wgalmeida.com.br/','https://wgalmeida.com.br/mentoria-construcao','https://wgalmeida.com.br/MENTORIA-CONSTRUCAO/abordagens','https://wgalmeida.com.br/%6dentoria-construcao','https://wgalmeida.com.br/mentoria-construcao%2Fabordagens','https://wgalmeida.com.br/%256dentoria-construcao','https://wgalmeida.com.br//mentoria-construcao','https://easyfood.wgalmeida.com.br/','https://wgalmeida.com.br.example.org/','http://wgalmeida.com.br/','https://wgalmeida.com.br:444/','https://user@wgalmeida.com.br/','bad-url'])('denies host/path %s', url => expect(institutionalTrackingAllowed(url)).toBe(false))
  it.each(['/moodboard','/moodboard/share','/clientes/example','/buildtech/clientes/example','/admin','/solicite-proposta?contact=private','/blog/article','/?private=value','/#fragment'])('holds non-inventoried or sensitive URL %s',path=>expect(safeMeasurementUrl('https://wgalmeida.com.br'+path)).toBeNull())
  it('accepts known institutional paths',()=>expect(safeMeasurementUrl(site+'arquitetura')).toBe(site+'arquitetura'))
  it('synchronously checks persisted decisions before sending and after revocation',()=>{
    const win=fakeWindow();vi.stubGlobal('window',win)
    expect(browserAnalyticsAllowed(win)).toBe(false)
    expect(filterVercelEvent({type:'pageview',url:site},win)).toBeNull()
    expect(saveBrowserConsent(analyticsOnly,win)).toBe(true)
    expect(browserAnalyticsAllowed(win)).toBe(true)
    expect(filterVercelEvent({type:'pageview',url:site},win)).toEqual({type:'pageview',url:site})
    expect(filterVercelEvent({type:'pageview',url:site,route:'private'},win)).toEqual({type:'pageview',url:site})
    expect(filterVercelEvent({type:'pageview',url:site+'sobre'},win)).toBeNull()
    expect(filterVercelEvent({type:'vital',url:site},win)).toBeNull()
    trackEvent('cta_click',{target:'https://example.org/?personal=x',cta_label:'private',page_path:'/wrong'})
    expect(track).toHaveBeenCalledWith('cta_click',{page_path:'/'})
    expect(saveBrowserConsent(reject,win)).toBe(true)
    expect(filterVercelEvent({type:'pageview',url:site},win)).toBeNull()
    trackEvent('cta_click')
    expect(track).toHaveBeenCalledTimes(1)
    expect(readBrowserConsent(win).analytics).toBe(false)
  })
  it('blocks private routes and changed storage immediately',()=>{
    const win=fakeWindow();expect(saveBrowserConsent(accept,win)).toBe(true)
    win.location.href=site+'moodboard/share'
    expect(filterVercelEvent({type:'pageview',url:site},win)).toBeNull()
    win.location.href=site
    win.localStorage.removeItem(p.storageKey)
    expect(browserAnalyticsAllowed(win)).toBe(false)
  })
  it('fails closed if a stored grant cannot be replaced',()=>{
    const win=fakeWindow();expect(saveBrowserConsent(accept,win)).toBe(true)
    const storage=win.localStorage
    win.localStorage={...storage,removeItem:()=>{throw new Error('blocked')}}
    expect(saveBrowserConsent(reject,win)).toBe(false)
    expect(browserAnalyticsAllowed(win)).toBe(false)
    expect(win.sessionStorage.getItem('wg_institutional_consent_block_v1')).toBe('1')
    win.localStorage=storage
    expect(saveBrowserConsent(reject,win)).toBe(true)
    expect(browserAnalyticsAllowed(win)).toBe(false)
  })
  it('does not queue dataLayer events before GTM is homologated',()=>{
    const win=fakeWindow();win.dataLayer=[];vi.stubGlobal('window',win)
    expect(saveBrowserConsent(accept,win)).toBe(true)
    pushDataLayerEvent('cta_click',{target:'test'})
    expect(win.dataLayer).toEqual([])
  })
  it('removes implicit HTML tag loaders/prefetch while keeping private-share bootstrap',()=>{
    const html=readFileSync('index.html','utf8')
    expect(html).not.toMatch(/(?:googletagmanager[.]com|s[.]pinimg[.]com|ct[.]pinterest[.]com)/)
    expect(html).toContain('__wgPrivateShareGrant')
    expect(html).toContain("referrerMeta.content = 'no-referrer'")
  })
})
