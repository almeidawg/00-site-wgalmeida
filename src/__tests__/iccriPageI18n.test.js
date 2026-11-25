import { describe, expect, it } from 'vitest';
import { getICCRIPageCopy, ICCRI_TRANSLATION_LANGUAGES, getICCRICommercialHoldCopy, ICCRI_COMMERCIAL_RELEASE_ENABLED } from '@/data/iccriPageI18n';

const LANGUAGES = ['pt-BR', 'en', 'es', 'fr', 'zh-CN'];

it('GO A keeps public commercial release disabled and provides five localized hold messages', () => {
  expect(ICCRI_COMMERCIAL_RELEASE_ENABLED).toBe(false);
  const messages = LANGUAGES.map(language => getICCRICommercialHoldCopy(language));
  expect(new Set(messages.map(copy => copy.message)).size).toBe(5);
  for (const copy of messages) {
    expect(copy.title.length).toBeGreaterThan(5);
    expect(copy.message.length).toBeGreaterThan(20);
    expect(copy.contact.length).toBeGreaterThan(3);
  }
});

describe('ICCRI 2026 — localização editorial e integridade', () => {
  it('oferece os cinco idiomas normalizados', () => {
    expect(ICCRI_TRANSLATION_LANGUAGES).toEqual(LANGUAGES);
    expect(getICCRIPageCopy('fr-CA')).toEqual(getICCRIPageCopy('fr'));
    expect(getICCRIPageCopy('zh-Hans')).toEqual(getICCRIPageCopy('zh-CN'));
    expect(getICCRIPageCopy('zh-TW')).toEqual(getICCRIPageCopy('pt-BR'));
  });

  it('mantém chaves e tipos de texto consistentes, sem conteúdo ausente', () => {
    const reference = getICCRIPageCopy('pt-BR');
    for (const language of LANGUAGES) {
      const translated = getICCRIPageCopy(language);
      expect(Object.keys(translated)).toEqual(Object.keys(reference));
      for (const key of Object.keys(reference)) {
        if (typeof reference[key] === 'string') {
          expect(typeof translated[key]).toBe('string');
          expect(translated[key].trim().length).toBeGreaterThanOrEqual(2);
        } else if (Array.isArray(reference[key])) {
          expect(translated[key]).toHaveLength(reference[key].length);
        }
      }
      expect(Object.keys(translated.packageNames)).toEqual(Object.keys(reference.packageNames));
      expect(translated.faq).toHaveLength(2);
      expect(translated.related).toHaveLength(5);
      expect(translated.tools).toHaveLength(6);
    }
  });

  it('traduz o título e a metodologia sem mudar os referenciais de custo', () => {
    const pt = getICCRIPageCopy('pt-BR');
    const fr = getICCRIPageCopy('fr');
    const zh = getICCRIPageCopy('zh-CN');
    expect(fr.title).not.toBe(pt.title);
    expect(zh.title).not.toBe(pt.title);
    expect(fr.costTitle).toContain('2026');
    expect(zh.costTitle).toContain('2026');
    expect(fr.packageNames.essencial).not.toBe(pt.packageNames.essencial);
    expect(zh.packageNames.essencial).not.toBe(pt.packageNames.essencial);
    expect(fr.methodsRef).toContain('SINAPI');
    expect(zh.methodsRef).toContain('FipeZAP');
  });
});

describe('ICCRI — calculadora pública e links editoriais', () => {
  it('mantém os mesmos links e os códigos de pacote comercial nos cinco idiomas', async () => {
    const { getICCRIWidgetCopy } = await import('@/data/iccriPageI18n');
    const languages = ['pt-BR', 'en', 'es', 'fr', 'zh-CN'];
    const reference = getICCRIWidgetCopy('pt-BR');
    for (const lang of languages) {
      const copy = getICCRIWidgetCopy(lang);
      expect(Object.keys(copy)).toEqual(Object.keys(reference));
      expect(copy.related).toHaveLength(6);
      expect(copy.tools).toHaveLength(5);
      expect(copy.audience).toHaveLength(5);
      expect(Object.keys(copy.calculator.standards)).toEqual(['basico','essencial','equilibrado','superior']);
      expect(copy.calculator.error.trim().length).toBeGreaterThan(6);
      expect(copy.paragraph).toContain('{{context}}');
    }
  });

  it('localiza a calculadora sem misturar seus identificadores de API', async () => {
    const { getICCRIWidgetCopy } = await import('@/data/iccriPageI18n');
    expect(getICCRIWidgetCopy('fr').calculator.title).toContain('Calculateur');
    expect(getICCRIWidgetCopy('zh-CN').calculator.title).toContain('计算器');
    expect(getICCRIWidgetCopy('en').calculator.error).not.toContain('preço');
    expect(getICCRIWidgetCopy('es').calculator.title).toContain('Calculadora');
  });
});
