import { Buffer } from 'node:buffer';
import { URL } from 'node:url';
import process from 'node:process';
import {createClient} from '@supabase/supabase-js';
import {createMoodboardShareRoute,vercelTrustedClientIdentity} from './moodboardShareRoute.mjs';
import {createMoodboardAssetRoute} from './moodboardAssetRoute.mjs';
const unavailable=res=>{res.statusCode=503;for(const [k,v] of Object.entries({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'}))res.setHeader(k,v);res.end(JSON.stringify({error:'SERVICE_UNAVAILABLE'}));};
export function resolveMoodboardServerConfig(env){
 if(env.VERCEL!=='1'||env.MOODBOARD_CONNECTED_SERVER_ENABLED!=='true')return null;
 const ref=env.MOODBOARD_CONNECTED_PROJECT_REF||'',url=env.MOODBOARD_CONNECTED_SUPABASE_URL||'',anon=env.MOODBOARD_CONNECTED_SUPABASE_PUBLIC_KEY||'',service=env.MOODBOARD_CONNECTED_SUPABASE_SERVER_KEY||'',pepper=env.MOODBOARD_CONNECTED_RATE_PEPPER||'',origin=env.MOODBOARD_CONNECTED_APP_ORIGIN||'';
 if(!/^[a-z0-9]{20}$/.test(ref)||url!=='https://'+ref+'.supabase.co'||!anon||!service||anon===service||pepper.length<32)return null;
 // Legacy installed SDK requires JWT-style keys. Check role/ref shape to reject accidental cross-project binding; this is not signature verification.
 const claims=key=>{try{const p=key.split('.');return p.length===3?JSON.parse(Buffer.from(p[1],'base64url').toString('utf8')):null}catch{return null}};
 const pub=claims(anon),priv=claims(service);
 if(pub?.role!=='anon'||priv?.role!=='service_role'||pub.ref!==ref||priv.ref!==ref)return null;
 let app;try{app=new URL(origin)}catch{return null}if(app.origin!==origin||app.protocol!=='https:'||app.username||app.password)return null;
 const allowedExternalOrigins=String(env.MOODBOARD_CONNECTED_ASSET_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
 for(const value of allowedExternalOrigins){try{const u=new URL(value);if(u.origin!==value||u.protocol!=='https:'||u.username||u.password)return null}catch{return null}}
 return {url,anon,service,pepper,origin,allowedExternalOrigins};
}
export function configuredMoodboardRoute(kind){
 return async(req,res)=>{
  try{
   const c=resolveMoodboardServerConfig(process.env);if(!c)return unavailable(res);
   let route;
   {
    const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
    const opts={authClient:createClient(c.url,c.anon,options),serverClient:createClient(c.url,c.service,options),origin:c.origin,pepper:c.pepper,allowedExternalOrigins:c.allowedExternalOrigins,clientIdentity:vercelTrustedClientIdentity};
    if(kind==='share')route=createMoodboardShareRoute(opts);
    else if(kind==='assets'){const {default:sharp}=await import('sharp');route=createMoodboardAssetRoute({...opts,sharp});}
    else return unavailable(res);
   }
   return await route(req,res);
  }catch{return unavailable(res)}
 };
}
