// Derived from WG shared consent core f3294c5c; browser adapter for institutional site.
export const SITE_WG_POLICY = Object.freeze({
  id: "wg-institutional-v1", storageKey: "wg_institutional_consent_v1", maxAgeMs: 180 * 86_400_000,
});
const denied = () => ({ analytics: false, marketing: false });
const validTime = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const validPolicy = (p) => /^[a-z0-9-]{1,80}$/.test(p.id) &&
  /^[a-z0-9_]{1,100}$/.test(p.storageKey) && validTime(p.maxAgeMs) && p.maxAgeMs > 0;

export function parseConsent(raw, policy, now) {
  if (!raw || raw.length > 1024 || !validTime(now) || !validPolicy(policy)) return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v) ||
      Object.keys(v).sort().join(",") !== "analytics,decidedAt,marketing,policy,version" ||
      v.version !== 1 || v.policy !== policy.id || !validTime(v.decidedAt) ||
      v.decidedAt > now || now - v.decidedAt >= policy.maxAgeMs ||
      typeof v.analytics !== "boolean" || typeof v.marketing !== "boolean") return null;
    return Object.freeze({ version: 1, policy: policy.id, decidedAt: v.decidedAt, analytics: v.analytics, marketing: v.marketing });
  } catch { return null; }
}

export function readConsent(storage, policy, now) {
  try { return parseConsent(storage?.getItem(policy.storageKey) ?? null, policy, now); }
  catch { return null; }
}

/** Call only from an explicit visitor decision. A failed write never implies persistence. */
export function saveConsent(choice, storage, policy, now) {
  if (!validPolicy(policy) || !validTime(now) || typeof choice?.analytics !== "boolean" || typeof choice?.marketing !== "boolean") return null;
  const record = Object.freeze({ version: 1, policy: policy.id, decidedAt: now, analytics: choice.analytics, marketing: choice.marketing });
  const serialized = JSON.stringify(record);
  try {
    if (!storage) return { record, persisted: false };
    // Remove stale grants first. A failed replacement must not preserve an old grant silently.
    storage.removeItem(policy.storageKey);
    storage.setItem(policy.storageKey, serialized);
    return { record, persisted: storage.getItem(policy.storageKey) === serialized };
  } catch {
    try { storage?.removeItem(policy.storageKey); } catch { /* caller must surface persistence failure */ }
    return { record, persisted: false };
  }
}

/** Only the two institutional HTTPS origins are in scope; Mentoria remains blocked. */
export function institutionalTrackingAllowed(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.port || u.username || u.password ||
      !["wgalmeida.com.br", "www.wgalmeida.com.br"].includes(u.hostname)) return false;
    // Fail closed for ambiguous encoded paths, including double encoding and path separators.
    if (/%(?:2f|5c|25|00)/i.test(u.pathname)) return false;
    const path = decodeURIComponent(u.pathname).toLowerCase().replace(/\\/g, "/");
    if (path.includes("%") || path.includes("\\") || path.includes("//") ||
      path.split("/").some(segment => segment === "." || segment === "..")) return false;
    return !/^\/mentoria-construcao(?:\/|$)/.test(path);
  } catch { return false; }
}

export function effectiveConsent(record, url, policy, now) {
  if (!record || !institutionalTrackingAllowed(url)) return denied();
  try {
    const validated = parseConsent(JSON.stringify(record), policy, now);
    return validated ? { analytics: validated.analytics, marketing: validated.marketing } : denied();
  } catch { return denied(); }
}

