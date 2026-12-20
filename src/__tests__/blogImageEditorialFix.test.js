import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getBlogImageAsset } from '@/data/blogImageManifest';
import EDITORIAL from '@/data/blogImageOverridesEditorial20261220';

const slugs = Object.keys(EDITORIAL.slugs);
const norm = (src) => String(src || '').split('?')[0].replace(/^\//, '');

describe('correcoes editoriais de imagem do blog', () => {
  it('cobre os slugs auditados', () => {
    expect(slugs.length).toBeGreaterThanOrEqual(6);
  });

  it.each(slugs)('%s resolve imagens locais existentes', (slug) => {
    for (const variant of ['hero', 'card']) {
      const asset = getBlogImageAsset({ slug, variant });
      expect(asset?.src, `${slug}/${variant}`).toBeTruthy();
      if (asset.source === 'local') {
        expect(existsSync(join(process.cwd(), 'public', norm(asset.src))), asset.src).toBe(true);
      }
    }
  });

  it.each(slugs)('%s nao usa a mesma imagem em hero e card', (slug) => {
    const hero = norm(getBlogImageAsset({ slug, variant: 'hero' })?.src);
    const card = norm(getBlogImageAsset({ slug, variant: 'card' })?.src);
    expect(hero).not.toBe(card);
  });

  it('nenhuma imagem editorial se repete entre slugs distintos', () => {
    const seen = new Map();
    for (const slug of slugs) {
      for (const variant of ['hero', 'card']) {
        const key = norm(getBlogImageAsset({ slug, variant })?.src);
        const owner = seen.get(key);
        expect(owner === undefined || owner === slug, `${key} repetida em ${owner} e ${slug}`).toBe(true);
        seen.set(key, slug);
      }
    }
  });

  it('fotos remotas sao gratuitas do Unsplash (sem Unsplash+) e tem texto alternativo', () => {
    for (const slug of slugs) {
      for (const variant of ['hero', 'card']) {
        const asset = getBlogImageAsset({ slug, variant });
        if (asset.source !== 'unsplash') continue;
        expect(asset.src, slug).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
        expect(asset.src).not.toMatch(/plus\.unsplash/);
        expect(asset.alt, `${slug}/${variant}`).toBeTruthy();
      }
    }
  });

  it('cobre os 4 posts que estavam sem foto propria coerente', () => {
    for (const slug of [
      'arquiteto-vs-mestre-de-obras-direto',
      'bim-construcao-civil-como-funciona',
      'marcenaria-sob-medida-vs-planejados',
      'reforma-saiu-mais-caro-o-que-fazer',
    ]) {
      expect(slugs).toContain(slug);
    }
  });

  it('o post renderiza um unico formulario de lead e um CTA de WhatsApp', () => {
    const src = readFileSync(join(process.cwd(), 'src/pages/Blog.jsx'), 'utf8');
    expect(src.match(/<BlogLeadCapture /g)).toHaveLength(1);
    expect(src).toContain('blog-whatsapp-cta');
  });
});
