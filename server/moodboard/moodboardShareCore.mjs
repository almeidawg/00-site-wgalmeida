import { Buffer } from 'node:buffer';
import { URL } from 'node:url';
// Server-only candidate, dependency-injected clients and rate limiter.
// No direct provider secrets in this module or client-facing response.
import {randomBytes,createHash} from 'node:crypto';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=v=>createHash('sha256').update(v).digest('hex');
const response=(status,payload)=>({status,headers:{'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'},body:payload});
export function createConnectedShareHandler({authClient,serverClient,origin,allowedExternalOrigins=[],rateLimit,now=()=>Date.now()}){
 const publicOrigin=new URL(origin);if(publicOrigin.protocol!=='https:'||publicOrigin.username||publicOrigin.password||publicOrigin.pathname!=='/'||publicOrigin.search||publicOrigin.hash)throw Error('INVALID_ORIGIN');
 const externalOrigins=new Set(allowedExternalOrigins);
 const getProject=async(id,owner)=>{const q=serverClient.from('wg_moodboard_projects').select('id,owner_id,revision').eq('id',id);if(owner)q.eq('owner_id',owner);const {data,error}=await q.maybeSingle();if(error)throw Error('DB_ERROR');return data};
 const redeem=async(digest)=>{const {data,error}=await serverClient.rpc('wg_moodboard_redeem',{p_hash:digest});if(error)throw Error('DB_ERROR');return data?.[0]};
 const checkOwner=async(req)=>{const m=String(req.headers?.authorization||'').match(/^Bearer ([^\s]+)$/);if(!m)return null;const {data,error}=await authClient.auth.getUser(m[1]);if(error||!uuid.test(data?.user?.id||'')||data.user.is_anonymous===true)return null;return data.user.id};
 return async req=>{
  if(req.method!=='POST')return response(405,{error:'METHOD_NOT_ALLOWED'});
  if(req.headers?.origin!==publicOrigin.origin)return response(403,{error:'ORIGIN_NOT_ALLOWED'});
  if(typeof req.rawBody!=='string'||Buffer.byteLength(req.rawBody)>4096)return response(413,{error:'INVALID_BODY'});
  let body;try{body=JSON.parse(req.rawBody)}catch{return response(400,{error:'INVALID_JSON'})}
  if(!body||typeof body!=='object'||Array.isArray(body)||!['issue','redeem','revoke'].includes(body.action))return response(400,{error:'INVALID_ACTION'});
  try{
   const actor=body.action==='redeem'?null:await checkOwner(req);
   if(body.action!=='redeem'&&!actor)return response(401,{error:'AUTH_REQUIRED'});
   if(typeof rateLimit!=='function'||!req.trustedClientKey||!await rateLimit({action:body.action,actorId:actor,clientKey:req.trustedClientKey}))return response(429,{error:'RATE_LIMITED'});
   if(body.action==='issue'||body.action==='revoke'){
    if(!uuid.test(body.projectId||''))return response(400,{error:'INVALID_PROJECT_ID'});
    const p=await getProject(body.projectId,actor);if(!p||p.owner_id!==actor)return response(404,{error:'NOT_FOUND'});
    if(body.action==='revoke'){
     const {error}=await serverClient.from('wg_moodboard_share_grants').update({revoked_at:new Date(now()).toISOString()}).eq('project_id',p.id).is('revoked_at',null);if(error)throw Error('DB_ERROR');
     return response(200,{ok:true});
    }
    const ttl=body.ttlSeconds??3600;if(!Number.isInteger(ttl)||ttl<60||ttl>604740)return response(400,{error:'INVALID_TTL'});
    const opaque=randomBytes(32).toString('base64url'),digest=hash(opaque),expiresAt=new Date(now()+ttl*1000).toISOString();
    const {error}=await serverClient.from('wg_moodboard_share_grants').insert({project_id:p.id,token_hash:digest,project_revision:p.revision,expires_at:expiresAt});if(error)throw Error('DB_ERROR');
    if(!await redeem(digest))return response(409,{error:'PROJECT_CHANGED'});
    const url=new URL('/moodboard/share',publicOrigin);url.hash='grant='+opaque;
    return response(200,{url:url.href,expiresAt});
   }
   if(typeof body.grant!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(body.grant))return response(404,{error:'NOT_FOUND'});
   const row=await redeem(hash(body.grant));if(!row)return response(404,{error:'NOT_FOUND'});
   const p=await getProject(row.project_id);if(!p||p.revision!==row.revision)return response(404,{error:'NOT_FOUND'});
   const ttl=Math.min(60,Math.floor((Date.parse(row.expires_at)-now())/1000));if(ttl<1)return response(404,{error:'NOT_FOUND'});
   const content=row.content,limit=(v,n)=>Array.isArray(v)&&v.length<=n;
   if(!limit(content?.images,12)||!limit(content.colors,10)||!limit(content.styles,3)||!limit(content.materials,30)||content.colors.some(c=>typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)))return response(422,{error:'INVALID_CONTENT'});
   const images=[];for(const item of content.images){
    if(!item||typeof item!=='object')return response(422,{error:'INVALID_CONTENT'});
    let url;
    if(typeof item.assetPath==='string'){
     const prefix=p.owner_id+'/'+row.project_id+'/';if(!item.assetPath.startsWith(prefix)||!/^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i.test(item.assetPath.slice(prefix.length)))return response(422,{error:'INVALID_ASSET'});
     const {data,error}=await serverClient.storage.from('wg-moodboard-private').createSignedUrl(item.assetPath,ttl);if(error||!data?.signedUrl)throw Error('ASSET_ERROR');url=data.signedUrl;
     const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)throw Error('INVALID_SIGNED_URL');
    }else{try{const u=new URL(item.url);if(u.protocol!=='https:'||u.username||u.password||!externalOrigins.has(u.origin))return response(422,{error:'INVALID_EXTERNAL_ASSET'});url=u.href}catch{return response(422,{error:'INVALID_EXTERNAL_ASSET'})}}
    const safe={id:String(item.id||'').slice(0,100),name:String(item.name||'').slice(0,160),url,priceKind:'reference'};if(typeof item.price==='string')safe.price=item.price.slice(0,80);if(typeof item.quantity==='number'&&Number.isFinite(item.quantity)&&item.quantity>0&&item.quantity<=100000)safe.quantity=item.quantity;images.push(safe);
   }
   if(!await redeem(hash(body.grant)))return response(404,{error:'NOT_FOUND'});
   const styles=content.styles.map(v=>({slug:String(v?.slug||v||'').slice(0,80),title:String(v?.title||'').slice(0,160)}));
   const materials=content.materials.filter(v=>typeof v==='string').map(v=>v.slice(0,200));
   return response(200,{projectName:row.name,revision:row.revision,colors:content.colors,styles,materials,images});
  }catch{return response(503,{error:'SERVICE_UNAVAILABLE'})}
 };
}
