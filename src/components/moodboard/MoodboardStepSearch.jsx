import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from '@/lib/motion-lite';
import { Search, Loader2, Plus, Image as ImageIcon, ShoppingCart, ExternalLink, Link2, X } from 'lucide-react';
import { searchGoogleImages, searchPinterestImages } from '@/services/mediaService';
import { fetchRetailProducts } from '@/services/retailService';
import { buildStyleEditorialSearchPlan } from '@/lib/styleEditorialSearchProfile';
import { styleCatalog } from '@/utils/styleCatalog';
import { cn } from '@/lib/utils';

const SOURCE_FILTERS = [
  { id: 'all',       label: 'Todos' },
  { id: 'leroy',     label: '🛒 Leroy Merlin' },
  { id: 'pinterest', label: '📌 Pinterest' },
  { id: 'google',    label: '🔍 Google' },
];

const PREVIEW_URL = `${import.meta.env?.VITE_SUPABASE_URL || 'https://xkvuhixxpfonfcwrvknm.supabase.co'}/functions/v1/product-link-preview`;

const looksLikeLink = (value) => /^https?:\/\/\S+$/i.test(String(value || '').trim());

const toCleanLink = (value) => {
  try {
    const u = new URL(String(value || '').trim());
    if (u.protocol !== 'https:') return '';
    return `${u.origin}${u.pathname}`;
  } catch {
    return '';
  }
};

const isHttpsUrl = (value) => {
  try {
    return new URL(String(value || '').trim()).protocol === 'https:';
  } catch {
    return false;
  }
};

const IDLE_LINK = { status: 'idle', data: null, message: '', rawUrl: '' };
const EMPTY_MANUAL = { name: '', price: '', image: '' };

const getSourceBadge = (source) => {
  if (!source) return { label: 'web', cls: 'bg-black/80 border-white/10 text-white/60' };
  const s = String(source).toLowerCase();
  if (s.includes('leroy')) return { label: 'Leroy', cls: 'bg-green-500/90 border-green-400 text-white' };
  if (s === 'shopping') return { label: 'Shopping', cls: 'bg-black/80 border-white/10 text-white/80' };
  if (s === 'pinterest') return { label: 'Pinterest', cls: 'bg-red-500/90 border-red-400 text-white' };
  if (s === 'google') return { label: 'Google', cls: 'bg-blue-500/90 border-blue-400 text-white' };
  return { label: s, cls: 'bg-black/80 border-white/10 text-white/60' };
};

const isLeroyUrl = (img) =>
  String(img?.url || img?.thumb || '').includes('leroymerlin') ||
  String(img?.source || '').toLowerCase().includes('leroy');

const getSearchPlaceholder = (activeSource, style) => {
  if (activeSource === 'leroy') return 'Buscar em Leroy Merlin ou colar link de produto...';
  if (activeSource === 'pinterest') return 'Buscar no Pinterest...';
  if (activeSource === 'google') return 'Buscar no Google Imagens...';
  if (style) return `Procurar para ${style} ou colar link de produto...`;
  return 'Buscar ou colar link de produto...';
};

