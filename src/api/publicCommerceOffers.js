// WG Store: read-only public affiliate contract. No private tables or legacy fallback.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const PROJECT = /^[a-z0-9]{20}\.supabase\.co$/;
const FIELDS = 'id,org_id,sku,title,description,category,mode,supplier_name,image_url,currency,price_minor,countries,offer_url';
// Reference only the public Store variables, not the entire Vite environment.
// This is not a substitute for the release-time secret/bundle gate.
function envDefault() {
  try {
    return {
      VITE_WG_STORE_OFFERS_ENABLED: import.meta.env.VITE_WG_STORE_OFFERS_ENABLED,
      VITE_WG_STORE_PUBLIC_SUPABASE_URL: import.meta.env.VITE_WG_STORE_PUBLIC_SUPABASE_URL,
      VITE_WG_STORE_PUBLIC_ANON_KEY: import.meta.env.VITE_WG_STORE_PUBLIC_ANON_KEY,
      VITE_WG_STORE_PUBLIC_ORG_ID: import.meta.env.VITE_WG_STORE_PUBLIC_ORG_ID,
      VITE_WG_STORE_APPROVED_PARTNER_HOSTS: import.meta.env.VITE_WG_STORE_APPROVED_PARTNER_HOSTS,
      VITE_WG_STORE_APPROVED_IMAGE_HOSTS: import.meta.env.VITE_WG_STORE_APPROVED_IMAGE_HOSTS,
    };
  } catch { return {}; }
}

function publicUrl(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\\]/.test(value) || [...value].some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !HOST.test(url.hostname) || /(?:^|\.)(localhost|local|internal)$/.test(url.hostname)) return null;
    return url;
  } catch { return null; }
}

function publicKey(key, ref) {
  if (typeof key !== 'string' || key !== key.trim()) return null;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return 'publishable';
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) return null;
  try {
    const claims = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return claims.role === 'anon' && claims.ref === ref ? 'anon' : null;
  } catch { return null; }
}

function hostList(value) {
  if (typeof value !== 'string') return [];
  return [...new Set(value.split(',').map(h => h.trim().toLowerCase()).filter(h =>
    HOST.test(h) && !/(?:^|\.)(localhost|local|internal)$/.test(h)))];
}

export function publicStoreConfig(env = envDefault()) {
  if (!env || typeof env !== 'object' || env.VITE_WG_STORE_OFFERS_ENABLED !== 'true') return null;
  const url = publicUrl(env.VITE_WG_STORE_PUBLIC_SUPABASE_URL);
  if (!url || !PROJECT.test(url.hostname) || url.pathname !== '/' || url.search || url.hash) return null;
  const key = env.VITE_WG_STORE_PUBLIC_ANON_KEY;
  const keyType = publicKey(key, url.hostname.split('.')[0]);
  const org = env.VITE_WG_STORE_PUBLIC_ORG_ID;
  const partners = hostList(env.VITE_WG_STORE_APPROVED_PARTNER_HOSTS);
  const images = hostList(env.VITE_WG_STORE_APPROVED_IMAGE_HOSTS);
  if (!keyType || typeof org !== 'string' || !UUID.test(org) || partners.length === 0 || images.length === 0) return null;
  return { origin: url.origin, key, keyType, org: org.toLowerCase(), partners, images };
}

export function isPublicStoreConfigured(env = envDefault()) {
  return publicStoreConfig(env) !== null;
}

function approvedUrl(value, hosts) {
  const url = publicUrl(value);
  return url && hosts.includes(url.hostname) ? url.href : null;
}

function cleanText(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

export function normalizePublicOffer(row, config) {
  if (!row || !config || row.org_id !== config.org || row.mode !== 'affiliate' ||
      typeof row.id !== 'string' || !UUID.test(row.id) ||
      !cleanText(row.title, 200) || !cleanText(row.sku, 100) ||
      row.currency !== 'BRL' ||
      (row.price_minor != null && (!Number.isSafeInteger(row.price_minor) || row.price_minor < 0)) ||
      !Array.isArray(row.countries) || !row.countries.includes('BR')) return null;
  // UUID identity is case-insensitive; use one canonical representation in all projections.
  const offerId = row.id.toLowerCase();
  const link = approvedUrl(row.offer_url, config.partners);
  if (!link) return null;
  const image = approvedUrl(row.image_url, config.images);
  const amount = row.price_minor ?? null;
  const price = amount === null ? 'Consulte o parceiro' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount / 100);
  const title = cleanText(row.title, 200);
  const supplier = cleanText(row.supplier_name, 120);
  const category = cleanText(row.category, 120) || 'Geral';
  return {
    id: offerId, title, subtitle: supplier, supplier_name: supplier,
    description: cleanText(row.description, 4000), ribbon_text: 'Oferta parceira',
    image, images: image ? [{ url: image, order: 0, type: 'main' }] : [],
    mode: 'affiliate', external_link: link, purchasable: false, currency: 'BRL',
    price_in_cents: amount, order: 0, options: [], additional_info: [],
    collections: [{ product_id: offerId, collection_id: category, order: 0 }],
    variants: [{ id: 'offer-' + offerId, title, sku: cleanText(row.sku, 100), image_url: image,
      price_in_cents: amount, price_formatted: price, sale_price_in_cents: null, sale_price_formatted: null,
      currency: 'BRL', manage_inventory: true, inventory_quantity: 0, options: [] }],
    type: { value: 'produto' }, custom_fields: [], related_products: [],
  };
}

