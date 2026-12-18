import { useEffect, useState, useRef } from 'react';
import {useTranslation} from 'react-i18next';
import { callConnectedShare } from '@/services/moodboardConnectedClient';
export default function ConnectedShareView({grant}) {
 const {t}=useTranslation();
 const [state,setState]=useState({loading:true});
 const [exporting,setExporting]=useState(false),[pdfStatus,setPdfStatus]=useState('');const exportLock=useRef(false);
 const download=async()=>{if(exportLock.current)return;exportLock.current=true;setExporting(true);setPdfStatus('');try{
  const fresh=await callConnectedShare('redeem',{grant});
  if(fresh.revision!==state.data?.revision)throw Error('PDF_REVISION_CHANGED');
  const {exportPrivateDossier}=await import('@/services/moodboardPrivatePdf');
  await exportPrivateDossier(fresh,t);setPdfStatus('pdfOk');
 }catch{setPdfStatus('pdfFail')}finally{setExporting(false);exportLock.current=false}};

 useEffect(()=>{let cancelled=false;if(!/^[A-Za-z0-9_-]{43}$/.test(grant||'')){setState({error:true});return;}
 callConnectedShare('redeem',{grant}).then(data=>{if(!cancelled)setState({data});}).catch(()=>{if(!cancelled)setState({error:true})});
 return()=>{cancelled=true};},[grant]);
 if(state.loading)return <main className="min-h-screen bg-[#101014] p-6 text-white" role="status">{t('moodboardConnected.validating')}</main>;
 if(state.error)return <main className="min-h-screen bg-[#101014] p-6 text-white"><h1 className="text-2xl">{t('moodboardConnected.unavailable')}</h1><a href="/moodboard" className="block min-h-11 py-3 text-wg-orange">{t('moodboardConnected.openStudio')}</a></main>;
 const d=state.data;
 return <main className="min-h-screen bg-[#101014] px-4 py-8 text-white"><div className="mx-auto max-w-4xl space-y-6">
 <p className="text-xs uppercase tracking-widest text-wg-orange">{t('moodboardConnected.dossier')}</p><h1 className="break-words text-3xl font-semibold">{d.projectName}</h1><p className="text-sm text-slate-300">{t('moodboardConnected.dossierRevision',{revision:d.revision})}</p>
 <section aria-label={t('moodboardConnected.palette')} className="flex flex-wrap gap-2">{d.colors.map((color,i)=><span key={i} className="rounded-lg border border-white/15 px-3 py-2"><span style={{backgroundColor:color}} className="mr-2 inline-block h-5 w-5 rounded align-middle"/>{color}</span>)}</section>
 <section aria-label={t('moodboardConnected.styles')} className="flex flex-wrap gap-2">{d.styles.map((style,i)=><span key={i} className="rounded-lg border border-white/15 px-3 py-2">{style.title||style.slug}</span>)}</section>
 <section aria-label={t('moodboardConnected.materials')} className="flex flex-wrap gap-2">{d.materials.map((m,i)=><span key={i} className="rounded-lg border border-white/15 px-3 py-2">{m}</span>)}</section>
 <section aria-label={t('moodboardConnected.references')} className="grid grid-cols-2 gap-3 md:grid-cols-3">{d.images.map((img,i)=><article key={img.id||i} className="min-w-0 overflow-hidden rounded-xl border border-white/15"><img referrerPolicy="no-referrer" src={img.url} alt={img.name||t('moodboardConnected.reference')} className="aspect-square w-full object-cover"/><p className="break-words p-2 text-sm">{img.name||t('moodboardConnected.reference')}</p>{img.price&&<p className="p-2 text-xs text-slate-300">{img.price} · {t('moodboardConnected.referencePrice')}</p>}</article>)}</section>
 <section className="space-y-2 rounded-xl border border-white/15 p-4"><p className="text-sm text-slate-300">{t('moodboardConnected.pdfNotice')}</p><button type="button" disabled={exporting} onClick={download} className="min-h-11 rounded-lg bg-wg-orange px-4 py-2 text-white disabled:opacity-50">{t(exporting?'moodboardConnected.pdfBusy':'moodboardConnected.pdf')}</button>{pdfStatus&&<p role="status" className="text-sm">{t('moodboardConnected.'+pdfStatus)}</p>}</section>
 <p className="text-sm text-slate-400">{t('moodboardConnected.temporary')}</p>
 </div></main>;
}
