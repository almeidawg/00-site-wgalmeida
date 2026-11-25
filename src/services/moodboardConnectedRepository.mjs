// Candidate, not yet wired into V7. Only the publishable/anon client is accepted.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bucket='wg-moodboard-private';
const fail=code=>Object.assign(new Error(code),{code});
const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const name=v=>{const n=typeof v==='string'?v.trim():'';if(!n||n.length>120)throw fail('INVALID_NAME');return n};
const list=(v,max)=>{if(!Array.isArray(v)||v.length>max)throw fail('INVALID_CONTENT');return v};
export function createMoodboardRepository({client,allowedExternalOrigins=[],uploadAsset,deleteAsset,newId=()=>globalThis.crypto.randomUUID()}){
 const origins=new Set(allowedExternalOrigins);
 const external=v=>{let u;try{u=new globalThis.URL(v)}catch{throw fail('INVALID_EXTERNAL_URL')}if(u.protocol!=='https:'||u.username||u.password||!origins.has(u.origin))throw fail('EXTERNAL_ORIGIN_NOT_ALLOWED');return u.href};
 const identity=async()=>{const {data,error}=await client.auth.getUser();if(error||!uuid.test(data?.user?.id||'')||data.user.is_anonymous===true)throw fail('AUTH_REQUIRED');return data.user.id};
 const validId=id=>{if(!uuid.test(id||''))throw fail('INVALID_PROJECT_ID');return id};
 const pathValid=(p,owner,id)=>typeof p==='string'&&p.startsWith(owner+'/'+id+'/')&&/^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i.test(p.slice((owner+'/'+id+'/').length));
 function normalize(content,owner,id){
  const colors=list(content?.colors,10).map(v=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw fail('INVALID_COLOR');return v});
  const styles=list(content?.styles,3).map(v=>{const slug=str(typeof v==='string'?v:v?.slug||v?.id,80);if(!slug||!/^[-a-zA-Z0-9_]+$/.test(slug))throw fail('INVALID_STYLE');return {slug,title:str(v?.title||v?.name,160)}});
  const materials=list(content?.materials,30).map(v=>{if(typeof v!=='string'||v.length>200)throw fail('INVALID_MATERIAL');return v});
  const images=list(content?.images,12).map(v=>{
   if(!v||typeof v!=='object')throw fail('INVALID_ASSET');
   const item={id:str(v.id,100),name:str(v.name||v.title,160),source:str(v.source,80),category:str(v.category,80),priceKind:'reference'};
   if(!item.id)throw fail('INVALID_ASSET_ID');
   if(v.price!==undefined&&v.price!==null&&v.price!==''){if(!['number','string'].includes(typeof v.price))throw fail('INVALID_PRICE');item.price=str(String(v.price),80)}
   if(v.quantity!==undefined&&v.quantity!==null&&v.quantity!==''){const q=Number(v.quantity);if(!Number.isFinite(q)||q<=0||q>100000)throw fail('INVALID_QUANTITY');item.quantity=q}
   if(v.assetPath!==undefined){if(!pathValid(v.assetPath,owner,id))throw fail('INVALID_ASSET_PATH');item.assetPath=v.assetPath}
   else item.url=external(v.url||v.thumb);
   return item;
  });
  if(new Set(images.map(v=>v.id)).size!==images.length)throw fail('DUPLICATE_ASSET');
  const result={colors,styles,materials,images};
  if(new globalThis.TextEncoder().encode(JSON.stringify(result)).length>120000)throw fail('CONTENT_TOO_LARGE');
  return result;
 }
 const empty={colors:[],styles:[],materials:[],images:[]};
 const cols='id,owner_id,name,content,revision,created_at,updated_at';
 const one=async(q,notFound='NOT_FOUND')=>{const {data,error}=await q;if(error)throw fail('DATABASE_ERROR');if(!Array.isArray(data)||data.length!==1)throw fail(notFound);return data[0]};
 async function create(projectName){const owner=await identity(),id=validId(newId());return one(client.from('wg_moodboard_projects').insert({id,owner_id:owner,name:name(projectName),content:empty}).select(cols),'CREATE_NOT_CONFIRMED')}
 async function listProjects(){const owner=await identity();const {data,error}=await client.from('wg_moodboard_projects').select('id,name,revision,updated_at').eq('owner_id',owner).order('updated_at',{ascending:false});if(error)throw fail('DATABASE_ERROR');return data||[]}
 async function get(id){const owner=await identity();validId(id);return one(client.from('wg_moodboard_projects').select(cols).eq('id',id).eq('owner_id',owner))}
 async function load(id){const row=await get(id);const content=normalize(row.content,row.owner_id,id);for(const item of content.images){if(item.assetPath){const {data,error}=await client.storage.from(bucket).createSignedUrl(item.assetPath,60);if(error||!data?.signedUrl)throw fail('ASSET_READ_FAILED');item.url=data.signedUrl;}}return {...row,content}}
 async function save({id,expectedRevision,projectName,content}){const owner=await identity();validId(id);if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw fail('INVALID_REVISION');const clean=normalize(content,owner,id);return one(client.rpc('wg_moodboard_save',{p_id:id,p_expected_revision:expectedRevision,p_name:name(projectName),p_content:clean}),'REVISION_CONFLICT_OR_NOT_FOUND')}
 async function upload(id,file){const row=await get(id);if(!file||!Number.isInteger(file.size)||file.size<12||file.size>4194304||!file.arrayBuffer)throw fail('INVALID_FILE_SIZE');if(typeof uploadAsset!=='function')throw fail('UPLOAD_NOT_CONFIGURED');const asset=await uploadAsset(id,file);if(!uuid.test(asset?.id||'')||asset.assetPath!==row.owner_id+'/'+id+'/'+asset.id+'.webp'||asset.mime!=='image/webp'||!Number.isSafeInteger(asset.bytes)||asset.bytes<12||asset.bytes>4194304)throw fail('UPLOAD_NOT_CONFIRMED');return {id:asset.id,name:str(file.name,160)||'Referência',assetPath:asset.assetPath,priceKind:'reference'};}
 async function deleteEmpty(id,expectedRevision){await identity();validId(id);if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw fail('INVALID_REVISION');return one(client.rpc('wg_moodboard_delete_empty',{p_id:id,p_expected_revision:expectedRevision}),'REVISION_CONFLICT_OR_NOT_FOUND')}
 async function listAssets(id){
  const row=await get(id),owner=row.owner_id;
  const {data,error}=await client.from('wg_moodboard_assets').select('path,status').eq('owner_id',owner).eq('project_id',id).eq('status','ready').order('path').limit(25);
  if(error||!Array.isArray(data)||data.length>24)throw fail('ASSET_LIBRARY_FAILED');
  const refs=new Set(normalize(row.content,owner,id).images.map(x=>x.assetPath).filter(Boolean));
  const assets=data.map(a=>{const p=a.path,assetId=typeof p==='string'?p.split('/').at(-1)?.replace(/\.webp$/,''):null;if(a.status!=='ready'||!uuid.test(assetId||'')||p!==owner+'/'+id+'/'+assetId+'.webp')throw fail('INVALID_ASSET_PATH');return {id:assetId,assetPath:p,name:'Imagem do projeto',source:'Biblioteca privada',priceKind:'reference',referenced:refs.has(p)}});
  const preview=await Promise.allSettled(assets.map(async a=>{const {data,error}=await client.storage.from(bucket).createSignedUrl(a.assetPath,60);if(error||!data?.signedUrl)throw fail('ASSET_READ_FAILED');return data.signedUrl}));
  return assets.map((a,i)=>({...a,url:preview[i].status==='fulfilled'?preview[i].value:null}));
 }
 async function removeLibraryAsset(id,assetId){
  const row=await get(id);if(!uuid.test(assetId||''))throw fail('INVALID_ASSET_ID');
  const p=row.owner_id+'/'+id+'/'+assetId+'.webp';
  if(normalize(row.content,row.owner_id,id).images.some(x=>x.assetPath===p))throw fail('ASSET_REFERENCED');
  if(typeof deleteAsset!=='function')throw fail('DELETE_NOT_CONFIGURED');
  const result=await deleteAsset(id,assetId);if(result?.ok!==true)throw fail('CLEANUP_NOT_CONFIRMED');
  return true;
 }
 return {create,listProjects,load,save,upload,deleteEmpty,listAssets,removeLibraryAsset};
}
