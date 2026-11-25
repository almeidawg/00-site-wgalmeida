import { useEffect, useState } from 'react';
import { callConnectedShare } from '@/services/moodboardConnectedClient';
export default function ConnectedShareView({grant}) {
 const [state,setState]=useState({loading:true});
 useEffect(()=>{let cancelled=false;if(!/^[A-Za-z0-9_-]{43}$/.test(grant||'')){setState({error:true});return;}
 callConnectedShare('redeem',{grant}).then(data=>{if(!cancelled)setState({data});}).catch(()=>{if(!cancelled)setState({error:true})});
 return()=>{cancelled=true};},[grant]);
 if(state.loading)return <main className="min-h-screen bg-[#101014] p-6 text-white" role="status">Validando link privado…</main>;
 if(state.error)return <main className="min-h-screen bg-[#101014] p-6 text-white"><h1 className="text-2xl">Link indisponível ou revogado</h1><a href="/moodboard" className="block min-h-11 py-3 text-wg-orange">Abrir Moodboard Studio</a></main>;
 const d=state.data;
 return <main className="min-h-screen bg-[#101014] px-4 py-8 text-white"><div className="mx-auto max-w-4xl space-y-6">
 <p className="text-xs uppercase tracking-widest text-wg-orange">WG Almeida · Dossiê privado</p><h1 className="break-words text-3xl font-semibold">{d.projectName}</h1><p className="text-sm text-slate-300">Revisão {d.revision}. Referências visuais, não um orçamento de obra.</p>
 <section aria-label="Paleta" className="flex flex-wrap gap-2">{d.colors.map((color,i)=><span key={i} className="rounded-lg border border-white/15 px-3 py-2"><span style={{backgroundColor:color}} className="mr-2 inline-block h-5 w-5 rounded align-middle"/>{color}</span>)}</section>
 <section aria-label="Estilos" className="flex flex-wrap gap-2">{d.styles.map((style,i)=><span key={i} className="rounded-lg border border-white/15 px-3 py-2">{style.title||style.slug}</span>)}</section>
 <section aria-label="Materiais" className="flex flex-wrap gap-2">{d.materials.map((m,i)=><span key={i} className="rounded-lg border border-white/15 px-3 py-2">{m}</span>)}</section>
 <section aria-label="Referências" className="grid grid-cols-2 gap-3 md:grid-cols-3">{d.images.map((img,i)=><article key={img.id||i} className="min-w-0 overflow-hidden rounded-xl border border-white/15"><img referrerPolicy="no-referrer" src={img.url} alt={img.name||'Referência'} className="aspect-square w-full object-cover"/><p className="break-words p-2 text-sm">{img.name||'Referência'}</p>{img.price&&<p className="p-2 text-xs text-slate-300">{img.price} · preço de referência</p>}</article>)}</section>
 <p className="text-sm text-slate-400">O acesso é temporário. Se as imagens expirarem, solicite ao responsável um link válido.</p>
 </div></main>;
}
