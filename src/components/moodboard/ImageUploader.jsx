import React, { useState, useCallback, useRef } from 'react';
import { safeShareImage, normalizeInventory, INVENTORY_ROOMS, INVENTORY_CATEGORIES } from '@/utils/moodboardSharePayload';
import { motion, AnimatePresence } from '@/lib/motion-lite';
import { Upload, Image as ImageIcon, Link as LinkIcon, Loader2, Camera, Pencil, Ruler, Check, X, Download, Search } from 'lucide-react';

let imageIdSequence = 0;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const createImageId = () => {
  const randomId = globalThis.crypto?.randomUUID?.();
  if (randomId) return `img-${randomId}`;

  imageIdSequence += 1;
  return `img-${Date.now()}-${imageIdSequence}`;
};

const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.addEventListener('load', () => resolve(reader.result), { once: true });
  reader.addEventListener('error', () => reject(reader.error || new Error('Falha ao ler imagem')), { once: true });
  reader.readAsDataURL(file);
});

// Mirrors the existing Obra Easy inventory vocabulary. No cross-origin localStorage
// access or remote persistence until the canonical WGEasy binding is attested.
export { normalizeInventory } from '@/utils/moodboardSharePayload';
const inventoryFor = image => ({nome:image.name||'Referência',modelo:'',categoria:'Outros',ambiente:'Sala',largura:'',comprimento:'',altura:'',peso:'',cor:'',origem:'referencia',observacoes:'',quantidade:1,...image.inventory});
// Explicit transfer file, never a public link or a live synchronization receipt.
// Semicolon-separated UTF-8 CSV, with spreadsheet formula injection protection.
export function inventoryCsv(items) {
  const text = value => {
    let s = String(value??'').replace(/[\r\n\t]+/g,' ');
    if (/^[\s]*[=+@-]/.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  const rows=[['ID local','Nome','Modelo','Categoria','Ambiente','Situação','Quantidade','Largura (m)','Comprimento (m)','Altura (m)','Peso unitário (kg)','Cor','Origem da medida','Observações']];
  for(const image of items){
    if(image.kind==='wg-store-offer'||!image.inventory)continue;
    const i=normalizeInventory(image.inventory);
    rows.push([image.id,i.nome,i.modelo,i.categoria,i.ambiente,i.origem,i.quantidade,i.largura,i.comprimento,i.altura,i.peso,i.cor,'Manual - a conferir',i.observacoes]);
  }
  return '\uFEFF'+rows.map(row=>row.map(text).join(';')).join('\r\n');
}
const localPhoto = async file => {
  const dataUrl = await readFileAsDataUrl(file);
  const img = new Image();
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Tempo de leitura excedido')),10000);
    img.onload=()=>{clearTimeout(timeout);resolve();};
    img.onerror=()=>{clearTimeout(timeout);reject(Error('Imagem inválida'));};
    img.src=dataUrl;
  });
  if (!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>64000000) throw Error('Imagem excede limite de dimensões.');
  // Keep a bounded preview, strip metadata, never silently substitute a stock image.
  const ratio=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Não foi possível processar foto.');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  let result=canvas.toDataURL('image/jpeg',0.78);
  if(result.length>250000)result=canvas.toDataURL('image/jpeg',0.5);
  if(!result.startsWith('data:image/jpeg;')||result.length>350000)throw Error('Imagem muito grande após otimização.');
  return result;
};
const buildLocalImage = async (file, captureSource) => {
  const now=new Date().toISOString();
  return {id:createImageId(),url:await localPhoto(file),name:file.name.slice(0,120),type:'local',captureSource,createdAt:now,updatedAt:now};
};

