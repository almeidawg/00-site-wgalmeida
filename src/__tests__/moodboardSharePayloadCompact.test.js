import { describe, it, expect } from 'vitest';
import { encodeSharePayload, decodeSharePayload, parseRawSharePayload } from '@/utils/moodboardSharePayload';

const items = n => Array.from({ length: n }, (_, i) => ({
  u: 'https://http2.mlstatic.com/D_Q_NP_2X_62820' + i + '-MLA97098665545_112025-E.webp',
  t: 'Torneira Gourmet Monocomando Cromada Açúcar ' + i, k: 'finishes', c: 'metais',
}));

describe('payload de compartilhamento compacto', () => {
  it('12 itens com acento cabem folgados no limite', () => {
    const payload = encodeSharePayload({ p: 'Casa da Serra', n: 'Marina', c: ['#aabbcc'], s: ['boho'], i: items(12) });
    expect(payload).toBeTruthy();
    expect(payload.length).toBeLessThan(4500);
    expect(payload).not.toMatch(/[+/=%]/);
  });
  it('ida e volta preserva acentos', () => {
    const payload = encodeSharePayload({ p: 'Refúgio à beira-mar', c: [], s: [], i: items(1) });
    expect(decodeSharePayload(payload).p).toBe('Refúgio à beira-mar');
    expect(decodeSharePayload(payload).i[0].t).toContain('Açúcar');
  });
  it('links antigos (percent-encoding) continuam abrindo', () => {
    const legacy = btoa(encodeURIComponent(JSON.stringify({ p: 'Antigo', n: 'X', c: [], s: [], i: [] })));
    expect(decodeSharePayload(legacy).p).toBe('Antigo');
    expect(parseRawSharePayload(legacy).p).toBe('Antigo');
  });
});

describe('ofertas da WG Store vao so pelo id', () => {
  const ids = Array.from({ length: 12 }, (_, i) => '0e8a1c3b-5d2f-4a6e-9b7c-' + String(100000000000 + i));
  it('12 ofertas viram um link curto e voltam identicas', () => {
    const payload = encodeSharePayload({ p: 'Casa da Serra', n: 'Marina', c: [], s: [], o: ids, i: [] });
    expect(payload.length).toBeLessThan(500);
    expect(decodeSharePayload(payload).o).toEqual(ids);
  });
  it('descarta ids invalidos e limita a 12', () => {
    const payload = encodeSharePayload({ p: 'x', c: [], s: [], o: [...ids, 'nao-e-uuid', ...ids], i: [] });
    expect(decodeSharePayload(payload).o).toHaveLength(12);
  });
});

import { vi } from 'vitest';
describe('link persistente curto', () => {
  const mockClient = (client) => {
    vi.resetModules();
    vi.doMock('@/lib/customSupabaseClient', () => ({ supabase: {} }));
    vi.doMock('@/services/moodboardShareClient', () => ({ getShareClient: () => client }));
  };
  it('grava ofertas so por id e itens https, e devolve /moodboard/s/<codigo>', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockClient({ from: () => ({ insert }) });
    const { saveMoodboardShare } = await import('@/services/moodboardShareService');
    const id = '0e8a1c3b-5d2f-4a6e-9b7c-100000000001';
    const { shareUrl, shareId } = await saveMoodboardShare({ projectName: 'Casa', clientName: 'Ana', colors: ['#aabbcc'], styles: ['boho'], offerIds: [id], items: [{ u: 'https://x.com/a.jpg', t: 'Peça' }, { u: 'data:image/png;base64,AAA', t: 'local' }] });
    expect(shareId).toMatch(/^[a-z0-9]{10}$/);
    expect(shareUrl.endsWith('/moodboard/s/' + shareId)).toBe(true);
    const row = insert.mock.calls[0][0];
    expect(row.images).toEqual([{ o: id }, { u: 'https://x.com/a.jpg', t: 'Peça' }]);
  });
  it('propaga o erro quando a tabela nao existe (quem chama usa o link por parametro)', async () => {
    mockClient({ from: () => ({ insert: async () => ({ error: { code: 'PGRST205' } }) }) });
    const { saveMoodboardShare } = await import('@/services/moodboardShareService');
    await expect(saveMoodboardShare({ projectName: 'x', colors: [], styles: [] })).rejects.toBeTruthy();
  });
  it('propaga o erro quando a loja publica nao esta configurada', async () => {
    vi.resetModules();
    vi.doMock('@/lib/customSupabaseClient', () => ({ supabase: {} }));
    vi.doUnmock('@/services/moodboardShareClient');
    vi.doMock('@/api/publicCommerceOffers', () => ({ publicStoreConfig: () => null }));
    const { saveMoodboardShare } = await import('@/services/moodboardShareService');
    await expect(saveMoodboardShare({ projectName: 'x', colors: [], styles: [] })).rejects.toThrow('MOODBOARD_SHARE_NOT_CONFIGURED');
  });
  it('le por codigo pela funcao get_moodboard_share, sem listar a tabela', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ share_id: 'abcdefghij', project_name: 'Casa', images: [] }], error: null });
    const from = vi.fn();
    mockClient({ rpc, from });
    const { getMoodboardShare } = await import('@/services/moodboardShareService');
    const row = await getMoodboardShare('abcdefghij');
    expect(row.project_name).toBe('Casa');
    expect(rpc).toHaveBeenCalledWith('get_moodboard_share', { p_share_id: 'abcdefghij' });
    expect(from).not.toHaveBeenCalled();
  });
  it('codigo inexistente vira erro (a pagina mostra o estado de erro)', async () => {
    mockClient({ rpc: vi.fn().mockResolvedValue({ data: [], error: null }) });
    const { getMoodboardShare } = await import('@/services/moodboardShareService');
    await expect(getMoodboardShare('abcdefghij')).rejects.toThrow('MOODBOARD_SHARE_NOT_FOUND');
  });
  it('contagem de visualizacao nunca derruba a pagina', async () => {
    mockClient({ rpc: vi.fn().mockImplementation(() => Promise.reject(new Error('rede'))) });
    const { incrementViews } = await import('@/services/moodboardShareService');
    await expect(incrementViews('abcdefghij')).resolves.toBeUndefined();
  });
});
