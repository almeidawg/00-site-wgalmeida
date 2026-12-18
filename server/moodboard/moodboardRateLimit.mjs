import { createHmac } from 'node:crypto';
export function createDistributedMoodboardRateLimit({serverClient,pepper,limits={preauth:60,issue:10,redeem:30,revoke:10,upload:12,cleanup:12}}) {
 if(typeof pepper!=='string'||pepper.length<32)throw Error('RATE_NOT_CONFIGURED');
 return async ({action,actorId,clientKey})=>{
  const max=limits[action];if(!Number.isInteger(max)||max<1||max>1000||typeof clientKey!=='string'||!clientKey||clientKey.length>128)throw Error('RATE_INVALID_CONTEXT');
  const principal=actorId?'actor:'+actorId:'client:'+clientKey;
  const digest=createHmac('sha256',pepper).update(principal).digest('hex');
  const {data,error}=await serverClient.rpc('wg_moodboard_take_rate',{p_scope:action,p_digest:digest,p_max:max});
  if(error||typeof data!=='boolean')throw Error('RATE_UNAVAILABLE');
  return data;
 };
}
