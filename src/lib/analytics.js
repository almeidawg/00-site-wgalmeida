import { track } from '@vercel/analytics'
import { browserAnalyticsAllowed } from '@/lib/wgConsent'

const canUseWindow = () => typeof window !== 'undefined'

// Sem consentimento/atribuição homologados, nenhum evento de medição sai
// do subdomínio da mentoria. Isso não modifica o site institucional.
export const isMentoriaPrelaunchTrackingBlocked = (hostname) =>
  typeof hostname === 'string' && hostname.toLowerCase().replace(/\.$/, '') === 'mentoria.wgalmeida.com.br'

export const isMentoriaPrelaunchRoute = (pathname) =>
  typeof pathname === 'string' && /^\/mentoria-construcao(?:\/|$)/.test(pathname)

// Shared GTM container and Pinterest remain on hold until tag-level consent is homologated.
// No events are queued for retrospective delivery.
export function pushDataLayerEvent() {
  // Intentionally inactive during provider reconciliation.
}

const MEASURED_EVENTS = new Set(['cta_click', 'whatsapp_click', 'form_submit', 'demo_interaction', 'scroll_depth', 'conversion_funnel'])
const SAFE_STATUS = new Set(['success', 'error', 'unknown'])
const SAFE_DEPTH = new Set(['25', '50', '75', '90'])
export function trackEvent(eventName, payload = {}) {
  if (!canUseWindow() || !MEASURED_EVENTS.has(eventName) || !browserAnalyticsAllowed()) return
  const data = { page_path: window.location.pathname }
  if (SAFE_STATUS.has(payload.status)) data.status = payload.status
  if (SAFE_DEPTH.has(String(payload.depth))) data.depth = String(payload.depth)
  // Never send arbitrary labels, destinations, contact details or query strings.
  try { track(eventName, data) } catch {
    // Analytics nunca deve bloquear fluxo comercial.
  }
}

export function trackCtaClick({
  ctaId,
  ctaLabel,
  ctaContext,
  ctaDestination,
}) {
  trackEvent('cta_click', {
    cta_id: ctaId || 'unknown_cta',
    cta_label: ctaLabel || 'unknown_label',
    cta_context: ctaContext || 'unknown_context',
    cta_destination: ctaDestination || '',
    page_path: canUseWindow() ? window.location.pathname : '',
  })
}

export function trackFormSubmit({ formId, status, context }) {
  trackEvent('form_submit', {
    form_id: formId || 'contact',
    status: status || 'unknown',
    context: context || 'site',
    page_path: canUseWindow() ? window.location.pathname : '',
  })
}

export function trackWhatsappClick({ context, target }) {
  trackEvent('whatsapp_click', {
    context: context || 'site',
    target: target || 'primary',
    page_path: canUseWindow() ? window.location.pathname : '',
  })
}

export function trackDemoInteraction({ demoId, action }) {
  trackEvent('demo_interaction', {
    demo_id: demoId || 'unknown_demo',
    action: action || 'interact',
    page_path: canUseWindow() ? window.location.pathname : '',
  })
}

export function trackScrollDepth({ depth, context }) {
  trackEvent('scroll_depth', {
    depth: String(depth),
    context: context || 'site',
    page_path: canUseWindow() ? window.location.pathname : '',
  })
}
