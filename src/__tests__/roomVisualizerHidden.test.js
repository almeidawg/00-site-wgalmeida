import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadEnv } from 'vite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p) => readFileSync(join(process.cwd(), p), 'utf8');

// Cada caso define o ambiente de forma explicita e reimporta os modulos, para nao
// depender da configuracao de quem roda a suite (VITE_ROOM_VISUALIZER_ENABLED).
const load = async (value) => {
  vi.resetModules();
  if (value === undefined) {
    vi.stubEnv('VITE_ROOM_VISUALIZER_ENABLED', '');
  } else {
    vi.stubEnv('VITE_ROOM_VISUALIZER_ENABLED', value);
  }
  const flags = await import('../data/featureFlags.js');
  const seo = await import('../data/seoConfig.js');
  const schema = await import('../data/schemaConfig.js');
  return { flags, seo, schema };
};

const graphIds = (schema) => schema.SCHEMAS.knowledgeGraph['@graph'].map((n) => n['@id']);
const hasPartOfOrg = (schema) =>
  schema.SCHEMAS.knowledgeGraph['@graph'].find((n) => n['@type'] === 'Organization').hasPart.map((p) => p['@id']);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('visualizador de ambientes oculto (chave desligada)', () => {
  it.each([undefined, '', 'false', '0'])('valor %s mantem a chave desligada', async (v) => {
    const { flags } = await load(v);
    expect(flags.ROOM_VISUALIZER_ENABLED).toBe(false);
  });

  it('SEO_CONFIG nao tem a rota, entao sitemap e HTML gerados saem sem ela', async () => {
    const { seo } = await load(undefined);
    expect(Object.keys(seo.SEO_CONFIG)).not.toContain('/room-visualizer');
    expect(Object.keys(seo.SEO_CONFIG)).toContain('/moodboard-generator');
  });

  it('JSON-LD nao anuncia o aplicativo nem o hasPart da organizacao', async () => {
    const { schema } = await load(undefined);
    expect(graphIds(schema).some((id) => String(id).includes('room-visualizer'))).toBe(false);
    expect(hasPartOfOrg(schema).some((id) => String(id).includes('room-visualizer'))).toBe(false);
    expect(schema.SCHEMAS.organization.hasPart.some((p) => p['@id'].includes('room-visualizer'))).toBe(false);
  });

  it('artigos em Markdown perdem as linhas que apontam para o visualizador', async () => {
    const { flags } = await load(undefined);
    const md = [
      '- [Moodboard](/moodboard)',
      '- [Tool: Room Visualizer](/room-visualizer)',
      '- [Room Visualizer](/tools/room-visualizer)',
      '- [Outro](/contato)',
    ].join('\n');
    const out = flags.stripHiddenToolLinks(md);
    expect(out).toContain('/moodboard');
    expect(out).toContain('/contato');
    expect(out).not.toContain('room-visualizer');
  });

  it('link inline preserva a frase e os demais links do paragrafo', async () => {
    const { flags } = await load(undefined);
    const md = 'Use o [Moodboard](/moodboard) e o [Room Visualizer](/room-visualizer) para alinhar o briefing.';
    expect(flags.stripHiddenToolLinks(md)).toBe('Use o [Moodboard](/moodboard) e o Room Visualizer para alinhar o briefing.');
  });

  it('o gerador de SEO carrega o .env do modo antes de importar o SEO_CONFIG', () => {
    const src = read('build-seo-routes.mjs');
    const loadAt = src.indexOf('loadEnv(');
    const importAt = src.indexOf('await import("./src/data/seoConfig.js")');
    expect(loadAt).toBeGreaterThan(-1);
    expect(importAt).toBeGreaterThan(loadAt);
  });

  it('link para o alias em portugues tambem sai dos artigos', async () => {
    const { flags } = await load(undefined);
    const md = '- [Abrir visualizador](/visualizador-ambientes)\nVeja o [visualizador](/visualizador-ambientes/) e o [Moodboard](/moodboard).';
    expect(flags.stripHiddenToolLinks(md)).toBe('Veja o visualizador e o [Moodboard](/moodboard).');
  });

  it('o sitemap de origem nao lista a rota', () => {
    expect(read('public/sitemap.xml')).not.toContain('/room-visualizer');
  });

  it('a rota redireciona para /moodboard quando desligada', () => {
    expect(read('src/App.jsx')).toMatch(
      /path="\/room-visualizer"\s+element=\{!ROOM_VISUALIZER_ENABLED \? <Navigate to="\/moodboard" replace \/>/,
    );
  });
});

describe('visualizador de ambientes religado (chave ligada)', () => {
  it('true liga a chave, a rota volta ao SEO_CONFIG e ao JSON-LD', async () => {
    const { flags, seo, schema } = await load('true');
    expect(flags.ROOM_VISUALIZER_ENABLED).toBe(true);
    expect(Object.keys(seo.SEO_CONFIG)).toContain('/room-visualizer');
    expect(graphIds(schema).some((id) => String(id).includes('room-visualizer'))).toBe(true);
    expect(hasPartOfOrg(schema).some((id) => String(id).includes('room-visualizer'))).toBe(true);
  });

  it('mantem os links dos artigos quando ligada', async () => {
    const { flags } = await load('true');
    const md = '- [Tool: Room Visualizer](/room-visualizer)';
    expect(flags.stripHiddenToolLinks(md)).toBe(md);
  });
});

describe('configuracao de deploy coerente com a chave efetiva do build', () => {
  // A chave efetiva e a que o build usa: variavel do shell ou .env.production (modo production).
  const effective = () => {
    const env = loadEnv('production', process.cwd(), 'VITE_');
    return String(env.VITE_ROOM_VISUALIZER_ENABLED ?? '').trim().toLowerCase() === 'true';
  };
  const SOURCES = ['/room-visualizer', '/tools/room-visualizer', '/visualizador-ambientes'];

  it('chave desligada exige os 3 redirects temporarios (HTTP 307) para /moodboard; ligada exige nenhum', () => {
    const redirects = JSON.parse(read('vercel.json')).redirects;
    for (const source of SOURCES) {
      const r = redirects.find((x) => x.source === source);
      if (effective()) {
        expect(r, `${source} nao pode redirecionar com o visualizador ligado`).toBeUndefined();
      } else {
        expect(r, source).toBeTruthy();
        expect(r.destination, source).toBe('/moodboard');
        expect(r.permanent, source).toBe(false);
      }
    }
  });
});
