import React, { useState, useMemo, useRef, useEffect, useId } from 'react';
import { motion, AnimatePresence } from '@/lib/motion-lite';
import { Search, Grid, List, Check } from 'lucide-react';
import StyleCard from './StyleCard';
import { styleCatalog } from '@/utils/styleCatalog';

const ALL_STYLES = styleCatalog;

const StyleGrid = ({ selectedStyles, onStylesChange, maxStyles = 3, lizInsight }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [favorites, setFavorites] = useState(() => {
    try { const value = JSON.parse(localStorage.getItem('wg-moodboard-favorites-v1') || '[]'); return Array.isArray(value) ? value.filter(v => typeof v === 'string') : []; } catch { return []; }
  });
  useEffect(() => { try { localStorage.setItem('wg-moodboard-favorites-v1', JSON.stringify(favorites)); } catch { /* keep session preference */ } }, [favorites]);
  const [isListOpen, setIsListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const comboRef = useRef(null);
  const listId = useId();

  const filteredStyles = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return ALL_STYLES;
    return ALL_STYLES.filter((style) =>
      style.title.toLowerCase().includes(term) ||
      style.excerpt?.toLowerCase().includes(term) ||
      style.category?.toLowerCase().includes(term) ||
      style.tags?.some((tag) => tag.toLowerCase().includes(term))
    );
  }, [searchTerm]);

  useEffect(() => {
    if (!isListOpen) return undefined;
    const handlePointerDown = (event) => {
      if (comboRef.current && !comboRef.current.contains(event.target)) setIsListOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isListOpen]);

  const handleStyleSelect = (style) => {
    const styleKey = style.slug || style.id;
    const isSelected = selectedStyles.some((s) => (s.slug || s.id) === styleKey);

    if (isSelected) {
      onStylesChange(selectedStyles.filter((s) => (s.slug || s.id) !== styleKey));
    } else if (selectedStyles.length < maxStyles) {
      onStylesChange([...selectedStyles, style]);
    }
  };

  const handleFavorite = (style) => {
    const styleId = style.slug || style.id;
    const isFav = favorites.includes(styleId);
    if (isFav) {
      setFavorites(favorites.filter((id) => id !== styleId));
    } else {
      setFavorites([...favorites, styleId]);
    }
  };

  const handleInputKeyDown = (event) => {
    if (event.key === 'Escape') { setIsListOpen(false); setActiveIndex(-1); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setIsListOpen(true);
      setActiveIndex(current => {
        if (!filteredStyles.length) return -1;
        if (!isListOpen || current < 0) return event.key === 'ArrowDown' ? 0 : filteredStyles.length - 1;
        return (current + (event.key === 'ArrowDown' ? 1 : -1) + filteredStyles.length) % filteredStyles.length;
      });
    }
    if (event.key === 'Enter' && isListOpen && filteredStyles[activeIndex]) {
      event.preventDefault(); handleStyleSelect(filteredStyles[activeIndex]);
    }
  };

  useEffect(() => {
    if (isListOpen && activeIndex >= 0) document.getElementById(listId + '-option-' + activeIndex)?.scrollIntoView?.({block:'nearest'});
  }, [isListOpen, activeIndex, listId]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
        <p className="whitespace-nowrap text-[11px] text-slate-400 font-normal">
          {selectedStyles.length}/{maxStyles} Selecionados
        </p>
        <div className="col-span-3 row-start-2 flex min-w-0 items-center gap-2 md:col-span-1 md:col-start-2 md:row-start-1" aria-label="Orientação da Liz">
          {lizInsight && <><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wg-orange text-[10px] font-medium text-white">Liz</span><p role="status" className="min-w-0 text-xs leading-snug text-slate-300">{lizInsight}</p></>}
        </div>
        <div className="col-start-3 row-start-1 flex items-center gap-1">
          <button
            type="button"
            aria-label="Visualizar estilos em grade"
            aria-pressed={viewMode === 'grid'}
            onClick={() => setViewMode('grid')}
            className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded ${
              viewMode === 'grid' ? 'bg-wg-orange text-white' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Grid className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Visualizar estilos em lista"
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded ${
              viewMode === 'list' ? 'bg-wg-orange text-white' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div ref={comboRef} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500 w-3.5 h-3.5" />
        <input
          type="text"
          role="combobox"
          aria-label="Filtrar estilos"
          aria-expanded={isListOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isListOpen && activeIndex >= 0 ? listId + '-option-' + activeIndex : undefined}
          autoComplete="off"
          placeholder="Filtrar estilos..."
          value={searchTerm}
          onFocus={() => setIsListOpen(true)}
          onClick={() => setIsListOpen(true)}
          onKeyDown={handleInputKeyDown}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setActiveIndex(-1);
            setIsListOpen(true);
          }}
          className="w-full pl-9 pr-4 min-h-[44px] py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:ring-1 focus:ring-wg-orange outline-none transition-all placeholder:text-slate-400"
        />

        {isListOpen && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Estilos disponíveis"
            aria-multiselectable="true"
            className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-1 shadow-2xl custom-scrollbar"
          >
            {filteredStyles.map((style, index) => {
              const styleKey = style.slug || style.id;
              const isSelected = selectedStyles.some((s) => (s.slug || s.id) === styleKey);
              const isBlocked = !isSelected && selectedStyles.length >= maxStyles;
              return (
                <li key={styleKey} id={listId + '-option-' + index} role="option" aria-selected={isSelected} aria-disabled={isBlocked}>
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={isBlocked}
                    onClick={() => handleStyleSelect(style)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      isSelected ? 'bg-wg-orange/15 text-white' : index === activeIndex ? 'bg-slate-800 ring-1 ring-wg-orange text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{style.title}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-wg-orange" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
            {filteredStyles.length === 0 && (
              <li role="presentation" className="px-3 py-4 text-center text-[10px] font-bold uppercase text-slate-600">
                Nenhum estilo encontrado
              </li>
            )}
          </ul>
        )}
      </div>

      <motion.div
        layout
        className={
          viewMode === 'grid'
            ? 'grid grid-cols-2 gap-3'
            : 'flex flex-col gap-2'
        }
      >
        <AnimatePresence>
          {filteredStyles.map((style, index) => (
            <motion.div
              key={style.slug || style.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2 }}
            >
              <StyleCard
                style={style}
                priority={index < 4}
                isSelected={selectedStyles.some((s) => (s.slug || s.id) === (style.slug || style.id))}
                onSelect={handleStyleSelect}
                onFavorite={handleFavorite}
                isFavorite={favorites.includes(style.slug || style.id)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {filteredStyles.length === 0 && (
        <div className="text-center py-8">
          <p className="text-[10px] text-slate-600 uppercase font-bold">Nenhum estilo encontrado</p>
        </div>
      )}
    </div>
  );
};

export default StyleGrid;
