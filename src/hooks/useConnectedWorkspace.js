import { useState, useRef, useEffect } from 'react';
import { getConnectedClient, getConnectedRepository, callConnectedShare, connectedEnabled } from '@/services/moodboardConnectedClient';
import { styleCatalog } from '@/utils/styleCatalog';

const message = error => {
 const c = error?.code || error?.message;
 if (c === 'REVISION_CONFLICT_OR_NOT_FOUND') return 'Conflito de revisão. Suas alterações continuam nesta sessão. Abra a versão remota apenas se quiser descartá-las.';
 if (c === 'EXTERNAL_ORIGIN_NOT_ALLOWED') return 'Uma referência externa não está autorizada para o projeto conectado. Retire-a antes de salvar.';
 if (c === 'INVALID_FILE_SIZE') return 'Use uma imagem de até 4 MiB no modo conectado. O rascunho foi preservado.';
 if (c === 'RATE_LIMITED') return 'Muitas solicitações. Aguarde um minuto e tente novamente.';
 if (c === 'INVALID_FILE_SIGNATURE') return 'Arquivo inválido. Use uma imagem PNG, JPEG ou WebP.';
 if (c === 'AUTH_REQUIRED') return 'Sessão não confirmada. Entre novamente.';
 return 'Operação não confirmada. Seus dados atuais foram preservados.';
};
const asDraft = row => ({ projectName: row.name, colors: row.content.colors, styles: row.content.styles.map(s => styleCatalog.find(x => (x.slug || x.id) === s.slug) || s), selectedMaterials: row.content.materials, customImages: row.content.images });
function embeddedFile(item) {
 const match = String(item.url || '').match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
 if (!match) throw Error('INVALID_FILE_SIGNATURE');
 if (match[2].length > 5592408) throw Error('INVALID_FILE_SIZE');
 const raw = atob(match[2]);
 const bytes = Uint8Array.from(raw, x => x.charCodeAt(0));
 return new File([bytes], 'referencia.' + (match[1] === 'jpeg' ? 'jpg' : match[1]), { type: 'image/' + match[1] });
}
export function useConnectedWorkspace(workspace) {
 const [account, setAccount] = useState(null), [projects, setProjects] = useState([]), [active, setActive] = useState(null);
 const [busy, setBusy] = useState(false), [status, setStatus] = useState(''), [link, setLink] = useState('');
 const [panel, setPanel] = useState(false);
 const lock = useRef(false), uploaded = useRef(new Map());
 useEffect(() => { if (!workspace.connectedMode || !workspace.isModified) return undefined; const warn = event => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload',warn); return () => window.removeEventListener('beforeunload',warn); },[workspace.connectedMode,workspace.isModified]);
 const snapshot = () => ({ projectName: workspace.projectName, colors: workspace.colors, styles: workspace.styles, selectedMaterials: workspace.selectedMaterials, customImages: workspace.customImages });
 const refresh = async () => setProjects(await getConnectedRepository().listProjects());
 const run = async fn => {
  if (lock.current) return false; lock.current = true; setBusy(true); setStatus('');
  try { await fn(); return true; } catch (e) { setStatus(message(e)); return false; } finally { lock.current = false; setBusy(false); }
 };
 const confirmDiscard = () => !workspace.connectedMode || !workspace.isModified || window.confirm('Descartar alterações conectadas ainda não salvas? O rascunho local continua separado.');
 const login = (email, password, signup) => run(async () => {
  if (!connectedEnabled) throw Error('CONNECTED_NOT_CONFIGURED');
  const client = getConnectedClient();
  if (signup) { const {error} = await client.auth.signUp({email,password}); if (error) throw Error('SIGNUP_FAILED'); }
  const {error} = await client.auth.signInWithPassword({email,password}); if (error) throw Error('LOGIN_FAILED');
  const {data,error:identityError} = await client.auth.getUser(); if (identityError || !data.user || data.user.is_anonymous) throw Error('AUTH_REQUIRED');
  setAccount({id:data.user.id,email:data.user.email}); await refresh(); setStatus('Identidade confirmada. Escolha ou crie um projeto.');
 });
 const logout = () => {
  if (!confirmDiscard()) return;
  return run(async () => {
   const {error}=await getConnectedClient().auth.signOut(); if(error) throw Error('LOGOUT_FAILED');
   workspace.leaveConnected(); setAccount(null); setActive(null); setProjects([]); setLink(''); uploaded.current.clear(); setStatus('Sessão encerrada. Rascunho local restaurado.');
  });
 };
 const create = (importDraft) => {
  if (workspace.connectedMode || !account) return;
  const draft=snapshot();
  if (!workspace.saveMoodboard().ok) { setStatus('Não foi possível preservar o rascunho local. Nenhum projeto foi criado.'); return; }
  return run(async () => {
   const row=await getConnectedRepository().create(importDraft ? draft.projectName : 'Novo projeto conectado');
   workspace.enterConnected(importDraft ? draft : asDraft(row), importDraft);
   setActive({id:row.id,revision:row.revision,name:row.name}); setLink(''); uploaded.current.clear(); await refresh();
   setStatus(importDraft ? 'Rascunho copiado para a sessão conectada. Salve para confirmar a migração.' : 'Projeto conectado criado.'); setPanel(false);
  });
 };
 const open = id => {
  if (!confirmDiscard()) return;
  if (!workspace.connectedMode && !workspace.saveMoodboard().ok) {setStatus('Não foi possível preservar o rascunho local.');return;}
  return run(async () => {
   const row=await getConnectedRepository().load(id);
   workspace.enterConnected(asDraft(row),false);
   setActive({id:row.id,revision:row.revision,name:row.name}); setLink(''); uploaded.current.clear(); setPanel(false); setStatus('Projeto conectado recuperado.');
  });
 };
 const leave = () => {
  if (!confirmDiscard()) return;
  workspace.leaveConnected();setActive(null);setLink('');uploaded.current.clear();setStatus('Rascunho local restaurado.');
 };
 const save = () => { if (workspace.isAutoComposing) { setStatus('Aguarde a composição terminar antes de salvar.'); return; } return run(async () => {
  if (!active || !account || !workspace.connectedMode) throw Error('AUTH_REQUIRED');
  const draft=snapshot(), repo=getConnectedRepository(), images=[];
  for (const item of draft.customImages) {
   if(item.assetPath) { images.push(item); continue; }
   if(String(item.url||'').startsWith('data:')) {
    const key=active.id+'|'+item.id+'|'+item.url;
    let asset=uploaded.current.get(key);
    if(!asset) { asset=await repo.upload(active.id,embeddedFile(item)); uploaded.current.set(key,asset); }
    images.push({...item,assetPath:asset.assetPath,id:asset.id,priceKind:'reference'});
   } else { images.push({...item,priceKind:'reference'}); }
  }
  const row=await repo.save({id:active.id,expectedRevision:active.revision,projectName:draft.projectName,content:{colors:draft.colors,styles:draft.styles,materials:draft.selectedMaterials,images}});
  setActive({id:row.id,revision:row.revision,name:row.name}); setLink('');
  // Confirmed DB write; keep local in-memory previews if refreshing signed URLs fails.
  const confirmed={...draft,customImages:images,projectName:row.name};
  workspace.enterConnected(confirmed,false);
  setStatus('Salvo no projeto conectado. Revisão '+row.revision+'.');
  try {const loaded=await repo.load(row.id); if(loaded.revision===row.revision) workspace.enterConnected(asDraft(loaded),false); await refresh();} catch {setStatus('Revisão '+row.revision+' salva. A atualização das prévias falhou; reabra o projeto para atualizar.');}
 }); };
 const share = () => {
  if(!active || workspace.isModified) {setStatus('Salve as alterações conectadas antes de compartilhar.');return;}
  return run(async () => {
   const result=await callConnectedShare('issue',{projectId:active.id,ttlSeconds:3600});
   const u=new URL(result.url); if(u.origin!==location.origin||u.pathname!=='/moodboard/share'||u.search||!/^#grant=[A-Za-z0-9_-]{43}$/.test(u.hash)) throw Error('SHARE_FAILED');
   setLink(result.url); setStatus('Link privado criado. Validade de uma hora.'); setPanel(true);
  });
 };
 const revoke = () => run(async () => {
  if(!active) throw Error('AUTH_REQUIRED');
  await callConnectedShare('revoke',{projectId:active.id});setLink('');setStatus('Links revogados. Arquivos já assinados podem permanecer acessíveis por até 60 segundos.');
 });
 const displayStatus=workspace.isModified && /^(Salvo no projeto conectado|Revisão .* salva|Projeto conectado recuperado)/.test(status) ? 'Alterações conectadas não salvas.' : status;
 return {enabled:connectedEnabled,account,projects,active,busy,status:displayStatus,link,panel,setPanel,login,logout,create,open,leave,save,share,revoke};
}
