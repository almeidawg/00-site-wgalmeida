// ICCRI public estimate: read-only, versioned projection; no internal-table fallback.
import { CANONICAL_SUPABASE_ORIGIN } from './_supabaseCanonical.js';
const standards=new Set(['basico','essencial','equilibrado','superior']);
const states=new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));
const dateRE=/^\d{4}-\d{2}-\d{2}$/;
const disclaimer='Estimativa de referência, sujeita a vistoria, escopo, projeto, materiais, impostos e condições locais.';
const json=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');if(status===405)res.setHeader('Allow','GET');res.end(JSON.stringify(body))};
function validDate(s){if(typeof s!=='string'||!dateRE.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
function text(v){return typeof v==='string'&&v.trim().length>0&&v.length<=120}
function positiveDecimal(v){return (typeof v==='number'||(typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v)))&&Number.isFinite(Number(v))&&Number(v)>0}
export function calculatePublicEstimate({area,standard,priceRange,regionalFactor=1}){
 const rawValues=['range_m2_min','range_m2_med','range_m2_max'].map(k=>priceRange?.[k]);const values=rawValues.map(Number);const a=Number(area),f=Number(regionalFactor);
 if(!positiveDecimal(area)||a<1||a>100000)throw Error('AREA_INVALIDA');
 if(!standards.has(standard)||rawValues.some(v=>!positiveDecimal(v))||values[0]>values[1]||values[1]>values[2])throw Error('FAIXA_INVALIDA');
 if(!positiveDecimal(regionalFactor))throw Error('FATOR_REGIONAL_INVALIDO');
 const amounts=values.map(v=>Math.round(v*f));const totals=amounts.map(v=>Math.round(v*a));
 if([...amounts,...totals].some(v=>!Number.isSafeInteger(v)||v<=0))throw Error('FAIXA_INVALIDA');
 return{perSquareMeter:{minimum:amounts[0],likely:amounts[1],maximum:amounts[2]},total:{minimum:totals[0],likely:totals[1],maximum:totals[2]}};
}
export function createProjectionReader({expectedOrigin,baseUrl,publicKey,fetchImpl=globalThis.fetch}){
 let origin;try{const u=new URL(baseUrl);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error();origin=u.origin}catch{throw Error('BINDING_INVALIDO')}
 if(origin!==expectedOrigin||typeof publicKey!=='string'||!publicKey||typeof fetchImpl!=='function')throw Error('BINDING_INVALIDO');
 // Deliberately reject secret keys and JWTs in this proposed contract.
 // A publishable key is required; never fall back to a service role or legacy anon JWT.
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publicKey))throw Error('CHAVE_PUBLICA_INVALIDA');
 return async({standard,uf})=>{
  if(!standards.has(standard)||!states.has(uf))throw Error('PARAMETROS_INVALIDOS');
  const url=new URL('/rest/v1/iccri_public_estimate_projection',origin);
  url.search=new URLSearchParams({select:'standard,standard_label,uf,region_label,range_m2_min,range_m2_med,range_m2_max,regional_factor,reference_date,valid_until',standard:'eq.'+standard,uf:'eq.'+uf,limit:'2'}).toString();
  const response=await fetchImpl(url,{method:'GET',headers:{apikey:publicKey,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error('FONTE_INDISPONIVEL');
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.length!==1)throw Error('PROJECAO_INDISPONIVEL');
  return rows[0];
 };
}
export function createHandler({readProjection,today=()=>new Date().toISOString().slice(0,10)}){
 return async(req,res)=>{
  if(req.method!=='GET')return json(res,405,{ok:false,error:'METODO_NAO_PERMITIDO'});
  const q=req.query??{},raw=q.area,standard=typeof q.standard==='string'?q.standard.toLowerCase():'',uf=q.uf===undefined?'SP':typeof q.uf==='string'?q.uf.toUpperCase():'';
  const area=typeof raw==='string'&&/^\d+(?:\.\d+)?$/.test(raw)?Number(raw):typeof raw==='number'?raw:NaN;
  if(!Number.isFinite(area)||area<1||area>100000||!standards.has(standard)||!states.has(uf))return json(res,400,{ok:false,error:'PARAMETROS_INVALIDOS'});
  try{
   const row=await readProjection({standard,uf}),now=today();
   if(!row||row.standard!==standard||row.uf!==uf||!text(row.standard_label)||!text(row.region_label)||!validDate(row.reference_date)||!validDate(row.valid_until)||!validDate(now)||row.reference_date>now||row.valid_until<now||row.valid_until<row.reference_date)throw Error('PROJECAO_INVALIDA');
   if(row.regional_factor===undefined||row.regional_factor===null||typeof row.regional_factor==='boolean'||String(row.regional_factor).trim()==='')throw Error('PROJECAO_INVALIDA');
   const result=calculatePublicEstimate({area,standard,priceRange:row,regionalFactor:row.regional_factor});
   return json(res,200,{ok:true,area,standard:{id:standard,label:row.standard_label},region:{uf,label:row.region_label},...result,referenceDate:row.reference_date,source:'ICCRI e WG Easy, base pública versionada',engineVersion:'wgeasy-public-estimate-v1',disclaimer});
  }catch{return json(res,503,{ok:false,error:'ESTIMATIVA_INDISPONIVEL'})}
 };
}

// Only server-side dedicated variables. Missing or mismatched configuration fails closed.
// The deployed route never accepts a caller-supplied origin or legacy/service-role key.
export function createConfiguredEstimateHandler({env=process.env,fetchImpl=globalThis.fetch,today}={}){
 return createHandler({today,readProjection:async(params)=>{
  const read=createProjectionReader({expectedOrigin:CANONICAL_SUPABASE_ORIGIN,baseUrl:env.ICCRI_ESTIMATE_SUPABASE_URL,publicKey:env.ICCRI_ESTIMATE_SUPABASE_PUBLISHABLE_KEY,fetchImpl});
  return read(params);
 }});
}
// GO A: the commercial endpoint remains OFF until a separate approved release.
export default async function handler(req,res){
 return createHandler({readProjection:async()=>{throw Error('PUBLICACAO_COMERCIAL_NAO_HOMOLOGADA')}})(req,res)
}
