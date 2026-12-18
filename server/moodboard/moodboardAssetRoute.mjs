import { Buffer } from 'node:buffer';
import { URL } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { createDistributedMoodboardRateLimit } from './moodboardRateLimit.mjs';
const MAX=4194304;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const formats={'image/png':'png','image/jpeg':'jpeg','image/webp':'webp'};
const failure=(status,code)=>Object.assign(Error(code),{status,code});
const response=(res,status,body)=>{res.statusCode=status;for(const [k,v] of Object.entries({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Vary':'Origin'}))res.setHeader(k,v);if(status===429)res.setHeader('Retry-After','60');if(status===405)res.setHeader('Allow','POST, DELETE');res.end(JSON.stringify(body))};
async function bodyBytes(req){
 const declared=req.headers['content-length'];if(declared!==undefined&&(!/^\d+$/.test(String(declared))||Number(declared)>MAX))throw failure(413,'PAYLOAD_TOO_LARGE');
 if(req.headers['content-encoding']&&req.headers['content-encoding']!=='identity')throw failure(415,'UNSUPPORTED_ENCODING');
 let b;if(req.body!==undefined){if(!Buffer.isBuffer(req.body))throw failure(415,'RAW_BINARY_REQUIRED');b=req.body;}else{let total=0;const chunks=[];for await(const chunk of req){const x=Buffer.from(chunk);total+=x.length;if(total>MAX)throw failure(413,'PAYLOAD_TOO_LARGE');chunks.push(x)}b=Buffer.concat(chunks)}
 if(b.length<12||b.length>MAX)throw failure(413,'INVALID_SIZE');return b;
}
// Reject declared/actual format mismatch before invoking any native decoder.
// This is defense in depth, not a substitute for patched native dependencies.
export function assertMoodboardImageSignature(input,mime){
 if(!Object.hasOwn(formats,mime))throw failure(415,'UNSUPPORTED_IMAGE');
 if(!Buffer.isBuffer(input)||input.length<12||input.length>MAX)throw failure(413,'INVALID_SIZE');
 let valid=false;
 if(mime==='image/png')valid=input.length>=33&&input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&input.readUInt32BE(8)===13&&input.toString('ascii',12,16)==='IHDR';
 else if(mime==='image/jpeg')valid=input[0]===255&&input[1]===216&&input[2]===255&&input[3]!==0&&input[3]!==255;
 else if(mime==='image/webp')valid=input.length>=20&&input.toString('ascii',0,4)==='RIFF'&&input.readUInt32LE(4)===input.length-8&&input.toString('ascii',8,12)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(input.toString('ascii',12,16));
 if(!valid)throw failure(422,'INVALID_IMAGE');
}
export async function normalizeMoodboardImage(sharp,input,mime){
 assertMoodboardImageSignature(input,mime);
 try{
  const image=sharp(input,{failOn:'warning',limitInputPixels:16000000,animated:false});
  const meta=await image.metadata();
  if(meta.format!==formats[mime]||!meta.width||!meta.height||meta.width>4096||meta.height>4096||(meta.pages||1)!==1)throw failure(422,'INVALID_IMAGE');
  const out=await image.rotate().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer();
  if(out.length<12||out.length>MAX)throw failure(422,'INVALID_IMAGE');
  return out;
 }catch{throw failure(422,'INVALID_IMAGE')}
}
export function createMoodboardAssetRoute({authClient,serverClient,sharp,origin,pepper,clientIdentity,limits}){
 if(new URL(origin).origin!==origin||!origin.startsWith('https://')||typeof clientIdentity!=='function'||typeof sharp!=='function')throw Error('ASSET_NOT_CONFIGURED');
 const rate=createDistributedMoodboardRateLimit({serverClient,pepper,limits});
 const rpc=async(name,args)=>{const {data,error}=await serverClient.rpc(name,args);if(error){if(error.message==='ASSET_QUOTA')throw failure(409,'ASSET_QUOTA');throw failure(503,'SERVICE_UNAVAILABLE')}return data};
 return async(req,res)=>{
  try{
   if(!['POST','DELETE'].includes(req.method))return response(res,405,{error:'METHOD_NOT_ALLOWED'});
   if(req.headers.origin!==origin)return response(res,403,{error:'ORIGIN_NOT_ALLOWED'});
   const clientKey=clientIdentity(req);if(typeof clientKey!=='string'||!isIP(clientKey))throw failure(503,'SERVICE_UNAVAILABLE');
   if(!await rate({action:'preauth',actorId:null,clientKey}))throw failure(429,'RATE_LIMITED');
   const m=String(req.headers.authorization||'').match(/^Bearer ([^\s]+)$/);if(!m)throw failure(401,'AUTH_REQUIRED');
   const {data,error}=await authClient.auth.getUser(m[1]);const owner=data?.user?.id;if(error||!uuid.test(owner||'')||data.user.is_anonymous===true)throw failure(401,'AUTH_REQUIRED');
   const query=new URL(req.url||'/',origin).searchParams;const param=key=>{const fromUrl=query.getAll(key),q=req.query?.[key],fromQuery=Array.isArray(q)?q:q===undefined?[]:[q];if(fromUrl.length>1||fromQuery.length>1||new Set([...fromUrl,...fromQuery]).size>1)throw failure(400,'INVALID_QUERY');return fromUrl[0]||fromQuery[0]||null};const project=param('projectId');if(!uuid.test(project||''))throw failure(400,'INVALID_PROJECT');
   const action=req.method==='POST'?'upload':'cleanup';if(!await rate({action,actorId:owner,clientKey}))throw failure(429,'RATE_LIMITED');
   if(action==='upload'){
    const mime=String(req.headers['content-type']||'');if(!formats[mime])throw failure(415,'UNSUPPORTED_IMAGE');
    const input=await bodyBytes(req);const out=await normalizeMoodboardImage(sharp,input,mime),id=randomUUID(),args={p_owner:owner,p_project:project,p_id:id};
    const path=await rpc('wg_moodboard_reserve_asset_v5',{...args,p_bytes:out.length,p_digest:createHash('sha256').update(out).digest('hex')});if(!path)throw failure(404,'NOT_FOUND');
    if(path!==owner+'/'+project+'/'+id+'.webp')throw failure(503,'SERVICE_UNAVAILABLE');
    const stored=await serverClient.storage.from('wg-moodboard-private').upload(path,out,{contentType:'image/webp',upsert:false});
    if(stored.error||stored.data?.path!==path)throw failure(503,'UPLOAD_NOT_CONFIRMED');
    if(await rpc('wg_moodboard_finalize_asset',args)!==true)throw failure(503,'UPLOAD_NOT_CONFIRMED');
    return response(res,201,{id,assetPath:path,bytes:out.length,mime:'image/webp',priceKind:'reference'});
   }
   const id=param('assetId');if(!uuid.test(id||''))throw failure(400,'INVALID_ASSET');
   const args={p_owner:owner,p_project:project,p_id:id};const path=await rpc('wg_moodboard_claim_asset_cleanup',args);if(!path)throw failure(409,'ASSET_NOT_ELIGIBLE');
   if(path!==owner+'/'+project+'/'+id+'.webp')throw failure(503,'SERVICE_UNAVAILABLE');
   const removed=await serverClient.storage.from('wg-moodboard-private').remove([path]);if(removed.error)throw failure(503,'CLEANUP_NOT_CONFIRMED');
   if(await rpc('wg_moodboard_finish_asset_cleanup',args)!==true)throw failure(503,'CLEANUP_NOT_CONFIRMED');
   return response(res,200,{ok:true});
  }catch(e){const s=[400,401,403,404,409,413,415,422,429,503].includes(e?.status)?e.status:503;return response(res,s,{error:e?.status===s?e.code:'SERVICE_UNAVAILABLE'})}
 };
}
