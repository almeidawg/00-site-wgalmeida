import { describe, it, expect } from 'vitest';
import { getBuildTechPageCopy, BUILDTECH_TRANSLATION_LANGUAGES } from '@/data/buildtechPageI18n';

describe('WG/Build.tech — tradução da landing comercial', () => {
  it('preserva português como a versão institucional canônica e normaliza os idiomas', () => {
    expect(BUILDTECH_TRANSLATION_LANGUAGES).toEqual(['en', 'es', 'fr', 'zh-CN']);
    expect(getBuildTechPageCopy('pt-BR')).toBeNull();
    expect(getBuildTechPageCopy('fr-FR')).toEqual(getBuildTechPageCopy('fr'));
    expect(getBuildTechPageCopy('zh-Hans')).toEqual(getBuildTechPageCopy('zh-CN'));
  });

  it('possui textos coerentes e estruturas equivalentes nos quatro idiomas adicionais', () => {
    const source = getBuildTechPageCopy('en');
    for (const lang of BUILDTECH_TRANSLATION_LANGUAGES) {
      const copy = getBuildTechPageCopy(lang);
      expect(Object.keys(copy)).toEqual(Object.keys(source));
      expect(copy.why).toHaveLength(3);
      expect(copy.steps).toHaveLength(4);
      expect(copy.agents).toHaveLength(4);
      expect(copy.modules).toHaveLength(6);
      expect(copy.showcases).toHaveLength(3);
      expect(copy.cases).toHaveLength(3);
      expect(copy.faq).toHaveLength(2);
      expect(copy.complexity).toHaveLength(3);
      expect(copy.closingBullets).toHaveLength(4);
      for (const row of [...copy.steps, ...copy.agents, ...copy.modules, ...copy.showcases, ...copy.cases, ...copy.faq]) {
        expect(row.length).toBeGreaterThanOrEqual(2);
        for (const item of row) expect(item.trim().length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('não traduz IDs de módulos, marcas e o nome institucional WG/Build.tech', () => {
    for (const lang of BUILDTECH_TRANSLATION_LANGUAGES) {
      const copy = getBuildTechPageCopy(lang);
      expect(copy.seoTitle).toContain('WG/Build.tech');
      expect(copy.heroIntro).toContain('2025');
      expect(copy.heroIntro).toContain('2011');
      expect(copy.modules[5][2]).toContain('Supabase');
      expect(copy.modules[5][2]).toContain('Vercel');
    }
  });
});
