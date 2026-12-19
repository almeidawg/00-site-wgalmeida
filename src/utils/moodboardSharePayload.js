// URL-only snapshots are public, not authenticated storage. Reject embedded/local
// images and oversized links instead of silently omitting project content.
export const MAX_SHARE_PAYLOAD = 12000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Ofertas da WG Store vao so pelo id (16 bytes = 22 caracteres): titulo e imagem vem da vitrine publica.
const packId = id => { const hex = id.replace(/-/g, ''); let bin = ''; for (let i = 0; i < 32; i += 2) bin += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16)); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unpackId = chunk => { const b64 = chunk.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(b64 + '=='); const hex = Array.from(bin, ch => ch.charCodeAt(0).toString(16).padStart(2, '0')).join(''); return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20,32); };
const unpackIds = packed => typeof packed === 'string' && packed.length % 22 === 0 ? (packed.match(/.{22}/g) || []).map(c => { try { return unpackId(c); } catch { return ''; } }).filter(id => UUID_RE.test(id)) : [];
const safeText = (value, limit = 120) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
export const safeShareImage = value => {
  if (typeof value !== 'string' || value.length > 2048) return null;
  if (/^\/images\/[a-z0-9_./-]+$/i.test(value) && !value.includes('..')) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.hash) return null;
    if (!url.hostname.includes('.') || /^\d+(?:\.\d+){3}$/.test(url.hostname) || /(?:^|\.)(localhost|local|internal|lan|test|invalid)$/i.test(url.hostname)) return null;
    if ([...url.searchParams.keys()].some(key => /token|secret|signature|credential|password|authorization|api.?key|access.?key|^sig$|^key$|^auth$/i.test(key))) return null;
    return url.href;
  } catch { return null; }
};
export function sanitizeShareData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return {
    p:safeText(raw.p) || 'Meu Novo Refúgio',
    n:safeText(raw.n) || 'Visitante',
    c:(Array.isArray(raw.c) ? raw.c : []).filter(value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)).slice(0,10),
    s:(Array.isArray(raw.s) ? raw.s : []).filter(value => typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value)).slice(0,3),
    o:(Array.isArray(raw.o) ? raw.o : unpackIds(raw.o)).filter(id => typeof id === 'string' && UUID_RE.test(id)).map(id => id.toLowerCase()).slice(0,12),
    i:(Array.isArray(raw.i) ? raw.i : []).slice(0,12).flatMap(item => {
      const u = safeShareImage(item?.u);
      const k = item?.k === 'finishes' || item?.k === 'decor' ? item.k : undefined;
      const c = typeof item?.c === 'string' && /^[a-z0-9-]{1,40}$/.test(item.c) ? item.c : undefined;
      return u ? [{u,t:safeText(item.t),...(k ? {k} : {}),...(c ? {c} : {})}] : [];
    })
  };
}
// Formato novo: JSON em UTF-8 -> base64url (sem %XX). Links antigos (percent-encoding) seguem validos.
const toBase64Url = text => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach(byte => { bin += String.fromCharCode(byte); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = payload => {
  const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)));
};
export function parseRawSharePayload(payload) {
  if (typeof payload !== 'string' || payload.length > MAX_SHARE_PAYLOAD) return null;
  try { return JSON.parse(fromBase64Url(payload)); } catch { /* tenta o formato antigo */ }
  try { return JSON.parse(decodeURIComponent(atob(payload))); } catch { return null; }
}
export function encodeSharePayload(raw) {
  const clean = sanitizeShareData(raw);
  if (!clean || (Array.isArray(raw.i) && clean.i.length !== raw.i.length)) return null;
  try {
    const { o, ...rest } = clean;
    const payload = toBase64Url(JSON.stringify(o.length ? { ...rest, o: o.map(packId).join('') } : rest));
    return payload.length <= MAX_SHARE_PAYLOAD ? payload : null;
  } catch { return null; }
}
export function decodeSharePayload(payload) {
  const raw = parseRawSharePayload(payload);
  return raw ? sanitizeShareData(raw) : null;
}

