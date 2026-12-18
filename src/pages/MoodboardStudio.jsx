import { MoodboardProvider, useMoodboard } from '@/contexts/MoodboardContext';
import MoodboardStudioLayout from '@/components/moodboard/MoodboardStudioLayout';
import {
  ColorPicker,
  StyleGrid,
  MoodboardCanvas,
  ImageUploader
} from '@/components/moodboard';
import MoodboardStepSearch from '@/components/moodboard/MoodboardStepSearch';
import MoodboardLeadModal from '@/components/moodboard/MoodboardLeadModal';
import useMoodboardExport from '@/hooks/useMoodboardExport';
import Seo from '@/components/SEO';
import { useState, useEffect } from 'react';
import { ArrowRight, Layers, Loader2, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useConnectedWorkspace } from '@/hooks/useConnectedWorkspace';
import ConnectedWorkspacePanel from '@/components/moodboard/ConnectedWorkspacePanel';

const StudioContent = () => {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState('styles');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [manualShareUrl, setManualShareUrl] = useState('');
  const [composeResult, setComposeResult] = useState(null);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);


  const workspace = useMoodboard();
  const connected = useConnectedWorkspace(workspace);
  const {
    colors,
    styles,
    customImages,
    selectedMaterials,
    updateColors,
    updateStyles,
    removeCustomImage,
    addCustomImages,
    clearMoodboard,
    projectName,
    updateProjectName,
    saveMoodboard,
    persistenceError,
    buildShareUrl,
    autoComposeMoodboard,
    isAutoComposing
  } = workspace;

  const { exportAsImage, exportAsPDF, isExporting } = useMoodboardExport();
  const primaryStyleTitle = styles[0]?.title || styles[0]?.name || '';

  const [lizInsight, setLizInsight] = useState(() => t('moodboardCore.studio.welcome'));

  const handleSave = async () => {
    if (workspace.connectedMode) return connected.save();
    setIsSaving(true);
    setSaveMessage('');
    try {
      const result = await saveMoodboard();
      if (result.ok) {
        setSaveMessage(t('moodboardCore.studio.savedAt', { time: new Intl.DateTimeFormat(i18n.language || 'pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(result.updatedAt)) }));
      } else {
        setSaveMessage(t('moodboardCore.studio.saveFailed'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = async () => {
    const ok = await exportAsImage('moodboard-canvas');
    setSaveMessage(ok ? t('moodboardCore.studio.imageExportSuccess') : t('moodboardCore.studio.imageExportError'));
  };

  const handlePdf = async () => {
    const ok = await exportAsPDF('moodboard-canvas');
    setSaveMessage(t('moodboardCore.studio.' + (ok ? 'pdfExportSuccess' : 'pdfExportError')));
  };

  const handleShare = async () => {
    if (workspace.connectedMode) return connected.share();
    setManualShareUrl('');
    const shareUrl = buildShareUrl();
    try {
      const parsed = new URL(shareUrl, window.location.origin);
      if (parsed.origin !== window.location.origin || !parsed.searchParams.get('v')) {
        setSaveMessage(t('moodboardCore.studio.shareFailed'));
        return;
      }
    } catch {
      setSaveMessage(t('moodboardCore.studio.shareFailed'));
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setSaveMessage(t('moodboardCore.studio.shareSuccess'));
    } catch {
      setManualShareUrl(shareUrl);
      setSaveMessage(t('moodboardCore.studio.shareManual'));
    }
  };

  const handleClear = async () => {
    if (window.confirm(t('moodboardCore.studio.clearConfirm'))) {
      const result = await clearMoodboard();
      if(!result.ok)return;
      setManualShareUrl('');
      setComposeResult(null);
      setActiveTab('styles');
      setSaveMessage(t('moodboardCore.studio.clearDone'));
    }
  };

  const exportConflictDraft = () => {
    if(workspace.connectedMode)return;
    try{
      const data={format:'wg-moodboard-local-draft-v1',projectName,colors,styles,customImages,selectedMaterials};
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='moodboard-rascunho-local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch{setSaveMessage(t('moodboardCore.studio.saveFailed'));}
  };
  const resolveConflict = () => {
    if(window.confirm(t('moodboardCore.studio.conflictConfirm'))&&workspace.reloadLatestLocal()){
      setManualShareUrl('');setComposeResult(null);setSaveMessage('');
    }
  };
  const handleAutoCompose = async () => {
    if (styles.length === 0) {
      window.alert(t('moodboardCore.studio.selectAtLeastOne'));
      return;
    }
    const styleEntry = styles[0];
    setComposeResult(null);
    const result = await autoComposeMoodboard(styleEntry);
    if (result.status !== 'cancelled') setComposeResult(result);
  };

  useEffect(() => {
    if (isAutoComposing) return; // Não sobrepõe a mensagem de composição

    // 1. Lógica de Mensagens Dinâmicas da Liz (Modo Consultor Técnico)
    if (activeTab === 'styles') {
      if (styles.length === 0) {
        setLizInsight(t('moodboardCore.studio.prompt'));
      } else {
        const names = styles.map(s => s.name || s.title).join(' & ');
        setLizInsight(t('moodboardCore.studio.styleMix', { names }));
      }
    } else if (activeTab === 'colors') {
      if (colors.length > 0) {
        setLizInsight(t('moodboardCore.studio.colorsHarmony', { count: colors.length }));
      }
    } else if (activeTab === 'finishes') {
      const styleName = styles[0]?.name || styles[0]?.title || '';
      setLizInsight(t('moodboardCore.studio.finishesInsight', { style: styleName }));
    } else if (activeTab === 'decor') {
      setLizInsight(t('moodboardCore.studio.decorInsight'));
    } else if (activeTab === 'assets') {
      setLizInsight(t('moodboardCore.studio.assetsInsight'));
    }
  }, [styles.length, colors.length, activeTab, isAutoComposing, i18n.language, t]);


  return (
    <>
      <Seo title={t('moodboardCore.studio.seoTitle')} noindex />
      <MoodboardStudioLayout
        canvas={<MoodboardCanvas
          colors={colors}
          styles={styles}
          customImages={customImages}
          onRemoveImage={removeCustomImage}
          selectedMaterials={selectedMaterials}
          studioMode={true}
          onDownload={handleDownload}
          onDownloadPdf={handlePdf}
          onShare={handleShare}
          isExporting={isExporting}
        />}
        activeTab={activeTab}
        onTabChange={tab => { setComposeResult(null); setActiveTab(tab); }}
        projectName={projectName}
        onProjectNameChange={updateProjectName}
        onSave={handleSave}
        isSaving={isSaving || connected.busy}
        connectedBusy={connected.busy}
        connectedPanel={connected.enabled ? <ConnectedWorkspacePanel connected={connected} dirty={workspace.isModified}/> : null}
        saveMessage={workspace.connectedMode ? (workspace.isModified ? ((connected.status && !/^Salvo no projeto conectado|^Revisão .* salva|^Projeto conectado recuperado/.test(connected.status)) ? connected.status : 'Alterações conectadas não salvas.') : (connected.status || 'Projeto conectado · revisão '+connected.active?.revision)) : (persistenceError ? t('moodboardCore.studio.'+(persistenceError==='conflict'?'conflictTitle':'saveFailed')) : saveMessage)}
        conflictPanel={!workspace.connectedMode&&persistenceError==='conflict' ? <section data-testid="local-draft-conflict" aria-label={t('moodboardCore.studio.conflictTitle')} className="w-full rounded-lg border border-wg-orange/50 p-2 text-xs text-slate-200">
          <p role="alert" className="font-semibold">{t('moodboardCore.studio.conflictTitle')}</p>
          <p className="mt-1">{t('moodboardCore.studio.conflictHelp')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={exportConflictDraft} className="min-h-11 rounded border border-white/30 px-3">{t('moodboardCore.studio.conflictExport')}</button>
            <button type="button" onClick={resolveConflict} className="min-h-11 rounded border border-white/30 px-3">{t('moodboardCore.studio.conflictLoad')}</button>
          </div>
        </section>:null}
        manualShareUrl={workspace.connectedMode ? '' : manualShareUrl}
        onDismissShare={() => setManualShareUrl('')}
        onClear={handleClear}
        lizInsight={composeResult ? t('moodboardCore.studio.composeResults.' + composeResult.status, { count: composeResult.added }) : lizInsight}
      >
         <div className="space-y-8">
            {activeTab === 'styles' && (
              <div className="space-y-6">
                <StyleGrid
                  selectedStyles={styles}
                  onStylesChange={next => { setComposeResult(null); updateStyles(next); }}
                />

                {styles.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoCompose}
                    disabled={isAutoComposing}
                    className="w-full py-4 bg-wg-orange/10 hover:bg-wg-orange/20 border border-wg-orange/30 rounded-2xl text-wg-orange text-[10px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 group shadow-[0_0_20px_rgba(242,92,38,0.1)]"
                  >
                    {isAutoComposing ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        {t('moodboardCore.studio.composing')}
                      </>
                    ) : (
                      <>
                        <Layers size={14} className="group-hover:rotate-12 transition-transform" />
                        {t('moodboardCore.studio.compose')}
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {activeTab === 'colors' && (
              <ColorPicker
                selectedColors={colors}
                onColorsChange={updateColors}
              />
            )}

            {activeTab === 'finishes' && (
              <div className="space-y-4">
                <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">{t('moodboardCore.studio.chooseFinishes')}</h3>
                <MoodboardStepSearch
                  mode="finishes"
                  style={primaryStyleTitle}
                  onAssetAdd={addCustomImages}
                />
              </div>
            )}

            {activeTab === 'decor' && (
              <div className="space-y-4">
                <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">{t('moodboardCore.studio.decorElements')}</h3>
                <MoodboardStepSearch
                  mode="decor"
                  style={primaryStyleTitle}
                  onAssetAdd={addCustomImages}
                />
              </div>
            )}

            {activeTab === 'assets' && (
              <ImageUploader
                onImagesAdd={addCustomImages}
                currentCount={customImages.length}
                maxImages={12}
              />
            )}

            <div className="pt-6 border-t border-white/5 space-y-3">
              {activeTab === 'styles' && styles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('colors')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-[10px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 group"
                >
                  {t('moodboardCore.studio.nextPalette')} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
              {activeTab === 'colors' && colors.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('finishes')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-[10px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 group"
                >
                  {t('moodboardCore.studio.nextFinishes')} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
              {activeTab === 'finishes' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('decor')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-[10px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 group"
                >
                  {t('moodboardCore.studio.nextDecor')} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
              {activeTab === 'decor' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('assets')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-[10px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 group"
                >
                  {t('moodboardCore.studio.nextAssets')} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}

              {styles.length > 0 && !workspace.connectedMode && (
                <button
                  type="button"
                  onClick={() => setIsLeadModalOpen(true)}
                  className="w-full py-4 bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 rounded-2xl text-emerald-300 text-[10px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2"
                >
                  <ShieldCheck size={14} />
                  {t('moodboardCore.studio.requestValidation')}
                </button>
              )}

              <button
                type="button"
                onClick={handleClear}
                className="w-full min-h-11 py-3 text-slate-300 hover:text-red-400 text-[8px] font-bold uppercase tracking-[0.2em] transition-all"
              >
                {t('moodboardCore.studio.clearWorkspace')}
              </button>
            </div>
         </div>
      </MoodboardStudioLayout>


      <MoodboardLeadModal
        isOpen={isLeadModalOpen && !workspace.connectedMode}
        onClose={() => setIsLeadModalOpen(false)}
      />
    </>
  );
};

export default function MoodboardStudio() {
  return (
    <MoodboardProvider>
      <StudioContent />
    </MoodboardProvider>
  );
}