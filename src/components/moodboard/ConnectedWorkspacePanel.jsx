import { useEffect, useRef, useState } from 'react';
const button='min-h-11 rounded-lg border border-white/20 px-3 py-2 text-sm text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-wg-orange';
export default function ConnectedWorkspacePanel({connected,dirty}) {
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[signup,setSignup]=useState(false);
 const ref=useRef(null);
 useEffect(()=>{const el=ref.current;if(!el)return;if(connected.panel&&!el.open)el.showModal();if(!connected.panel&&el.open)el.close();},[connected.panel]);
 return <>
  <button className={button} type="button" onClick={()=>connected.setPanel(true)} disabled={connected.busy} aria-label="Projetos conectados">{connected.active?'Conectado · r'+connected.active.revision:'Projetos conectados'}</button>
  <dialog ref={ref} onCancel={e=>{e.preventDefault();if(!connected.busy)connected.setPanel(false)}} className="w-[min(92vw,420px)] max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/20 bg-[#101014] p-5 text-white backdrop:bg-black/80">
   <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">Projetos conectados</h2><button type="button" className={button} onClick={()=>connected.setPanel(false)} disabled={connected.busy}>Fechar</button></div>
   <p className="my-3 text-sm text-slate-300">Seu rascunho local fica separado. A sessão conectada não é salva neste navegador.</p>
   {connected.status&&<p role="status" className="my-2 text-sm text-slate-100">{connected.status}</p>}
   {!connected.account?<form className="grid gap-3" onSubmit={async e=>{e.preventDefault();await connected.login(email,password,signup);setPassword('')}}>
    <label className="grid gap-1 text-sm">E-mail<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="min-h-11 rounded border border-white/20 bg-black p-2" /></label>
    <label className="grid gap-1 text-sm">Senha<input type="password" required minLength={8} autoComplete={signup?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className="min-h-11 rounded border border-white/20 bg-black p-2" /></label>
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={signup} onChange={e=>setSignup(e.target.checked)}/>Criar conta</label>
    <button className={button+' bg-wg-orange'} disabled={connected.busy}>{signup?'Cadastrar e entrar':'Entrar'}</button>
   </form>:<div className="grid gap-2">
    <p className="text-sm break-all">Conta: {connected.account.email}</p>
    {!connected.active&&<><button className={button} type="button" disabled={connected.busy} onClick={()=>connected.create(false)}>Novo projeto conectado</button><button className={button} type="button" disabled={connected.busy} onClick={()=>connected.create(true)}>Importar rascunho local</button></>}
    <h3 className="mt-2 text-sm font-semibold">Meus projetos</h3>
    {connected.projects.length===0&&<p className="text-sm text-slate-300">Nenhum projeto conectado.</p>}
    {connected.projects.map(p=><button key={p.id} className={button+' text-left break-words'} type="button" disabled={connected.busy} onClick={()=>connected.open(p.id)}>Abrir {p.name} · r{p.revision}</button>)}
    {connected.active&&<><p className="text-sm">Revisão atual: {connected.active.revision}{dirty?' · alterações não salvas':''}</p><button className={button} disabled={connected.busy||dirty} type="button" onClick={connected.share}>Criar link privado</button><button className={button} disabled={connected.busy} type="button" onClick={connected.revoke}>Revogar links</button><button className={button} disabled={connected.busy} type="button" onClick={connected.leave}>Voltar ao rascunho local</button></>}
    {connected.link&&!dirty&&<label className="grid gap-1 text-sm">Link privado<input readOnly value={connected.link} onFocus={e=>e.target.select()} className="min-h-11 w-full rounded border border-white/20 bg-black p-2"/></label>}
    <button className={button} type="button" disabled={connected.busy} onClick={connected.logout}>Sair da conta</button>
   </div>}
  </dialog>
 </>;
}
