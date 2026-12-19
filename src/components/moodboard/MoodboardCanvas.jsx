import React, { useContext, useRef, useMemo, useState, useEffect } from 'react';
import { motion } from '@/lib/motion-lite';
import {
  Palette,
  Type,
  Trash2,
  Layout,
  Hammer,
  Trophy,
  Download,
  FileDown,
  Share2,
  Pencil,
  Check,
  X,
  Save,
  Loader2,
  ArrowLeft
} from 'lucide-react';
import { getStyleImageUrl } from '@/data/styleImageManifest';
import { MATERIAL_DATA } from '@/lib/moodboard-constants';
import MoodboardContext from '@/contexts/MoodboardContext';
import { assetSection, isPresentable } from '@/services/moodboardCatalog';

const STYLE_FALLBACK_IMAGE = '/images/banners/MARCENARIA.webp';

const resolveBudgetTier = (totalBudget = 0) => {
  if (totalBudget <= 0) return null;
  if (totalBudget < 5000) return { label: 'Essential', color: '#10b981', desc: 'Soluções otimizadas de alto impacto visual.' };
  if (totalBudget < 25000) return { label: 'Premium', color: '#3b82f6', desc: 'Materiais nobres e curadoria de design assinado.' };
  return { label: 'Luxury', color: '#8b5e3c', desc: 'Exclusividade absoluta e acabamentos de alto padrão.' };
};

