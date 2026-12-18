import { useState, useRef, useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getConnectedClient, getConnectedRepository, getConnectedAccountFlow, callConnectedShare, connectedEnabled, verifyConnectedIdentity, discardConnectedClient } from '@/services/moodboardConnectedClient';
import { styleCatalog } from '@/utils/styleCatalog';

const message = error => {
 const c = error?.code || error?.message;
 if (c === 'REVISION_CONFLICT_OR_NOT_FOUND') return 'conflict';
 if (c === 'EXTERNAL_ORIGIN_NOT_ALLOWED') return 'external';
 if (c === 'INVALID_FILE_SIZE') return 'size';
 if (c === 'RATE_LIMITED') return 'rate';
 if (c === 'INVALID_FILE_SIGNATURE') return 'signature';
 if (c === 'ASSET_REFERENCED') return 'assetReferenced';
 if (c === 'ASSET_NOT_ELIGIBLE') return 'assetIneligible';
 if (c === 'INVALID_EMAIL') return 'invalidEmail';
 if (c === 'INVALID_NEW_PASSWORD') return 'passwordLength';
 if (c === 'CODE_NOT_CONFIRMED' || c === 'INVALID_CODE') return 'invalidCode';
 if (c === 'PASSWORD_NOT_CONFIRMED') return 'passwordFailed';
 if (c === 'SIGNUP_NOT_CONFIRMED') return 'signupFailed';
 if (c === 'LOGIN_FAILED') return 'loginFailed';
 if (c === 'AUTH_REQUIRED') return 'authRequired';
 return 'operationFailed';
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
 const {t}=useTranslation();
 const [account, setAccount] = useState(null), [projects, setProjects] = useState([]), [active, setActive] = useState(null);
 const [busy, setBusy] = useState(false), [status, setStatus] = useState(''), [link, setLink] = useState('');
 const [panel, setPanel] = useState(false);
 const [accountStep,setAccountStep]=useState('login'),[reauthRequired,setReauthRequired]=useState(false);
 const [library,setLibrary]=useState(null);
 const [libraryOpen,setLibraryOpen]=useState(false);
 const lock = useRef(false), uploaded = useRef(new Map());
 useEffect(() => { if ((!workspace.connectedMode || (!workspace.isModified && !busy)) && !workspace.localUnsafe) return undefined; const warn = event => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload',warn); return () => window.removeEventListener('beforeunload',warn); },[workspace.connectedMode,workspace.isModified,busy,workspace.localUnsafe]);
 const snapshot = () => ({ projectName: workspace.projectName, colors: workspace.colors, styles: workspace.styles, selectedMaterials: workspace.selectedMaterials, customImages: workspace.customImages });
 const refresh = async () => setProjects(await getConnectedRepository().listProjects());
 const invalidateSession = () => { setReauthRequired(true);setLink('');setLibrary(null);setLibraryOpen(false);setPanel(true); };
 useEffect(() => () => discardConnectedClient(), []);
 const run = async (fn, guard = true) => {
  if (lock.current) return false; lock.current = true; setBusy(true); setStatus('');
  try { if (guard && account) { if (reauthRequired) throw Error('AUTH_REQUIRED'); await verifyConnectedIdentity(account.id); } await fn(); return true; } catch (e) { if(account&&(e?.code||e?.message)==='AUTH_REQUIRED')invalidateSession();setStatus(message(e)); return false; } finally { lock.current = false; setBusy(false); }
 };
 const confirmDiscard = () => !workspace.connectedMode || !workspace.isModified || window.confirm(t('moodboardConnected.discard'));
 // Route transitions, including browser POP, share a single confirmation boundary.
 const blocker = useBlocker(({currentLocation,nextLocation}) => {
  if (!workspace.connectedMode && !account && !lock.current && !workspace.localUnsafe) return false;
  return currentLocation.pathname!==nextLocation.pathname || currentLocation.search!==nextLocation.search || currentLocation.hash!==nextLocation.hash;
 });
 const handlingTransition=useRef(false);
 useEffect(()=>{
  if(blocker.state!=='blocked'){handlingTransition.current=false;return;}
  if(handlingTransition.current)return;
  handlingTransition.current=true;
  if(lock.current||!confirmDiscard()||(!workspace.connectedMode&&workspace.localUnsafe&&!window.confirm(t('moodboardCore.studio.conflictLeave')))){blocker.reset();return;}
  if(workspace.connectedMode)workspace.leaveConnected();
  discardConnectedClient();setAccount(null);setActive(null);setProjects([]);setLink('');setLibrary(null);setLibraryOpen(false);setReauthRequired(false);setAccountStep('login');setPanel(false);uploaded.current.clear();
  blocker.proceed();
 },[blocker,workspace.connectedMode,workspace.isModified,workspace.localUnsafe,account]);
 const login = (email, password, signup) => run(async () => {
  if (!connectedEnabled) throw Error('CONNECTED_NOT_CONFIGURED');
  const client = getConnectedClient();
  if (account || workspace.connectedMode) throw Error('AUTH_REQUIRED');
  if (signup) {
   const result=await getConnectedAccountFlow().requestSignup(email,password);
   if(result.confirmationRequired){setAccountStep('confirm');setStatus('checkEmail');return;}
  }
  const {error} = await client.auth.signInWithPassword({email,password}); if (error) throw Error('LOGIN_FAILED');
  const {data,error:identityError} = await client.auth.getUser(); if (identityError || !data.user || data.user.is_anonymous) throw Error('AUTH_REQUIRED');
  setAccount({id:data.user.id,email:data.user.email}); setAccountStep('login');setReauthRequired(false);await refresh(); setStatus('identity');
 });
 const confirmAccount=(email,code)=>run(async()=>{
  if(account||workspace.connectedMode)throw Error('AUTH_REQUIRED');
  await getConnectedAccountFlow().confirmSignup(email,code);
  setAccountStep('login');setStatus('emailConfirmed');
 });
 const requestRecovery=email=>run(async()=>{
  if(account||workspace.connectedMode)throw Error('AUTH_REQUIRED');
  await getConnectedAccountFlow().requestRecovery(email);setAccountStep('reset');
  setStatus('recoveryRequested');
 });
 const resetAccount=(email,code,password)=>run(async()=>{
  if(account||workspace.connectedMode)throw Error('AUTH_REQUIRED');
  const result=await getConnectedAccountFlow().resetPassword(email,code,password);
  if(!result.changed)throw Error('PASSWORD_NOT_CONFIRMED');
  setAccountStep('login');setStatus(result.refreshSessionsRevoked?'passwordChanged':'revocationUnknown');
 });
 const reauthenticate=password=>run(async()=>{
  if(!account)throw Error('AUTH_REQUIRED');
  const client=getConnectedClient(),r=await client.auth.signInWithPassword({email:account.email,password});
  if(r.error)throw Error('LOGIN_FAILED');
  const v=await client.auth.getUser();
  if(v.error||v.data?.user?.id!==account.id||v.data.user.is_anonymous===true){await client.auth.signOut();throw Error('AUTH_REQUIRED');}
  setReauthRequired(false);setStatus('reauthOk');
 }, false);
 const logout = () => {
  if (!confirmDiscard()) return;
  return run(async () => {
   const {error}=await getConnectedClient().auth.signOut(); if(error) throw Error('LOGOUT_FAILED');
   workspace.leaveConnected(); setAccount(null);setAccountStep('login');setReauthRequired(false); setActive(null); setProjects([]); setLink(''); uploaded.current.clear();setLibrary(null);setLibraryOpen(false); setStatus('logoutOk');
  }, false);
 };
 const create = (importDraft) => {
  if (workspace.connectedMode || !account) return;
  return run(async () => {
   const draft=snapshot();
   if (!(await workspace.saveMoodboard()).ok) { setStatus('preserveFailedCreate'); return; }
   const row=await getConnectedRepository().create(importDraft ? draft.projectName : t('moodboardConnected.newProject'));
   workspace.enterConnected(importDraft ? draft : asDraft(row), importDraft);
   setActive({id:row.id,revision:row.revision,name:row.name}); setLink(''); uploaded.current.clear();setLibrary(null);setLibraryOpen(false); await refresh();
   setStatus(importDraft ? 'imported' : 'created'); setPanel(false);
  });
 };
 const open = id => {
  if (!confirmDiscard()) return;
  return run(async () => {
   if (!workspace.connectedMode && !(await workspace.saveMoodboard()).ok) {setStatus('preserveFailed');return;}
   const row=await getConnectedRepository().load(id);
   workspace.enterConnected(asDraft(row),false);
   setActive({id:row.id,revision:row.revision,name:row.name}); setLink(''); uploaded.current.clear();setLibrary(null);setLibraryOpen(false); setPanel(false); setStatus('opened');
  });
 };
 const leave = () => {
  if (!confirmDiscard()) return;
  workspace.leaveConnected();setActive(null);setLink('');uploaded.current.clear();setLibrary(null);setLibraryOpen(false);setStatus('localRestored');
 };
 const save = () => { if (workspace.isAutoComposing) { setStatus('composeWait'); return; } return run(async () => {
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
  setLibrary(null);setLibraryOpen(false);
  workspace.enterConnected(confirmed,false);
  setStatus({key:'saved',revision:row.revision});
  try {const loaded=await repo.load(row.id); if(loaded.revision===row.revision) workspace.enterConnected(asDraft(loaded),false); await refresh();} catch {setStatus({key:'savedPreviewFail',revision:row.revision});}
 }); };
 const refreshLibrary=()=>run(async()=>{
  if(!active||!account||!workspace.connectedMode||workspace.isAutoComposing)throw Error('AUTH_REQUIRED');
  setLibraryOpen(true);setLibrary(null);
  const rows=await getConnectedRepository().listAssets(active.id);
  const urls=new Map(rows.filter(a=>a.url).map(a=>[a.assetPath,a.url]));
  const draft=snapshot();
  const images=draft.customImages.map(item=>item.assetPath&&urls.has(item.assetPath)?{...item,url:urls.get(item.assetPath),thumb:urls.get(item.assetPath)}:item);
  workspace.enterConnected({...draft,customImages:images},workspace.isModified);
  setLibrary(rows);setStatus('libraryUpdated');
 });
 const attachAsset=asset=>{
  if(lock.current||reauthRequired||!active||!account||!workspace.connectedMode||workspace.isAutoComposing||!library?.some(a=>a.id===asset.id&&a.assetPath===asset.assetPath&&a.url===asset.url))return;
  if(workspace.customImages.some(a=>a.assetPath===asset.assetPath||a.id===asset.id)){setStatus('duplicate');return;}
  if(workspace.customImages.length>=12){setStatus('maxRefs');return;}
  if(!asset.url){setStatus('refreshFirst');return;}
  workspace.addCustomImages([{id:asset.id,assetPath:asset.assetPath,url:asset.url,thumb:asset.url,name:asset.name,source:asset.source,priceKind:'reference'}]);setLink('');setStatus('attachedDraft');
 };
 const removeLibraryAsset=asset=>{
  if(lock.current||!active||!account||!workspace.connectedMode||workspace.isModified||workspace.isAutoComposing||asset.referenced||workspace.customImages.some(a=>a.assetPath===asset.assetPath))return;
  if(!window.confirm(t('moodboardConnected.confirmDelete')))return;
  return run(async()=>{
   await getConnectedRepository().removeLibraryAsset(active.id,asset.id);
   setLibrary(old=>old?.filter(a=>a.id!==asset.id)||[]);setStatus('deleted');
  });
 };
 const share = () => {
  if(!active || workspace.isModified) {setStatus('saveBeforeShare');return;}
  return run(async () => {
   const result=await callConnectedShare('issue',{projectId:active.id,ttlSeconds:3600});
   const u=new URL(result.url); if(u.origin!==location.origin||u.pathname!=='/moodboard/share'||u.search||!/^#grant=[A-Za-z0-9_-]{43}$/.test(u.hash)) throw Error('SHARE_FAILED');
   setLink(result.url); setStatus('linkIssued'); setPanel(true);
  });
 };
 const revoke = () => run(async () => {
  if(!active) throw Error('AUTH_REQUIRED');
  await callConnectedShare('revoke',{projectId:active.id});setLink('');setStatus('linksRevoked');
 });
 const statusKey=typeof status==='object'?status.key:status;
 const displayStatus=statusKey?t('moodboardConnected.'+(workspace.isModified&&['saved','savedPreviewFail','opened'].includes(statusKey)?'dirty':statusKey),{revision:status?.revision}):'';
 return {enabled:connectedEnabled,account,projects,active,busy,status:displayStatus,link,panel,setPanel,login,logout,accountStep,setAccountStep,confirmAccount,requestRecovery,resetAccount,reauthRequired,setReauthRequired:invalidateSession,reauthenticate,create,open,leave,save,share,revoke,library,libraryOpen,refreshLibrary,attachAsset,removeLibraryAsset,attachedPaths:workspace.customImages.map(a=>a.assetPath).filter(Boolean),imageCount:workspace.customImages.length,composing:workspace.isAutoComposing};
}
