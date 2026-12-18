import { searchGoogleImages } from './mediaService';

const normalizeSearchText = (value = '') =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const QUERY_SYNONYMS = {
  luminarias: ['luminaria', 'luminarias', 'iluminacao', 'pendente', 'plafon', 'lustre'],
  luminaria: ['luminaria', 'luminarias', 'iluminacao', 'pendente', 'plafon', 'lustre'],
  iluminacao: ['luminaria', 'luminarias', 'iluminacao', 'pendente', 'plafon', 'lustre'],
};

/**
 * Motor de Descoberta de Produtos - Google Shopping via Domínios Autorizados
 */
export const searchGoogleShopping = async (query, { forceLeroy = false } = {}) => {
  const authorizedRetailers = forceLeroy ? ['leroymerlin.com.br'] : [
    'leroymerlin.com.br',
    'westwing.com.br',
    'telhanorte.com.br',
    'tokstok.com.br',
    'portobello.com.br',
    'docol.com.br'
  ];

  const shoppingQuery = `(${authorizedRetailers.map(r => `site:${r}`).join(' OR ')}) ${query}`;
  
  try {
    const results = await searchGoogleImages(shoppingQuery);
    return results.flatMap(item => {
      let domain = '';
      try {
        const raw = String(item.author || '');
        domain = new URL(raw.includes('://') ? raw : 'https://' + raw).hostname.toLowerCase();
      } catch { return []; }
      const retailer = authorizedRetailers.find(host => domain === host || domain.endsWith('.' + host));
      if (!retailer) return [];
      return [{ ...item, source: retailer === 'leroymerlin.com.br' ? 'leroy' : 'shopping',
        retailerDomain: retailer, isProduct: true, priceKind: 'unverified' }];
    });
  } catch (err) {
    console.error('[RetailService] Falha na busca de produtos:', err);
    return [];
  }
};

export const fetchRetailProducts = async ({ query, style, category, forceLeroy = false } = {}) => {
  // 1. Catálogo de Luxo WG (Curadoria Interna)
  const wgCuratedDB = [
    {
      id: 'wg-c-1',
      source: 'Portobello Shop',
      title: 'Porcelanato Calacatta Oro 120x120',
      price: 'R$ 289,90/m²',
      thumb: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=400',
      tags: ['classico', 'moderno', 'porcelanato', 'finishes']
    },
    {
      id: 'wg-c-2',
      source: 'Docol Boutique',
      title: 'Misturador Monocomando Brushed Gold',
      price: 'R$ 1.850,00',
      thumb: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=400',
      tags: ['moderno', 'luxo', 'metais', 'finishes']
    },
    {
      id: 'wg-c-3',
      source: 'Westwing Collection',
      title: 'Poltrona Charles Eames - Couro Natural',
      price: 'R$ 14.500,00',
      thumb: 'https://images.unsplash.com/photo-1592078615290-033ee584e267?w=400',
      tags: ['moderno', 'luxo', 'poltrona', 'decor']
    },
    {
      id: 'wg-c-4',
      source: 'Yamamura',
      title: 'Lustre Pendente Moderno em Metal Preto',
      price: 'R$ 1.250,00',
      thumb: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400',
      tags: ['moderno', 'iluminacao', 'luminaria', 'decor']
    },
    {
      id: 'wg-c-5',
      source: 'Westwing Now',
      title: 'Luminária de Mesa Bauhaus',
      price: 'R$ 890,00',
      thumb: 'https://images.unsplash.com/photo-1534073828943-f801091bb18c?w=400',
      tags: ['minimalismo', 'moderno', 'luminaria', 'decor']
    },
    {
      id: 'wg-c-6',
      source: 'Leroy Merlin',
      title: 'Plafon LED Inteligente Wi-Fi',
      price: 'R$ 349,00',
      thumb: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=400',
      tags: ['moderno', 'tecnologia', 'luminaria', 'decor']
    },
    {
      id: 'wg-c-7',
      source: 'Telha Norte',
      title: 'Trilho de Iluminação Preto com Spots Direcionáveis',
      price: 'R$ 429,00',
      thumb: 'https://images.unsplash.com/photo-1524484485831-a92ffc0de03f?w=400',
      tags: ['moderno', 'industrial', 'iluminacao', 'luminaria', 'decor']
    },
    {
      id: 'wg-c-8',
      source: 'Yamamura',
      title: 'Arandela Escultural para Luz Indireta',
      price: 'R$ 640,00',
      thumb: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=400',
      tags: ['classico', 'contemporaneo', 'iluminacao', 'luminaria', 'decor']
    }
  ];

  const categoryTag = normalizeSearchText(category);
  let curated = wgCuratedDB.filter(p =>
    (!['finishes', 'decor'].includes(categoryTag) || p.tags.includes(categoryTag)) &&
    (!forceLeroy || normalizeSearchText(p.source) === 'leroy merlin'));
  const styleTerms = normalizeSearchText(style).split(/[^a-z0-9]+/).filter(word => word.length > 2);
  const score = item => item.tags.filter(tag => styleTerms.includes(normalizeSearchText(tag))).length;
  curated.sort((a, b) => score(b) - score(a));
  if (query) {
    const q = normalizeSearchText(query);
    const terms = QUERY_SYNONYMS[q] || [q.replace(/s$/, ''), q];
    curated = curated.filter((p) => {
      const title = normalizeSearchText(p.title);
      const tags = p.tags.map(normalizeSearchText);
      return terms.some((term) =>
        title.includes(term) || tags.some((tag) => tag.includes(term) || term.includes(tag))
      );
    });
  }

  // 2. Busca Real de Mercado
  // Evita acionar busca externa quando a curadoria interna ja cobre bem a consulta.
  const shouldQueryMarket = curated.length < 4;
  const categoryQuery = { finishes: 'acabamentos', decor: 'decoracao' }[categoryTag] || '';
  const searchTerms = [query, style, categoryQuery].filter(Boolean).join(' ').trim();
  const market = shouldQueryMarket && searchTerms ? await searchGoogleShopping(searchTerms, { forceLeroy }) : [];

  return [...curated.map(item => ({ ...item, priceKind: 'reference' })), ...market].map((item) => ({
    ...item,
    url: item.url || item.thumb,
    thumb: item.thumb || item.url,
  }));
};