import React, { useEffect, useRef, useState } from 'react';
import { motion } from '@/lib/motion-lite';
import {
  Layers,
  Palette,
  ChevronRight,
  Maximize2,
  Trash2,
  LayoutGrid,
  Database,
  X,
  Hammer,
  Link2,
  MessageCircle
} from 'lucide-react';
import BrandStar from '@/components/BrandStar';
import DayNightToggle from '@/components/moodboard/DayNightToggle';
import { cn } from '@/lib/utils';
import { PRODUCT_URLS } from '@/data/companyPublic';
import { useTranslation } from 'react-i18next';

const MoodboardStudioLayout = ({ theme, onToggleTheme, children, renderCanvas, activeTab, onTabChange, saveMessage, storageStatus, shareOpen, onShareCopy, onShareWhatsApp, onCloseShare, showObraCloud, onClear, lizInsight }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { t } = useTranslation();
  const mainRef = useRef(null);
  const tabRefs = useRef({});

  // Em telas estreitas o painel cobre o canvas: o que fica atras nao pode receber foco.
  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 1023px)');
    const apply = () => { if (mainRef.current) mainRef.current.inert = Boolean(media?.matches && sidebarOpen); };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [sidebarOpen]);

  const onTabKeyDown = (event, index, list) => {
    const last = list.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onTabChange(list[next].id);
    tabRefs.current[list[next].id]?.focus();
  };

  // Modo foco: esconde o painel e, quando o navegador permite, entra em tela cheia.
  // Sem a API (ex.: iPhone), o painel recolhido ja entrega a visao ampla do projeto.
  useEffect(() => {
    const syncFullscreen = () => {
      // Esc fora da tela cheia encerra o modo foco.
      if (!document.fullscreenElement) setIsFullscreen(current => { if (current) setSidebarOpen(true); return false; });
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      setSidebarOpen(true);
      try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* ja saiu */ }
      return;
    }
    setIsFullscreen(true);
    setSidebarOpen(false);
    try {
      if (document.fullscreenEnabled && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch { /* segue em modo foco sem tela cheia do navegador */ }
  };

  const tabs = [
    { id: 'styles', label: t('moodboardPage.studio.tabs.styles'), icon: LayoutGrid },
    { id: 'colors', label: t('moodboardPage.studio.tabs.colors'), icon: Palette },
    { id: 'finishes', label: t('moodboardCore.layout.finishesTab'), icon: Hammer },
    { id: 'decor', label: t('moodboardCore.layout.decorTab'), icon: Layers },
    { id: 'assets', label: t('moodboardPage.studio.tabs.assets'), icon: Database },
  ];

  return (
    <div className="relative flex h-screen bg-[#08080a] text-slate-200 overflow-hidden font-inter">
      {/* Sidebar de Ferramentas */}
      <motion.aside
        initial={false}
        className={cn("absolute lg:relative h-full bg-[#0c0c0e] border-r border-white/5 flex-col z-40 overflow-hidden min-w-0 shrink-0", sidebarOpen ? "flex w-full max-w-[475px] lg:w-1/2 lg:max-w-none" : "hidden")}
      >
        <div className="px-5 py-2 border-b border-white/5 flex flex-col shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <BrandStar className="w-5 h-5 text-wg-orange" alt="WG Almeida rating icon" />
              <div className="flex flex-col">
                <span className="font-light text-sm text-white leading-none">Moodboard <span className="text-wg-orange">Studio</span></span>
                <span className="text-xs text-slate-400 mt-1">{t('moodboardPage.studio.subtitle')}</span>
              </div>
            </div>
            <button type="button" aria-label="Ver o moodboard" title="Ver o moodboard" onClick={() => setSidebarOpen(false)} className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center text-wg-orange -mt-1">
              <ChevronRight size={22} className="motion-safe:animate-pulse" aria-hidden="true" />
              <span className="text-[10px] leading-none text-slate-200">Moodboard</span>
            </button>
          </div>

        </div>

        {/* Tabs de Navegação da Sidebar */}
        <div role="tablist" aria-label={t('moodboardCore.layout.openTools')} className="grid grid-cols-5 gap-1 border-b border-white/5 p-1.5 bg-black/20 shrink-0">
          {tabs.map((tab, index) => (
            <button
              type="button"
              role="tab"
              id={'studio-tab-' + tab.id}
              key={tab.id}
              ref={node => { tabRefs.current[tab.id] = node; }}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={event => onTabKeyDown(event, index, tabs)}
              aria-selected={activeTab === tab.id}
              aria-controls="studio-tools-content"
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={cn(
                "min-w-0 flex flex-col items-center gap-1 py-2 rounded-xl transition-all relative group",
                activeTab === tab.id ? "text-wg-orange" : "text-slate-500 hover:text-slate-300"
              )}
            >
              <tab.icon size={18} className={cn("transition-transform group-hover:scale-110", activeTab === tab.id ? "fill-current/10" : "")} />
              <span className="max-w-full truncate text-[10px] sm:text-xs font-normal">{tab.label}</span>
              {activeTab === tab.id && (
                <motion.div layoutId="activeTabGlow" className="absolute bottom-0 left-3 right-3 h-0.5 bg-wg-orange shadow-[0_0_10px_rgba(242,92,38,0.8)]" />
              )}
            </button>
          ))}
        </div>

        {/* Conteúdo Dinâmico da Sidebar */}
        <div id="studio-tools-content" role="tabpanel" aria-labelledby={'studio-tab-' + activeTab} className="flex-1 overflow-y-auto custom-scrollbar px-4 py-3 sm:px-5 bg-black/5">
          {activeTab !== 'styles' && lizInsight && <div className="mb-3 flex min-w-0 items-center gap-2 text-xs leading-relaxed text-slate-300"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wg-orange text-[10px] font-medium text-white">Liz</span><p role="status" className="min-w-0">{lizInsight}</p></div>}
          {children}
        </div>

        {/* Footer Sidebar - Status */}
        <div className="p-3 border-t border-white/5 bg-black/20 flex items-center justify-between text-[8px] font-bold uppercase tracking-widest text-slate-600 shrink-0">
          <span className="flex items-center gap-1.5"><div className="w-1 h-1 rounded-full bg-wg-orange/30" /> Rascunho local</span>
          <span>WG Almeida &copy; 2026</span>
        </div>
      </motion.aside>

      {/* Main Studio Area */}
      <main ref={mainRef} className="flex-1 min-w-0 relative flex flex-col bg-[#050506]">
        {(saveMessage || (storageStatus && !['idle','saved'].includes(storageStatus))) && <p role="status" aria-live="polite" className="relative z-30 shrink-0 border-b border-white/10 bg-slate-950 px-3 py-2 text-xs text-slate-200">{storageStatus && !['idle','saved'].includes(storageStatus) ? 'Armazenamento local indisponível. Exporte o trabalho antes de fechar.' : saveMessage}</p>}

        {shareOpen && <section aria-label="Compartilhar moodboard" className="relative z-30 shrink-0 border-b border-white/10 bg-slate-950 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-light text-white">Compartilhar moodboard</h2><button type="button" onClick={onCloseShare} aria-label="Fechar compartilhamento" className="min-h-[44px] min-w-[44px] flex items-center justify-center"><X size={16}/></button></div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onShareCopy} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-wg-orange px-3 text-sm text-white"><Link2 size={16} aria-hidden="true"/>Copiar link</button>
            <button type="button" onClick={onShareWhatsApp} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/20 px-3 text-sm text-white"><MessageCircle size={16} aria-hidden="true"/>WhatsApp</button>
          </div>
          {showObraCloud && <a href={PRODUCT_URLS.obracloud + "/landing?ref=oc_gbCrSN_rQyYfE0r9BAdMDTcnKj0KB-cu&utm_source=moodboard&utm_medium=painel_compartilhar&utm_campaign=arquiteto"} target="_blank" rel="noopener noreferrer" className="flex min-h-[48px] items-center justify-center rounded-xl border border-white/10 px-3 text-center text-xs text-slate-300 hover:text-white">Gerencie a obra deste cliente no ObraCloud</a>}
        </section>}

        {/* Canvas de Edição - Área Central Otimizada */}
        <div className="flex-1 relative overflow-hidden flex flex-col items-center p-0 lg:p-2">
           {/* Grid Background Decorativo */}
           <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

           {/* O Studio real renderiza o canvas aqui - Agora alinhado ao topo */}
           <div id="studio-canvas-root" className="w-full h-full max-w-[1400px] relative z-10 shadow-[0_20px_60px_rgba(0,0,0,0.4)] rounded-[16px]">
              <div id="main-canvas-container" className="w-full h-full">{renderCanvas?.({ sidebarOpen, onOpenSidebar: () => setSidebarOpen(true) })}</div>
           </div>

           {/* Toolbar Flutuante Inferior */}
           <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1.5 bg-slate-950/95 rounded-xl border border-white/10 shadow-lg z-20 lg:z-40">
              <button type="button" onClick={onClear} aria-label={t('moodboardCore.layout.clearAria')} className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors text-slate-400 hover:text-white" title={t('moodboardPage.studio.tooltips.clear')}><Trash2 size={20}/></button>
              <div className="w-[1px] h-8 bg-white/10 mx-2" />
              {onToggleTheme && <DayNightToggle theme={theme} onToggle={onToggleTheme} className="mr-1 border-0 bg-transparent" />}
              <button type="button" onClick={toggleFullscreen} aria-label={isFullscreen ? t('moodboardCore.layout.fullscreenOff') : t('moodboardCore.layout.fullscreenOn')} aria-pressed={isFullscreen} className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-wg-orange/10 text-wg-orange rounded-lg border border-wg-orange/20" title={t('moodboardPage.studio.tooltips.fullscreen')}><Maximize2 size={20}/></button>
           </div>
        </div>
      </main>
    </div>
  );
};

export default MoodboardStudioLayout;