const PAGE = 1000;
const MAX_PAGES = 5;
const MAX_PUBLIC_RESPONSE_BYTES = 16 * 1024 * 1024;
function discardBody(response) {
  try { void Promise.resolve(response?.body?.cancel()).catch(() => {}); } catch { /* best effort */ }
}

async function boundedPublicJson(response, signal) {
  const length = response?.headers?.get('content-length');
  if (length != null && (!/^\d+$/.test(length) || Number(length) > MAX_PUBLIC_RESPONSE_BYTES)) {
    discardBody(response);
    throw new Error();
  }
  if (!response?.body || typeof response.body.getReader !== 'function' || signal.aborted) {
    discardBody(response);
    throw new Error();
  }
  const reader = response.body.getReader();
  const abort = () => { try { void reader.cancel().catch(() => {}); } catch { /* best effort */ } };
  signal.addEventListener('abort', abort, { once: true });
  let bytes = 0;
  let chunks = 0;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const text = [];
  let completed = false;
  try {
    for (;;) {
      if (signal.aborted) throw new Error();
      const { done, value } = await reader.read();
      if (signal.aborted) throw new Error();
      if (done) break;
      if (!ArrayBuffer.isView(value) || Object.prototype.toString.call(value) !== '[object Uint8Array]' || ++chunks > 65536) throw new Error();
      bytes += value.byteLength;
      if (bytes > MAX_PUBLIC_RESPONSE_BYTES) throw new Error();
      text.push(decoder.decode(value, { stream: true }));
    }
    text.push(decoder.decode());
    const rows = JSON.parse(text.join(''));
    completed = true;
    return rows;
  } finally {
    signal.removeEventListener('abort', abort);
    if (!completed) abort();
    try { reader.releaseLock(); } catch { /* read may still be pending */ }
  }
}

export async function loadPublicOffers({ env = envDefault(), fetcher = globalThis.fetch, id, ids, timeoutMs = 8000 } = {}) {
  const config = publicStoreConfig(env);
  if (!config) return [];
  if (id !== undefined && (typeof id !== 'string' || !UUID.test(id))) return [];
  const idList = ids === undefined ? undefined : (Array.isArray(ids) ? [...new Set(ids.map(v => typeof v === 'string' ? v.toLowerCase() : ''))] : []);
  if (idList && (idList.length === 0 || idList.length > 24 || idList.some(v => !UUID.test(v)))) return [];
  const targetId = id === undefined ? undefined : id.toLowerCase();
  const url = new URL('/rest/v1/wg_store_public_offers', config.origin);
  url.searchParams.set('select', FIELDS);
  url.searchParams.set('org_id', 'eq.' + config.org);
  url.searchParams.set('mode', 'eq.affiliate');
  url.searchParams.set('order', 'title.asc');
  url.searchParams.set('currency', 'eq.BRL');
  url.searchParams.set('countries', 'cs.{BR}');
  url.searchParams.set('limit', idList ? String(idList.length) : id ? '2' : String(PAGE));
  if (targetId) url.searchParams.set('id', 'eq.' + targetId);
  if (idList) url.searchParams.set('id', 'in.(' + idList.join(',') + ')');
  const headers = { apikey: config.key, Accept: 'application/json' };
  if (config.keyType === 'anon') headers.Authorization = 'Bearer ' + config.key;
  const controller = new AbortController();
  const boundedTimeout = Number.isFinite(timeoutMs) ? Math.min(8000, Math.max(1, timeoutMs)) : 8000;
  const deadline = performance.now() + boundedTimeout;
  const current = () => !controller.signal.aborted && performance.now() < deadline;
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => { controller.abort(); reject(new Error()); }, boundedTimeout);
  });
  try {
    const operation = async () => {
      const fetchPage = async offset => {
        if (offset) url.searchParams.set('offset', String(offset));
        const response = await fetcher(url.href, { method: 'GET', headers, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal });
        if (!current() || !response?.ok) { discardBody(response); throw new Error(); }
        const rows = await boundedPublicJson(response, controller.signal);
        if (!current() || !Array.isArray(rows) || rows.length > (idList ? idList.length : id ? 1 : PAGE)) throw new Error();
        return rows;
      };
      let rows = await fetchPage(0);
      // Sem id: pagina ate acabar (ate MAX_PAGES), para nao esconder ofertas validas.
      for (let page = 1; !id && !idList && rows.length === page * PAGE && page < MAX_PAGES; page++) {
        rows = rows.concat(await fetchPage(page * PAGE));
      }
      const offers = rows.map(row => normalizePublicOffer(row, config)).filter(Boolean);
      if (!current() || new Set(offers.map(row => row.id)).size !== offers.length) throw new Error();
      if (idList) return offers.filter(row => idList.includes(row.id));
      return targetId ? offers.filter(row => row.id === targetId) : offers;
    };
    return await Promise.race([operation(), expired]);
  } catch {
    controller.abort();
    throw new Error('Catálogo público temporariamente indisponível.');
  } finally {
    clearTimeout(timer);
  }
}