import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOM_VISUALIZER_ENABLED, isHiddenVisualizerDestination } from '../data/featureFlags.js';
import { SEO_CONFIG } from '../data/seoConfig.js';
import { SCHEMAS } from '../data/schemaConfig.js';

// Cada verificacao segue o estado selecionado (ROOM_VISUALIZER_ENABLED): ao religar o
// visualizador, estes testes passam a exigir o comportamento "ligado" sem edicao.
const enabled = ROOM_VISUALIZER_ENABLED;
const read = (p) => readFileSync(join(process.cwd(), p), 'utf8');
const graph = SCHEMAS.knowledgeGraph['@graph'];
const mentionsRoom = (ids) => ids.some((id) => String(id).includes('room-visualizer'));

describe(`visualizador de ambientes (${enabled ? 'ligado' : 'oculto'})`, () => {
  it('a chave e fixa no codigo, sem leitura de ambiente', () => {
    expect(typeof ROOM_VISUALIZER_ENABLED).toBe('boolean');
    expect(read('src/data/featureFlags.js')).not.toMatch(/import\.meta\.env|process\.env/);
  });

  it('SEO_CONFIG tem a rota somente quando ligado, entao sitemap e HTML gerados acompanham', () => {
    expect(Object.keys(SEO_CONFIG).includes('/room-visualizer')).toBe(enabled);
    expect(Object.keys(SEO_CONFIG)).toContain('/moodboard-generator');
  });

  it('JSON-LD anuncia o aplicativo e o hasPart somente quando ligado', () => {
    const orgHasPart = graph.find((n) => n['@type'] === 'Organization').hasPart.map((p) => p['@id']);
    expect(mentionsRoom(graph.map((n) => n['@id']))).toBe(enabled);
    expect(mentionsRoom(orgHasPart)).toBe(enabled);
    expect(mentionsRoom(SCHEMAS.organization.hasPart.map((p) => p['@id']))).toBe(enabled);
  });

  it('o sitemap de origem lista a rota somente quando ligado', () => {
    expect(read('public/sitemap.xml').includes('/room-visualizer')).toBe(enabled);
  });

  it('o guard da rota existe no App (redireciona para /moodboard quando desligado)', () => {
    expect(read('src/App.jsx')).toMatch(
      /path="\/room-visualizer"\s+element=\{!ROOM_VISUALIZER_ENABLED \? <Navigate to="\/moodboard" replace \/>/,
    );
  });
});

describe('destinos tratados como visualizador (independe do estado)', () => {
  it.each([
    '/room-visualizer',
    '/tools/room-visualizer',
    '/visualizador-ambientes',
    '/room-visualizer?utm_source=blog',
    '/Room-Visualizer/',
    'https://wgalmeida.com.br/room-visualizer#topo',
    'https://www.wgalmeida.com.br/tools/room-visualizer',
    '/room%2Dvisualizer',
    '/%72oom-visualizer',
    '/room-visualizer;x=1',
    '/room-visualizer/index.html',
    '/tools/room-visualizer/index.html?x=1#y',
    ' /room-visualizer ',
  ])('casa: %s', (destination) => {
    expect(isHiddenVisualizerDestination(destination)).toBe(true);
  });

  it.each([
    'https://outrosite.com/room-visualizer',
    'https://wgalmeida.com.br/room-visualizer-guia',
    'https://wgalmeida.com.br.evil.com/room-visualizer',
    '/blog/room-visualizer',
    '/room-visualizer-guia/index.html',
    '/%zz-room-visualizer',
    'javascript:alert(1)',
    'mailto:contato@wgalmeida.com.br',
    '',
  ])('nao casa: %s', (destination) => {
    expect(isHiddenVisualizerDestination(destination)).toBe(false);
  });
});

describe('vercel.json coerente com a chave', () => {
  const redirects = JSON.parse(read('vercel.json')).redirects;
  const find = (source) => redirects.find((r) => r.source === source);

  it('desligada: 3 redirects temporarios (HTTP 307) para /moodboard; ligada: nenhum para /moodboard e o alias volta a 301', () => {
    if (enabled) {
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
