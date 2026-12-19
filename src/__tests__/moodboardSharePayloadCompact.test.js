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
