import { MoodboardProvider, useMoodboard } from '@/contexts/MoodboardContext';
import { PRODUCT_URLS } from '@/data/company';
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
import useDayNight from '@/hooks/useDayNight';
import MoodboardLeadGate, { readLead } from '@/components/moodboard/MoodboardLeadGate';
import Seo from '@/components/SEO';
import { useState, useEffect, useRef } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { createMoodboardConnectApi } from '@/services/moodboardConnectApi';
import { styleCatalog } from '@/utils/styleCatalog';
import { MATERIAL_DATA } from '@/lib/moodboard-constants';
import { ArrowRight, ShieldCheck } from 'lucide-react';

const StudioContent = () => {
  const [activeTab, setActiveTab] = useState('styles');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [shareOpen,setShareOpen] = useState(false);

  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const pendingAction = useRef(null);
  const { theme, toggle: toggleTheme } = useDayNight();
  // Compartilhar, salvar e baixar exigem cadastro do lead (uma vez por navegador).
  const requireLead = fn => () => {
    if (readLead()) { fn(); return; }
    pendingAction.current = fn;
    setGateOpen(true);
  };

  const {
    colors,
    styles,
    customImages,
    selectedMaterials,
    projectName,
    updateColors,
    updateStyles,
    removeCustomImage,
    addCustomImages,
    updateCustomImage,
    clearMoodboard,
    saveMoodboard,
    buildShareUrl,
    getShareSnapshot,
    shareExcludedCount,
    isAutoComposing,
    storageStatus,
    undo, redo
  } = useMoodboard();

  useEffect(() => {
    const onKey = event => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.repeat) return;
      const target = event.target;
      if (target?.closest?.('input, textarea, select, [contenteditable]')) return;
      const key = event.key.toLowerCase();
      const changed = key === 'z' && !event.shiftKey ? undo() : key === 'y' || (key === 'z' && event.shiftKey) ? redo() : false;
      if (changed) event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const { exportAsImage, exportAsPDF, isExporting } = useMoodboardExport();

  const [lizInsight, setLizInsight] = useState("Seja bem-vindo ao Studio. Comece selecionando seus estilos favoritos para compormos sua visão.");

  const handleSave = () => {
    setIsSaving(true);
    setSaveMessage('');
    try {
      const result = saveMoodboard();
      setSaveMessage(result.ok ? `Salvo localmente às ${new Date(result.updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Não foi possível salvar. Exporte o trabalho antes de fechar a página.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = async () => {
    const ok = await exportAsImage('moodboard-canvas');
    setSaveMessage(ok ? 'Imagem do moodboard gerada.' : 'Não foi possível gerar a imagem.');
  };

  const handlePDF = async () => {
    const ok = await exportAsPDF('moodboard-canvas');
    setSaveMessage(ok ? 'Janela de impressão aberta. Escolha Salvar como PDF.' : 'Não foi possível abrir a impressão. Verifique os pop-ups e imagens externas.');
  };

  const handleShare = () => { setShareOpen(true); };
  // O link nunca aparece na tela: a pessoa so escolhe copiar ou mandar no WhatsApp.
  // Tenta o link curto persistente; se o banco nao responder, cai no link por parametro.
  const makeShareUrl = async () => {
    try {
      const snap = getShareSnapshot();
      if (snap.offerIds.length + snap.items.length > 0 || snap.colors.length > 0 || snap.styles.length > 0) {
        const { saveMoodboardShare } = await import('@/services/moodboardShareService');
        const saved = await saveMoodboardShare(snap);
        return saved.shareUrl;
      }
    } catch { /* usa o link por parametro */ }
    const shareUrl = buildShareUrl();
    if (!shareUrl || shareUrl.endsWith('/moodboard/share')) { setSaveMessage('Não foi possível gerar o link. Exporte PNG ou PDF.'); return null; }
    return shareUrl;
  };
  const excludedNote = () => shareExcludedCount > 0 ? ' ' + shareExcludedCount + ' foto(s) própria(s) ficam fora do link.' : '';
  const handleShareCopy = async () => {
    // ClipboardItem com promessa mantem o toque do usuario valido mesmo esperando o link ficar pronto.
    const urlPromise = makeShareUrl();
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new window.ClipboardItem({ 'text/plain': urlPromise.then(u => { if (!u) throw new Error('sem link'); return new Blob([u], { type: 'text/plain' }); }) })]);
      } else {
        const u = await urlPromise;
        if (!u) return;
        await navigator.clipboard.writeText(u);
      }
      setSaveMessage('Link do moodboard copiado.' + excludedNote());
    } catch {
      const u = await urlPromise.catch(() => null);
      if (u) setSaveMessage('Não foi possível copiar automaticamente. Use o botão WhatsApp.');
    }
  };
  const handleShareWhatsApp = async () => {
    // Abre a aba na hora do toque (evita bloqueio de pop-up) e preenche quando o link fica pronto.
    const win = window.open('about:blank', '_blank');
    const shareUrl = await makeShareUrl();
    if (!shareUrl) { win?.close(); return; }
    const text = 'Veja o moodboard "' + (projectName || 'do meu projeto') + '" que montei no Moodboard Studio da WG Almeida: ' + shareUrl;
    const target = 'https://wa.me/?text=' + encodeURIComponent(text);
    if (win) { win.opener = null; win.location.href = target; } else { window.location.href = target; }
    setSaveMessage('WhatsApp aberto com o link do moodboard.' + excludedNote());
  };

  const handleClear = () => {
    if (confirm('Deseja limpar todo o seu trabalho atual no Studio?')) {
      clearMoodboard();
      setActiveTab('styles');
      setSaveMessage('Composição limpa. Você pode desfazer esta alteração.');
    }
  };

  useEffect(() => {
    if (isAutoComposing) return; // Não sobrepõe a mensagem de composição

    // 1. Lógica de Mensagens Dinâmicas da Liz (Modo Consultor Técnico)
    if (activeTab === 'styles') {
      if (styles.length === 0) {
        setLizInsight("Escolha até três estilos para definir a identidade do projeto.");
      } else {
        const names = styles.map(s => s.name || s.title).join(' & ');
        setLizInsight(`Estilos selecionados: ${names}. Ajuste a paleta ou continue a composição.`);
      }
    } else if (activeTab === 'colors') {
      if (colors.length > 0) {
        setLizInsight(`Sua composição possui ${colors.length} cores. Você pode ajustá-las manualmente ou extrair novas cores de uma imagem.`);
      }
    } else if (activeTab === 'finishes') {
      setLizInsight('Busque acabamentos ou selecione uma categoria no catálogo WG Store.');
    } else if (activeTab === 'decor') {
      setLizInsight('Busque decoração ou selecione uma categoria no catálogo WG Store.');
    } else if (activeTab === 'assets') {
      setLizInsight("Fotografe as peças que deseja reaproveitar, registre ambientes e medidas ou adicione referências da internet.");
    }
  }, [styles, colors.length, activeTab, isAutoComposing]);

  return (
    <>
      <Seo title="Studio | Moodboard Imersivo" noindex />
      <MoodboardStudioLayout
        activeTab={activeTab}
        onTabChange={setActiveTab}
        renderCanvas={({ sidebarOpen, onOpenSidebar }) => (
          <MoodboardCanvas
            colors={colors}
            styles={styles}
            customImages={customImages}
            onRemoveImage={removeCustomImage}
            selectedMaterials={selectedMaterials}
            studioMode
            sidebarOpen={sidebarOpen}
            onOpenSidebar={onOpenSidebar}
            onSave={requireLead(handleSave)}
            isSaving={isSaving}
            storageStatus={storageStatus}
            onDownload={requireLead(handleDownload)}
            onExportPDF={requireLead(handlePDF)}
            onShare={handleShare}
            isExporting={isExporting}
          />
        )}
        saveMessage={saveMessage}
        storageStatus={storageStatus}
        shareOpen={shareOpen}
        showObraCloud={shareOpen && readLead()?.profile === "architect"}
        onShareCopy={requireLead(handleShareCopy)}
        onShareWhatsApp={requireLead(handleShareWhatsApp)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onCloseShare={() => setShareOpen(false)}
        onClear={handleClear}
        lizInsight={lizInsight}
      >
         <div className="space-y-8">
            {activeTab === 'styles' && (
              <div className="space-y-6">
                <StyleGrid
                  lizInsight={lizInsight}
                  selectedStyles={styles}
                  onStylesChange={updateStyles}
                />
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
                <MoodboardStepSearch
                  mode="finishes"
                  onAssetAdd={addCustomImages}
                />
              </div>
            )}

            {activeTab === 'decor' && (
              <div className="space-y-4">
                <MoodboardStepSearch
                  mode="decor"
                  onAssetAdd={addCustomImages}
                />
              </div>
            )}

            {activeTab === 'assets' && (
              <ImageUploader
                onImagesAdd={addCustomImages}
                onImageUpdate={updateCustomImage}
                images={customImages}
                currentCount={customImages.length}
                maxImages={12}
              />
            )}

            <div className="pt-6 border-t border-white/5 space-y-3">
              <div className="flex flex-row gap-3">
              {activeTab === 'styles' && styles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('colors')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-sm font-normal transition-all flex items-center justify-center gap-2 group"
                >
                  Próximo: Definir Paleta <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
              {activeTab === 'colors' && colors.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('finishes')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-sm font-normal transition-all flex items-center justify-center gap-2 group"
                >
                  Próximo: Acabamentos <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
              {activeTab === 'finishes' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('decor')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-sm font-normal transition-all flex items-center justify-center gap-2 group"
                >
                  Próximo: Decoração <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
              {activeTab === 'decor' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('assets')}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white text-sm font-normal transition-all flex items-center justify-center gap-2 group"
                >
                  Próximo: Biblioteca <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}

              {activeTab === 'assets' && styles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsLeadModalOpen(true)}
                  className="w-full py-4 bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 rounded-2xl text-emerald-300 text-sm font-normal transition-all flex items-center justify-center gap-2"
                >
                  <ShieldCheck size={14} />
                  Solicitar validação técnica
                </button>
              )}
              </div>

              <button
                type="button"
                onClick={handleClear}
                className="w-full min-h-[44px] py-3 text-slate-600 hover:text-red-400 text-xs font-normal transition-all"
              >
                Limpar composição
              </button>
            </div>
         </div>
      </MoodboardStudioLayout>

      <MoodboardLeadGate
        isOpen={gateOpen}
        
        projectName={projectName}
        onClose={() => { pendingAction.current = null; setGateOpen(false); }}
        onDone={() => { setGateOpen(false); pendingAction.current = null; setSaveMessage('Cadastro concluído. Agora é só tocar na ação desejada.'); }}
      />
      <MoodboardLeadModal
        isOpen={isLeadModalOpen}
        onClose={() => setIsLeadModalOpen(false)}
      />
    </>
  );
};

// Explicit remote mode. It is never activated from URL parameters, localStorage,
// a public commerce endpoint or a guessed WGEasy session. Local drafts are not
// hydrated from partial DTOs, uploaded automatically, or overwritten.
const connectButton='min-h-[44px] rounded-lg border border-white/20 px-3 py-2 text-sm text-white focus-visible:ring-2 focus-visible:ring-wg-orange disabled:opacity-40';
const connectField='min-h-[44px] w-full rounded-lg border border-white/20 bg-slate-900 px-3 py-2 text-sm text-white';
const rooms=['Sala','Cozinha','Quarto','Suíte','Banheiro','Lavabo','Área gourmet','Varanda','Escritório','Área de serviço','Outro'];
const categories=['Móvel solto','Marcenaria','Eletrodoméstico','Iluminação','Decoração','Louças e metais','Tapetes e têxteis','Outros'];
const emptyInventory=()=>({nome:'',quantidade:1,categoria:'',ambiente:'',origem:''});
export function ConnectStudioContent({api,boardId}){
  const [versionId,setVersionId]=useState(null);
  const [refresh,setRefresh]=useState(0);
  const [data,setData]=useState(null);
  const [draft,setDraft]=useState(null);
  const [message,setMessage]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [pending,setPending]=useState(null);
  const pendingApi=useRef(api);
  const [file,setFile]=useState(null);
  const [inventory,setInventory]=useState(emptyInventory);
  const [photoIds,setPhotoIds]=useState([]);
  const [photoAssets,setPhotoAssets]=useState([]);
  const [consent,setConsent]=useState(false);
  const [selectedPhotos,setSelectedPhotos]=useState([]);
  const [feedback,setFeedback]=useState('');
  const [target,setTarget]=useState('');
  const [note,setNote]=useState('');
  const activeOperation=useRef(null);
  const reload=()=>{setData(null);setDraft(null);setPhotoAssets([]);setPhotoIds([]);setLoading(true);setRefresh(x=>x+1);};
  useEffect(()=>{pendingApi.current=api;setPending(null);setBusy(false);setFeedback('');setNote('');setFile(null);setInventory(emptyInventory());return ()=>{activeOperation.current?.abort();activeOperation.current=null;};},[api,boardId]);
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setData(null);setDraft(null);setPhotoIds([]);setPhotoAssets([]);setConsent(false);setSelectedPhotos([]);setTarget('');
    void (async()=>{
      try{
        const history=await api.history(boardId,c.signal);
        const descriptor=versionId?history.versions.find(v=>v.versionId===versionId):history.versions[0];
        if(versionId&&!descriptor)throw Error('Versão indisponível');
        let view=null,items=[],feedbackDto=null;
        if(descriptor){
          view=await api.version(boardId,descriptor.versionId,c.signal);
          if(view.role!==history.role||view.version.revision!==descriptor.revision||view.version.status!==descriptor.status||view.version.editable!==descriptor.editable)throw Error('Versão alterada');
          feedbackDto=await api.feedback(boardId,descriptor.versionId,c.signal);
          if(feedbackDto.role!==history.role||feedbackDto.versionId!==descriptor.versionId)throw Error('Feedback alterado');
          if(['owner','editor'].includes(history.role)&&descriptor.revision!==null){
            const result=await api.inventory(boardId,descriptor.versionId,c.signal);
            if(result.revision!==descriptor.revision||result.status!==descriptor.status)throw Error('Inventário alterado');
            items=result.items;
          }
          if(view.studioCanvas){
            if(view.studioCanvas.styleIds.some(id=>!styleCatalog.some(s=>s.slug===id))||view.studioCanvas.materialIds.some(id=>!Object.hasOwn(MATERIAL_DATA,id)))throw Error('Catálogo incompatível');
          }
        }
        if(!c.signal.aborted){
          setData({history,view,items,feedbackDto});
          setDraft(view?.studioEditable?(view.studioCanvas?{...view.studioCanvas}:{schema:1,projectName:'',colors:[],styleIds:[],materialIds:[]}):null);
        }
      }catch{if(!c.signal.aborted){setData(null);setMessage('Colaboração indisponível ou acesso não confirmado. Nenhum rascunho local foi alterado.');}}
      finally{if(!c.signal.aborted)setLoading(false);}
    })();
    return ()=>c.abort();
  },[api,boardId,versionId,refresh]);
  useEffect(()=>{
    if(!data?.view||!photoIds.length)return;
    const c=new AbortController(),urls=[];
    setPhotoAssets([]);
    void (async()=>{
      try{
        const assets=[];
        for(const photoId of photoIds){
          if(!data.view.elements.some(e=>e.type==='image'&&e.photoId===photoId))throw Error('Foto indisponível');
          const blob=await api.photo(photoId,c.signal);
          if(c.signal.aborted)return;
          const url=URL.createObjectURL(blob);urls.push(url);
          const info=data.items.find(e=>e.photoId===photoId)?.inventory;
          assets.push({id:photoId,url,name:info?.nome||'Fotografia autorizada',...(info?{inventory:info}:{})});
        }
        if(!c.signal.aborted)setPhotoAssets(assets);
      }catch{if(!c.signal.aborted){urls.forEach(url=>URL.revokeObjectURL(url));setPhotoAssets([]);setMessage('Não foi possível confirmar o acesso às fotografias.');}}
    })();
    return ()=>{c.abort();urls.forEach(url=>URL.revokeObjectURL(url));};
  },[api,data,photoIds]);
  const role=data?.history.role,view=data?.view,descriptor=view?.version;
  const blocked=busy||Boolean(pending);
  const edit=Boolean(descriptor?.editable&&['owner','editor'].includes(role));
  const presented=Boolean(descriptor&&['presented','changes_requested','approved'].includes(descriptor.status));
  const uuid=()=>globalThis.crypto.randomUUID();
  const base=()=>({boardId,requestId:uuid()});
  const versionBase=()=>({...base(),versionId:descriptor.versionId});
  const editBase=()=>({...versionBase(),expectedRevision:descriptor.revision});
  async function run(operation){
    if(activeOperation.current||pendingApi.current!==api)return;
    const c=new AbortController();activeOperation.current=c;
    setBusy(true);setPending(()=>operation);setMessage('Aguardando confirmação do servidor...');
    try{
      const receipt=await operation(c.signal);
      if(c.signal.aborted)return;
      setPending(null);setMessage('Operação confirmada pelo servidor.');setFeedback('');setNote('');setFile(null);setInventory(emptyInventory());
      if(receipt.action==='new_draft')setVersionId(receipt.entityId);
      reload();
    }catch{if(!c.signal.aborted)setMessage('Operação não confirmada. Reenvie a mesma solicitação; os dados locais não foram usados como substituto.');}
    finally{if(activeOperation.current===c){activeOperation.current=null;setBusy(false);}}
  }
  function send(method,command){if(!blocked)void run(signal=>api[method](command,signal));}
  function upload(){
    if(blocked||!edit||!file||!inventory.nome.trim()||!inventory.categoria||!inventory.ambiente||!inventory.origem)return;
    const photoId=uuid(),elementId=uuid(),command={...editBase(),action:'put_element',elementId,elementType:'image',content:{photoId,inventory:{...inventory,nome:inventory.nome.trim()}}};
    const chosen=file;
    void run(async signal=>{
      await api.uploadPhoto(boardId,descriptor.versionId,photoId,chosen,signal);
      return api.element(command,signal);
    });
  }
  const toggle=(field,id,max)=>setDraft(old=>({...old,[field]:old[field].includes(id)?old[field].filter(x=>x!==id):old[field].length<max?[...old[field],id]:old[field]}));
  const selected=draft||view?.studioCanvas||{colors:view?.colors||[],styleIds:[],materialIds:[]};
  const unsavedCanvas=Boolean(draft&&JSON.stringify(draft)!==JSON.stringify(view?.studioCanvas||{schema:1,projectName:'',colors:[],styleIds:[],materialIds:[]}));
  return <main className="min-h-screen bg-slate-950 p-4 text-white md:p-8">
    <h1 className="text-2xl font-semibold">Moodboard Connect</h1>
    <p role="status" aria-live="polite" className="my-3 text-sm text-slate-300">{loading?'Consultando versões...':data?'Leitura remota confirmada. Rascunhos locais permanecem separados.':'Acesso remoto não confirmado.'}</p>
    {message&&<p role="alert" className="my-3 text-sm text-slate-200">{message}</p>}
    {pending&&!busy&&<button type="button" className={connectButton} onClick={()=>void run(pending)}>Reenviar mesma solicitação</button>}
    <button type="button" className={connectButton+' ml-2'} disabled={loading||blocked} onClick={reload}>Atualizar versões</button>
    {data&&<div className="mt-4 grid gap-4 lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
      <section aria-label="Controle colaborativo" className="space-y-4">
        <p className="text-sm">Perfil: {role}</p>
        {data.history.versions.length>0&&<label className="block text-sm">Versão
          <select aria-label="Versão colaborativa" className={connectField} disabled={blocked} value={descriptor?.versionId||''} onChange={e=>setVersionId(e.target.value)}>
            {data.history.versions.map(v=><option key={v.versionId} value={v.versionId}>Versão {v.number} · {v.status}</option>)}
          </select></label>}
        {['owner','editor'].includes(role)&&!data.history.versions.some(v=>v.editable)&&<button type="button" className={connectButton} disabled={blocked} onClick={()=>send('lifecycle',{...base(),action:'new_draft'})}>Criar novo rascunho</button>}
        {descriptor&&<p className="text-sm">Revisão {descriptor.revision??'não registrada'} · {descriptor.status}</p>}
        {draft&&<fieldset disabled={blocked} className="space-y-3 rounded-lg border border-white/15 p-3">
          <legend>Composição editável</legend>
          <label className="block text-sm">Nome do projeto<input className={connectField} value={draft.projectName} maxLength={120} onChange={e=>setDraft(v=>({...v,projectName:e.target.value}))}/></label>
          <ColorPicker selectedColors={draft.colors} onColorsChange={colors=>setDraft(v=>({...v,colors:[...new Set(colors.map(c=>c.toUpperCase()))]}))}/>
          <label className="block text-sm">Estilos (até 3)<select multiple className={connectField} value={draft.styleIds} onChange={e=>setDraft(v=>({...v,styleIds:Array.from(e.target.selectedOptions,o=>o.value).slice(0,3)}))}>{styleCatalog.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
          <div><p className="text-sm">Materiais</p>{Object.entries(MATERIAL_DATA).map(([id,m])=><label key={id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={draft.materialIds.includes(id)} onChange={()=>toggle('materialIds',id,14)}/>{m.title||id}</label>)}</div>
          <button type="button" className={connectButton} disabled={!draft.projectName.trim()||blocked} onClick={()=>send('command',{...editBase(),action:'save',canvas:{...draft,projectName:draft.projectName.trim()}})}>Salvar composição remota</button>
        </fieldset>}
        {edit&&!draft&&<p className="text-sm">Canvas legado não admitido para substituição. A edição da composição permanece bloqueada.</p>}
        {edit&&<fieldset disabled={blocked} className="space-y-2 rounded-lg border border-white/15 p-3"><legend>Fotografia e inventário</legend>
          <label className="block text-sm">Arquivo PNG ou JPEG<input className={connectField} type="file" accept="image/png,image/jpeg" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
          <label className="block text-sm">Nome do item<input className={connectField} maxLength={120} value={inventory.nome} onChange={e=>setInventory(v=>({...v,nome:e.target.value}))}/></label>
          <label className="block text-sm">Quantidade<input className={connectField} type="number" min={1} max={999} value={inventory.quantidade} onChange={e=>setInventory(v=>({...v,quantidade:Number(e.target.value)}))}/></label>
          {[[ 'categoria',categories ],['ambiente',rooms],['origem',['cliente_tem','comprar','referencia']]].map(([key,values])=><label key={key} className="block text-sm">{key}<select className={connectField} value={inventory[key]} onChange={e=>setInventory(v=>({...v,[key]:e.target.value}))}><option value="">Selecione</option>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
          <button type="button" className={connectButton} disabled={!file||!inventory.nome.trim()||!inventory.categoria||!inventory.ambiente||!inventory.origem||!Number.isInteger(inventory.quantidade)||inventory.quantidade<1||inventory.quantidade>999} onClick={upload}>Verificar e vincular fotografia</button>
        </fieldset>}
        {edit&&<fieldset disabled={blocked} className="space-y-2 rounded-lg border border-white/15 p-3"><legend>Nota privada</legend>
          <textarea aria-label="Nova nota privada" className={connectField} maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/>
          <button type="button" className={connectButton} disabled={!note.trim()} onClick={()=>send('element',{...editBase(),action:'put_element',elementId:uuid(),elementType:'note',content:{text:note.trim()}})}>Salvar nota</button>
        </fieldset>}
        {view&&<section className="space-y-2"><h2>Elementos autorizados</h2>
          {view.elements.map((e,i)=><div key={e.id} className="flex flex-wrap items-center gap-2 rounded border border-white/15 p-2 text-sm">
            <span>{e.type==='color'?e.hex:e.type==='note'?e.text:'Fotografia '+(i+1)}</span>
            {e.type==='image'&&<button type="button" className={connectButton} onClick={()=>setPhotoIds(old=>old.includes(e.photoId)?old:[...old,e.photoId])}>Exibir fotografia</button>}
            {role==='owner'&&edit&&e.type==='image'&&<label className="flex min-h-11 items-center gap-2"><input type="checkbox" disabled={blocked} checked={selectedPhotos.includes(e.photoId)} onChange={ev=>{setConsent(false);setSelectedPhotos(old=>ev.target.checked?[...new Set([...old,e.photoId])]:old.filter(id=>id!==e.photoId));}}/>Compartilhar</label>}
            {edit&&<button type="button" className={connectButton} disabled={blocked} onClick={()=>send('element',{...editBase(),action:'remove_element',elementId:e.id})}>Remover elemento</button>}
          </div>)}
        </section>}
        {role==='owner'&&edit&&<fieldset disabled={blocked} className="space-y-2 rounded-lg border border-white/15 p-3"><legend>Apresentação</legend><p className="text-sm">A versão ficará imutável; apenas as fotos marcadas serão apresentadas. Notas e inventário são privados.</p>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Confirmo as fotos autorizadas para apresentação.</label>
          {unsavedCanvas&&<p role="status" className="text-sm">Salve a composição alterada antes de publicar.</p>}
          <button type="button" className={connectButton} disabled={!consent||!view.colors.length||unsavedCanvas} onClick={()=>send('lifecycle',{...editBase(),action:'publish',sharedPhotoIds:[...selectedPhotos]})}>Publicar versão persistida</button>
        </fieldset>}
        {presented&&<fieldset disabled={blocked} className="space-y-2 rounded-lg border border-white/15 p-3"><legend>Feedback da versão</legend>
          <select aria-label="Elemento para feedback" className={connectField} value={target} onChange={e=>setTarget(e.target.value)}><option value="">Versão inteira</option>{view.elements.filter(e=>e.type!=='note').map((e,i)=><option key={e.id} value={e.id}>{e.type==='color'?e.hex:'Fotografia '+(i+1)}</option>)}</select>
          <textarea aria-label="Comentário colaborativo" className={connectField} maxLength={2000} value={feedback} onChange={e=>setFeedback(e.target.value)}/>
          <button type="button" className={connectButton} disabled={!feedback.trim()} onClick={()=>send('command',{...versionBase(),action:'comment',elementId:target||null,body:feedback.trim()})}>Comentar</button>
          <button type="button" className={connectButton} disabled={!target} onClick={()=>send('command',{...versionBase(),action:'react',elementId:target,reaction:'like'})}>Gostei</button>
          {role==='reviewer'&&descriptor.status==='presented'&&!data.feedbackDto.decisions.some(d=>d.mine)&&<><button type="button" className={connectButton} onClick={()=>send('command',{...versionBase(),action:'approve',decision:'approved',comment:feedback.trim()||null})}>Aprovar versão</button><button type="button" className={connectButton} onClick={()=>send('command',{...versionBase(),action:'approve',decision:'changes_requested',comment:feedback.trim()||null})}>Solicitar revisão</button></>}
          {data.feedbackDto.comments.map(c=><p key={c.id} className="break-words text-sm">{c.body}</p>)}
          <p className="text-sm">{data.feedbackDto.reactions.length} reações · {data.feedbackDto.decisions.length} decisões registradas</p>
        </fieldset>}
      </section>
      <div className="min-h-[70vh] min-w-0">
        <MoodboardCanvas colors={selected.colors} styles={selected.styleIds.map(id=>styleCatalog.find(s=>s.slug===id)).filter(Boolean)}
          selectedMaterials={selected.materialIds} customImages={photoAssets} projectName={selected.projectName||'Apresentação colaborativa'} studioMode={false}/>
        {['owner','editor'].includes(role)&&data.items.length>0&&<section className="mt-4 space-y-2"><h2>Inventário privado</h2>{data.items.map(i=><p key={i.elementId} className="text-sm">{i.inventory.nome} · {i.inventory.quantidade} un. · {i.inventory.ambiente} · Medidas manuais não verificadas</p>)}</section>}
      </div>
    </div>}
  </main>;
}


// Explicit pilot route reuses the existing Studio URL, without modifying the
// historical/offline mode. Its session belongs to the canonical Auth tenant.
// Piloto Connect: so habilita com a origem exata do produto (PRODUCT_URLS.wgeasy)
// e o Supabase canonico do WGEasy, sem caminho, porta ou credenciais na URL.
const CONNECT_SUPABASE_HOST='xkvuhixxpfonfcwrvknm.supabase.co';
const originOf=value=>{
  try{const url=new URL(String(value||'').trim());return url.protocol==='https:'&&!url.port&&!url.username&&url.pathname==='/'&&!url.search&&!url.hash?url.origin:'';}
  catch{return '';}
};
const isConnectApiOrigin=value=>{const origin=originOf(value);return Boolean(origin)&&origin===originOf(PRODUCT_URLS.wgeasy);};
const isConnectSupabaseUrl=value=>originOf(value)==='https://'+CONNECT_SUPABASE_HOST;

function AuthenticatedConnectStudio({boardId}){
  const [state,setState]=useState({status:'loading',binding:null});
  useEffect(()=>{
    let active=true,unsubscribe,epoch=0,events=0,current=null;
    const fail=status=>{if(active)setState({status,binding:null});};
    if(import.meta.env.VITE_MOODBOARD_CONNECT_MODE!=='hosted-pilot-v1'||
      !isConnectApiOrigin(import.meta.env.VITE_MOODBOARD_CONNECT_API_ORIGIN)||
      !isConnectSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)){
      fail('disabled');return;
    }
    void import('@/lib/customSupabaseClient').then(async({supabase:client})=>{
      if(!active)return;
      const update=(session,event)=>{
        if(!active)return;
        const previous=current?.user.id;
        current=session;
        if(!session?.user.id){epoch++;fail('signed-out');return;}
        if(previous===session.user.id&&['TOKEN_REFRESHED','USER_UPDATED'].includes(event))return;
        const actor=session.user.id,version=++epoch;
        const api=createMoodboardConnectApi({apiOrigin:originOf(PRODUCT_URLS.wgeasy),getAccessToken:async()=>{
          if(!active||epoch!==version||current?.user.id!==actor)throw Error('Sessão alterada');
          const {data,error}=await client.auth.getSession();
          if(error||!active||epoch!==version||current?.user.id!==actor||data.session?.user.id!==actor)throw Error('Sessão alterada');
          return data.session.access_token;
        }});
        setState({status:'ready',binding:{api,sessionKey:actor+':'+version}});
      };
      const subscription=client.auth.onAuthStateChange((event,session)=>{events++;update(session,event);});
      unsubscribe=()=>subscription.data.subscription.unsubscribe();
      const observed=events;
      const result=await client.auth.getSession();
      if(active&&events===observed)update(result.error?null:result.data.session,'INITIAL_SESSION');
    }).catch(()=>fail('signed-out'));
    return ()=>{active=false;epoch++;current=null;unsubscribe?.();};
  },[]);
  if(state.status==='loading')return <p role="status" className="p-8">Verificando sessão colaborativa...</p>;
  if(!state.binding)return <main className="mx-auto max-w-lg p-8"><h1 className="text-xl font-semibold">Moodboard Connect</h1><p role="alert">{state.status==='disabled'?'Piloto colaborativo ainda não habilitado.':'Entre com a conta convidada e reabra este endereço.'}</p></main>;
  return <ConnectStudioContent key={state.binding.sessionKey+':'+boardId} api={state.binding.api} boardId={boardId}/>;
}
function StudioRouteSelector(){
  const {search}=useLocation();
  const params=new URLSearchParams(search);
  if(params.has('connect')){
    const board=params.getAll('connect');
    if(board.length!==1||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(board[0]))return <p role="alert" className="p-8">Identidade do quadro não confirmada.</p>;
    return <AuthenticatedConnectStudio key={board[0].toLowerCase()} boardId={board[0].toLowerCase()}/>;
  }
  return <MoodboardProvider><StudioContent/></MoodboardProvider>;
}

export default function MoodboardStudio({connectBinding}={}) {
  const routed=useInRouterContext();
  if(connectBinding){
    const {api,boardId,sessionKey}=connectBinding;
    if(!api||typeof sessionKey!=='string'||!sessionKey||typeof boardId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(boardId))
      return <p role="alert">Vinculação colaborativa não confirmada.</p>;
    return <ConnectStudioContent key={sessionKey+':'+boardId} api={api} boardId={boardId.toLowerCase()}/>;
  }
  return routed?<StudioRouteSelector/>:<MoodboardProvider><StudioContent/></MoodboardProvider>;
}