/** Map explicit purposes to Consent Mode v2. All providers must separately enforce their own purpose. */
export function googleConsentSignals(choice) {
  const signal = (allowed) => allowed === true ? "granted" : "denied";
  return {
    analytics_storage: signal(choice.analytics),
    ad_storage: signal(choice.marketing),
    ad_user_data: signal(choice.marketing),
    ad_personalization: signal(choice.marketing),
  };
}

 
// Public route inventory is intentionally narrow. No client proposals, admin, Moodboard,
// dynamic identifiers or URL parameters are sent until their routes are individually reviewed.
const PUBLIC_PATHS = new Set([
  '/', '/sobre', '/william-almeida', '/a-marca', '/arquitetura', '/engenharia',
  '/marcenaria', '/buildtech', '/iccri', '/iccri-para-imobiliarias', '/wgeasy',
  '/obraeasy', '/easy-real-state', '/easyfood', '/acessos', '/eventos',
  '/projetos', '/processo', '/contato', '/blog', '/faq', '/privacidade',
  '/obra-turn-key', '/vila-mariana', '/campo-belo', '/alto-de-pinheiros'
]);
export const CONSENT_CHANGE_EVENT = 'wg-institutional-consent-change';
let persistenceFailure = false;
const TAB_BLOCK_KEY = 'wg_institutional_consent_block_v1';

function tabBlocked(win) {
  try { return win?.sessionStorage?.getItem(TAB_BLOCK_KEY) === '1'; } catch { return false; }
}
function setTabBlock(win, blocked) {
  try {
    if (blocked) win?.sessionStorage?.setItem(TAB_BLOCK_KEY, '1');
    else win?.sessionStorage?.removeItem(TAB_BLOCK_KEY);
  } catch { /* Storage may be unavailable; the document-level gate still denies. */ }
}

function browserStorage(win) {
  try { return win?.localStorage; } catch { return undefined; }
}
export function isPublicConsentPath(pathname) {
  return PUBLIC_PATHS.has(pathname === '/' ? '/' : String(pathname || '').replace(/\/$/, ''));
}
export function isConsentSurface(win = globalThis.window) {
  try {
    const u = new URL(win.location.href);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
    return (local || institutionalTrackingAllowed(u.href)) && isPublicConsentPath(u.pathname);
  } catch { return false; }
}
export function safeMeasurementUrl(url) {
  try {
    const u = new URL(url);
    if (!institutionalTrackingAllowed(url) || !isPublicConsentPath(u.pathname) || u.search || u.hash) return null;
    return u.origin + u.pathname;
  } catch { return null; }
}
export function readBrowserConsent(win = globalThis.window) {
  if (persistenceFailure || tabBlocked(win)) return null;
  return readConsent(browserStorage(win), SITE_WG_POLICY, Date.now());
}
export function saveBrowserConsent(choice, win = globalThis.window) {
  if (!isConsentSurface(win)) return false;
  persistenceFailure = true;
  setTabBlock(win, true);
  const result = saveConsent(choice, browserStorage(win), SITE_WG_POLICY, Date.now());
  if (result?.persisted === true) {
    setTabBlock(win, false);
    persistenceFailure = tabBlocked(win);
  }
  win.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
  return !persistenceFailure;
}
export function browserAnalyticsAllowed(win = globalThis.window) {
  const url = win?.location?.href;
  return Boolean(safeMeasurementUrl(url) && effectiveConsent(readBrowserConsent(win), url, SITE_WG_POLICY, Date.now()).analytics);
}
export function filterVercelEvent(event, win = globalThis.window) {
  // Re-read synchronously at send time, including revocations, expiry and cross-tab changes.
  const url = safeMeasurementUrl(event?.url);
  if (!url || url !== safeMeasurementUrl(win?.location?.href) || !browserAnalyticsAllowed(win)) return null;
  if (event?.type !== 'pageview' && event?.type !== 'event') return null;
  // Return only the SDK's documented type and URL fields, not arbitrary properties.
  return { type: event.type, url };
}
export function subscribeConsent(listener, win = globalThis.window) {
  if (!win?.addEventListener) return () => {};
  const onStorage = event => {
    if (event.key === SITE_WG_POLICY.storageKey || event.key === null) listener();
  };
  win.addEventListener(CONSENT_CHANGE_EVENT, listener);
  win.addEventListener('storage', onStorage);
  win.addEventListener('focus', listener);
  return () => {
    win.removeEventListener(CONSENT_CHANGE_EVENT, listener);
    win.removeEventListener('storage', onStorage);
    win.removeEventListener('focus', listener);
  };
}
