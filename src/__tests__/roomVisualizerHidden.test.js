import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOM_VISUALIZER_ENABLED } from '../data/featureFlags.js';

const read = (p) => readFileSync(join(process.cwd(), p), 'utf8');

describe('visualizador de ambientes oculto ate a migracao do login', () => {
  it('a chave vem desligada por padrao', () => {
    expect(ROOM_VISUALIZER_ENABLED).toBe(false);
  });

  it('a rota redireciona para /moodboard quando desligada', () => {
    const app = read('src/App.jsx');
    expect(app).toMatch(/path="\/room-visualizer"\s+element=\{!ROOM_VISUALIZER_ENABLED \? <Navigate to="\/moodboard" replace \/>/);
  });

  it('o sitemap nao lista a rota', () => {
    expect(read('public/sitemap.xml')).not.toContain('/room-visualizer');
  });

  it('links visiveis so aparecem sob a chave', () => {
    for (const f of [
      'src/components/layout/Footer.jsx',
      'src/components/ICCRILinksBlock.jsx',
      'src/components/moodboard/MoodboardExport.jsx',
      'src/pages/FAQ.jsx',
      'src/pages/ICCRI.jsx',
    ]) {
      const src = read(f);
      expect(src, f).toContain('ROOM_VISUALIZER_ENABLED');
    }
  });
});
