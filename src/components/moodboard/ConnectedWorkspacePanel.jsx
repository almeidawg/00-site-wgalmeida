import { useEffect, useRef, useState } from 'react';
import {useTranslation} from 'react-i18next';
const button='min-h-11 rounded-lg border border-white/20 px-3 py-2 text-sm text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-wg-orange';
export default function ConnectedWorkspacePanel({connected,dirty}) {
 const {t}=useTranslation();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[signup,setSignup]=useState(false),[code,setCode]=useState('');
 const step=connected.accountStep;
 const clear=()=>{setPassword('');setCode('')};
 const ref=useRef(null);
 useEffect(()=>{const el=ref.current;if(!el)return;if(connected.panel&&!el.open)el.showModal();if(!connected.panel){if(el.open)el.close();setPassword('');setCode('');}},[connected.panel]);
 return <>
  <button className={button} type="button" onClick={()=>connected.setPanel(true)} disabled={connected.busy} aria-label={t('moodboardConnected.projects')}>{connected.active?t('moodboardConnected.connected',{revision:connected.active.revision}):t('moodboardConnected.projects')}</button>
  <dialog ref={ref} aria-labelledby="connected-workspace-title" onCancel={e=>{e.preventDefault();if(!connected.busy)connected.setPanel(false)}} className="w-[min(92vw,420px)] max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/20 bg-[#101014] p-5 text-white backdrop:bg-black/80">
   <div className="flex items-center justify-between gap-2"><h2 id="connected-workspace-title" className="text-lg font-semibold">{t('moodboardConnected.projects')}</h2><button type="button" className={button} onClick={()=>connected.setPanel(false)} disabled={connected.busy}>{t('moodboardConnected.close')}</button></div>
   <p className="my-3 text-sm text-slate-300">{t('moodboardConnected.privacy')}</p>
   {connected.status&&<p role="status" className="my-2 text-sm text-slate-100">{connected.status}</p>}
   {!connected.account?<form className="grid gap-3" onSubmit={async e=>{e.preventDefault();if(step==='confirm'){if(await connected.confirmAccount(email,code))setSignup(false);}else if(step==='recover')await connected.requestRecovery(email);else if(step==='reset')await connected.resetAccount(email,code,password);else await connected.login(email,password,signup);clear();}}>
    <label className="grid gap-1 text-sm">{t('moodboardConnected.email')}<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="min-h-11 rounded border border-white/20 bg-black p-2" /></label>
    {(step==='confirm'||step==='reset')&&<label className="grid gap-1 text-sm">{t('moodboardConnected.code')}<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} value={code} onChange={e=>setCode(e.target.value)} className="min-h-11 rounded border border-white/20 bg-black p-2"/></label>}
    {(step==='login'||step==='reset')&&<label className="grid gap-1 text-sm">{step==='reset'?t('moodboardConnected.newPassword'):t('moodboardConnected.password')}<input type="password" required minLength={step==='reset'||signup?12:8} maxLength={128} autoComplete={signup||step==='reset'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className="min-h-11 rounded border border-white/20 bg-black p-2" /></label>}
    {step==='login'&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={signup} onChange={e=>setSignup(e.target.checked)}/>{t('moodboardConnected.createAccount')}</label>}
    <button className={button+' bg-wg-orange'} disabled={connected.busy}>{step==='confirm'?t('moodboardConnected.confirmEmail'):step==='recover'?t('moodboardConnected.requestCode'):step==='reset'?t('moodboardConnected.resetPassword'):signup?t('moodboardConnected.signup'):t('moodboardConnected.login')}</button>
    {step==='login'?<><button className={button} type="button" disabled={connected.busy} onClick={()=>{clear();setSignup(false);connected.setAccountStep('recover')}}>{t('moodboardConnected.forgot')}</button><button className={button} type="button" disabled={connected.busy} onClick={()=>{clear();setSignup(false);connected.setAccountStep('confirm')}}>{t('moodboardConnected.haveCode')}</button></>:<button className={button} type="button" disabled={connected.busy} onClick={()=>{clear();setSignup(false);connected.setAccountStep('login')}}>{t('moodboardConnected.backLogin')}</button>}
   </form>:<div className="grid gap-2">
    <p className="text-sm break-all">{t('moodboardConnected.account',{email:connected.account.email})}</p>
    {connected.reauthRequired?<form className="grid gap-2" onSubmit={async e=>{e.preventDefault();await connected.reauthenticate(password);clear()}}>
     <label className="grid gap-1 text-sm">{t('moodboardConnected.samePassword')}<input type="password" autoComplete="current-password" required minLength={8} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} className="min-h-11 rounded border border-white/20 bg-black p-2"/></label><button className={button} disabled={connected.busy}>{t('moodboardConnected.confirmSession')}</button></form>:<button className={button} type="button" disabled={connected.busy} onClick={()=>{clear();connected.setReauthRequired(true)}}>{t('moodboardConnected.reauth')}</button>}
    {!connected.reauthRequired&&<>
    {!connected.active&&<><button className={button} type="button" disabled={connected.busy} onClick={()=>connected.create(false)}>{t('moodboardConnected.newProject')}</button><button className={button} type="button" disabled={connected.busy} onClick={()=>connected.create(true)}>{t('moodboardConnected.importDraft')}</button></>}
    <h3 className="mt-2 text-sm font-semibold">{t('moodboardConnected.myProjects')}</h3>
    {connected.projects.length===0&&<p className="text-sm text-slate-300">{t('moodboardConnected.noProjects')}</p>}
    {connected.projects.map(p=><button key={p.id} className={button+' text-left break-words'} type="button" disabled={connected.busy} onClick={()=>connected.open(p.id)}>{t('moodboardConnected.openProject',{name:p.name,revision:p.revision})}</button>)}
    {connected.active&&<><p className="text-sm">{t('moodboardConnected.revision',{revision:connected.active.revision})}{dirty?t('moodboardConnected.dirtySuffix'):''}</p><button className={button} disabled={connected.busy||dirty} type="button" onClick={connected.share}>{t('moodboardConnected.issue')}</button><button className={button} disabled={connected.busy} type="button" onClick={connected.revoke}>{t('moodboardConnected.revoke')}</button><button className={button} disabled={connected.busy} type="button" onClick={connected.leave}>{t('moodboardConnected.leave')}</button></>}
    {connected.active&&<section aria-label={t('moodboardConnected.library')} className="grid gap-2 rounded-xl border border-white/15 p-3">
     <h3 className="text-sm font-semibold">{t('moodboardConnected.library')}</h3>
     <p className="text-xs text-slate-300">{t('moodboardConnected.libraryInfo')}</p>
     <button type="button" className={button} disabled={connected.busy||connected.composing} onClick={connected.refreshLibrary}>{connected.libraryOpen?t('moodboardConnected.refresh'):t('moodboardConnected.openLibrary')}</button>
     {connected.libraryOpen&&connected.library===null&&!connected.busy&&<p className="text-xs">{t('moodboardConnected.libraryFail')}</p>}
     {connected.libraryOpen&&connected.library?.length===0&&<p className="text-xs">{t('moodboardConnected.noImages')}</p>}
     {connected.libraryOpen&&connected.library?.map((asset,i)=>{
      const attached=connected.attachedPaths.includes(asset.assetPath);
      return <article key={asset.id} className="grid grid-cols-[64px_minmax(0,1fr)] gap-2 rounded border border-white/15 p-2">
       {asset.url?<img src={asset.url} referrerPolicy="no-referrer" alt={t('moodboardConnected.preview',{number:i+1})} className="h-16 w-16 rounded object-cover" onError={e=>{e.currentTarget.style.visibility='hidden'}} onLoad={e=>{e.currentTarget.style.visibility='visible'}}/>:<div className="grid h-16 place-items-center text-xs">{t('moodboardConnected.noPreview')}</div>}
       <div className="grid min-w-0 gap-1"><p className="text-xs">{t('moodboardConnected.imageNumber',{number:i+1})} · {attached?t('moodboardConnected.attached'):asset.referenced?t('moodboardConnected.referenced'):t('moodboardConnected.available')}</p>
       <button className={button} type="button" disabled={connected.busy||connected.composing||attached||!asset.url||connected.imageCount>=12} onClick={()=>connected.attachAsset(asset)} aria-label={t('moodboardConnected.attachNumber',{number:i+1})}>{t('moodboardConnected.attach')}</button>
       <button className={button} type="button" disabled={connected.busy||dirty||connected.composing||attached||asset.referenced} onClick={()=>connected.removeLibraryAsset(asset)} aria-label={t('moodboardConnected.deleteNumber',{number:i+1})}>{t('moodboardConnected.delete')}</button></div>
      </article>
     })}
     {dirty&&<p className="text-xs text-slate-300">{t('moodboardConnected.saveBeforeDelete')}</p>}
    </section>}
    {connected.link&&!dirty&&<label className="grid gap-1 text-sm">{t('moodboardConnected.privateLink')}<input readOnly value={connected.link} onFocus={e=>e.target.select()} className="min-h-11 w-full rounded border border-white/20 bg-black p-2"/></label>}
    </>}
    {connected.reauthRequired&&connected.active&&<button className={button} type="button" disabled={connected.busy} onClick={connected.leave}>{t('moodboardConnected.leave')}</button>}
    <button className={button} type="button" disabled={connected.busy} onClick={connected.logout}>{t('moodboardConnected.logout')}</button>
   </div>}
  </dialog>
 </>;
}
