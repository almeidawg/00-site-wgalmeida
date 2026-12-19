import { filterCatalog, readMoodboardCatalog } from './moodboardCatalog.js';

// Compatibility facade: exclusively uses the approved WG Store public projection.
// Never fall back to stock images, scraped prices, or invented offers.
// Sem categoria (Acervo WG do Admin Blog), reune acabamentos e decoracao.
export const fetchRetailProducts = async ({ query, style, category } = {}) => {
  const catalog = await readMoodboardCatalog();
  if (catalog.status !== 'ready') return [];
  const text = query || style || '';
  const modes = category ? [category] : ['finishes', 'decor'];
  const seen = new Set();
  return modes.flatMap(mode => filterCatalog(catalog.products, { mode, query: text }))
    .filter(item => !seen.has(item.id) && seen.add(item.id));
};
