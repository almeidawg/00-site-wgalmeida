import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOM_VISUALIZER_ENABLED, stripHiddenToolLinks } from '../data/featureFlags.js';
import { SEO_CONFIG } from '../data/seoConfig.js';
import { SCHEMAS } from '../data/schemaConfig.js';

const read = (p) => readFileSync(join(process.cwd(), p), 'utf8');
const graph = SCHEMAS.knowledgeGraph['@graph'];
const orgHasPart = graph.find((n) => n['@type'] === 'Organization').hasPart.map((p) => p['@id']);
const mentionsRoom = (ids) => ids.some((id) => String(id).includes('room-visualizer'));

describe('visualizador de ambientes oculto', () => {
  it('a chave esta fixa e desligada (sem leitura de ambiente)', () => {
    expect(ROOM_VISUALIZER_ENABLED).toBe(false);
    expect(read('src/data/featureFlags.js')).not.toMatch(/import\.meta\.env|process\.env/);
  });

  it('SEO_CONFIG nao tem a rota, entao sitemap e HTML gerados saem sem ela', () => {
    expect(Object.keys(SEO_CONFIG)).not.toContain('/room-visualizer');
    expect(Object.keys(SEO_CONFIG)).toContain('/moodboard-generator');
  });

  it('JSON-LD nao anuncia o aplicativo nem o hasPart da organizacao', () => {
    expect(mentionsRoom(graph.map((n) => n['@id']))).toBe(false);
    expect(mentionsRoom(orgHasPart)).toBe(false);
    expect(mentionsRoom(SCHEMAS.organization.hasPart.map((p) => p['@id']))).toBe(false);
  });

  it('o sitemap de origem nao lista a rota', () => {
    expect(read('public/sitemap.xml')).not.toContain('/room-visualizer');
  });

  it('a rota redireciona para /moodboard', () => {
    expect(read('src/App.jsx')).toMatch(
      /path="\/room-visualizer"\s+element=\{!ROOM_VISUALIZER_ENABLED \? <Navigate to="\/moodboard" replace \/>/,
    );
  });

  it('links visiveis so aparecem sob a chave', () => {
    for (const f of [
      'src/components/layout/Footer.jsx',
      'src/components/ICCRILinksBlock.jsx',
      'src/components/moodboard/MoodboardExport.jsx',
      'src/pages/FAQ.jsx',
      'src/pages/ICCRI.jsx',
      'src/pages/BuildTech.jsx',
    ]) {
      expect(read(f), f).toContain('ROOM_VISUALIZER_ENABLED');
    }
  });
});

describe('filtro dos links do visualizador em artigos', () => {
  it('remove o item avulso e preserva os demais', () => {
    const md = [
      '- [Moodboard](/moodboard)',
      '- [Tool: Room Visualizer](/room-visualizer)',
      '- [Room Visualizer](/tools/room-visualizer)',
      '- [Abrir visualizador](/visualizador-ambientes)',
      '- [Outro](/contato)',
    ].join('\n');
    expect(stripHiddenToolLinks(md)).toBe('- [Moodboard](/moodboard)\n- [Outro](/contato)');
  });

  it('link inline preserva a frase e os demais links', () => {
    const md = 'Use o [Moodboard](/moodboard) e o [Room Visualizer](/room-visualizer) para alinhar o briefing.';
    expect(stripHiddenToolLinks(md)).toBe('Use o [Moodboard](/moodboard) e o Room Visualizer para alinhar o briefing.');
  });

  it.each([
    '/room-visualizer?utm_source=blog',
    '/room-visualizer/',
    '/room-visualizer#topo',
    '/Room-Visualizer',
    'https://wgalmeida.com.br/room-visualizer',
    'https://www.wgalmeida.com.br/tools/room-visualizer?x=1',
    '/visualizador-ambientes/',
  ])('casa por pathname: %s', (destination) => {
    expect(stripHiddenToolLinks(`- [Abrir](${destination})\nVeja [aqui](${destination}) agora.`)).toBe('Veja aqui agora.');
  });

  it.each([
    'https://outrosite.com/room-visualizer',
    'https://wgalmeida.com.br/room-visualizer-guia',
    '/blog/room-visualizer',
    'mailto:contato@wgalmeida.com.br',
  ])('nao toca em destino diferente: %s', (destination) => {
    const md = `- [Abrir](${destination})`;
    expect(stripHiddenToolLinks(md)).toBe(md);
  });

  it('aceita titulo opcional no link', () => {
    expect(stripHiddenToolLinks('Veja [o app](/room-visualizer "Visualizador") hoje.')).toBe('Veja o app hoje.');
  });
});

describe('vercel.json coerente com a chave', () => {
  const redirects = JSON.parse(read('vercel.json')).redirects;
  const find = (source) => redirects.find((r) => r.source === source);

  it('desligada: 3 redirects temporarios (HTTP 307) para /moodboard; ligada: nenhum para /moodboard e o alias volta a 301', () => {
    if (ROOM_VISUALIZER_ENABLED) {
      expect(find('/room-visualizer')).toBeUndefined();
      expect(find('/tools/room-visualizer')).toBeUndefined();
      const alias = find('/visualizador-ambientes');
      expect(alias?.destination).toBe('/room-visualizer');
      expect(alias?.permanent).toBe(true);
      return;
    }
    for (const source of ['/room-visualizer', '/tools/room-visualizer', '/visualizador-ambientes']) {
      const r = find(source);
      expect(r, source).toBeTruthy();
      expect(r.destination, source).toBe('/moodboard');
      expect(r.permanent, source).toBe(false);
    }
  });
});
