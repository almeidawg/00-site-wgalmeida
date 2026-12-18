import { afterEach, describe, expect, it } from 'vitest';
import i18n, { normalizeLanguageTag, SUPPORTED_LANGUAGES } from '@/i18n';
import ptBR from '@/i18n/locales/pt-BR.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';
import zhCN from '@/i18n/locales/zh-CN.json';

const localeBundles = { 'pt-BR': ptBR, en, es, fr, 'zh-CN': zhCN };

function stringPaths(value, path = '', result = {}) {
  if (typeof value === 'string') {
    result[path] = value;
  } else if (Array.isArray(value)) {
    value.forEach((entry, index) => stringPaths(entry, `${path}[${index}]`, result));
  } else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, entry]) =>
      stringPaths(entry, path ? `${path}.${key}` : key, result)
    );
  }
  return result;
}

function placeholders(value) {
  return [...value.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)]
    .map((match) => match[1].trim()).sort();
}


describe('governança de idiomas do site institucional WG', () => {
  afterEach(async () => {
    await i18n.changeLanguage('pt-BR');
  });

  it('suporta os cinco idiomas e normaliza os códigos regionais aceitos', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(['pt-BR', 'en', 'es', 'fr', 'zh-CN']);
    expect(normalizeLanguageTag('fr-FR')).toBe('fr');
    expect(normalizeLanguageTag('fr-CA')).toBe('fr');
    expect(normalizeLanguageTag('zh-Hans')).toBe('zh-CN');
    expect(normalizeLanguageTag('zh-SG')).toBe('zh-CN');
    expect(normalizeLanguageTag('zh_CN')).toBe('zh-CN');
    expect(normalizeLanguageTag('zh-Hant')).toBe('pt-BR');
    expect(normalizeLanguageTag('en-US')).toBe('en');
  });

  it('muda o conteúdo principal e o idioma do documento para francês sem recarga', async () => {
    await i18n.changeLanguage('fr');
    expect(i18n.t('home.hero.title')).toBe('Architecture · Ingénierie · Menuiserie.');
    expect(i18n.t('nav.projects')).toBe('Projets');
    expect(i18n.t('header.languageLabel')).toBe('Langue du site');
    expect(document.documentElement.lang).toBe('fr');
  });

  it('muda o conteúdo principal e o idioma do documento para chinês simplificado', async () => {
    await i18n.changeLanguage('zh-CN');
    expect(i18n.t('home.hero.title')).toBe('建筑设计 · 工程施工 · 定制木作。');
    expect(i18n.t('nav.contact')).toBe('联系我们');
    expect(i18n.t('header.languageLabel')).toBe('网站语言');
    expect(document.documentElement.lang).toBe('zh-CN');
  });

  it('preserva placeholders durante a tradução', async () => {
    await i18n.changeLanguage('fr');
    expect(i18n.t('projectGallery.goToPage', { page: 7 })).toBe('Aller à la page 7');
    await i18n.changeLanguage('zh-CN');
    expect(i18n.t('projectGallery.goToPage', { page: 7 })).toBe('前往第 7 页');
  });

  it('usa os textos efetivamente traduzidos de cada idioma, sem fallback indevido', async () => {
    await i18n.changeLanguage('en');
    const englishTitle = i18n.t('home.dashboard.title');
    await i18n.changeLanguage('fr');
    expect(i18n.t('home.dashboard.title')).toBe(fr.home.dashboard.title);
    expect(i18n.t('home.dashboard.title')).not.toBe(englishTitle);
    await i18n.changeLanguage('zh-CN');
    expect(i18n.t('home.dashboard.title')).toBe(zhCN.home.dashboard.title);
    expect(i18n.t('home.dashboard.title')).not.toBe(englishTitle);
  });

  it('mantém todos os 1168 caminhos de texto e os mesmos placeholders em cada locale', () => {
    const reference = stringPaths(ptBR);
    expect(Object.keys(reference)).toHaveLength(1168);
    for (const [locale, bundle] of Object.entries(localeBundles)) {
      const translated = stringPaths(bundle);
      expect(Object.keys(translated).sort(), `Paridade de chaves em ${locale}`).toEqual(Object.keys(reference).sort());
      for (const [path, original] of Object.entries(reference)) {
        expect(translated, `Chave ausente em ${locale}: ${path}`).toHaveProperty([path]);
        expect(placeholders(translated[path]), `Parâmetros incorretos em ${locale}: ${path}`).toEqual(placeholders(original));
      }
    }
  });

  it('preserva identificadores de portfólio, categorias, cores e índices de projetos', () => {
    for (const [locale, bundle] of Object.entries(localeBundles)) {
      expect(bundle.projectsPage.projects.map((project) => project.id), locale)
        .toEqual(ptBR.projectsPage.projects.map((project) => project.id));
      expect(bundle.projectsPage.projects.map((project) => project.category), locale)
        .toEqual(ptBR.projectsPage.projects.map((project) => project.category));
      expect(bundle.brandPage.colors.map((color) => color.hex), locale)
        .toEqual(ptBR.brandPage.colors.map((color) => color.hex));
    }
  });

  it('não regressa o idioma padrão nem os idiomas anteriores', async () => {
    await i18n.changeLanguage('pt-BR');
    expect(i18n.t('home.hero.title')).toBe('Arquitetura · Engenharia · Marcenaria.');
    await i18n.changeLanguage('en');
    expect(i18n.t('home.hero.title')).toBe('Architecture · Engineering · Carpentry.');
    await i18n.changeLanguage('es');
    expect(i18n.t('home.hero.title')).toBe('Arquitectura · Ingeniería · Carpintería.');
  });

  it('oferece marketing da Home e títulos SEO locais nos cinco idiomas', async () => {
    for (const [locale, bundle] of Object.entries(localeBundles)) {
      await i18n.changeLanguage(locale);
      expect(i18n.t('homeUi.iccri.title')).toBe(bundle.homeUi.iccri.title);
      for (const key of ['kicker', 'strip', 'stripCta', 'simulate', 'open']) {
        expect(bundle.homeUi.iccri[key], locale + ':' + key).toBeTruthy();
        expect(i18n.t('homeUi.iccri.' + key)).toBe(bundle.homeUi.iccri[key]);
      }
      expect(i18n.t('home.hero.ctaPrimary')).toBe(bundle.home.hero.ctaPrimary);
      expect(i18n.t('home.hero.ctaSecondary')).toBe(bundle.home.hero.ctaSecondary);
      expect(i18n.t('homeUi.styles.cards.minimalismo.name')).toBe(bundle.homeUi.styles.cards.minimalismo.name);
      expect(i18n.t('homeUi.moodboard.primary')).toBe(bundle.homeUi.moodboard.primary);
      expect(i18n.t('seoRoutes.architecture.title')).toBe(bundle.seoRoutes.architecture.title);
      expect(i18n.t('seoRoutes.brand.description')).toBe(bundle.seoRoutes.brand.description);
    }
  });

  it('mantém os controles fundamentais do Moodboard localizados e reativos em cinco idiomas', async () => {
    for (const [locale, bundle] of Object.entries(localeBundles)) {
      await i18n.changeLanguage(locale);
      expect(i18n.t('moodboardCore.studio.prompt')).toBe(bundle.moodboardCore.studio.prompt);
      for (const key of ['conflictTitle','conflictHelp','conflictExport','conflictLoad','conflictConfirm','conflictLeave']) {
        expect(i18n.t('moodboardCore.studio.'+key)).toBe(bundle.moodboardCore.studio[key]);
        expect(bundle.moodboardCore.studio[key]).toBeTruthy();
      }
      expect(i18n.t('moodboardCore.layout.finishesTab')).toBe(bundle.moodboardCore.layout.finishesTab);
      expect(i18n.t('moodboardCore.grid.filterPlaceholder')).toBe(bundle.moodboardCore.grid.filterPlaceholder);
      expect(i18n.t('moodboardCore.grid.categories.contemporaneo')).toBe(bundle.moodboardCore.grid.categories.contemporaneo);
      expect(i18n.t('moodboardCore.summary.title')).toBe(bundle.moodboardCore.summary.title);
      expect(i18n.t('moodboardCore.card.selectStyle', { name: 'Japandi' })).toContain('Japandi');
    }
  });
  it('mantém as 111 traduções conectadas completas e interpoladas em todos os idiomas', async () => {
    for (const [locale, bundle] of Object.entries(localeBundles)) {
      expect(Object.keys(bundle.moodboardConnected)).toHaveLength(111);
      await i18n.changeLanguage(locale);
      for (const [key, value] of Object.entries(bundle.moodboardConnected)) {
        const params = Object.fromEntries(placeholders(value).map(name => [name, 'QA42']));
        const translated = i18n.t('moodboardConnected.' + key, params);
        expect(translated).toBe(value.replace(/\{\{\s*([^}]+?)\s*\}\}/g, 'QA42'));
        expect(translated).not.toContain('{{');
      }
    }
  });
});