const MoodboardStepSearch = ({ mode, style, onAssetAdd }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [activeSource, setActiveSource] = useState('all');
  const [linkState, setLinkState] = useState(IDLE_LINK);
  const [manual, setManual] = useState(EMPTY_MANUAL);
  const [manualError, setManualError] = useState('');

  const suggestions = useMemo(() => {
    const styleEntry = styleCatalog.find(s => s.title === style || s.slug === style);
    if (!styleEntry) return [];
    const plan = buildStyleEditorialSearchPlan(styleEntry, mode);
    return plan.searchTerms.filter(t => t && t.length > 2).slice(0, 6);
  }, [style, mode]);

  const isLinkQuery = looksLikeLink(query);

  const resetLink = () => {
    setLinkState(IDLE_LINK);
    setManual(EMPTY_MANUAL);
    setManualError('');
  };

  const handleLink = async () => {
    const raw = query.trim();
    setManual(EMPTY_MANUAL);
    setManualError('');
    setLinkState({ status: 'loading', data: null, message: '', rawUrl: raw });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(PREVIEW_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: raw }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (data?.ok && data.title) {
        setLinkState({ status: 'ok', data, message: '', rawUrl: raw });
      } else if (data?.error === 'domain_not_allowed') {
        setLinkState({ status: 'error', data: null, rawUrl: raw, message: 'Este endereço não é aceito. Use o link completo (https) de Leroy Merlin, Westwing ou Mercado Livre.' });
      } else if (data?.error === 'rate_limited') {
        setLinkState({ status: 'error', data: null, rawUrl: raw, message: 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.' });
      } else if (data?.error === 'not_found') {
        setLinkState({ status: 'error', data: null, rawUrl: raw, message: 'Produto não encontrado nesse link. Confira o endereço.' });
      } else {
        setLinkState({ status: 'blocked', data: null, rawUrl: raw, message: 'A loja não permitiu a leitura automática deste link. Preencha os dados abaixo para guardar o produto.' });
      }
    } catch {
      setLinkState({ status: 'error', data: null, rawUrl: raw, message: 'Não foi possível ler o link agora. Tente novamente em instantes.' });
    } finally {
      clearTimeout(timer);
    }
  };

  const addFromPreview = () => {
    const d = linkState.data;
    if (!d) return;
    onAssetAdd({
      id: `link-${Date.now()}`,
      url: d.image || '',
      thumb: d.image || '',
      name: d.title,
      price: d.price || undefined,
      priceKind: 'reference',
      priceDate: d.priceDate,
      productUrl: d.productUrl,
      description: d.description,
      type: 'external',
      source: d.source,
      category: mode,
    });
    setQuery('');
    resetLink();
  };

  const addManual = () => {
    const name = manual.name.trim().slice(0, 120);
    const image = manual.image.trim();
    const link = toCleanLink(linkState.rawUrl);
    if (!name) {
      setManualError('Informe o nome do produto.');
      return;
    }
    if (!isHttpsUrl(image)) {
      setManualError('Informe o endereço (https) da imagem do produto.');
      return;
    }
    let host = 'loja';
    try { host = new URL(link).hostname.replace(/^www\./, ''); } catch { /* mantém padrão */ }
    onAssetAdd({
      id: `link-${Date.now()}`,
      url: image,
      thumb: image,
      name,
      price: manual.price.trim().slice(0, 24) || undefined,
      priceKind: 'reference',
      priceDate: new Date().toISOString().slice(0, 10),
      productUrl: link || undefined,
      type: 'external',
      source: host,
      category: mode,
    });
    setQuery('');
    resetLink();
  };

  const handleSearch = async (manualQuery, forceSource) => {
    const finalQuery = manualQuery || query;
    const src = forceSource !== undefined ? forceSource : activeSource;
    setIsLoading(true);
    try {
      const styleEntry = styleCatalog.find(s => s.title === style || s.slug === style);

      let searchQuery = finalQuery;
      if (!finalQuery && styleEntry) {
        const plan = buildStyleEditorialSearchPlan(styleEntry, mode);
        searchQuery = plan.mainQuery;
      }

      if (!searchQuery) {
        setResults([]);
        setIsLoading(false);
        return;
      }

      let retailResults = [], pinterestResults = [], googleResults = [];

      if (src === 'leroy') {
        retailResults = await fetchRetailProducts({ query: searchQuery, style, category: mode, forceLeroy: true });
      } else if (src === 'pinterest') {
        pinterestResults = await searchPinterestImages(searchQuery);
      } else if (src === 'google') {
        googleResults = await searchGoogleImages(searchQuery);
      } else {
        retailResults = await fetchRetailProducts({ query: searchQuery, style, category: mode });
        if (retailResults.length < 4) pinterestResults = await searchPinterestImages(searchQuery);
        if (retailResults.length + pinterestResults.length < 4) googleResults = await searchGoogleImages(searchQuery);
      }

      const combined = [...retailResults, ...pinterestResults, ...googleResults];
      const seen = new Set();
      const unique = combined.filter(img => {
        const url = img.url || img.thumb;
        if (!url || seen.has(url)) return false;
        seen.add(url);
        return true;
      });

      setResults(unique.slice(0, 30));
    } catch (error) {
      console.error('Search failed:', error);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (looksLikeLink(query)) {
      handleLink();
      return;
    }
    resetLink();
    handleSearch();
  };

  const handleSuggestionClick = (term) => {
    setQuery(term);
    setIsFocused(false);
    resetLink();
    handleSearch(term);
  };

  const handleSourceChange = (src) => {
    setActiveSource(src);
    if (looksLikeLink(query)) return;
    handleSearch(query, src);
  };

  useEffect(() => {
    handleSearch();
  }, [mode, style]);

  const preview = linkState.data;

  return (
    <div className="space-y-3">
      {/* Filtros de fonte */}
      <div className="flex gap-1.5 flex-wrap">
        {SOURCE_FILTERS.map(f => (
          <button type="button"
            key={f.id}
            onClick={() => handleSourceChange(f.id)}
            className={cn(
              'min-h-11 px-2.5 py-2 rounded-lg text-[9px] font-bold border transition-all',
              activeSource === f.id
                ? 'bg-wg-orange text-white border-wg-orange shadow-[0_0_10px_rgba(242,92,38,0.3)]'
                : 'bg-white/5 text-slate-400 border-white/5 hover:border-white/20'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 relative">
        <form onSubmit={handleSubmit} className="relative z-20">
          {isLinkQuery
            ? <Link2 className="absolute left-3 top-1/2 transform -translate-y-1/2 text-wg-orange w-3.5 h-3.5" />
            : <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500 w-3.5 h-3.5" />}
          <input
            type="text"
            aria-label="Buscar referências ou colar link de produto"
            placeholder={getSearchPlaceholder(activeSource, style)}
            value={query}
            onFocus={() => setIsFocused(true)}
            onChange={(e) => setQuery(e.target.value)}
            className={cn(
              'min-h-11 w-full pl-10 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-[11px] text-slate-200 focus:ring-1 focus:ring-wg-orange outline-none transition-all placeholder:text-slate-700',
              isLinkQuery ? 'pr-24' : 'pr-4'
            )}
          />
          {isLinkQuery && (
            <button
              type="submit"
              disabled={linkState.status === 'loading'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-9 px-3 rounded-xl bg-wg-orange text-white text-[9px] font-bold disabled:opacity-60"
            >
              Ler link
            </button>
          )}
        </form>

        <AnimatePresence>
          {isFocused && !isLinkQuery && suggestions.length > 0 && (
            <>
              <button
                type="button"
                aria-label="Fechar sugestões de busca"
                className="fixed inset-0 z-10 bg-transparent"
                onClick={() => setIsFocused(false)}
              />
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-full left-0 right-0 mt-2 p-3 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl z-20 backdrop-blur-xl"
              >
                <p className="px-1 py-1 text-[8px] font-bold text-slate-500 uppercase tracking-widest border-b border-white/5 mb-3">Sugestões de Curadoria</p>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((term) => (
                    <button type="button"
                      key={term}
                      onClick={() => handleSuggestionClick(term)}
                      className="min-h-11 px-2.5 py-2 bg-white/5 hover:bg-wg-orange hover:text-white rounded-lg text-[9px] text-slate-400 transition-all border border-white/5 font-medium"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Resultado da leitura do link */}
      {linkState.status !== 'idle' && (
        <div className="relative p-3 rounded-2xl bg-slate-950 border border-white/10 space-y-2" role="status" aria-live="polite">
          <button
            type="button"
            onClick={resetLink}
            aria-label="Fechar leitura do link"
            className="absolute top-1.5 right-1.5 min-h-9 min-w-9 flex items-center justify-center text-slate-500 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          {linkState.status === 'loading' && (
            <div className="flex items-center gap-2 text-slate-400 text-[10px]">
              <Loader2 className="w-4 h-4 animate-spin text-wg-orange" />
              Lendo o link do produto...
            </div>
          )}

          {linkState.status === 'error' && (
            <p className="text-[10px] text-slate-300 pr-8">{linkState.message}</p>
          )}

          {linkState.status === 'ok' && preview && (
            <div className="flex gap-3 pr-8">
              {preview.image && (
                <img src={preview.image} alt={preview.title} className="w-20 h-20 rounded-xl object-cover bg-slate-900 shrink-0" loading="lazy" />
              )}
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-bold text-white leading-tight">{preview.title}</p>
                {preview.price && (
                  <p className="text-[10px] text-wg-orange font-bold">
                    {preview.price} <span className="font-normal text-slate-500">· {preview.priceLabel || 'preço de referência'} em {preview.priceDate}</span>
                  </p>
                )}
                {preview.availability === 'out_of_stock' && (
                  <p className="text-[9px] font-bold text-amber-400">Esgotado na loja</p>
                )}
                <p className="text-[8px] text-slate-500">O preço pode mudar na loja.</p>
                <button
                  type="button"
                  onClick={addFromPreview}
                  className="min-h-11 px-3 rounded-xl bg-wg-orange text-white text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <Plus size={14} /> Adicionar ao moodboard
                </button>
              </div>
            </div>
          )}

          {linkState.status === 'blocked' && (
            <div className="space-y-2 pr-8">
              <p className="text-[10px] text-slate-300">{linkState.message}</p>
              <input
                type="text"
                aria-label="Nome do produto"
                placeholder="Nome do produto"
                value={manual.name}
                onChange={(e) => setManual(m => ({ ...m, name: e.target.value }))}
                className="min-h-11 w-full px-3 bg-slate-900 border border-slate-800 rounded-xl text-[11px] text-slate-200 outline-none focus:ring-1 focus:ring-wg-orange"
              />
              <input
                type="text"
                aria-label="Preço (opcional)"
                placeholder="Preço (opcional), ex.: R$ 199,90"
                value={manual.price}
                onChange={(e) => setManual(m => ({ ...m, price: e.target.value }))}
                className="min-h-11 w-full px-3 bg-slate-900 border border-slate-800 rounded-xl text-[11px] text-slate-200 outline-none focus:ring-1 focus:ring-wg-orange"
              />
              <input
                type="text"
                aria-label="Endereço da imagem"
                placeholder="Endereço da imagem (botão direito na foto > copiar endereço da imagem)"
                value={manual.image}
                onChange={(e) => setManual(m => ({ ...m, image: e.target.value }))}
                className="min-h-11 w-full px-3 bg-slate-900 border border-slate-800 rounded-xl text-[11px] text-slate-200 outline-none focus:ring-1 focus:ring-wg-orange"
              />
              {manualError && <p className="text-[9px] text-amber-400">{manualError}</p>}
              <button
                type="button"
                onClick={addManual}
                className="min-h-11 px-3 rounded-xl bg-wg-orange text-white text-[10px] font-bold inline-flex items-center gap-1"
              >
                <Plus size={14} /> Adicionar ao moodboard
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pb-4">
        {isLoading ? (
          <div className="col-span-3 py-20 flex flex-col items-center gap-3 text-slate-600">
            <Loader2 className="w-5 h-5 animate-spin text-wg-orange" />
            <span className="text-[9px] font-bold uppercase tracking-[0.2em]">Varrendo Catálogos...</span>
          </div>
        ) : results.length > 0 ? (
          results.map((img, idx) => {
            const badge = getSourceBadge(img.source);
            const isLeroy = isLeroyUrl(img);
            return (
              <motion.div
                key={img.id || idx}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: (idx % 12) * 0.02 }}
                className="group relative aspect-square bg-slate-950 rounded-xl overflow-hidden border border-white/5 hover:border-wg-orange/40 transition-all shadow-md"
              >
                <img
                  src={img.thumb || img.url}
                  className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-all duration-500"
                  loading="lazy"
                  alt={img.title}
                />

                {/* Badge de fonte — sempre visível */}
                <div className="absolute top-1.5 left-1.5 flex gap-1 items-center">
                  <span className={cn('px-1.5 py-0.5 rounded-md text-[6px] font-bold uppercase tracking-widest border backdrop-blur-md', badge.cls)}>
                    {badge.label}
                  </span>
                  {isLeroy && <ShoppingCart className="w-2.5 h-2.5 text-green-400 drop-shadow-lg" />}
                </div>

                {/* Botão adicionar */}
                <button type="button"
                  onClick={() => onAssetAdd({
                    id: `search-${idx}-${Date.now()}`,
                    url: img.url || img.thumb,
                    thumb: img.thumb || img.url,
                    name: img.title || 'Referência',
                    price: img.price,
                    priceKind: img.priceKind,
                    type: 'external',
                    source: img.source,
                    category: mode,
                  })}
                  aria-label={img.title || 'Adicionar referência'}
                  className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all"
                >
                  <div className="w-8 h-8 bg-wg-orange rounded-full flex items-center justify-center text-white shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
                    <Plus size={16} />
                  </div>
                </button>

                {/* Info footer */}
                <div className="absolute bottom-0 left-0 right-0 p-1.5 bg-black/70 backdrop-blur-sm">
                  <p className="text-[7px] text-white/90 truncate uppercase tracking-tighter">{img.title || 'Item de Design'}</p>
                  <div className="flex items-center justify-between gap-1">
                    {img.price && <p className="text-[7px] text-wg-orange font-bold">{img.price}</p>}
                    {isLeroy && img.url && (
                      <a
                        href={img.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="text-[6px] text-green-400 hover:text-green-300 flex items-center gap-0.5 ml-auto"
                      >
                        Ver loja <ExternalLink className="w-2 h-2" />
                      </a>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })
        ) : (
          <div className="col-span-3 py-20 text-center text-slate-300">
            <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-10" />
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-100">Nenhum resultado encontrado</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MoodboardStepSearch;