// Versioned offline handoff. This is an editable file, NOT a cloud invitation,
// authentication token or proof of approval. No automatic network submission.
export const MAX_DRAFT_FILE = 4_700_000;
export const INVENTORY_ROOMS = ['Sala','Cozinha','Quarto','Suíte','Banheiro','Lavabo','Área gourmet','Varanda','Escritório','Área de serviço','Outro'];
export const INVENTORY_CATEGORIES = ['Móvel solto','Marcenaria','Eletrodoméstico','Iluminação','Decoração','Louças e metais','Tapetes e têxteis','Outros'];
const shortText = (value,max=120) => String(value??'').trim().slice(0,max);
export function normalizeInventory(input={}) {
  const nome=shortText(input.nome);
  const quantidade=Number(input.quantidade??1);
  if(!Number.isInteger(quantidade)||quantidade<1||quantidade>999)throw new Error('Informe uma quantidade inteira de 1 a 999.');
  if (!nome) throw new Error('Informe o nome da peça.');
  const dimension = value => {
    const text=String(value??'').trim().replace(',','.');
    if (!text) return '';
    if (!/^\d+(?:\.\d{1,3})?$/.test(text)||Number(text)<=0||Number(text)>1000) throw new Error('Informe medidas positivas em metros e peso em kg (até 1000).');
    return String(Number(text));
  };
  const largura=dimension(input.largura), comprimento=dimension(input.comprimento), altura=dimension(input.altura), peso=dimension(input.peso);
  return {nome,quantidade,modelo:shortText(input.modelo),categoria:INVENTORY_CATEGORIES.includes(input.categoria)?input.categoria:'Outros',
    ambiente:INVENTORY_ROOMS.includes(input.ambiente)?input.ambiente:'Outro',largura,comprimento,altura,peso,cor:shortText(input.cor,60),
    origem:['cliente_tem','comprar','referencia'].includes(input.origem)?input.origem:'referencia',
    medidas:[largura&&'L '+largura+' m',comprimento&&'C '+comprimento+' m',altura&&'A '+altura+' m'].filter(Boolean).join(' × '),
    measurementSource:'manual',measurementStatus:'informada_nao_verificada',observacoes:shortText(input.observacoes,300)};
}

const draftText=(v,max=120)=>typeof v==='string'?v.trim().slice(0,max):'';
function draftImageUrl(value) {
  if(typeof value==='string'&&value.length<=350000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return value;
  return safeShareImage(value);
}
function validateDraftBoard(raw, knownStyles, knownMaterials) {
  if (!raw||typeof raw!=='object'||Array.isArray(raw)) throw Error('Projeto inválido.');
  const projectName=draftText(raw.projectName);
  if (!projectName) throw Error('Nome do projeto inválido.');
  const bounded=(value,max)=>{if(!Array.isArray(value)||value.length>max)throw Error('Arquivo fora dos limites do Studio.');return value;};
  const colors=bounded(raw.colors,10).map(value=>{if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('Cor inválida.');return value.toUpperCase();});
  const styles=bounded(raw.styles,3).map(slug=>{const found=knownStyles.find(s=>s.slug===slug||s.id===slug);if(!found)throw Error('Estilo não reconhecido.');return found;});
  const selectedMaterials=bounded(raw.selectedMaterials,100).map(id=>{if(typeof id!=='string'||!knownMaterials.includes(id))throw Error('Material não reconhecido.');return id;});
  const ids=new Set();
  const customImages=bounded(raw.customImages,12).map(image=>{
    const id=draftText(image?.id,150),url=draftImageUrl(image?.url||image?.thumb);
    if(!id||!url||ids.has(id))throw Error('Referência inválida, duplicada ou não exportável.');
    ids.add(id);
    const name=draftText(image.name||image.title)||'Referência';
    const inventory=image.inventory?normalizeInventory(image.inventory):undefined;
    // Imported commercial references are historical, not authenticated offers.
    const originalOfferId=draftText(image.originalOfferId||image.offerId,150);
    const originalSku=draftText(image.originalSku||image.sku,120);
    return {id,url,name,type:url.startsWith('data:')?'local':'url',captureSource:['camera','upload','url'].includes(image.captureSource)?image.captureSource:'arquivo',
      inventory,originalOfferId:originalOfferId||undefined,originalSku:originalSku||undefined,source:'Arquivo de projeto',
      createdAt:draftText(image.createdAt,40)||undefined,updatedAt:draftText(image.updatedAt,40)||undefined};
  });
  return {projectName,colors,styles,selectedMaterials,customImages};
}
export function encodeDraftFile(board,knownStyles,knownMaterials) {
  const clean=validateDraftBoard({...board,styles:(board.styles||[]).map(s=>s.slug||s.id)},knownStyles,knownMaterials);
  const text=JSON.stringify({format:'wg-moodboard-draft',version:1,exportedAt:new Date().toISOString(),board:{...clean,styles:clean.styles.map(s=>s.slug||s.id)}});
  if(new TextEncoder().encode(text).length>MAX_DRAFT_FILE)throw Error('Arquivo excede o limite de tamanho do Studio.');
  return text;
}
export function decodeDraftFile(text,knownStyles,knownMaterials) {
  if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_DRAFT_FILE)throw Error('Arquivo excede o limite de tamanho do Studio.');
  let payload;try{payload=JSON.parse(text);}catch{throw Error('Arquivo de projeto inválido.');}
  if(payload?.format!=='wg-moodboard-draft'||payload.version!==1)throw Error('Formato ou versão de projeto incompatível.');
  return validateDraftBoard(payload.board,knownStyles,knownMaterials);
}
