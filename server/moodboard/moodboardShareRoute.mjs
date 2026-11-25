import { Buffer } from 'node:buffer';
import { URL } from 'node:url';
import { TextDecoder } from 'node:util';
import process from 'node:process';
import { isIP } from 'node:net';
import { createDistributedMoodboardRateLimit } from './moodboardRateLimit.mjs';
import { createConnectedShareHandler } from './moodboardShareCore.mjs';
const MAX=4096;
const headers={'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",'Vary':'Origin'};
function send(res,status,body,extra={}){res.statusCode=status;for(const [k,v] of Object.entries({...extra,...headers}))res.setHeader(k,v);if(status===429)res.setHeader('Retry-After','60');if(status===405)res.setHeader('Allow','POST');res.end(JSON.stringify(body))}
function error(status){return Object.assign(Error('REQUEST_INVALID'),{status})}
async function readBody(req){
 const declared=req.headers['content-length'];if(declared!==undefined&&(!/^\d+$/.test(String(declared))||Number(declared)>MAX))throw error(413);
 if(req.headers['content-encoding']&&req.headers['content-encoding']!=='identity')throw error(415);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(String(req.headers['content-type']||'')))throw error(415);
 let buf;
 if(req.body!==undefined){if(Buffer.isBuffer(req.body))buf=req.body;else if(typeof req.body==='string')buf=Buffer.from(req.body);else if(req.body&&typeof req.body==='object')buf=Buffer.from(JSON.stringify(req.body));else throw error(400);}
 else {let total=0;const chunks=[];for await(const chunk of req){const b=Buffer.from(chunk);total+=b.length;if(total>MAX)throw error(413);chunks.push(b)}buf=Buffer.concat(chunks);}
 if(buf.length>MAX)throw error(413);
 try{return new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{throw error(400)}
}
export function createMoodboardShareRoute({authClient,serverClient,origin,allowedExternalOrigins,pepper,clientIdentity,limits}){
 const publicOrigin=new URL(origin);if(publicOrigin.protocol!=='https:'||publicOrigin.origin!==origin)throw Error('INVALID_ORIGIN');
 if(typeof clientIdentity!=='function')throw Error('IDENTITY_NOT_CONFIGURED');
 const rateLimit=createDistributedMoodboardRateLimit({serverClient,pepper,limits});
 const core=createConnectedShareHandler({authClient,serverClient,origin,allowedExternalOrigins,rateLimit});
 return async(req,res)=>{
  try{
   if(req.method!=='POST')return send(res,405,{error:'METHOD_NOT_ALLOWED'});
   if(req.headers.origin!==publicOrigin.origin)return send(res,403,{error:'ORIGIN_NOT_ALLOWED'});
   const clientKey=clientIdentity(req);if(typeof clientKey!=='string'||!isIP(clientKey))return send(res,503,{error:'SERVICE_UNAVAILABLE'});
   if(!await rateLimit({action:'preauth',actorId:null,clientKey}))return send(res,429,{error:'RATE_LIMITED'});
   const rawBody=await readBody(req);
   const out=await core({method:req.method,headers:req.headers,rawBody,trustedClientKey:clientKey});
   return send(res,out.status,out.body,out.headers);
  }catch(e){const s=[400,413,415].includes(e?.status)?e.status:503;return send(res,s,{error:s===503?'SERVICE_UNAVAILABLE':s===413?'PAYLOAD_TOO_LARGE':s===415?'UNSUPPORTED_MEDIA_TYPE':'INVALID_BODY'})}
 };
}
export function vercelTrustedClientIdentity(req){if(process.env.VERCEL!=='1')return null;const raw=req.headers['x-vercel-forwarded-for'];return typeof raw==='string'&&isIP(raw)?raw:null;}
