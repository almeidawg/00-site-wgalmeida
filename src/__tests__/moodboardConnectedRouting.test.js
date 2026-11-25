import { describe,it,expect,vi } from 'vitest';
import { Buffer } from 'node:buffer';
import { readFileSync,readdirSync } from 'node:fs';
import { classifyMoodboardRequest,createMoodboardDispatcher } from '../../server/moodboard/dispatcher.mjs';
import { resolveMoodboardServerConfig } from '../../server/moodboard/runtime.mjs';
import { createMoodboardShareRoute } from '../../server/moodboard/moodboardShareRoute.mjs';
const reply=()=>({statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v;},end(value){this.body=value;}});
describe('Moodboard connected routing and configuration',()=>{
 it('recognizes direct and rewritten routes',()=>{
  expect(classifyMoodboardRequest({url:'/api/moodboard-connected-share'})).toBe('share');
  expect(classifyMoodboardRequest({url:'/api/client-error?kind=moodboard-connected-assets'})).toBe('assets');
  expect(classifyMoodboardRequest({query:{kind:'moodboard-connected-share'}})).toBe('share');
  expect(classifyMoodboardRequest({url:'/api/client-error?kind=site-event'})).toBeNull();
  expect(classifyMoodboardRequest({url:'/api/client-error'})).toBeNull();
 });
 it('fails closed on ambiguous or unknown connected routes',()=>{
  for(const req of [{url:'/api/moodboard-connected-share?kind=site-event'},{url:'/api/client-error?kind=moodboard-connected-share&kind=moodboard-connected-assets'},{url:'/api/client-error',query:{kind:['moodboard-connected-share','moodboard-connected-assets']}},{url:'/api/client-error?kind=moodboard-connected-unknown'},{url:'/api/contact?kind=moodboard-connected-share'}])expect(classifyMoodboardRequest(req)).toBe('invalid');
 });
 it('dispatches only the chosen handler and never falls through',async()=>{
  const share=vi.fn(async(_q,r)=>{r.statusCode=200;r.end('{}')});
  const assets=vi.fn(async(_q,r)=>{r.statusCode=201;r.end('{}')});
  const d=createMoodboardDispatcher({share,assets});
  const a=reply();expect(await d({url:'/api/client-error?kind=moodboard-connected-assets'},a)).toBe(true);expect(a.statusCode).toBe(201);
  const b=reply();expect(await d({url:'/api/client-error?kind=moodboard-connected-unknown'},b)).toBe(true);expect(b.statusCode).toBe(400);
  expect(await d({url:'/api/client-error?kind=site-event'},reply())).toBe(false);
  expect(share).not.toHaveBeenCalled();expect(assets).toHaveBeenCalledTimes(1);
 });
 it('rejects missing, disabled, or mismatched Supabase config',()=>{
  const ref='a'.repeat(20);
  const dummy=(role,r=ref)=>'qa.'+Buffer.from(JSON.stringify({role,ref:r})).toString('base64url')+'.qa';
  const env={VERCEL:'1',MOODBOARD_CONNECTED_SERVER_ENABLED:'true',MOODBOARD_CONNECTED_PROJECT_REF:ref,MOODBOARD_CONNECTED_SUPABASE_URL:'https://'+ref+'.supabase.co',MOODBOARD_CONNECTED_SUPABASE_PUBLIC_KEY:dummy('anon'),MOODBOARD_CONNECTED_SUPABASE_SERVER_KEY:dummy('service_role'),MOODBOARD_CONNECTED_RATE_PEPPER:'x'.repeat(32),MOODBOARD_CONNECTED_APP_ORIGIN:'https://example.invalid'};
  expect(resolveMoodboardServerConfig({})).toBeNull();
  expect(resolveMoodboardServerConfig({...env,MOODBOARD_CONNECTED_SERVER_ENABLED:'false'})).toBeNull();
  expect(resolveMoodboardServerConfig({...env,MOODBOARD_CONNECTED_SUPABASE_URL:'https://'+'b'.repeat(20)+'.supabase.co'})).toBeNull();
  expect(resolveMoodboardServerConfig({...env,MOODBOARD_CONNECTED_SUPABASE_SERVER_KEY:dummy('service_role','b'.repeat(20))})).toBeNull();
  expect(resolveMoodboardServerConfig({...env,MOODBOARD_CONNECTED_SUPABASE_PUBLIC_KEY:dummy('service_role')})).toBeNull();
  expect(resolveMoodboardServerConfig({...env,MOODBOARD_CONNECTED_APP_ORIGIN:'http://example.invalid'})).toBeNull();
  expect(resolveMoodboardServerConfig({...env,MOODBOARD_CONNECTED_ASSET_ORIGINS:'https://example.invalid/path'})).toBeNull();
  expect(Boolean(resolveMoodboardServerConfig(env))).toBe(true);
 });
 it('enforces size for pre-parsed request bodies before calling Auth',async()=>{
  const getUser=vi.fn();const rpc=vi.fn(async()=>({data:true,error:null}));
  const handler=createMoodboardShareRoute({authClient:{auth:{getUser}},serverClient:{rpc},origin:'https://example.invalid',pepper:'x'.repeat(32),clientIdentity:()=> '127.0.0.1'});
  const r=reply();await handler({method:'POST',headers:{origin:'https://example.invalid','content-type':'application/json'},body:{action:'issue',pad:'x'.repeat(5000)}},r);
  expect(r.statusCode).toBe(413);expect(getUser).not.toHaveBeenCalled();expect(r.headers['Cache-Control']).toBe('no-store, private');
 });
 it('preserves the Hobby limit and private share headers',()=>{
  const config=JSON.parse(readFileSync('vercel.json','utf8'));
  expect(config.rewrites[0].source).toBe('/api/site-event');
  expect(config.rewrites).toContainEqual({source:'/api/moodboard-connected-share',destination:'/api/client-error?kind=moodboard-connected-share'});
  expect(config.rewrites).toContainEqual({source:'/api/moodboard-connected-assets',destination:'/api/client-error?kind=moodboard-connected-assets'});
  expect(readdirSync('api').filter(x=>x.endsWith('.js')&&!x.startsWith('_')).length).toBeLessThanOrEqual(12);
  const privateHeaders=config.headers.at(-1);expect(privateHeaders.source).toBe('/moodboard/share');
  expect(privateHeaders.headers).toContainEqual({key:'X-Robots-Tag',value:'noindex, nofollow'});
  expect(privateHeaders.headers).toContainEqual({key:'Referrer-Policy',value:'no-referrer'});
  expect(privateHeaders.headers.some(x=>x.key==='Content-Security-Policy'&&x.value.includes("frame-ancestors 'none'"))).toBe(true);
 });
});
