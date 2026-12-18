const fail=code=>Object.assign(Error(code),{code});
const emailValue=value=>{const email=typeof value==='string'?value.trim().toLowerCase():'';if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))throw fail('INVALID_EMAIL');return email};
const passwordValue=value=>{if(typeof value!=='string'||value.length<12||value.length>128)throw fail('INVALID_NEW_PASSWORD');return value};
const otpValue=value=>{const s=String(value||'').trim();if(!/^\d{6,10}$/.test(s))throw fail('INVALID_CODE');return s};
export function createMoodboardAccountFlow({newClient}){
 if(typeof newClient!=='function')throw fail('AUTH_NOT_CONFIGURED');
 const isolated=async fn=>{const c=newClient();try{return await fn(c.auth)}finally{try{const {data}=await c.auth.getSession();if(data?.session)await c.auth.signOut({scope:'local'})}catch{/* ephemeral client is discarded; never reused */}}};
 const requestSignup=(email,password)=>isolated(async auth=>{
  const r=await auth.signUp({email:emailValue(email),password:passwordValue(password)});
  if(r.error)throw fail('SIGNUP_NOT_CONFIRMED');
  return {confirmationRequired:!r.data?.session};
 });
 const confirmSignup=(email,code)=>isolated(async auth=>{
  const address=emailValue(email),r=await auth.verifyOtp({email:address,token:otpValue(code),type:'signup'});
  if(r.error||!r.data?.session||r.data.user?.email?.toLowerCase()!==address||r.data.user?.is_anonymous===true)throw fail('CODE_NOT_CONFIRMED');
  return {confirmed:true};
 });
 const requestRecovery=(email)=>isolated(async auth=>{
  const address=emailValue(email);
  try{await auth.resetPasswordForEmail(address)}catch{/* generic response avoids account enumeration */}
  return {requested:true};
 });
 const resetPassword=(email,code,password)=>isolated(async auth=>{
  const address=emailValue(email),next=passwordValue(password);
  const r=await auth.verifyOtp({email:address,token:otpValue(code),type:'recovery'});
  if(r.error||!r.data?.session||r.data.user?.email?.toLowerCase()!==address||r.data.user?.is_anonymous===true)throw fail('CODE_NOT_CONFIRMED');
  const verified=await auth.getUser();
  if(verified.error||verified.data?.user?.id!==r.data.user.id||verified.data.user.email?.toLowerCase()!==address)throw fail('AUTH_REQUIRED');
  const update=await auth.updateUser({password:next});
  if(update.error||update.data?.user?.id!==r.data.user.id)throw fail('PASSWORD_NOT_CONFIRMED');
  // Explicit global revocation of refresh sessions after confirmed reset. JWTs may survive expiry.
  let refreshSessionsRevoked=false;try{const revoked=await auth.signOut({scope:'global'});refreshSessionsRevoked=!revoked.error;}catch{/* report the confirmed change separately from revocation */}
  return {changed:true,refreshSessionsRevoked};
 });
 return {requestSignup,confirmSignup,requestRecovery,resetPassword};
}
