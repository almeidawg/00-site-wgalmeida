import React, { useState, useEffect, useMemo, useRef, useId, useContext } from 'react';
import MoodboardContext, { MAX_MOODBOARD_IMAGES } from '@/contexts/MoodboardContext';
import { Search, Loader2, Plus, Image as ImageIcon, ExternalLink, RefreshCw, ChevronDown, Check, X } from 'lucide-react';
import { CATEGORIES, filterCatalog, readMoodboardCatalog, offerToAsset } from '@/services/moodboardCatalog';

const MoodboardStepSearch = ({ mode, onAssetAdd }) => {
  const board = useContext(MoodboardContext);
  const boardImages = board?.customImages || [];
  const boardFull = board ? boardImages.length >= MAX_MOODBOARD_IMAGES : false;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [catalog, setCatalog] = useState({status:'loading', products:[]});
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const fieldRef = useRef(null);
  const inputRef = useRef(null);
  const listId = useId();
  const options = useMemo(() => [['all','Todas as categorias'], ...(CATEGORIES[mode] || [])], [mode]);
  const selectedLabel = options.find(([id]) => id === category)?.[1];
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const matching = options.filter(([,label]) => normalize(label).includes(normalize(query)));
  const visibleOptions = matching.length ? matching : options;
  const choose = ([id,label]) => {
    setCategory(id);
    if (id !== 'all' && normalize(label).includes(normalize(query))) setQuery('');
    inputRef.current?.focus();
    setOpen(false); setActiveIndex(-1);
  };
  useEffect(() => {
    if (!open) return;
    const closeOutside = event => { if (!fieldRef.current?.contains(event.target)) { setOpen(false); setActiveIndex(-1); } };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);
  useEffect(() => {
    if (open && activeIndex >= 0) document.getElementById(listId + '-' + activeIndex)?.scrollIntoView?.({block:'nearest'});
  }, [open, activeIndex, listId]);
  const onKeyDown = event => {
    if (event.key === 'Escape' || event.key === 'Tab') { setOpen(false); setActiveIndex(-1); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(index => !open || index < 0 ? (event.key === 'ArrowDown' ? 0 : visibleOptions.length - 1) : (index + (event.key === 'ArrowDown' ? 1 : -1) + visibleOptions.length) % visibleOptions.length);
    } else if (event.key === 'Enter' && open && activeIndex >= 0 && visibleOptions[activeIndex]) {
      event.preventDefault(); choose(visibleOptions[activeIndex]);
    } else if (event.key === 'Enter') { setOpen(false); }
  };
  useEffect(() => {
    let active = true;
    setCatalog({status:'loading', products:[]});
    readMoodboardCatalog().then(result => { if (active) setCatalog(result); });
    return () => { active = false; };
  }, [revision]);
  useEffect(() => { setQuery(''); setCategory('all'); setOpen(false); setActiveIndex(-1); }, [mode]);
  const results = useMemo(() => filterCatalog(catalog.products, {mode, query, category}),
    [catalog.products, mode, query, category]);
  return (
    <section className="space-y-4" aria-label={mode === 'decor' ? 'Catálogo de decoração' : 'Catálogo de acabamentos'}>
      <div className="flex min-w-0 items-start gap-2">
        <div ref={fieldRef} className="relative min-w-0 flex-1">
          <div className="flex min-h-[44px] min-w-0 flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 px-2 focus-within:border-wg-orange focus-within:ring-1 focus-within:ring-wg-orange">
            <Search className="ml-1 shrink-0 text-slate-400" size={16} aria-hidden="true"/>
            {category !== 'all' && <button type="button" title="Remover filtro de categoria" aria-label={'Remover categoria ' + selectedLabel} onClick={() => { setCategory('all'); inputRef.current?.focus(); }} className="inline-flex min-h-[44px] max-w-full items-center gap-1 rounded-lg px-2 text-xs text-wg-orange hover:bg-white/5"><span className="truncate">{selectedLabel}</span><X size={14} className="shrink-0"/></button>}
            <input ref={inputRef} type="text" role="combobox" aria-label="Buscar produtos no catálogo" aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined} aria-activedescendant={open && activeIndex >= 0 ? listId + '-' + activeIndex : undefined}
              placeholder={category === 'all' ? 'Buscar produtos ou selecionar categoria...' : 'Buscar nesta categoria...'} autoComplete="off"
              value={query} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKeyDown} onChange={event => {setQuery(event.target.value);setActiveIndex(-1);setOpen(true);}}
              className="min-h-[44px] min-w-[90px] flex-1 bg-transparent px-1 text-xs text-slate-200 outline-none placeholder:text-slate-400"/>
            <button type="button" aria-label="Selecionar categoria" aria-expanded={open} onClick={() => {setOpen(!open);setActiveIndex(-1);}} className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-white focus-visible:ring-2 focus-visible:ring-wg-orange"><ChevronDown size={16} className={open?'rotate-180':''}/></button>
          </div>
          {open && <ul id={listId} role="listbox" aria-label="Categorias disponíveis" className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-1 shadow-xl">
            {visibleOptions.map(([id,label],index) => <li key={id} id={listId+'-'+index} role="option" aria-selected={category===id} onMouseDown={event=>event.preventDefault()} onClick={()=>choose([id,label])} className={'flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-xs '+(category===id?'bg-wg-orange/15 text-white':index===activeIndex?'bg-slate-800 text-white':'text-slate-300 hover:bg-slate-800')}><span>{label}</span>{category===id&&<Check size={15} className="text-wg-orange" aria-hidden="true"/>}</li>)}
          </ul>}
        </div>
        <button type="button" title="Atualizar catálogo WG Store" aria-label="Atualizar catálogo" onClick={()=>setRevision(v=>v+1)} className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-white focus-visible:ring-2 focus-visible:ring-wg-orange"><RefreshCw size={16}/></button>
      </div>
      <div aria-live="polite" className="text-xs text-slate-300">
        {catalog.status === 'loading' ? <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin"/> Consultando catálogo...</span> :
         catalog.status === 'unconfigured' ? 'Catálogo comercial ainda não habilitado neste ambiente.' :
         catalog.status === 'unavailable' ? 'Catálogo temporariamente indisponível. Atualize para tentar novamente.' :
         results.length === 0 ? 'Nenhum produto homologado encontrado para estes filtros.' :
         results.length + ' produtos encontrados'}
      </div>
      {catalog.status !== 'loading' && results.length === 0 && <div className="border border-dashed border-white/10 rounded-xl p-5 text-center text-slate-400 text-xs">
        <ImageIcon className="mx-auto mb-2" size={24} aria-hidden="true"/> As referências visuais podem ser adicionadas pela Biblioteca. Não exibimos ofertas fictícias.
      </div>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {results.map(item => <article key={item.id} className="min-w-0 rounded-xl overflow-hidden border border-white/10 bg-slate-950">
          <img src={item.thumb} alt={item.title} loading="lazy" referrerPolicy="no-referrer" className="w-full aspect-[4/3] object-cover bg-slate-900"/>
          <div className="p-3 space-y-2">
            <p className="text-[11px] text-slate-400 break-words">{item.source} · {item.categoryLabel}</p>
            <h4 className="text-xs font-semibold text-white break-words">{item.title}</h4>
            <p className="text-xs text-wg-orange">{item.price || 'Consulte o fornecedor'}</p>
            {item.price && <p className="text-[10px] text-slate-400">Preço de referência; confirme unidade e valor com o fornecedor.</p>}
            <button type="button" disabled={boardFull || boardImages.some(img => img.id === 'wg-store-' + item.id)} onClick={() => onAssetAdd(offerToAsset(item))} className="w-full min-h-[44px] flex items-center justify-center gap-1 rounded-lg bg-wg-orange text-white py-2 text-xs focus-visible:ring-2 focus-visible:ring-wg-orange disabled:opacity-60 disabled:cursor-not-allowed">{boardImages.some(img => img.id === 'wg-store-' + item.id) ? 'Já adicionado' : boardFull ? 'Quadro cheio (' + MAX_MOODBOARD_IMAGES + ')' : <><Plus size={14}/> Adicionar</>}</button>
            <a href={item.offerUrl} target="_blank" rel="noopener noreferrer sponsored" className="flex min-h-[44px] items-center gap-1 text-xs text-slate-300 hover:text-white focus-visible:ring-2 focus-visible:ring-wg-orange">Consultar oferta <ExternalLink size={12}/></a>
          </div>
        </article>)}
      </div>
      <p className="text-[11px] text-slate-400">Ofertas externas podem gerar receita de afiliados. A compra é realizada no fornecedor; preços e estoque devem ser confirmados.</p>
    </section>
  );
};

export default MoodboardStepSearch;
