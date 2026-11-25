import { createHash,randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digest=/^[a-f0-9]{64}$/;
const max=4194304;
export function createMoodboardReconciler({serverClient}){
 const rpc=async(name,args)=>{const r=await serverClient.rpc(name,args);if(r.error)throw Error('RECONCILIATION_RPC_UNAVAILABLE');return r.data};
 const storage=()=>serverClient.storage.from('wg-moodboard-private');
 return async ({limit=10}={})=>{
  if(!Number.isInteger(limit)||limit<1||limit>20)throw Error('INVALID_BATCH');
  const lease=randomUUID(),rows=await rpc('wg_moodboard_claim_reconcile',{p_limit:limit,p_lease:lease});
  if(!Array.isArray(rows)||rows.length>limit)throw Error('INVALID_CLAIM');
  const result={claimed:rows.length,recovered:0,deleted:0,deferred:0,unconfirmed:0};
  for(const row of rows){
   if(!row||![row.id,row.owner_id,row.project_id].every(x=>typeof x==='string'&&uuid.test(x))||row.path!==row.owner_id+'/'+row.project_id+'/'+row.id+'.webp'||!['pending','deleting'].includes(row.status)){result.unconfirmed++;continue}
   const args={p_id:row.id,p_lease:lease};
   const defer=async outcome=>{if(await rpc('wg_moodboard_defer_reconcile',{...args,p_outcome:outcome})===true)result.deferred++;else result.unconfirmed++};
   try{
    if(row.status==='pending'){
     if(typeof row.content_sha256!=='string'||!digest.test(row.content_sha256)){await defer('legacy_digest_missing');continue}
     if(!Number.isInteger(row.bytes)||row.bytes<12||row.bytes>max){await defer('mismatch');continue}
     const r=await storage().download(row.path);
     if(r.error||!r.data){const code=String(r.error?.statusCode||r.error?.status||'');await defer(code==='404'?'missing':'unavailable');continue}
     if(r.data.size!==row.bytes||r.data.size>max){await defer('mismatch');continue}
     const bytes=Buffer.from(await r.data.arrayBuffer());
     if(bytes.length!==row.bytes||createHash('sha256').update(bytes).digest('hex')!==row.content_sha256){await defer('mismatch');continue}
     if(await rpc('wg_moodboard_recover_pending',{...args,p_digest:row.content_sha256})===true)result.recovered++;else await defer('unavailable');
    }else{
     const path=await rpc('wg_moodboard_reconcile_delete_path',args);
     if(path!==row.path){await defer('cleanup_blocked');continue}
     const r=await storage().remove([path]);
     if(r.error){await defer('cleanup_retry');continue}
     if(await rpc('wg_moodboard_reconcile_finish_delete',args)===true)result.deleted++;else await defer('cleanup_retry');
    }
   }catch{try{await defer('unavailable')}catch{result.unconfirmed++}}
  }
  return result;
 };
}
