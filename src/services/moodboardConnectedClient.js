import { createClient } from '@supabase/supabase-js';
import { createMoodboardRepository } from './moodboardConnectedRepository.mjs';
import { createMoodboardAccountFlow } from './moodboardAccountFlow.mjs';

const url = import.meta.env.VITE_MOODBOARD_CONNECTED_URL;
const publicKey = import.meta.env.VITE_MOODBOARD_CONNECTED_PUBLIC_KEY;
export const connectedEnabled = import.meta.env.VITE_MOODBOARD_CONNECTED_ENABLED === 'true' && Boolean(url && publicKey);
let instance;
function newConnectedClient() {
  if (!connectedEnabled || location.protocol !== 'https:') throw Error('CONNECTED_NOT_CONFIGURED');
  const origin = new URL(url);
  if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/') throw Error('CONNECTED_NOT_CONFIGURED');
  return createClient(origin.origin, publicKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
export function getConnectedClient() {
  if (!instance) instance = newConnectedClient();
  return instance;
}
// Session belongs to the mounted Studio, not the entire SPA.
export function discardConnectedClient() { instance = undefined; }
export async function verifyConnectedIdentity(expectedId) {
  if (!expectedId) throw Error('AUTH_REQUIRED');
  const result = await getConnectedClient().auth.getUser();
  if (result.error || result.data?.user?.id !== expectedId || result.data.user.is_anonymous === true) throw Error('AUTH_REQUIRED');
  return true;
}
export function getConnectedAccountFlow() {
  return createMoodboardAccountFlow({newClient:newConnectedClient});
}
export function getConnectedRepository() {
  const allowedExternalOrigins = String(import.meta.env.VITE_MOODBOARD_CONNECTED_ASSET_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean);
  return createMoodboardRepository({ client: getConnectedClient(), allowedExternalOrigins, uploadAsset: uploadConnectedAsset, deleteAsset: deleteConnectedAsset });
}
export async function callConnectedShare(action, payload = {}) {
  if (!connectedEnabled || location.protocol !== 'https:') throw Error('CONNECTED_NOT_CONFIGURED');
  const headers = { 'Content-Type': 'application/json' };
  if (action !== 'redeem') {
    const { data, error } = await getConnectedClient().auth.getSession();
    if (error || !data.session?.access_token) throw Error('AUTH_REQUIRED');
    headers.Authorization = 'Bearer ' + data.session.access_token;
  }
  const r = await fetch('/api/moodboard-connected-share', { method: 'POST', headers, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', body: JSON.stringify({ action, ...payload }) });
  if (!r.ok) throw Error(r.status === 401 ? 'AUTH_REQUIRED' : r.status === 404 ? 'NOT_FOUND' : r.status === 429 ? 'RATE_LIMITED' : 'SHARE_FAILED');
  return r.json();
}

async function uploadConnectedAsset(projectId, file) {
  const { data, error } = await getConnectedClient().auth.getSession();
  if (error || !data.session?.access_token) throw Error('AUTH_REQUIRED');
  const r = await fetch('/api/moodboard-connected-assets?' + new URLSearchParams({ projectId }), { method: 'POST', headers: { 'Content-Type': file.type, Authorization: 'Bearer ' + data.session.access_token }, body: file, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw Error(r.status === 401 ? 'AUTH_REQUIRED' : r.status === 413 ? 'INVALID_FILE_SIZE' : r.status === 422 || r.status === 415 ? 'INVALID_FILE_SIGNATURE' : r.status === 429 ? 'RATE_LIMITED' : 'UPLOAD_NOT_CONFIRMED');
  return r.json();
}

async function deleteConnectedAsset(projectId,assetId) {
 const {data,error}=await getConnectedClient().auth.getSession();
 if(error||!data.session?.access_token)throw Error('AUTH_REQUIRED');
 const r=await fetch('/api/moodboard-connected-assets?'+new URLSearchParams({projectId,assetId}),{method:'DELETE',headers:{Authorization:'Bearer '+data.session.access_token},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error(r.status===401?'AUTH_REQUIRED':r.status===409?'ASSET_NOT_ELIGIBLE':r.status===429?'RATE_LIMITED':'CLEANUP_NOT_CONFIRMED');
 return r.json();
}
