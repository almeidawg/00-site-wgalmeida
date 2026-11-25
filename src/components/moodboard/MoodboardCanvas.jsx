import React, { useContext, useRef, useMemo } from 'react';
import { motion } from '@/lib/motion-lite';
import {
  Palette,
  Type,
  Trash2,
  Layout,
  Hammer,
  Target,
  Trophy,
  Download,
  Share2,
  ShoppingCart,
  FileText
} from 'lucide-react';
import { getStyleImageUrl } from '@/data/styleImageManifest';
import { MATERIAL_DATA } from '@/lib/moodboard-constants';
import MoodboardContext, { estimateMoodboardBudget, parseReferencePrice } from '@/contexts/MoodboardContext';
import { useTranslation } from 'react-i18next';

const STYLE_FALLBACK_IMAGE = '/images/banners/MARCENARIA.webp';

const MoodboardCanvas = ({
  onRemoveImage,
  colors: colorsProp = [],
  styles: stylesProp = [],
  customImages: customImagesProp = [],
  selectedMaterials: selectedMaterialsProp = [],
  totalBudget: totalBudgetProp,
  budgetTier: budgetTierProp,
  projectName: projectNameProp = 'Dossiê WG Almeida',
  onDownload,
  onDownloadPdf,
  onShare,
  isExporting = false,
}) => {
  const { t, i18n } = useTranslation();
  const canvasRef = useRef(null);
  const moodboardContext = useContext(MoodboardContext);
  const colors = moodboardContext?.colors || colorsProp;
  const styles = moodboardContext?.styles || stylesProp;
  const customImages = moodboardContext?.customImages || customImagesProp;
  const selectedMaterials = moodboardContext?.selectedMaterials || selectedMaterialsProp;
  const projectName = moodboardContext?.projectName || projectNameProp;
  const budget = moodboardContext?.budget || estimateMoodboardBudget(customImagesProp);
  const totalBudget = budget.total;
  const normalizedCustomImages = Array.isArray(customImages) ? customImages : [];

  const materials = useMemo(() =>
    (selectedMaterials || []).map(id => MATERIAL_DATA[id]).filter(Boolean),
  [selectedMaterials]);

  const hasContent = (colors && colors.length > 0) || (styles && styles.length > 0) || normalizedCustomImages.length > 0 || (materials.length > 0);

  const formattedBudget = useMemo(() => {
    return new Intl.NumberFormat(i18n.language || 'pt-BR', { style: 'currency', currency: 'BRL' }).format(totalBudget);
  }, [totalBudget, i18n.language]);

  return (
    <div
      ref={canvasRef}
      id="moodboard-canvas"
      className="bg-[#050506] min-h-full w-full min-w-0 relative flex flex-col pt-4"
    >
      {/* 1. INVESTMENT INTELLIGENCE HEADER */}
      <div className="px-4 sm:px-6 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="space-y-1">
             <div className="flex items-center gap-2 mb-1">
                <Target className="w-3 h-3 text-wg-orange" />
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.3em]">Dossiê Técnico de Projeto</span>
             </div>
             <h1 className="text-xl sm:text-2xl font-light text-white tracking-tight break-words">{projectName}</h1>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            {(budget.included > 0 || budget.pending > 0) && <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-200" data-testid="reference-budget">
              <p>{t('moodboardCore.studio.referenceSubtotal')}: {formattedBudget}</p>
              <p>{t('moodboardCore.studio.referenceBudgetNote', { pending: budget.pending, reference: budget.reference })}</p>
            </div>}

            <div className="flex flex-wrap gap-2">
              {onDownloadPdf && <button type="button" aria-label={t('moodboardCore.studio.pdfDownload')} title={t('moodboardCore.studio.pdfDownload')} onClick={onDownloadPdf} disabled={isExporting} className="min-h-11 min-w-11 flex items-center justify-center rounded-full border border-white/10 bg-white/5 text-white hover:bg-wg-orange disabled:opacity-40"><FileText size={18}/></button>}
              <button type="button" aria-label="Baixar moodboard" title="Baixar moodboard" onClick={onDownload} disabled={!onDownload || isExporting} className="p-3 bg-white/5 hover:bg-wg-orange text-white rounded-full transition-all border border-white/10 disabled:opacity-40 disabled:pointer-events-none">
                <Download size={18} />
              </button>
              <button type="button" aria-label="Compartilhar moodboard" title="Compartilhar moodboard" onClick={onShare} disabled={!onShare} className="p-3 bg-white/5 hover:bg-white/10 text-white rounded-full transition-all border border-white/10 disabled:opacity-40 disabled:pointer-events-none">
                <Share2 size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {!hasContent ? (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-700">
          <Layout className="w-16 h-16 mb-4 opacity-20" />
          <h3 className="text-xl font-light mb-2 tracking-tight text-slate-500">Workspace de Curadoria</h3>
          <p className="text-[10px] text-center max-w-[200px] uppercase font-bold tracking-widest opacity-40 leading-relaxed">
            Selecione estilos e ativos na barra lateral para iniciar a composição financeira e visual.
          </p>
        </div>
      ) : (
        <div className="flex-1 px-4 sm:px-6 pb-8 space-y-8 relative z-10">

          {/* Progress Indicator */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
             {[
               { id: 1, label: 'Estilos', active: styles.length > 0 },
               { id: 2, label: 'Paletas', active: colors.length > 0 },
               { id: 3, label: 'Acabamentos', active: normalizedCustomImages.some(i => i.category === 'finishes') },
               { id: 4, label: 'Decoração', active: normalizedCustomImages.some(i => i.category === 'decor') },
               { id: 5, label: 'Ativos', active: normalizedCustomImages.some(i => i.source === 'upload' || ['upload', 'local', 'url'].includes(i.type)) }
             ].map((item) => (
               <div key={item.id} className="space-y-2">
                  <div className={`h-1 rounded-full transition-all duration-1000 ${item.active ? 'bg-wg-orange shadow-[0_0_10px_rgba(242,92,38,0.4)]' : 'bg-white/10'}`} />
                  <span className={`text-[8px] font-bold uppercase tracking-[0.2em] ${item.active ? 'text-white' : 'text-slate-600'}`}>0{item.id}. {item.label}</span>
               </div>
             ))}
          </div>

          {/* 1. Styles Section */}
          {styles.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-slate-400">
                <Type className="w-4 h-4 text-wg-orange" />
                <h3 className="text-[10px] font-bold uppercase tracking-widest">Base de Estilo</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {styles.map((style, index) => (
                  <motion.div
                    key={style.slug || style.id}
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: index * 0.1 }}
                    className="relative rounded-2xl overflow-hidden shadow-2xl aspect-video group border border-white/5"
                  >
                    <img
                      src={getStyleImageUrl({ slug: style.slug, variant: 'card' }) || style.image}
                      alt={style.title}
                      onError={(e) => {
                        if (e.currentTarget.src.includes(STYLE_FALLBACK_IMAGE)) return;
                        e.currentTarget.src = STYLE_FALLBACK_IMAGE;
                      }}
                      className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-all duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-4">
                      <h4 className="text-white text-xs font-medium tracking-tight uppercase tracking-widest">{style.title || style.name}</h4>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {/* 2. Color Palette Section */}
          {colors.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-slate-400">
                <Palette className="w-4 h-4 text-wg-orange" />
                <h3 className="text-[10px] font-bold uppercase tracking-widest">DNA Cromático</h3>
              </div>
              <div className="flex gap-4 flex-wrap">
                {colors.map((color, index) => (
                  <motion.div
                    key={color}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', delay: index * 0.05 }}
                    className="flex flex-col items-center gap-2"
                  >
                    <div
                      className="w-16 h-16 rounded-2xl shadow-2xl border border-white/10"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-[9px] font-mono text-slate-500">{color}</span>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {/* 3. Materials & Shopping Section */}
          {normalizedCustomImages.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-slate-400">
                <Hammer className="w-4 h-4 text-wg-orange" />
                <h3 className="text-[10px] font-bold uppercase tracking-widest">Mood & Especificações Técnicas</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {normalizedCustomImages.map((img, index) => (
                  <motion.div
                    key={img.id || img.url || img.thumb || index}
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative rounded-xl overflow-hidden shadow-2xl aspect-square group border border-white/5 bg-slate-950"
                  >
                    <img
                      src={img.url || img.thumb || STYLE_FALLBACK_IMAGE}
                      alt={img.name || img.title || 'Referência'}
                      onError={(e) => {
                        if (e.currentTarget.src.includes(STYLE_FALLBACK_IMAGE)) return;
                        e.currentTarget.src = STYLE_FALLBACK_IMAGE;
                      }}
                      className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-all duration-500"
                    />

                    {img.price && (
                      <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-black/80 backdrop-blur-md rounded border border-white/10 z-10 flex items-center gap-1">
                        <ShoppingCart className="w-2 h-2 text-wg-orange" />
                        <span className="text-[7px] font-bold text-white">{img.price}</span>
                      </div>
                    )}

                    {onRemoveImage && <button
                      type="button"
                      aria-label={`Remover ${img.name || img.title || 'referência'}`}
                      title="Remover referência"
                      onClick={() => onRemoveImage?.(img)}
                      className="absolute top-1.5 right-1.5 w-11 h-11 bg-red-500/80 text-white rounded-full flex items-center justify-center opacity-100 transition-all z-20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>}

                    <div className="absolute bottom-0 left-0 right-0 p-2 bg-black/60 backdrop-blur-sm translate-y-full group-hover:translate-y-0 transition-transform">
                          <p className="text-[7px] text-white/90 truncate uppercase">{img.name || img.title || 'Referência'}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
              {moodboardContext && normalizedCustomImages.some(img => parseReferencePrice(img.price)) && <div className="space-y-2" data-testid="budget-quantities">
                {normalizedCustomImages.filter(img => parseReferencePrice(img.price)).map(img => { const price = parseReferencePrice(img.price); return <label key={img.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                  <span className="min-w-0 flex-1 break-words">{img.name || img.title} · {img.price} · {t('moodboardCore.studio.quantity')} ({price.unit})</span>
                  <input type="number" min="0" max="100000" step={price.unit === 'un' ? 1 : '0.01'} value={img.quantity ?? ''} onChange={e => moodboardContext.updateImageQuantity(img.id,e.target.value)} className="h-11 w-24 rounded border border-white/20 bg-slate-950 px-2 text-white" />
                </label>; })}
              </div>}
            </section>
          )}

        </div>
      )}

      <style>{`
        #moodboard-canvas .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        #moodboard-canvas .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        #moodboard-canvas .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
        #moodboard-canvas .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.1); }
      `}</style>
    </div>
  );
};

export default MoodboardCanvas;