import { describe, it, expect } from 'vitest';
import { isPresentable, OBRA_CATEGORIES } from '@/services/moodboardCatalog';
import { sanitizeShareData, encodeSharePayload, decodeSharePayload } from '@/utils/moodboardSharePayload';

describe('curadoria de apresentacao', () => {
  it('esconde material de obra e mantem acabamento e decoracao', () => {
    for (const category of OBRA_CATEGORIES) {
      expect(isPresentable({ kind: 'wg-store-offer', category })).toBe(false);
    }
    expect(isPresentable({ kind: 'wg-store-offer', category: 'metais' })).toBe(true);
    expect(isPresentable({ kind: 'wg-store-offer', category: 'utensilios' })).toBe(true);
  });

  it('nao filtra itens que nao sao ofertas da WG Store', () => {
    expect(isPresentable({ kind: 'upload', category: 'eletrica' })).toBe(true);
    expect(isPresentable(null)).toBe(true);
  });

  it('o link de compartilhamento preserva tipo e categoria do item', () => {
    const data = sanitizeShareData({
      p: 'Casa da Serra',
      i: [{ u: 'https://http2.mlstatic.com/a.webp', t: 'Torneira', k: 'finishes', c: 'metais' }],
    });
    const back = decodeSharePayload(encodeSharePayload(data));
    expect(back.i[0].k).toBe('finishes');
    expect(back.i[0].c).toBe('metais');
  });
});
