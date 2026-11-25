import React, { useEffect, useRef, useState } from 'react';
import { Layers, Palette, ChevronLeft, ChevronRight, Maximize2, Trash2, Loader2, Save, LayoutGrid, Database, X, Hammer } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandStar from '@/components/BrandStar';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import MoodboardSelectionSummary from './MoodboardSelectionSummary';
import LanguageSelector from '@/components/LanguageSelector';

const MoodboardStudioLayout = ({ children, canvas, activeTab, onTabChange, projectName, onProjectNameChange, onSave, isSaving, saveMessage, manualShareUrl, onDismissShare, onClear, lizInsight, connectedBusy, connectedPanel, conflictPanel }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const panelRef = useRef(null);
  const workspaceRef = useRef(null);
  useEffect(() => { const el = workspaceRef.current; if (el) el.inert = Boolean(connectedBusy); }, [connectedBusy]);
  const { t } = useTranslation();

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => { if (panelRef.current) panelRef.current.scrollTop = 0; }, [activeTab]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen?.();
      else await document.documentElement.requestFullscreen?.();
    } catch { /* Browser can decline fullscreen; preserve workspace. */ }
  };

  const tabs = [
    { id: 'styles', label: t('moodboardPage.studio.tabs.styles'), icon: LayoutGrid },
    { id: 'colors', label: t('moodboardPage.studio.tabs.colors'), icon: Palette },
    { id: 'finishes', label: t('moodboardCore.layout.finishesTab'), icon: Hammer },
    { id: 'decor', label: t('moodboardCore.layout.decorTab'), icon: Layers },
    { id: 'assets', label: t('moodboardPage.studio.tabs.assets'), icon: Database },
  ];
  const chooseTab = (id) => { setSidebarOpen(true); onTabChange(id); };
  const tabKeys = (event, index) => {
    const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!offset && !['Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + offset + tabs.length) % tabs.length;
    chooseTab(tabs[next].id);
    document.getElementById('studio-tab-' + tabs[next].id)?.focus();
  };

  return (
    <div ref={workspaceRef} data-testid="studio-workspace" className="flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-[#08080a] text-slate-200 font-inter">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#101014] px-3 py-2 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <BrandStar className="h-5 w-5 shrink-0 text-wg-orange" alt="WG Almeida" />
          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-white">Moodboard Studio</span>
            <input type="text" value={projectName} onChange={(e) => onProjectNameChange(e.target.value)}
              placeholder={t('moodboardPage.studio.projectNamePlaceholder')} aria-label={t('moodboardCore.layout.projectName')}
              disabled={Boolean(connectedBusy)} maxLength={120} className="min-h-11 w-full max-w-sm bg-transparent border-0 p-0 text-sm text-white outline-none focus:ring-1 focus:ring-wg-orange" />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {connectedPanel}
          <LanguageSelector variant="header" buttonClassName="border-white/15 text-slate-300 hover:bg-white/10" />
          <button type="button" onClick={onSave} disabled={isSaving} aria-label={t('moodboardPage.studio.saveButton')}
            className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-wg-orange px-3 text-xs font-medium text-white disabled:opacity-50">
            {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span className="hidden sm:inline">{isSaving ? t('moodboardPage.studio.saving') : t('moodboardPage.studio.saveButton')}</span>
          </button>
          <Link to="/" aria-label={t('moodboardCore.layout.exitStudio')} className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/10"><X size={20} /></Link>
        </div>
        {saveMessage && <p role="status" aria-live="polite" className="w-full text-xs text-slate-200">{saveMessage}</p>}
        {conflictPanel}
        {manualShareUrl && <div className="flex w-full min-w-0 flex-wrap items-center gap-2 rounded-lg border border-white/15 p-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-slate-300">
            {t('moodboardCore.studio.shareManual')}
            <input readOnly value={manualShareUrl} onFocus={e => e.currentTarget.select()} className="min-h-11 w-full min-w-0 rounded border border-white/20 bg-transparent px-2 text-sm text-white" />
          </label>
          <button type="button" onClick={onDismissShare} aria-label={t('moodboardCore.studio.shareDismiss')} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15"><X size={18}/></button>
        </div>}
      </header>
      <div className="flex shrink-0 gap-2 border-b border-white/10 px-3 py-2 lg:hidden">
        <button type="button" aria-pressed={sidebarOpen} onClick={() => setSidebarOpen(true)} className={cn('min-h-11 flex-1 rounded-lg border px-2 text-xs font-medium', sidebarOpen ? 'border-wg-orange text-white' : 'border-white/10 text-slate-300')}>{t('moodboardCore.layout.openTools')}</button>
        <button type="button" aria-pressed={!sidebarOpen} onClick={() => setSidebarOpen(false)} className={cn('min-h-11 flex-1 rounded-lg border px-2 text-xs font-medium', !sidebarOpen ? 'border-wg-orange text-white' : 'border-white/10 text-slate-300')}>{t('moodboardCore.summary.title')}</button>
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside data-testid="studio-tools" className={cn('min-h-0 min-w-0 flex-col border-r border-white/10 bg-[#0c0c0e] w-full lg:w-[390px] xl:w-[440px] lg:shrink-0', sidebarOpen ? 'flex' : 'hidden')}>
          <div className="hidden lg:flex shrink-0 items-center justify-between border-b border-white/10 px-3 py-1">
            <span className="text-xs text-slate-300">{t('moodboardPage.studio.editMode')}</span>
            <button type="button" onClick={() => setSidebarOpen(false)} aria-label={t('moodboardCore.layout.collapseTools')} className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"><ChevronLeft size={18}/></button>
          </div>
          <div role="tablist" aria-label={t('moodboardCore.layout.openTools')} className="grid shrink-0 grid-cols-5 gap-1 border-b border-white/10 p-2">
            {tabs.map((tab, index) => <button type="button" role="tab" id={'studio-tab-' + tab.id} key={tab.id} aria-selected={activeTab === tab.id} aria-controls="studio-tools-content" tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => chooseTab(tab.id)} onKeyDown={e => tabKeys(e,index)} className={cn('min-h-14 min-w-0 flex flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-2 text-[10px] leading-tight break-words focus-visible:outline focus-visible:outline-2 focus-visible:outline-wg-orange', activeTab === tab.id ? 'bg-wg-orange/10 text-wg-orange' : 'text-slate-300 hover:bg-white/5')}>
              <tab.icon size={17} /><span className="max-w-full text-center">{tab.label}</span></button>)}
          </div>
          <div className="shrink-0 border-b border-white/10 px-3 py-2">
            <MoodboardSelectionSummary onTabChange={chooseTab} activeTab={activeTab} compact />
          </div>
          <div ref={panelRef} id="studio-tools-content" role="tabpanel" aria-labelledby={'studio-tab-' + activeTab} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
            {lizInsight && <p className="mb-4 rounded-lg border border-white/10 p-2 text-xs leading-relaxed text-slate-300"><strong className="mr-1 text-wg-orange">Liz:</strong>{lizInsight}</p>}
            {children}
          </div>
        </aside>
        <main data-testid="studio-preview" className={cn('min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#050506]', sidebarOpen ? 'hidden lg:flex' : 'flex')}>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-1">
            <div className="flex min-w-0 items-center gap-2">
              {!sidebarOpen && <button type="button" onClick={() => setSidebarOpen(true)} aria-label={t('moodboardCore.layout.openTools')} className="hidden h-11 w-11 items-center justify-center rounded-lg text-wg-orange hover:bg-white/10 lg:flex"><ChevronRight size={20}/></button>}
              <span className="truncate text-xs font-medium text-slate-200">{t('moodboardCore.summary.title')}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button type="button" onClick={onClear} aria-label={t('moodboardCore.layout.clearAria')} title={t('moodboardPage.studio.tooltips.clear')} className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"><Trash2 size={18}/></button>
              {typeof document !== 'undefined' && document.fullscreenEnabled && <button type="button" onClick={toggleFullscreen} aria-label={isFullscreen ? t('moodboardCore.layout.fullscreenOff') : t('moodboardCore.layout.fullscreenOn')} aria-pressed={isFullscreen} className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"><Maximize2 size={18}/></button>}
            </div>
          </div>
          <div id="main-canvas-container" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">{canvas}</div>
        </main>
      </div>
    </div>
  );
};
export default MoodboardStudioLayout;