const ImageUploader = ({ onImagesAdd, onImageUpdate, images = [], maxImages = 6, currentCount = 0 }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const busyRef=useRef(false);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [roomFilter,setRoomFilter]=useState('all');
  const [originFilter,setOriginFilter]=useState('all');
  const [search,setSearch]=useState('');
  const uploadRef = useRef(null);
  const cameraRef = useRef(null);
  const libraryItems=images.filter(img=>img.kind!=='wg-store-offer');
  const normalizeSearch=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const visibleItems=libraryItems.filter(img=>(roomFilter==='all'||(img.inventory?.ambiente||'Sem ambiente')===roomFilter)&&(originFilter==='all'||(img.inventory?.origem||'referencia')===originFilter)&&normalizeSearch([img.name,img.inventory?.modelo,img.inventory?.categoria,img.inventory?.cor].join(' ')).includes(normalizeSearch(search.trim())));
  const completed=libraryItems.filter(img=>img.inventory);
  const units=origin=>completed.filter(img=>img.inventory.origem===origin).reduce((sum,img)=>sum+(Number(img.inventory.quantidade)||1),0);
  const downloadInventory=()=>{try{const blob=new Blob([inventoryCsv(completed)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='inventario-wg.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setError('');}catch{setError('Não foi possível preparar a planilha do inventário.');}};
  const startEdit=img=>{setEditing(img.id);setForm(inventoryFor(img));setError('');setRoomFilter('all');setOriginFilter('all');setSearch('');};
  const saveItem=()=>{try{const inventory=normalizeInventory(form);onImageUpdate?.(editing,{name:inventory.nome,inventory});setEditing(null);setForm(null);setError('');}catch(err){setError(err.message);}};
  const field=(key,value)=>setForm(prev=>({...prev,[key]:value}));

  const remainingSlots = maxImages - currentCount;

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const processFiles = useCallback(async (files, captureSource='upload') => {
    if (remainingSlots <= 0) {
      setError(`Limite de ${maxImages} imagens atingido`);
      return;
    }

    if(busyRef.current)return;
    busyRef.current=true;
    setIsLoading(true);
    setError('');

    const selectedFiles = Array.from(files);
    const validFiles = selectedFiles
      .filter((file) => ALLOWED_UPLOAD_TYPES.has(file.type) && file.size <= MAX_UPLOAD_BYTES)
      .slice(0, remainingSlots);

    if (validFiles.length === 0) {
      const hasOversizedFile = selectedFiles.some((file) => file.size > MAX_UPLOAD_BYTES);
      setError(hasOversizedFile
        ? 'Cada imagem deve ter no máximo 8 MB'
        : 'Use apenas imagens JPG, PNG, WEBP ou GIF');
      busyRef.current=false;setIsLoading(false);
      return;
    }

    if (validFiles.length < selectedFiles.length) {
      setError('Alguns arquivos foram ignorados por tipo, tamanho ou limite do projeto');
    }

    try {
      const outcomes=await Promise.allSettled(validFiles.map(file=>buildLocalImage(file,captureSource)));
      const added=outcomes.filter(r=>r.status==='fulfilled').map(r=>r.value);
      if(added.length)onImagesAdd(added);
      if(added.length!==outcomes.length)setError('Algumas imagens não puderam ser processadas. As imagens válidas foram preservadas.');
      if(added.length===1&&onImageUpdate)startEdit(added[0]);
    } catch (error) {
      console.error('[Moodboard] Falha ao processar imagens:', error);
      setError('Não foi possível processar a imagem. Use JPG, PNG ou WebP de até 8 MB.');
    } finally {
      busyRef.current=false;setIsLoading(false);
    }
  }, [maxImages, onImagesAdd, remainingSlots, onImageUpdate]);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);
      processFiles(e.dataTransfer.files);
    },
    [processFiles]
  );

  const handleFileSelect = (e,source='upload') => {
    const files=Array.from(e.target.files||[]);e.target.value='';if(files.length)processFiles(files,source);
  };

  const handleUrlAdd = async () => {
    if (!urlInput.trim()) {
      setError('Por favor, insira uma URL válida');
      return;
    }

    if (remainingSlots <= 0) {
      setError(`Limite de ${maxImages} imagens atingido`);
      return;
    }

    const normalizedUrl = urlInput.trim();
    try {
      const parsed = new URL(normalizedUrl);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('invalid');
      if (!safeShareImage(normalizedUrl)) throw new Error('invalid');
    } catch {
      setError('Informe uma URL HTTPS de imagem válida, sem credenciais (até 2048 caracteres).');
      return;
    }

    if(busyRef.current)return;
    busyRef.current=true;
    setIsLoading(true);
    setError('');
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';
    const loaded = await new Promise(resolve => {
      const timer = setTimeout(() => { probe.src = ''; resolve(false); }, 10000);
      probe.onload = () => { clearTimeout(timer); resolve(probe.naturalWidth > 0 && probe.naturalHeight > 0 && probe.naturalWidth * probe.naturalHeight <= 24000000); };
      probe.onerror = () => { clearTimeout(timer); resolve(false); };
      probe.src = normalizedUrl;
    });
    busyRef.current=false;setIsLoading(false);
    if (!loaded) { setError('Não foi possível carregar uma imagem válida ou ela excede o limite de dimensões.'); return; }

    const newImage = {
      id: createImageId(),
      url: normalizedUrl,
      name: 'Imagem da URL',
      type: 'url',
      captureSource:'url',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),
    };

    onImagesAdd([newImage]);
    if(onImageUpdate)startEdit(newImage);
    setUrlInput('');
    setShowUrlInput(false);
    setError('');
  };

  const buttonClass='flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 text-xs text-slate-200 hover:text-wg-orange focus-visible:ring-2 focus-visible:ring-wg-orange disabled:opacity-40';
  const inputClass='min-h-[44px] w-full min-w-0 rounded-lg border border-slate-800 bg-slate-950 px-2 text-xs text-slate-200 focus-visible:ring-2 focus-visible:ring-wg-orange';
  return (
    <section className="space-y-3 text-slate-200" aria-label="Biblioteca e inventário do cliente">
      <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-light"><ImageIcon size={16}/> Biblioteca e inventário</h2><span className="text-xs text-slate-400">{currentCount}/{maxImages}</span></div>
      <p className="text-xs text-slate-400">Adicione referências, fotografe peças que deseja reaproveitar e registre as medidas. Os itens ficam neste navegador.</p>
      <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} className={'rounded-xl border p-2 space-y-2 '+(isDragging?'border-wg-orange':'border-white/10')}>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" disabled={isLoading||remainingSlots<=0} className={buttonClass} onClick={()=>uploadRef.current?.click()}><Upload size={16}/> Upload</button>
          <button type="button" disabled={isLoading||remainingSlots<=0} className={buttonClass} onClick={()=>cameraRef.current?.click()}><Camera size={16}/> Câmera</button>
          <button type="button" disabled={isLoading||remainingSlots<=0} className={buttonClass} aria-label="Importar por URL externa" aria-expanded={showUrlInput} onClick={()=>setShowUrlInput(v=>!v)}><LinkIcon size={16}/> Link / URL</button>
        </div>
        <input ref={uploadRef} type="file" aria-label="Enviar imagens de referência" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={e=>handleFileSelect(e)} className="hidden"/>
        <input ref={cameraRef} type="file" aria-label="Fotografar peça" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>handleFileSelect(e,'camera')} className="hidden"/>
        <p className="text-xs text-slate-400">Até 8 MB por arquivo. Em dispositivos compatíveis, Câmera abre a captura de foto; nos demais, abre o seletor.</p>
        {isLoading&&<p role="status" className="flex items-center gap-2 text-xs"><Loader2 size={16} className="animate-spin"/> Processando imagem...</p>}
      </div>
      <AnimatePresence>{showUrlInput&&<motion.div className="flex gap-2"><input type="url" aria-label="URL externa da imagem" value={urlInput} onChange={e=>setUrlInput(e.target.value)} placeholder="https://.../imagem.jpg" className={inputClass}/><button type="button" onClick={handleUrlAdd} disabled={isLoading} aria-label="Add" className={buttonClass}>Adicionar</button></motion.div>}</AnimatePresence>
      {error&&<p role="alert" className="text-xs text-red-400">{error}</p>}
      {libraryItems.length>0&&<div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-light">Minhas referências e peças</h2><button type="button" disabled={!completed.length} onClick={downloadInventory} className={buttonClass}><Download size={16}/> Inventário CSV</button></div>
        <p className="text-xs text-slate-400">{units('cliente_tem')} unidades para reaproveitar · {units('comprar')} unidades a comprar · {libraryItems.length-completed.length} fichas pendentes</p>
        <div className="flex items-center gap-2"><Search size={16} aria-hidden="true"/><input aria-label="Buscar peças do inventário" value={search} onChange={e=>setSearch(e.target.value)} className={inputClass} placeholder="Buscar peça, modelo ou cor..."/></div>
        <div className="grid grid-cols-2 gap-2"><select aria-label="Filtrar ambiente" className={inputClass} value={roomFilter} onChange={e=>setRoomFilter(e.target.value)}><option value="all">Todos os ambientes</option>{[...INVENTORY_ROOMS,'Sem ambiente'].map(v=><option key={v}>{v}</option>)}</select><select aria-label="Filtrar situação" className={inputClass} value={originFilter} onChange={e=>setOriginFilter(e.target.value)}><option value="all">Todas as situações</option><option value="cliente_tem">Já possuo</option><option value="comprar">Comprar</option><option value="referencia">Referências</option></select></div>
        {!visibleItems.length&&<p role="status" className="text-xs text-slate-400">Nenhuma peça corresponde aos filtros.</p>}
        {visibleItems.map(img=><article key={img.id} className="rounded-xl border border-white/10 p-2 space-y-2">
          <div className="flex min-w-0 items-center gap-3"><img src={img.url||img.thumb} alt={img.name||'Referência'} referrerPolicy="no-referrer" className="h-14 w-14 shrink-0 rounded-lg object-cover"/>
            <div className="min-w-0 flex-1"><p className="break-words text-sm">{img.name||'Referência'}</p><p className="text-xs text-slate-400">{img.inventory?img.inventory.ambiente+' · '+(img.inventory.origem==='cliente_tem'?'Já possuo':img.inventory.origem==='comprar'?'Comprar':'Referência'):'Sem ficha de inventário'}</p>{img.inventory?.medidas&&<p className="flex items-center gap-1 text-xs text-slate-400"><Ruler size={12}/> {img.inventory.medidas}</p>}</div>
            {onImageUpdate&&<button type="button" className={buttonClass} aria-label={'Editar ficha de '+img.name} onClick={()=>startEdit(img)}><Pencil size={16}/></button>}
          </div>
          {editing===img.id&&form&&<form onSubmit={e=>{e.preventDefault();saveItem();}} className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
            <label className="col-span-2 space-y-1 text-xs">Nome da peça<input required maxLength={120} className={inputClass} value={form.nome} onChange={e=>field('nome',e.target.value)}/></label>
            <label className="space-y-1 text-xs">Ambiente<select className={inputClass} value={form.ambiente} onChange={e=>field('ambiente',e.target.value)}>{INVENTORY_ROOMS.map(v=><option key={v}>{v}</option>)}</select></label>
            <label className="space-y-1 text-xs">Categoria<select className={inputClass} value={form.categoria} onChange={e=>field('categoria',e.target.value)}>{INVENTORY_CATEGORIES.map(v=><option key={v}>{v}</option>)}</select></label>
            <label className="col-span-2 space-y-1 text-xs">Situação<select className={inputClass} value={form.origem} onChange={e=>field('origem',e.target.value)}><option value="referencia">Referência visual</option><option value="cliente_tem">Já possuo / reaproveitar</option><option value="comprar">Preciso comprar</option></select></label>
            <label className="space-y-1 text-xs">Quantidade<input type="number" min="1" max="999" step="1" required className={inputClass} value={form.quantidade} onChange={e=>field('quantidade',e.target.value)}/></label>
            <label className="space-y-1 text-xs">Modelo<input className={inputClass} value={form.modelo} onChange={e=>field('modelo',e.target.value)}/></label><label className="space-y-1 text-xs">Cor<input className={inputClass} value={form.cor} onChange={e=>field('cor',e.target.value)}/></label>
            { [['largura','Largura (m)'],['comprimento','Comprimento / profundidade (m)'],['altura','Altura (m)'],['peso','Peso (kg)']].map(([key,label])=><label key={key} className="space-y-1 text-xs">{label}<input className={inputClass} inputMode="decimal" placeholder="Ex.: 1,20" value={form[key]} onChange={e=>field(key,e.target.value)}/></label>)}
            <label className="col-span-2 space-y-1 text-xs">Observações<textarea className={inputClass} maxLength={300} value={form.observacoes} onChange={e=>field('observacoes',e.target.value)}/></label>
            <p className="col-span-2 text-xs text-slate-400">Medidas informadas manualmente, sujeitas à conferência técnica.</p>
            <button type="button" className={buttonClass} onClick={()=>{setEditing(null);setForm(null);setError('');}}><X size={16}/> Cancelar</button><button type="submit" className={buttonClass}><Check size={16}/> Salvar ficha</button>
          </form>}
        </article>)}
      </div>}
    </section>
  );
};

export default ImageUploader;