const MoodboardCanvas = ({
  onRemoveImage,
  colors: colorsProp = [],
  styles: stylesProp = [],
  customImages: customImagesProp = [],
  selectedMaterials: selectedMaterialsProp = [],
  totalBudget: totalBudgetProp,
  budgetTier: budgetTierProp,
  projectName: projectNameProp = 'Moodboard WG Almeida',
  onDownload,
  onExportPDF,
  onShare,
  isExporting = false,
  studioMode = false,
  onSave,
  isSaving = false,
  storageStatus,
  sidebarOpen = true,
  onOpenSidebar,
}) => {
  const canvasRef = useRef(null);
  const moodboardContext = useContext(MoodboardContext);
  const colors = studioMode ? (moodboardContext?.colors || colorsProp) : colorsProp;
  const styles = studioMode ? (moodboardContext?.styles || stylesProp) : stylesProp;
  const customImages = studioMode ? (moodboardContext?.customImages || customImagesProp) : customImagesProp;
  const selectedMaterials = studioMode ? (moodboardContext?.selectedMaterials || selectedMaterialsProp) : selectedMaterialsProp;
  const projectName = studioMode ? (moodboardContext?.projectName || projectNameProp) : projectNameProp;
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const nameInput = useRef(null);
  const editTrigger = useRef(null);
  const editAllowed = studioMode && Boolean(moodboardContext?.updateProjectName);
  useEffect(() => { if (editingName) nameInput.current?.focus(); }, [editingName]);
  const beginNameEdit = () => { setDraftName(projectName); setEditingName(true); };
  const finishNameEdit = (apply) => {
    if (apply && draftName.trim()) moodboardContext?.updateProjectName(draftName.trim());
    setEditingName(false);
    setTimeout(() => editTrigger.current?.focus(), 0);
  };
  const statusText = storageStatus === 'saved' ? 'Rascunho salvo' : !storageStatus || storageStatus === 'idle' ? 'Rascunho local' : 'Rascunho não salvo';
  const actionClass = 'inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:border-wg-orange/50 hover:text-white focus-visible:ring-2 focus-visible:ring-wg-orange disabled:opacity-40 disabled:cursor-not-allowed';
  const totalBudget = (studioMode ? moodboardContext?.totalBudget : undefined) ?? totalBudgetProp ?? 0;
  const budgetTier = (studioMode ? moodboardContext?.budgetTier : null) || budgetTierProp || resolveBudgetTier(totalBudget);
  const normalizedCustomImages = Array.isArray(customImages) ? customImages : [];

  const materials = useMemo(() =>
    (selectedMaterials || []).map(id => MATERIAL_DATA[id]).filter(Boolean),
  [selectedMaterials]);

  const hasContent = (colors && colors.length > 0) || (styles && styles.length > 0) || normalizedCustomImages.length > 0 || (materials.length > 0);

  const formattedBudget = useMemo(() => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalBudget);
  }, [totalBudget]);

  return (
    <div
      ref={canvasRef}
      id="moodboard-canvas"
      className="bg-[#050506] h-full w-full min-w-0 relative overflow-hidden flex flex-col pt-4"
    >
      <header className="shrink-0 px-3 sm:px-5 mb-4">
        <div className="border-b border-white/10 pb-3 space-y-2">
          <div className="flex min-w-0 items-center gap-2">
            {studioMode && !sidebarOpen && <button type="button" onClick={onOpenSidebar} className="flex min-h-[44px] min-w-[56px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg text-slate-200 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white" aria-label="Voltar para a edição" title="Voltar para a edição"><ArrowLeft size={18}/><span className="text-[10px] leading-none">Voltar</span></button>}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-400">Moodboard do Projeto</p>
              {editingName ? (
                <form onSubmit={event => { event.preventDefault(); finishNameEdit(true); }} className="flex min-w-0 items-center gap-1" data-export-control>
                  <input ref={nameInput} aria-label="Nome do projeto" maxLength={120} value={draftName} onChange={event => setDraftName(event.target.value)}
                    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); finishNameEdit(false); } }}
                    className="min-h-[44px] w-full min-w-0 rounded-lg border border-wg-orange/50 bg-slate-950 px-2 text-lg font-light text-white outline-none focus:ring-2 focus:ring-wg-orange/30"/>
                  <button type="submit" disabled={!draftName.trim()} aria-label="Confirmar nome do projeto" title="Confirmar" className={actionClass}><Check size={16}/></button>
                  <button type="button" onClick={() => finishNameEdit(false)} aria-label="Cancelar edição do nome" title="Cancelar" className={actionClass}><X size={16}/></button>
                </form>
              ) : (
                <div className="flex min-w-0 items-center gap-1">
                  <h1 className="min-w-0 break-words text-[24px] font-light leading-tight tracking-tight text-white">{projectName}</h1>
                  {editAllowed && <button ref={editTrigger} type="button" aria-label="Editar nome do projeto" title="Editar nome do projeto" onClick={beginNameEdit} className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-wg-orange focus-visible:ring-2 focus-visible:ring-wg-orange"><Pencil size={16}/></button>}
                </div>
              )}
            </div>
          </div>
          {(studioMode || onDownload || onExportPDF || onShare) && (
            <div data-export-control className="flex flex-wrap items-center justify-between gap-2" role="group" aria-label="Ações do dossiê">
              {studioMode && <span role="status" className="inline-flex items-center gap-1.5 text-xs text-slate-300"><span aria-hidden="true" className={'h-1.5 w-1.5 rounded-full ' + (storageStatus === 'saved' ? 'bg-emerald-400' : storageStatus && storageStatus !== 'idle' ? 'bg-wg-orange' : 'bg-slate-400')}/>{statusText}</span>}
              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                {onSave && <button type="button" onClick={onSave} disabled={isSaving} aria-label="Salvar MoodBoard" title="Salvar moodboard" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg bg-wg-orange px-3 text-sm font-normal text-white hover:bg-wg-orange/90 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40">{isSaving ? <Loader2 size={16} className="animate-spin"/> : <Save size={16}/>}</button>}
                {onDownload && <button type="button" aria-label="Baixar moodboard" title="Baixar PNG" onClick={onDownload} disabled={isExporting || editingName} className={actionClass}><Download size={16}/></button>}
                {onExportPDF && <button type="button" aria-label="Exportar PDF" title="Exportar PDF" onClick={onExportPDF} disabled={isExporting || editingName} className={actionClass}><FileDown size={16}/></button>}
                {onShare && <button type="button" aria-label="Compartilhar moodboard" title="Compartilhar" onClick={onShare} disabled={editingName} className={actionClass}><Share2 size={16}/></button>}
              </div>
            </div>
          )}
          {totalBudget > 0 && budgetTier && <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300"><Trophy size={16} style={{color:budgetTier.color}}/><span>Investimento estimado:</span><span className="font-light text-white">{formattedBudget}</span><span>{budgetTier.label}</span></div>}
        </div>
      </header>

      {!hasContent ? (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-700">
          <Layout className="w-16 h-16 mb-4 opacity-20" />
          <h2 className="text-xl font-light mb-2 tracking-tight text-slate-500">Área de composição</h2>
          <p className="text-xs text-center max-w-[240px] text-slate-400 leading-relaxed">
            Selecione estilos e ativos na barra lateral para iniciar a composição visual e técnica.
          </p>
        </div>
      ) : (
        <div className="wg-dossier flex-1 overflow-y-auto custom-scrollbar px-3 sm:px-5 pb-20 space-y-8 relative z-10">

          {/* Progress Indicator */}
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
             {[
               { id: 1, label: 'Estilos', active: styles.length > 0 },
               { id: 2, label: 'Paletas', active: colors.length > 0 },
               { id: 3, label: 'Acabamentos', active: normalizedCustomImages.some((i) => assetSection(i) === 'finishes') },
               { id: 4, label: 'Decoração', active: normalizedCustomImages.some(i => assetSection(i) === 'decor') },
               { id: 5, label: 'Ativos', active: normalizedCustomImages.some(i => assetSection(i) === 'assets') }
             ].map((item) => (
               <div key={item.id} className="space-y-2">
                  <div className={`h-1 rounded-full transition-all duration-1000 ${item.active ? 'bg-wg-orange shadow-[0_0_10px_rgba(242,92,38,0.4)]' : 'bg-white/10'}`} />
                  <span className={`block truncate pb-1 leading-normal text-[9px] sm:text-[10px] font-normal ${item.active ? 'text-white' : 'text-slate-600'}`}><span className="hidden sm:inline">0{item.id}. </span>{item.label}</span>
               </div>
             ))}
          </div>

          {/* 1. Styles Section */}
          {styles.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-slate-400">
                <Type className="w-4 h-4 text-wg-orange" />
                <h2 className="text-sm font-light">Base de Estilo</h2>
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
                    <div data-day-overlay className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                    <div data-photo-text className="absolute bottom-0 left-0 right-0 p-4">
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
                <h2 className="text-sm font-light">Paleta de cores</h2>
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
                <h2 className="text-sm font-light">Referências e especificações</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {normalizedCustomImages.map((img, index) => (
                  <motion.div
                    key={img.id || img.url || img.thumb || index}
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative rounded-xl overflow-hidden border border-white/10 bg-slate-950 group"
                  >
                    <img
                      src={img.url || img.thumb || STYLE_FALLBACK_IMAGE}
                      alt={img.name || img.title || 'Referência'}
                      onError={(e) => {
                        if (e.currentTarget.src.includes(STYLE_FALLBACK_IMAGE)) return;
                        e.currentTarget.src = STYLE_FALLBACK_IMAGE;
                      }}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-cover opacity-80 group-hover:opacity-100 transition-all duration-500"
                    />

                    {assetSection(img) !== 'assets' && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 bg-black/80 rounded text-[7px] text-white z-10">WG Store</span>
                    )}

                    {!isPresentable(img) && (
                      <span className="absolute top-7 left-2 px-1.5 py-0.5 bg-wg-orange rounded text-[8px] font-semibold text-white z-10">Memorial técnico</span>
                    )}

                    {studioMode && onRemoveImage && (
                    <button
                      type="button"
                      aria-label={`Remover ${img.name || img.title || 'referência'}`}
                      title="Remover referência"
                      onClick={() => onRemoveImage?.(img)}
                      className="absolute top-1 right-1 min-w-[44px] min-h-[44px] bg-red-500/80 text-white rounded-full flex items-center justify-center opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-all z-20"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    )}

                    <div className="p-2 space-y-1">
                          <p className="text-xs text-white/90 break-words">{img.name || img.title || 'Referência'}</p>
                          {img.inventory && <><p className="text-xs text-slate-400">{img.inventory.quantidade || 1} un. · {img.inventory.ambiente} · {img.inventory.origem==='cliente_tem'?'Já possuo':img.inventory.origem==='comprar'?'Comprar':'Referência'}</p>{img.inventory.medidas && <p className="text-xs text-slate-400 break-words">{img.inventory.medidas} (a conferir)</p>}</>}
                    </div>
                  </motion.div>
                ))}
              </div>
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
