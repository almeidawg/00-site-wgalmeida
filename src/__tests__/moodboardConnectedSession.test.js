import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { makeClient } = vi.hoisted(() => ({makeClient:vi.fn()}));
vi.mock('@supabase/supabase-js',()=>({createClient:makeClient}));
const owner='synthetic-owner',other='synthetic-other';
const response=(id=owner,anonymous=false)=>({error:null,data:{user:{id,is_anonymous:anonymous}}});
describe('Moodboard connected session boundary',()=>{
 let api,auth;
 beforeEach(async()=>{
  vi.resetModules();makeClient.mockReset();
  vi.stubEnv('VITE_MOODBOARD_CONNECTED_ENABLED','true');
  vi.stubEnv('VITE_MOODBOARD_CONNECTED_URL','https://qa.invalid');
  vi.stubEnv('VITE_MOODBOARD_CONNECTED_PUBLIC_KEY','synthetic-public-placeholder');
  vi.stubGlobal('location',{protocol:'https:',origin:'https://qa.invalid'});
  auth={getUser:vi.fn().mockResolvedValue(response()),getSession:vi.fn().mockResolvedValue({error:null,data:{session:{access_token:'synthetic-qa-bearer'}}})};
  makeClient.mockImplementation(()=>({auth:{...auth}}));
  api=await import('../services/moodboardConnectedClient.js');
 });
 afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});
 it('requires the expected verified identity',async()=>{
  await expect(api.verifyConnectedIdentity(owner)).resolves.toBe(true);
  expect(auth.getUser).toHaveBeenCalledOnce();
 });
 it('rejects an unexpected account',async()=>{
  auth.getUser.mockResolvedValue(response(other));
  await expect(api.verifyConnectedIdentity(owner)).rejects.toThrow('AUTH_REQUIRED');
 });
 it('rejects anonymous identity',async()=>{
  auth.getUser.mockResolvedValue(response(owner,true));
  await expect(api.verifyConnectedIdentity(owner)).rejects.toThrow('AUTH_REQUIRED');
 });
 it('rejects an unconfirmed user or missing identity',async()=>{
  auth.getUser.mockResolvedValue({error:new Error('synthetic failure'),data:{user:null}});
  await expect(api.verifyConnectedIdentity(owner)).rejects.toThrow('AUTH_REQUIRED');
  await expect(api.verifyConnectedIdentity(null)).rejects.toThrow('AUTH_REQUIRED');
 });
 it('does not retain the singleton after explicit discard',()=>{
  const first=api.getConnectedClient();expect(api.getConnectedClient()).toBe(first);
  api.discardConnectedClient();expect(api.getConnectedClient()).not.toBe(first);
  expect(makeClient).toHaveBeenCalledTimes(2);
 });
 it('maps a share endpoint 401 to the reauthentication contract',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:false,status:401}));
  await expect(api.callConnectedShare('issue',{projectId:'synthetic-project'})).rejects.toThrow('AUTH_REQUIRED');
 });
 it('retains the distinct rate-limit error',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:false,status:429}));
  await expect(api.callConnectedShare('issue')).rejects.toThrow('RATE_LIMITED');
 });
});
