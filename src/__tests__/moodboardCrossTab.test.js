import { describe, it, expect } from 'vitest';
import { persistMoodboardData } from '@/contexts/MoodboardContext';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } };
};
const board = { colors: [], styles: [], customImages: [], selectedMaterials: [], projectName: 'A', updatedAt: 't' };

describe('rascunho entre abas', () => {
  it('grava quando o armazenado e o que esta aba leu', () => {
    const storage = memory();
    const first = persistMoodboardData(board, storage, null);
    expect(first.ok).toBe(true);
    const second = persistMoodboardData({ ...board, projectName: 'B' }, storage, first.serialized);
    expect(second.ok).toBe(true);
  });

  it('nao sobrescreve quando outra aba gravou depois', () => {
    const storage = memory();
    const first = persistMoodboardData(board, storage, null);
    storage.setItem('wg-moodboard-v3', JSON.stringify({ ...board, projectName: 'da outra aba' }));
    const result = persistMoodboardData({ ...board, projectName: 'desta aba' }, storage, first.serialized);
    expect(result).toEqual({ ok: false, reason: 'conflict' });
    expect(JSON.parse(storage.getItem('wg-moodboard-v3')).projectName).toBe('da outra aba');
  });

  it('mantem o comportamento antigo sem valor esperado', () => {
    expect(persistMoodboardData(board, memory()).ok).toBe(true);
  });
});
