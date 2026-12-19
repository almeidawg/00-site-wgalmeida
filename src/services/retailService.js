import { filterCatalog, readMoodboardCatalog } from './moodboardCatalog.js';

// Compatibility facade: exclusively uses the approved WG Store public projection.
// Never fall back to stock images, scraped prices, or invented offers.
export const fetchRetailProducts = async ({ query, style, category }) => {
  const catalog = await readMoodboardCatalog();
  if (catalog.status !== 'ready') return [];
  return filterCatalog(catalog.products, {mode:category, query:query || style || ''});
};
