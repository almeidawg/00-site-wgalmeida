import { URL } from 'node:url';
const paths={'/api/moodboard-connected-share':'share','/api/moodboard-connected-assets':'assets'};
const kinds={'moodboard-connected-share':'share','moodboard-connected-assets':'assets'};
export function classifyMoodboardRequest(req){
 let url;try{url=new URL(req.url||'/','https://routing.invalid')}catch{return null}
 const explicit=paths[url.pathname],fromUrl=url.searchParams.getAll('kind'),fromQuery=req.query?.kind;
 const queryValues=Array.isArray(fromQuery)?fromQuery:fromQuery===undefined?[]:[fromQuery];
 const candidates=[...fromUrl,...queryValues];
 const related=Boolean(explicit)||candidates.some(v=>typeof v==='string'&&v.startsWith('moodboard-connected-'));
 if(!related)return null;
 if(fromUrl.length>1||queryValues.length>1||candidates.some(v=>!Object.hasOwn(kinds,v))||new Set(candidates).size>1)return 'invalid';
 const named=candidates.length?kinds[candidates[0]]:null;
 if(explicit&&named&&explicit!==named)return 'invalid';
 if(!explicit&&url.pathname!=='/api/client-error'&&url.pathname!=='/')return 'invalid';
 return explicit||named||'invalid';
}
const safeError=(res,status)=>{res.statusCode=status;for(const [k,v] of Object.entries({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'}))res.setHeader(k,v);res.end(JSON.stringify({error:status===400?'INVALID_ROUTE':'SERVICE_UNAVAILABLE'}));};
export function createMoodboardDispatcher(routes){
 return async(req,res)=>{
  const kind=classifyMoodboardRequest(req);if(!kind)return false;
  if(kind==='invalid'){safeError(res,400);return true}
  try{if(typeof routes[kind]!=='function')throw Error('NO_ROUTE');await routes[kind](req,res)}catch{safeError(res,503)}
  return true;
 };
}
export const dispatchMoodboardRequest=createMoodboardDispatcher({
 share:async(req,res)=>{const {configuredMoodboardRoute}=await import('./runtime.mjs');return configuredMoodboardRoute('share')(req,res)},
 assets:async(req,res)=>{const {configuredMoodboardRoute}=await import('./runtime.mjs');return configuredMoodboardRoute('assets')(req,res)}
});
