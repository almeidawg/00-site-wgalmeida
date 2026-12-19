// Explicit transport for the independently attested WGEasy Connect API.
// The Studio remains a local draft unless a caller supplies an admitted API origin and session.
// Do not fall back to public commerce, direct tables, localStorage, internal keys or URL credentials.
const ROOT = '/api/moodboard-connect/v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_JSON = 120000;
const MAX_PHOTO = 8388608;

export class MoodboardConnectApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'MoodboardConnectApiError';
    this.status = status;
  }
}
const fail = (status, message) => { throw new MoodboardConnectApiError(status, message); };
const messages = {
  400: 'Solicitação inválida.', 401: 'Entre novamente para colaborar.',
  403: 'Você não possui acesso a este recurso.', 404: 'Recurso indisponível.',
  405: 'Operação indisponível.', 409: 'Conflito de versão. Preserve o rascunho.',
  413: 'O conteúdo excede o limite.', 415: 'Formato não aceito.',
  502: 'Resposta não confirmada. Preserve o rascunho.',
  503: 'Colaboração indisponível. Preserve o rascunho.',
};
const uuid = value => {
  if (typeof value !== 'string' || !UUID.test(value)) fail(400, messages[400]);
  return value.toLowerCase();
};
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
const roles=['owner','editor','reviewer','family'];
const statuses=['draft','internal_review','presented','changes_requested','approved','archived'];
const presented=['presented','changes_requested','approved'];
const invalidRead=()=>fail(502,messages[502]);
function checkedVersion(v,role){
  const privileged=role==='owner'||role==='editor';
  if(!plain(v)||typeof v.versionId!=='string'||!UUID.test(v.versionId)||!Number.isSafeInteger(v.number)||v.number<1||
    !statuses.includes(v.status)||!(v.revision===null||Number.isSafeInteger(v.revision)&&v.revision>0)||typeof v.editable!=='boolean'||
    (!privileged&&!presented.includes(v.status))||(v.editable&&(!privileged||v.status!=='draft'||v.revision===null))) invalidRead();
  return {versionId:v.versionId,number:v.number,status:v.status,revision:v.revision,editable:v.editable};
}
function checkedRead(result,board,version=null){
  if(!plain(result)||result.boardId!==board||!roles.includes(result.role))invalidRead();
  const role=result.role,privileged=role==='owner'||role==='editor';
  if(version===null){
    if(!Array.isArray(result.versions)||result.versions.length>100)invalidRead();
    const versions=result.versions.map(v=>checkedVersion(v,role));
    if(new Set(versions.map(v=>v.versionId)).size!==versions.length||versions.some((v,i)=>i>0&&v.number>=versions[i-1].number))invalidRead();
    return {boardId:board,role,versions};
  }
  const descriptor=checkedVersion(result.version,role);
  const projection=privileged?'private_palette_notes':'presented_palette';
  if(descriptor.versionId!==version||result.projection!==projection||result.completeCanvas!==false||
    !Array.isArray(result.colors)||result.colors.length>10||result.colors.some(c=>typeof c!=='string'||!/^#[0-9A-F]{6}$/.test(c))||
    !Array.isArray(result.elements)||result.elements.length>100)invalidRead();
  const elements=result.elements.map(e=>{
    if(!plain(e)||typeof e.id!=='string'||!UUID.test(e.id))invalidRead();
    if(e.type==='color'&&typeof e.hex==='string'&&/^#[0-9A-F]{6}$/.test(e.hex)){
      if(privileged&&typeof e.shareWithFamily!=='boolean')invalidRead();
      return {id:e.id,type:'color',hex:e.hex,...(privileged?{shareWithFamily:e.shareWithFamily}:{})};
    }
    if(e.type==='image'&&typeof e.photoId==='string'&&UUID.test(e.photoId))return {id:e.id,type:'image',photoId:e.photoId};
    if(privileged&&e.type==='note'&&typeof e.text==='string'&&e.text.length>=1&&e.text.length<=2000)
      return {id:e.id,type:'note',text:e.text};
    return invalidRead();
  });
  if(new Set(elements.map(e=>e.id)).size!==elements.length)invalidRead();
  let studioCanvas;
  if(result.studioCanvas!==undefined){
    const c=result.studioCanvas,list=(v,max,pattern)=>Array.isArray(v)&&v.length<=max&&new Set(v).size===v.length&&v.every(x=>typeof x==='string'&&pattern.test(x));
    if(!plain(c)||c.schema!==1||!list(c.colors,10,/^#[0-9A-F]{6}$/)||!list(c.styleIds,3,/^[a-z0-9-]{1,60}$/)||!list(c.materialIds,14,/^[a-z0-9-]{1,60}$/)||
      JSON.stringify(c.colors)!==JSON.stringify(result.colors)||(privileged&&(typeof c.projectName!=='string'||!c.projectName.trim()||c.projectName.length>120)))invalidRead();
    studioCanvas={schema:1,colors:c.colors,styleIds:c.styleIds,materialIds:c.materialIds,...(privileged?{projectName:c.projectName}:{})};
  }
  if(result.studioEditable!==undefined&&(result.studioEditable!==true||!privileged||!descriptor.editable))invalidRead();
  return {boardId:board,role,version:descriptor,projection,completeCanvas:false,colors:result.colors,elements,...(studioCanvas?{studioCanvas}:{}),...(result.studioEditable===true?{studioEditable:true}:{})};
}
const safeOrigin = value => {
  let url;
  try { url = new URL(value); } catch { fail(503, messages[503]); }
  if (url.origin !== value || url.username || url.password ||
      !(url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname))))
    fail(503, messages[503]);
  return url.origin;
};
async function readBounded(response, limit) {
  const length = response.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > limit)) fail(502, messages[502]);
  if (!response.body || typeof response.body.getReader !== 'function') fail(502, messages[502]);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > limit) { await reader.cancel(); fail(502, messages[502]); }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result;
}
export function createMoodboardConnectApi({ apiOrigin, getAccessToken, fetchImpl = globalThis.fetch } = {}) {
  const origin = safeOrigin(apiOrigin);
  if (typeof getAccessToken !== 'function' || typeof fetchImpl !== 'function') fail(503, messages[503]);
  async function request(path, method, data, signal, binaryMime = null) {
    let session;
    try { session = await getAccessToken(); } catch { fail(401, messages[401]); }
    if (typeof session !== 'string' || !/^[A-Za-z0-9_.~-]{20,8192}$/.test(session)) fail(401, messages[401]);
    let body;
    if (method === 'POST' && binaryMime) {
      if (!['image/png','image/jpeg'].includes(binaryMime) || !(data instanceof Uint8Array) || !data.byteLength) fail(400, messages[400]);
      if (data.byteLength > MAX_PHOTO) fail(413,messages[413]);
      body = data;
    } else if (method === 'POST') {
      try { body = JSON.stringify(data); } catch { fail(400, messages[400]); }
      if (typeof body !== 'string') fail(400, messages[400]);
      if (new TextEncoder().encode(body).byteLength > MAX_JSON) fail(413, messages[413]);
    }
    let response;
    try {
      response = await fetchImpl(origin + ROOT + path, {
        method, signal, body, credentials: 'omit', cache: 'no-store', redirect: 'error',
        headers: { Authorization: 'Bearer ' + session, ...(method === 'POST' ? {'Content-Type':binaryMime || 'application/json'} : {}) },
      });
    } catch { fail(503, messages[503]); }
    if (!response.ok) fail(messages[response.status] ? response.status : 503, messages[response.status] || messages[503]);
    if (response.status !== 200 || !/\bno-store\b/i.test(response.headers.get('cache-control') || '')) fail(502, messages[502]);
    return response;
  }
  async function json(response) {
    if ((response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== 'application/json') fail(502, messages[502]);
    try { return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(response,MAX_JSON))); }
    catch { fail(502,messages[502]); }
  }
  async function send(path, command, signal) {
    if (!plain(command)) fail(400, messages[400]);
    const boardId = uuid(command.boardId), requestId = uuid(command.requestId);
    if (typeof command.action !== 'string') fail(400,messages[400]);
    // Do not generate a new requestId on failure: caller retries the same immutable command.
    const result = await json(await request(path,'POST',{...command,boardId,requestId},signal));
    if (!plain(result) || result.boardId !== boardId || result.requestId !== requestId ||
        result.action !== command.action || typeof result.entityId !== 'string' || !UUID.test(result.entityId))
      fail(502,messages[502]);
    if (command.action === 'save' && (result.entityId !== uuid(command.versionId) || result.revision !== command.expectedRevision + 1))
      fail(502,messages[502]);
    if (['put_element','remove_element'].includes(command.action) &&
        (result.entityId !== uuid(command.elementId) || result.revision !== command.expectedRevision + 1)) fail(502,messages[502]);
    if (command.action === 'publish' && result.entityId !== uuid(command.versionId)) fail(502,messages[502]);
    if (command.action === 'new_draft' && result.revision !== 1) fail(502,messages[502]);
    return { boardId, requestId, action:result.action, entityId:result.entityId,
      ...(Number.isSafeInteger(result.revision)?{revision:result.revision}:{}) };
  }
  return Object.freeze({
    command: (data,signal) => send('/commands',data,signal),
    lifecycle: (data,signal) => send('/lifecycle',data,signal),
    element: (data,signal) => send('/elements',data,signal),
    async history(boardId,signal) {
      const board=uuid(boardId);
      return checkedRead(await json(await request('/boards/'+board,'GET',undefined,signal)),board);
    },
    async version(boardId,versionId,signal) {
      const board=uuid(boardId),version=uuid(versionId);
      return checkedRead(await json(await request('/boards/'+board+'/versions/'+version,'GET',undefined,signal)),board,version);
    },
    async feedback(boardId,versionId,signal) {
      const board=uuid(boardId),version=uuid(versionId);
      const r=await json(await request('/boards/'+board+'/versions/'+version+'/feedback','GET',undefined,signal));
      if(!plain(r)||r.boardId!==board||r.versionId!==version||!roles.includes(r.role))invalidRead();
      const privileged=r.role==='owner'||r.role==='editor';
      const list=name=>{
        if(!Array.isArray(r[name])||r[name].length>100)invalidRead();
        return r[name].map(e=>{
          if(!plain(e)||typeof e.id!=='string'||!UUID.test(e.id)||typeof e.mine!=='boolean'||(!privileged&&!e.mine))invalidRead();
          const base={id:e.id,mine:e.mine};
          if(name==='comments'&&(e.elementId===null||typeof e.elementId==='string'&&UUID.test(e.elementId))&&typeof e.body==='string'&&e.body.length>=1&&e.body.length<=2000)return {...base,elementId:e.elementId,body:e.body};
          if(name==='reactions'&&typeof e.elementId==='string'&&UUID.test(e.elementId)&&['love','like','question','alternative'].includes(e.reaction))return {...base,elementId:e.elementId,reaction:e.reaction};
          if(name==='decisions'&&(privileged||r.role==='reviewer')&&['approved','rejected','changes_requested'].includes(e.decision)&&(e.comment===null||typeof e.comment==='string'&&e.comment.length<=2000))return {...base,decision:e.decision,comment:e.comment};
          return invalidRead();
        });
      };
      return {boardId:board,versionId:version,role:r.role,comments:list('comments'),reactions:list('reactions'),decisions:list('decisions')};
    },
    async inventory(boardId,versionId,signal) {
      const board = uuid(boardId), version = uuid(versionId);
      const result = await json(await request('/boards/'+board+'/versions/'+version+'/inventory','GET',undefined,signal));
      if (!plain(result) || result.boardId !== board || result.versionId !== version ||
          !['draft','internal_review','presented','changes_requested','approved','archived'].includes(result.status) ||
          !Number.isSafeInteger(result.revision) || result.revision < 1 || !Array.isArray(result.items) || result.items.length > 100)
        fail(502,messages[502]);
      const fields = ['nome','quantidade','categoria','ambiente','origem','modelo','cor','observacoes','largura','comprimento','altura','peso','measurementSource','measurementStatus'];
      const items = result.items.map(item => {
        if (!plain(item) || typeof item.elementId !== 'string' || !UUID.test(item.elementId) ||
            typeof item.photoId !== 'string' || !UUID.test(item.photoId) || !plain(item.inventory) ||
            item.inventory.measurementSource !== 'manual' || item.inventory.measurementStatus !== 'informada_nao_verificada' ||
            !Number.isSafeInteger(item.inventory.quantidade) || item.inventory.quantidade < 1 || item.inventory.quantidade > 999 ||
            fields.filter(k=>k!=='quantidade').some(k=>typeof item.inventory[k]!=='string')) fail(502,messages[502]);
        return {elementId:item.elementId,photoId:item.photoId,inventory:Object.fromEntries(fields.map(k=>[k,item.inventory[k]]))};
      });
      return {boardId:board,versionId:version,status:result.status,revision:result.revision,items};
    },
    // The caller owns the photoId; retries must reuse the same id and bytes.
    // No signed URL, direct bucket path, or pending receipt is treated as ready.
    async uploadPhoto(boardId,versionId,photoId,file,signal) {
      const board=uuid(boardId), version=uuid(versionId), photo=uuid(photoId);
      const mime=file?.type;
      if (!['image/png','image/jpeg'].includes(mime) || typeof file?.arrayBuffer !== 'function' ||
          !Number.isSafeInteger(file.size) || file.size<1) fail(400,messages[400]);
      if (file.size>MAX_PHOTO) fail(413,messages[413]);
      let bytes, digest;
      try { bytes=new Uint8Array(await file.arrayBuffer()); }
      catch { fail(400,messages[400]); }
      if(bytes.byteLength!==file.size) fail(400,messages[400]);
      const valid=mime==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v):
        bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
      if(!valid) fail(400,messages[400]);
      try { digest=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join(''); }
      catch { fail(503,messages[503]); }
      const result=await json(await request('/boards/'+board+'/versions/'+version+'/photos/'+photo,'POST',bytes,signal,mime));
      if(!plain(result)||result.photoId!==photo||result.state!=='ready'||result.sha256!==digest) fail(502,messages[502]);
      return {photoId:photo,state:'ready',sha256:digest};
    },
    async photo(photoId,signal) {
      const response = await request('/photos/'+uuid(photoId),'GET',undefined,signal);
      const mime = response.headers.get('content-type');
      if (!['image/png','image/jpeg'].includes(mime)) fail(502,messages[502]);
      const bytes = await readBounded(response,MAX_PHOTO);
      const valid = mime === 'image/png' ? [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)
        : bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
      if (!valid) fail(502,messages[502]);
      return new Blob([bytes],{type:mime});
    },
  });
}
