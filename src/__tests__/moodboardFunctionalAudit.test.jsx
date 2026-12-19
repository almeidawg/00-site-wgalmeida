import React from 'react';
import { render, screen, fireEvent, renderHook, act, cleanup, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { MoodboardProvider, useMoodboard, persistMoodboardData } from '@/contexts/MoodboardContext';
import { readMoodboardCatalog } from '@/services/moodboardCatalog';
import StyleGrid from '@/components/moodboard/StyleGrid';
import ColorPicker from '@/components/moodboard/ColorPicker';
import ImageUploader, { normalizeInventory, inventoryCsv } from '@/components/moodboard/ImageUploader';
import useMoodboardExport from '@/hooks/useMoodboardExport';
import MoodboardCanvas from '@/components/moodboard/MoodboardCanvas';
import MoodboardStudioLayout from '@/components/moodboard/MoodboardStudioLayout';
import MoodboardStudio, { ConnectStudioContent } from '@/pages/MoodboardStudio';
import { MemoryRouter } from 'react-router-dom';
import { encodeSharePayload, decodeSharePayload, safeShareImage, encodeDraftFile, decodeDraftFile } from '@/utils/moodboardSharePayload';

vi.mock('@/services/moodboardCatalog', async importOriginal => ({...await importOriginal(), readMoodboardCatalog:vi.fn()}));
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

const connectId=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function connectFixture(role='owner'){
  const boardId=connectId(10),versionId=connectId(30),photoId=connectId(90),elementId=connectId(95);
  const privateView=['owner','editor'].includes(role);
  let version={versionId,number:1,status:privateView?'draft':'presented',revision:2,editable:privateView};
  let canvas={schema:1,projectName:'Projeto sintético',colors:['#AABBCC'],styleIds:[],materialIds:[]};
  const feedback={boardId,versionId,role,comments:[],reactions:[],decisions:[]};
  const api={
    history:vi.fn(async()=>({boardId,role,versions:[{...version}]})),
    version:vi.fn(async()=>({boardId,role,version:{...version},projection:privateView?'private_palette_notes':'presented_palette',completeCanvas:false,
      studioCanvas:privateView?{...canvas}:{schema:1,colors:canvas.colors,styleIds:[],materialIds:[]},
      ...(version.editable?{studioEditable:true}:{}),colors:canvas.colors,elements:[{id:elementId,type:'image',photoId}]})),
    feedback:vi.fn(async()=>({...feedback})),
    inventory:vi.fn(async()=>({boardId,versionId,status:version.status,revision:version.revision,items:[]})),
    command:vi.fn(async c=>{
      if(c.action==='save'){canvas=c.canvas;version={...version,revision:version.revision+1};}
      if(c.action==='comment')feedback.comments=[{id:connectId(96),elementId:c.elementId,body:c.body,mine:true}];
      if(c.action==='approve')feedback.decisions=[{id:connectId(97),decision:c.decision,comment:c.comment,mine:true}];
      return {action:c.action,entityId:versionId,revision:version.revision};
    }),
    lifecycle:vi.fn(async c=>{version={...version,status:'presented',editable:false};return {action:c.action,entityId:versionId};}),
    photo:vi.fn(),uploadPhoto:vi.fn(),element:vi.fn(),
  };
  return {api,boardId,photoId,versionId};
}
describe('Moodboard Connect explicit binding UI',()=>{
  it('never falls back to offline Studio on an explicitly requested disabled pilot',async()=>{
    vi.stubEnv('VITE_MOODBOARD_CONNECT_MODE','disabled');
    try{
      render(<MemoryRouter initialEntries={['/moodboard/studio?connect='+connectId(10)]}><MoodboardStudio/></MemoryRouter>);
      expect(await screen.findByRole('alert')).toHaveTextContent('Piloto colaborativo ainda não habilitado.');
      expect(screen.queryByRole('button',{name:'Publicar versão persistida'})).not.toBeInTheDocument();
    }finally{vi.unstubAllEnvs();}
  });
  it('rejects ambiguous explicit board identity without loading legacy Studio',()=>{
    render(<MemoryRouter initialEntries={['/moodboard/studio?connect='+connectId(10)+'&connect='+connectId(11)]}><MoodboardStudio/></MemoryRouter>);
    expect(screen.getByRole('alert')).toHaveTextContent('Identidade do quadro não confirmada.');
  });
  it('requires saved canvas and explicit photo consent before publishing the persisted revision',async()=>{
    const f=connectFixture();
    localStorage.setItem('synthetic-offline-preservation','keep');
    render(<MemoryRouter><ConnectStudioContent api={f.api} boardId={f.boardId}/></MemoryRouter>);
    await screen.findByText('Leitura remota confirmada. Rascunhos locais permanecem separados.');
    const publish=()=>screen.getByRole('button',{name:'Publicar versão persistida'});
    expect(publish()).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox',{name:'Compartilhar'}));
    fireEvent.click(screen.getByRole('checkbox',{name:'Confirmo as fotos autorizadas para apresentação.'}));
    expect(publish()).toBeEnabled();
    fireEvent.change(screen.getByRole('textbox',{name:'Nome do projeto'}),{target:{value:'Novo nome'}});
    expect(publish()).toBeDisabled();
    fireEvent.click(screen.getByRole('button',{name:'Salvar composição remota'}));
    await waitFor(()=>expect(screen.getByText('Revisão 3 · draft')).toBeInTheDocument());
    expect(f.api.command).toHaveBeenCalledWith(expect.objectContaining({action:'save',expectedRevision:2,canvas:expect.objectContaining({projectName:'Novo nome'})}),expect.any(AbortSignal));
    fireEvent.click(screen.getByRole('checkbox',{name:'Compartilhar'}));
    fireEvent.click(screen.getByRole('checkbox',{name:'Confirmo as fotos autorizadas para apresentação.'}));
    fireEvent.click(publish());
    await waitFor(()=>expect(screen.getByText('Revisão 3 · presented')).toBeInTheDocument());
    expect(f.api.lifecycle).toHaveBeenCalledWith(expect.objectContaining({action:'publish',versionId:f.versionId,expectedRevision:3,sharedPhotoIds:[f.photoId]}),expect.any(AbortSignal));
    expect(screen.queryByRole('button',{name:'Publicar versão persistida'})).not.toBeInTheDocument();
    expect(localStorage.getItem('synthetic-offline-preservation')).toBe('keep');
  });
  it('allows family feedback, never requests private inventory, and retries the same immutable command',async()=>{
    const f=connectFixture('family');
    f.api.command.mockRejectedValueOnce(Error('synthetic unavailable'));
    render(<MemoryRouter><ConnectStudioContent api={f.api} boardId={f.boardId}/></MemoryRouter>);
    await screen.findByText('Leitura remota confirmada. Rascunhos locais permanecem separados.');
    expect(f.api.inventory).not.toHaveBeenCalled();
    expect(screen.queryByRole('button',{name:'Aprovar versão'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Publicar versão persistida'})).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox',{name:'Comentário colaborativo'}),{target:{value:'Comentário sintético'}});
    fireEvent.click(screen.getByRole('button',{name:'Comentar'}));
    const retry=await screen.findByRole('button',{name:'Reenviar mesma solicitação'});
    const first=f.api.command.mock.calls[0][0];
    fireEvent.click(retry);
    await screen.findByText('Comentário sintético');
    expect(f.api.command.mock.calls[1][0]).toEqual(first);
    expect(f.api.inventory).not.toHaveBeenCalled();
  });
});

describe('Moodboard functional audit fixes', () => {
  it('verifies local storage and does not overwrite a good draft on quota failure', () => {
    const data = {updatedAt:'test',styles:[],customImages:[{id:'img',url:'data:image/png;base64,AAA',price:'R$ 9',offerUrl:'https://example.test'}]};
    let saved = 'old draft';
    const storage = {setItem:vi.fn((_,payload)=>{saved=payload;}),getItem:()=>saved};
    expect(persistMoodboardData(data,storage)).toEqual({ok:true,updatedAt:'test'});
    expect(JSON.parse(saved).customImages[0]).toEqual({id:'img',url:'data:image/png;base64,AAA'});
    storage.setItem.mockImplementation(()=>{throw new DOMException('full','QuotaExceededError');});
    const before = saved;
    expect(persistMoodboardData(data,storage)).toEqual({ok:false,reason:'quota'});
    expect(saved).toBe(before);
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });
  it('reports denied or unverifiable storage without claiming success', () => {
    expect(persistMoodboardData({}, {setItem:()=>{},getItem:()=>null})).toEqual({ok:false,reason:'unverified'});
    expect(persistMoodboardData({}, {setItem:()=>{throw Error('denied');}})).toEqual({ok:false,reason:'unavailable'});
  });
  it('does not invent a successful composition when Store is disabled', async () => {
    readMoodboardCatalog.mockResolvedValue({status:'unconfigured',products:[]});
    const {result} = renderHook(()=>useMoodboard(),{wrapper:MoodboardProvider});
    let outcome;
    await act(async()=>{ outcome=await result.current.autoComposeMoodboard({name:'Boho'}); });
    expect(outcome).toEqual({status:'unconfigured',added:0});
    expect(result.current.customImages).toEqual([]);
    expect(result.current.isAutoComposing).toBe(false);
  });
  it('uses arrow and Enter to select styles via keyboard', () => {
    const change=vi.fn();
    render(<StyleGrid selectedStyles={[]} onStylesChange={change}/>);
    const field=screen.getByRole('combobox',{name:'Filtrar estilos'});
    fireEvent.change(field,{target:{value:'Boho'}});
    fireEvent.keyDown(field,{key:'ArrowDown'});
    expect(field).toHaveAttribute('aria-activedescendant');
    fireEvent.keyDown(field,{key:'Enter'});
    expect(change).toHaveBeenCalledWith([expect.objectContaining({slug:'boho'})]);
    fireEvent.keyDown(field,{key:'Escape'});
    expect(field).toHaveAttribute('aria-expanded','false');
  });
  it('persists favorite preferences when styles remount', () => {
    const {unmount}=render(<StyleGrid selectedStyles={[]} onStylesChange={vi.fn()}/>);
    fireEvent.click(screen.getByRole('button',{name:'Adicionar Boho dos favoritos'}));
    unmount();
    render(<StyleGrid selectedStyles={[]} onStylesChange={vi.fn()}/>);
    expect(screen.getByRole('button',{name:'Remover Boho dos favoritos'})).toHaveAttribute('aria-pressed','true');
  });
  it('links to official paint references without transmitting or changing selected colors', () => {
    const change=vi.fn();
    render(<ColorPicker selectedColors={['#AABBCC']} onColorsChange={change}/>);
    const suvinil=screen.getByRole('link',{name:/Suvinil/});
    const coral=screen.getByRole('link',{name:/Coral/});
    expect(suvinil).toHaveAttribute('href','https://www.suvinil.com.br/paleta-de-cores');
    expect(coral).toHaveAttribute('href','https://www.coral.com.br/pt/paletas-de-cor');
    for(const link of [suvinil,coral]){
      expect(link).toHaveAttribute('target','_blank');
      expect(link).toHaveAttribute('rel','noopener noreferrer');
      expect(new URL(link.href).search).toBe('');
    }
    expect(screen.getByText(/Catálogos ainda não sincronizados/)).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });
  it('rejects invalid hex and normalizes valid manual colors', () => {
    const change=vi.fn();
    render(<ColorPicker selectedColors={[]} onColorsChange={change}/>);
    const hex=screen.getByRole('textbox',{name:'Código hexadecimal da cor personalizada'});
    const add=screen.getByRole('button',{name:'Adicionar cor personalizada'});
    fireEvent.change(hex,{target:{value:'invalid'}});
    expect(add).toBeDisabled();
    fireEvent.change(hex,{target:{value:'#aabbcc'}});
    fireEvent.click(add);
    expect(change).toHaveBeenCalledWith(['#AABBCC']);
  });
  it('rejects insecure or credential-bearing reference URLs without adding an image', () => {
    const add=vi.fn();
    render(<ImageUploader onImagesAdd={add}/>);
    fireEvent.click(screen.getByRole('button',{name:'Importar por URL externa'}));
    fireEvent.change(screen.getByRole('textbox',{name:'URL externa da imagem'}),{target:{value:'http://example.test/a.png'}});
    fireEvent.click(screen.getByRole('button',{name:'Add'}));
    expect(screen.getByText(/Informe uma URL HTTPS/)).toBeInTheDocument();
    expect(add).not.toHaveBeenCalled();
  });
  it('round-trips Portuguese text and safe reference URLs without leaking credentials', () => {
    const raw = {p:'Refúgio São Paulo',n:'Visitante',c:['#AABBCC'],s:['boho'],i:[{u:'https://images.unsplash.com/photo-123?w=600',t:'Referência'}]};
    expect(decodeSharePayload(encodeSharePayload(raw))).toEqual(raw);
    expect(safeShareImage('https://user:pass@example.com/a.png')).toBeNull();
    expect(safeShareImage('https://example.com/a.png?token=synthetic')).toBeNull();
    expect(safeShareImage('https://127.0.0.1/a.png')).toBeNull();
    expect(encodeSharePayload({...raw,i:[{u:'data:image/png;base64,AAA',t:'local'}]})).toBeNull();
    expect(decodeSharePayload('x'.repeat(6001))).toBeNull();
  });
  it('reports blocked print popup instead of claiming PDF success', async () => {
    vi.spyOn(window,'open').mockReturnValue(null);
    vi.spyOn(console,'error').mockImplementation(()=>{});
    const {result} = renderHook(()=>useMoodboardExport());
    let ok;
    await act(async()=>{ok=await result.current.exportAsPDF();});
    expect(ok).toBe(false);
    expect(result.current.error).toMatch(/bloqueou/);
  });
  it('edits the dossier title and cancels edits without changing the name', () => {
    const onSave = vi.fn();
    render(<MemoryRouter future={{v7_startTransition:true,v7_relativeSplatPath:true}}><MoodboardProvider><MoodboardCanvas studioMode onSave={onSave} onDownload={vi.fn()} onExportPDF={vi.fn()} onShare={vi.fn()}/></MoodboardProvider></MemoryRouter>);
    expect(screen.getByRole('heading',{name:'Meu Novo Refúgio'})).toBeInTheDocument();
    expect(screen.queryByRole('textbox',{name:'Nome do projeto'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Editar nome do projeto'}));
    fireEvent.change(screen.getByRole('textbox',{name:'Nome do projeto'}),{target:{value:'Novo dossiê'}});
    fireEvent.click(screen.getByRole('button',{name:'Confirmar nome do projeto'}));
    expect(screen.getByRole('heading',{name:'Novo dossiê'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Editar nome do projeto'}));
    fireEvent.change(screen.getByRole('textbox',{name:'Nome do projeto'}),{target:{value:'Cancelar'}});
    fireEvent.keyDown(screen.getByRole('textbox',{name:'Nome do projeto'}),{key:'Escape'});
    expect(screen.getByRole('heading',{name:'Novo dossiê'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Salvar MoodBoard'}));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('group',{name:'Ações do dossiê'})).toContainElement(screen.getByRole('button',{name:'Compartilhar moodboard'}));
  });
  it('undoes and redoes whole-board changes and discards redo on new edit', () => {
    const {result}=renderHook(()=>useMoodboard(),{wrapper:MoodboardProvider});
    act(()=>result.current.updateStyles([{slug:'boho',colors:['#AABBCC']}]));
    expect(result.current.colors).toEqual(['#AABBCC']);
    expect(result.current.canUndo).toBe(true);
    act(()=>result.current.undo());
    expect(result.current.styles).toEqual([]);
    expect(result.current.colors).toEqual([]);
    expect(result.current.canRedo).toBe(true);
    act(()=>result.current.redo());
    expect(result.current.styles[0].slug).toBe('boho');
    act(()=>result.current.updateProjectName('Projeto A'));
    act(()=>result.current.clearMoodboard());
    expect(result.current.projectName).toBe('Meu Novo Refúgio');
    act(()=>result.current.undo());
    expect(result.current.projectName).toBe('Projeto A');
    expect(result.current.styles[0].slug).toBe('boho');
    act(()=>result.current.updateColors(['#FFFFFF']));
    expect(result.current.canRedo).toBe(false);
    expect(JSON.parse(localStorage.getItem('wg-moodboard-v3')).colors).toEqual(['#FFFFFF']);
  });
  it('validates inventory measurements and preserves manual provenance', () => {
    const result=normalizeInventory({nome:'Sofá',ambiente:'Sala',categoria:'Móvel solto',origem:'cliente_tem',largura:'2,30',comprimento:'0,90',altura:'0,80'});
    expect(result).toMatchObject({nome:'Sofá',origem:'cliente_tem',ambiente:'Sala',largura:'2.3',medidas:'L 2.3 m × C 0.9 m × A 0.8 m',measurementSource:'manual',measurementStatus:'informada_nao_verificada'});
    expect(()=>normalizeInventory({nome:'Sofá',largura:'-2'})).toThrow();
    expect(()=>normalizeInventory({nome:'Sofá',altura:'abc'})).toThrow();
    expect(()=>normalizeInventory({nome:'  '})).toThrow();
  });
  it('edits an inventory card and supports camera selection with a native capture input', () => {
    const update=vi.fn();
    const img={id:'f1',name:'Poltrona',url:'/images/estilos/boho.webp',type:'url'};
    render(<ImageUploader images={[img]} currentCount={1} onImagesAdd={vi.fn()} onImageUpdate={update}/>);
    expect(screen.getByRole('button',{name:'Câmera'})).toBeEnabled();
    expect(screen.getByLabelText('Fotografar peça')).toHaveAttribute('capture','environment');
    fireEvent.click(screen.getByRole('button',{name:'Editar ficha de Poltrona'}));
    fireEvent.change(screen.getByLabelText('Situação'),{target:{value:'cliente_tem'}});
    fireEvent.change(screen.getByLabelText('Largura (m)'),{target:{value:'0,85'}});
    fireEvent.click(screen.getByRole('button',{name:'Salvar ficha'}));
    expect(update).toHaveBeenCalledWith('f1',expect.objectContaining({inventory:expect.objectContaining({origem:'cliente_tem',largura:'0.85'})}));
  });
  it('retains inventory locally and refuses a public link for a personal possession', () => {
    const {result}=renderHook(()=>useMoodboard(),{wrapper:MoodboardProvider});
    act(()=>result.current.addCustomImages({id:'f1',name:'Poltrona',url:'/images/estilos/boho.webp',type:'url'}));
    act(()=>result.current.updateCustomImage('f1',{name:'Poltrona',inventory:normalizeInventory({nome:'Poltrona',origem:'cliente_tem',ambiente:'Sala',largura:'0,85'})}));
    expect(result.current.buildShareUrl()).toBeNull();
    expect(JSON.parse(localStorage.getItem('wg-moodboard-v3')).customImages[0].inventory.largura).toBe('0.85');
    act(()=>result.current.undo());
    expect(result.current.customImages[0].inventory).toBeUndefined();
  });
  it('presents three sharing modes and never claims a private invitation is active', () => {
    const onShareMode=vi.fn(), onPublicSnapshot=vi.fn();
    const props={activeTab:'styles',onTabChange:vi.fn(),renderCanvas:()=>null,shareOpen:true,onShareMode,onPublicSnapshot,onCloseShare:vi.fn()};
    const {rerender}=render(<MoodboardStudioLayout {...props} shareMode="architect"/>);
    expect(screen.getByRole('button',{name:/Sou arquiteto/})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:/Sou cliente/})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:/Família e amigos/})).toBeInTheDocument();
    expect(screen.getByText(/Ainda não é possível convidar/)).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Gerar link de apresentação'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:/Família e amigos/}));
    expect(onShareMode).toHaveBeenCalledWith('family');
    rerender(<MoodboardStudioLayout {...props} shareMode="family"/>);
    expect(screen.getByText(/somente leitura e sem revogação/)).toBeInTheDocument();
    expect(onPublicSnapshot).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Gerar link de apresentação'}));
    expect(onPublicSnapshot).toHaveBeenCalledTimes(1);
  });
  it('counts units, filters by room and searches accent-insensitively', () => {
    const items=[{id:'a',name:'Sofá',inventory:normalizeInventory({nome:'Sofá',ambiente:'Sala',origem:'cliente_tem',quantidade:2})},{id:'b',name:'Cadeira',inventory:normalizeInventory({nome:'Cadeira',ambiente:'Cozinha',origem:'comprar',quantidade:4})}];
    render(<ImageUploader images={items} currentCount={2} onImagesAdd={vi.fn()} onImageUpdate={vi.fn()}/>);
    expect(screen.getByText(/2 unidades para reaproveitar · 4 unidades a comprar/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar ambiente'),{target:{value:'Sala'}});
    expect(screen.getByText('Sofá')).toBeInTheDocument();
    expect(screen.queryByText('Cadeira')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar peças do inventário'),{target:{value:'sofa'}});
    expect(screen.getByText('Sofá')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar situação'),{target:{value:'comprar'}});
    expect(screen.getByText(/Nenhuma peça corresponde/)).toBeInTheDocument();
    expect(()=>normalizeInventory({nome:'Mesa',quantidade:'1.5'})).toThrow();
    expect(()=>normalizeInventory({nome:'Mesa',quantidade:0})).toThrow();
  });
  it('exports only completed inventory records and neutralizes CSV formulas', () => {
    const csv=inventoryCsv([{id:'a',inventory:normalizeInventory({nome:'=1+1',origem:'cliente_tem',quantidade:2,observacoes:'Linha 1\nLinha 2'})},{id:'b',name:'Sem ficha'},{id:'c',kind:'wg-store-offer',inventory:normalizeInventory({nome:'Oferta'})}]);
    expect(csv).toContain('Quantidade');
    expect(csv).toContain("'=1+1");
    expect(csv).toContain('Linha 1 Linha 2');
    expect(csv).not.toContain('Sem ficha');
    expect(csv).not.toContain('Oferta');
  });
  it('uses the shared snapshot instead of a private context and hides removal controls', () => {
    const remove=vi.fn();
    render(<MoodboardProvider><MoodboardCanvas projectName="Dossiê público" customImages={[{id:'public',name:'Referência pública',url:'/images/estilos/boho.webp'}]} onRemoveImage={remove}/></MoodboardProvider>);
    expect(screen.getByRole('heading',{name:'Dossiê público'})).toBeInTheDocument();
    expect(screen.getByText('Referência pública')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Remover Referência pública'})).not.toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
  });
  it('round-trips an editable offline draft with inventory, local photos and historical offer identity', () => {
    const known=[{slug:'boho',name:'Boho'}];
    const board={projectName:'Refúgio QA',colors:['#AABBCC'],styles:known,selectedMaterials:[],customImages:[
      {id:'local',name:'Sofá',url:'data:image/jpeg;base64,/9j/AA==',captureSource:'camera',inventory:normalizeInventory({nome:'Sofá',origem:'cliente_tem',quantidade:2,largura:'2,30'})},
      {id:'offer',name:'Referência comercial',url:'/images/estilos/boho.webp',kind:'wg-store-offer',offerId:'oferta-qa',sku:'SKU-QA',priceMinor:100,offerUrl:'https://example.com/offer'}
    ]};
    const encoded=encodeDraftFile(board,known,[]);
    const decoded=decodeDraftFile(encoded,known,[]);
    expect(decoded.customImages[0]).toMatchObject({captureSource:'camera',inventory:{quantidade:2,largura:'2.3'}});
    expect(decoded.customImages[1]).toMatchObject({originalOfferId:'oferta-qa',originalSku:'SKU-QA'});
    expect(decoded.customImages[1].kind).toBeUndefined();
    expect(decoded.customImages[1].offerUrl).toBeUndefined();
    expect(decoded.customImages[1].priceMinor).toBeUndefined();
    expect(()=>decodeDraftFile(encoded.replace('"version":1','"version":99'),known,[])).toThrow();
    expect(()=>decodeDraftFile(encoded.replace('/images/estilos/boho.webp','javascript:alert(1)'),known,[])).toThrow();
  });
  it('imports an offline file as a reversible edit and preserves current state when validation fails', () => {
    const {result}=renderHook(()=>useMoodboard(),{wrapper:MoodboardProvider});
    act(()=>result.current.updateProjectName('Projeto enviado'));
    act(()=>result.current.addCustomImages({id:'a',name:'Peça',url:'/images/estilos/boho.webp',inventory:normalizeInventory({nome:'Peça',origem:'cliente_tem'})}));
    const file=result.current.exportDraftFile();
    act(()=>result.current.updateProjectName('Projeto atual'));
    expect(()=>result.current.importDraftFile('invalid')).toThrow();
    expect(result.current.projectName).toBe('Projeto atual');
    act(()=>result.current.importDraftFile(file));
    expect(result.current.projectName).toBe('Projeto enviado');
    expect(result.current.customImages[0].inventory.origem).toBe('cliente_tem');
    expect(result.current.buildShareUrl()).toBeNull();
    act(()=>result.current.undo());
    expect(result.current.projectName).toBe('Projeto atual');
  });
  it('does not expose editing on a read-only shared dossier', () => {
    render(<MoodboardCanvas projectName="Dossiê público"/>);
    expect(screen.getByRole('heading',{name:'Dossiê público'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Editar nome do projeto'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Salvar MoodBoard'})).not.toBeInTheDocument();
  });
});
