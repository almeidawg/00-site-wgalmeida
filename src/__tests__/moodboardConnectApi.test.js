import { describe, it, expect, vi } from 'vitest';
import { createMoodboardConnectApi, MoodboardConnectApiError } from '../services/moodboardConnectApi.js';

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const origin='http://127.0.0.1:3002';
const session='synthetic-session-only-123';
const cmd={action:'save',boardId:id(1),requestId:id(2),versionId:id(3),expectedRevision:1,canvas:{colors:['#FFFFFF']}};
const receipt={action:'save',boardId:id(1),requestId:id(2),entityId:id(3),revision:2};
const json=(data,status=200,cache='private, no-store')=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':cache}});
function fixture(response,access=session){
  const fetchImpl=vi.fn(async()=>response());
  const getAccessToken=vi.fn(async()=>access);
  return {api:createMoodboardConnectApi({apiOrigin:origin,fetchImpl,getAccessToken}),fetchImpl,getAccessToken};
}
describe('Moodboard Connect transport — explicit bindings only',()=>{
  it('rejects absent origin, credentials, paths and non-loopback HTTP',()=>{
    for(const apiOrigin of [undefined,'http://example.invalid','https://u:p@example.invalid','https://example.invalid/path','https://example.invalid?x=1']){
      expect(()=>createMoodboardConnectApi({apiOrigin,getAccessToken:()=>session})).toThrow(MoodboardConnectApiError);
    }
  });
  it('returns only the committed receipt without leaking extra fields',async()=>{
    const f=fixture(()=>json({...receipt,internal:'private'}));
    expect(await f.api.command(cmd)).toEqual(receipt);
    expect(f.fetchImpl).toHaveBeenCalledWith(origin+'/api/moodboard-connect/v1/commands',expect.objectContaining({
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
      headers:{Authorization:'Bearer '+session,'Content-Type':'application/json'}
    }));
    expect(JSON.parse(f.fetchImpl.mock.calls[0][1].body).requestId).toBe(cmd.requestId);
  });
  it('does not call the network without an admitted session',async()=>{
    const f=fixture(()=>json(receipt),null);
    await expect(f.api.command(cmd)).rejects.toMatchObject({status:401});
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });
  it('does not accept missing no-store, changed receipt, revision or server error detail',async()=>{
    for(const response of [
      ()=>json(receipt,200,'public'),()=>json({...receipt,requestId:id(9)}),
      ()=>json({...receipt,revision:1}),()=>json({error:'private db detail'},503)
    ]){
      const f=fixture(response);
      await expect(f.api.command(cmd)).rejects.toMatchObject({name:'MoodboardConnectApiError'});
      expect(f.fetchImpl).toHaveBeenCalledTimes(1);
    }
  });
  it('preserves the caller request id and never retries automatically',async()=>{
    const f=fixture(()=>json({error:'conflict'},409));
    await expect(f.api.command(cmd)).rejects.toMatchObject({status:409});
    await expect(f.api.command(cmd)).rejects.toMatchObject({status:409});
    expect(f.fetchImpl.mock.calls.map(c=>JSON.parse(c[1].body).requestId)).toEqual([cmd.requestId,cmd.requestId]);
  });
  it('rejects oversized outbound payload before network',async()=>{
    const f=fixture(()=>json(receipt));
    await expect(f.api.command({...cmd,canvas:{text:'x'.repeat(120001)}})).rejects.toMatchObject({status:413});
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });
  it('reads private inventory only as bounded DTO with manual measurement provenance',async()=>{
    const inventory={nome:'Sofá',quantidade:1,categoria:'Móvel solto',ambiente:'Sala',origem:'cliente_tem',modelo:'',cor:'',observacoes:'',largura:'2',comprimento:'',altura:'',peso:'',measurementSource:'manual',measurementStatus:'informada_nao_verificada'};
    const item={elementId:id(4),photoId:id(5),inventory};
    const f=fixture(()=>json({boardId:id(1),versionId:id(3),status:'draft',revision:2,items:[{...item,objectName:'private',inventory:{...inventory,price:99}}]}));
    expect((await f.api.inventory(id(1),id(3))).items).toEqual([item]);
    expect(f.fetchImpl.mock.calls[0][0]).toContain('/boards/'+id(1)+'/versions/'+id(3)+'/inventory');
  });
  it('reads history and presented palette without private fields or raw canvas',async()=>{
    const version={versionId:id(3),number:1,status:'presented',revision:2,editable:false};
    const f=fixture(()=>json({boardId:id(1),role:'family',versions:[{...version,private:'hidden'}]}));
    expect(await f.api.history(id(1))).toEqual({boardId:id(1),role:'family',versions:[version]});
    const dto={boardId:id(1),role:'family',version,projection:'presented_palette',completeCanvas:false,colors:['#AABBCC'],elements:[{id:id(4),type:'color',hex:'#112233'}]};
    const p=fixture(()=>json({...dto,rawCanvas:{private:true},elements:[{...dto.elements[0],objectName:'private'}]}));
    expect(await p.api.version(id(1),id(3))).toEqual(dto);
    expect(p.fetchImpl.mock.calls[0][0]).toContain('/boards/'+id(1)+'/versions/'+id(3));
    const bad=fixture(()=>json({...dto,elements:[{id:id(4),type:'note',text:'private'}]}));
    await expect(bad.api.version(id(1),id(3))).rejects.toMatchObject({status:502});
    const draft=fixture(()=>json({boardId:id(1),role:'family',versions:[{...version,status:'draft'}]}));
    await expect(draft.api.history(id(1))).rejects.toMatchObject({status:502});
  });
  it('reads version feedback by role, strips extra fields and rejects another participant contribution',async()=>{
    const dto={boardId:id(1),versionId:id(3),role:'family',comments:[{id:id(4),elementId:null,mine:true,body:'Comentário'}],reactions:[],decisions:[]};
    const f=fixture(()=>json({...dto,comments:[{...dto.comments[0],authorId:'private'}]}));
    expect(await f.api.feedback(id(1),id(3))).toEqual(dto);
    const bad=fixture(()=>json({...dto,comments:[{...dto.comments[0],mine:false}]}));
    await expect(bad.api.feedback(id(1),id(3))).rejects.toMatchObject({status:502});
    const familyDecision=fixture(()=>json({...dto,decisions:[{id:id(5),mine:true,decision:'approved',comment:null}]}));
    await expect(familyDecision.api.feedback(id(1),id(3))).rejects.toMatchObject({status:502});
  });
  it('rejects incorrect inventory identity',async()=>{
    const f=fixture(()=>json({boardId:id(9),versionId:id(3),status:'draft',revision:2,items:[]}));
    await expect(f.api.inventory(id(1),id(3))).rejects.toMatchObject({status:502});
  });
  it('uploads binary bytes only to the admitted API and checks ready receipt and digest',async()=>{
    const bytes=new Uint8Array([137,80,78,71,13,10,26,10,0]);
    const {createHash,webcrypto}=await import('node:crypto');
    const digest=createHash('sha256').update(bytes).digest('hex');
    const file={type:'image/png',size:bytes.length,arrayBuffer:async()=>bytes.buffer};
    const f=fixture(()=>json({photoId:id(5),state:'ready',sha256:digest,objectName:'private'}));
    vi.stubGlobal('crypto',webcrypto);
    try{
      expect(await f.api.uploadPhoto(id(1),id(3),id(5),file)).toEqual({photoId:id(5),state:'ready',sha256:digest});
      expect(f.fetchImpl.mock.calls[0][0]).toBe(origin+'/api/moodboard-connect/v1/boards/'+id(1)+'/versions/'+id(3)+'/photos/'+id(5));
      expect(f.fetchImpl.mock.calls[0][1]).toMatchObject({method:'POST',body:bytes,redirect:'error',headers:{'Content-Type':'image/png'}});
      const bad=fixture(()=>json({photoId:id(5),state:'pending',sha256:digest}));
      await expect(bad.api.uploadPhoto(id(1),id(3),id(5),file)).rejects.toMatchObject({status:502});
      const mismatch=fixture(()=>json({photoId:id(5),state:'ready',sha256:'0'.repeat(64)}));
      await expect(mismatch.api.uploadPhoto(id(1),id(3),id(5),file)).rejects.toMatchObject({status:502});
    }finally{vi.unstubAllGlobals();}
  });
  it('rejects invalid or oversized photo before any network request',async()=>{
    const f=fixture(()=>json({}));
    for(const [file,status] of [[{type:'text/plain',size:10,arrayBuffer:async()=>new ArrayBuffer(10)},400],
      [{type:'image/png',size:8388609,arrayBuffer:async()=>new ArrayBuffer(0)},413],
      [{type:'image/png',size:3,arrayBuffer:async()=>new ArrayBuffer(3)},400]]){
      await expect(f.api.uploadPhoto(id(1),id(3),id(5),file)).rejects.toMatchObject({status});
    }
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });
  it('returns private photo bytes, not a URL, and rejects wrong content',async()=>{
    const png=new Uint8Array([137,80,78,71,13,10,26,10,0]);
    const f=fixture(()=>new Response(png,{headers:{'Content-Type':'image/png','Cache-Control':'private, no-store'}}));
    const blob=await f.api.photo(id(5));
    expect(blob.type).toBe('image/png');expect(blob.size).toBe(png.length);
    const invalid=fixture(()=>json({url:'https://example.invalid/private'}));
    await expect(invalid.api.photo(id(5))).rejects.toMatchObject({status:502});
  });
});
