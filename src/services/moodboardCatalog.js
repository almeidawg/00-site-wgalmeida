import { isPublicStoreConfigured, loadPublicOffers } from '../api/publicCommerceOffers.js';

const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, ' ').trim();

export const CATEGORIES = {
  finishes: [
    ['pisos', 'Pisos', ['piso', 'pisos', 'piso vinilico', 'pisos vinilicos', 'piso laminado', 'pisos laminados', 'porcelanato', 'porcelanatos', 'piso de madeira']],
    ['revestimentos', 'Revestimentos', ['revestimento', 'revestimentos', 'ceramica', 'pastilha', 'pedras', 'revestimento ceramico', 'revestimentos ceramicos']],
    ['rodapes', 'Rodapés', ['rodape', 'rodapes', 'perfis e rodapes']],
    ['metais', 'Metais', ['metais', 'metais sanitarios', 'torneira', 'torneiras', 'misturadores']],
    ['loucas', 'Louças', ['loucas', 'loucas sanitarias', 'cubas', 'lavatorios', 'vasos sanitarios']],
    ['pinturas', 'Pinturas', ['pinturas', 'tintas', 'texturas']],
    ['paredes', 'Paredes e painéis', ['papel de parede', 'paineis', 'ripados', 'boiseries', 'revestimento de parede']],
    ['marcenaria', 'Marcenaria', ['marcenaria', 'mdf', 'laminados decorativos', 'ferragens', 'puxadores', 'fechaduras']],
    ['iluminacao-tecnica', 'Iluminação técnica', ['iluminacao tecnica', 'spots', 'perfis led', 'luz embutida']],
    ['externos', 'Áreas externas', ['decks', 'deck', 'pisos externos', 'revestimentos externos']],
    ['eletrica', 'Elétrica e conduítes', ['eletrica', 'conduites', 'conduite', 'eletrodutos', 'eletroduto', 'caixas de luz', 'caixinhas 4x4', 'caixinhas 4x2', 'caixa 4x4', 'caixa 4x2', 'tomadas e interruptores', 'fios e cabos']],
    ['hidraulica', 'Hidráulica', ['hidraulica', 'tubos e conexoes', 'registros', 'ralos', 'sifoes']],
    ['impermeabilizacao', 'Impermeabilização', ['impermeabilizacao', 'impermeabilizantes', 'mantas asfalticas', 'selantes']],
    ['obra', 'Materiais de obra', ['materiais de construcao', 'argamassas', 'rejuntes', 'cimento', 'obra']],
  ],
  decor: [
    ['mobiliario', 'Mobiliário', ['mobiliario', 'moveis', 'sofas', 'poltronas', 'cadeiras', 'mesas', 'estantes', 'aparadores']],
    ['texteis', 'Têxteis', ['texteis', 'tapetes', 'cortinas', 'almofadas', 'mantas']],
    ['objetos', 'Objetos decorativos', ['decoracao', 'objetos decorativos', 'vasos decorativos', 'esculturas', 'espelhos']],
    ['iluminacao-decorativa', 'Iluminação decorativa', ['iluminacao decorativa', 'luminarias', 'pendentes', 'lustres', 'abajures', 'arandelas']],
    ['arte', 'Arte', ['arte', 'quadros', 'gravuras']],
    ['cozinha', 'Utensílios e cozinha', ['utensilios', 'utensilios de cozinha', 'panelas', 'mesa posta', 'louca de mesa', 'cutelaria', 'cozinha']],
  ],
};
// Categorias de material de obra: entram no memorial tecnico, mas nao na apresentacao ao cliente.
export const OBRA_CATEGORIES = new Set(['eletrica', 'hidraulica', 'impermeabilizacao', 'obra']);
export const isPresentable = asset => !(asset?.kind === 'wg-store-offer' && OBRA_CATEGORIES.has(asset.category));

export const PROVIDERS = {
  finishes: [['leroy', 'Leroy Merlin'], ['mercado-livre', 'Mercado Livre'], ['portobello', 'Portobello'], ['partners', 'Outros fornecedores']],
  decor: [['westwing', 'Westwing'], ['mercado-livre', 'Mercado Livre'], ['partners', 'Outros fornecedores']],
};
function providerOf(name) {
  const n = normalize(name);
  if (['leroy merlin','leroy merlin brasil'].includes(n)) return 'leroy';
  if (['mercado livre','mercado livre brasil','mercadolivre'].includes(n)) return 'mercado-livre';
  if (['portobello','portobello shop'].includes(n)) return 'portobello';
  if (['westwing','westwing brasil','westwing collection','westwing now'].includes(n)) return 'westwing';
  return n ? 'partners' : null;
}

export function classifyOffer(product, mode) {
  if (!product || product.mode !== 'affiliate' || product.purchasable !== false || product.currency !== 'BRL' ||
      !product.image || !product.external_link || !product.id || !product.title || !product.variants?.[0]?.sku) return null;
  const provider = providerOf(product.supplier_name);
  if (!PROVIDERS[mode]?.some(([id]) => id === provider)) return null;
  const category = normalize(product.collections?.[0]?.collection_id);
  const match = CATEGORIES[mode]?.find(([, , aliases]) => aliases.includes(category));
  if (!match) return null;
  const amount = product.price_in_cents;
  if (amount != null && (!Number.isSafeInteger(amount) || amount < 0)) return null;
  return {
    id: product.id, title: product.title, source: product.supplier_name,
    provider, catalogMode: mode, category: match[0], categoryLabel: match[1], sku: product.variants[0].sku,
    description: product.description, url: product.image, thumb: product.image,
    offerUrl: product.external_link, priceMinor: amount ?? null,
    price: amount == null ? null : new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'}).format(amount / 100),
    // The upstream contract does not include unit, price timestamp or stock.
    // Never turn a price reference into a budget or claim availability.
    kind: 'wg-store-offer',
  };
}

export function filterCatalog(products, {mode, query = '', provider = 'all', category = 'all'} = {}) {
  const terms = normalize(query).split(' ').filter(Boolean);
  return (Array.isArray(products) ? products : []).map(p => classifyOffer(p, mode)).filter(Boolean)
    .filter(p => (provider === 'all' || p.provider === provider) && (category === 'all' || p.category === category))
    .filter(p => {
      const text = normalize([p.title, p.description, p.categoryLabel, p.sku, p.source].join(' '));
      return terms.every(term => text.includes(term));
    }).slice(0, 60);
}

export async function readMoodboardCatalog({configured = isPublicStoreConfigured, load = loadPublicOffers} = {}) {
  if (!configured()) return {status:'unconfigured', products:[]};
  try {
    return {status:'ready', products:await load()};
  } catch {
    return {status:'unavailable', products:[]};
  }
}

export function offerToAsset(offer) {
  return {id:'wg-store-' + offer.id, offerId:offer.id, sku:offer.sku, url:offer.url, thumb:offer.thumb,
    name:offer.title, source:offer.source, type:'external', kind:'wg-store-offer', catalogMode:offer.catalogMode, category:offer.category,
    // Images are retained for the board. Prices and links are not persisted as live offers.
    priceMinor:null};
}

export function assetSection(asset) {
  if (asset?.kind !== 'wg-store-offer') return 'assets';
  return ['finishes','decor'].find(mode => CATEGORIES[mode].some(([id]) => id === asset.category)) || 'assets';
}
