import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({ seo: [] }));

vi.mock('@/components/SEO', () => ({
  default: (props) => {
    captured.seo.push(props);
    return null;
  },
}));

vi.mock('@/components/ResponsiveWebpImage', () => ({
  default: (props) => <img alt={props.alt || ''} />,
}));

vi.mock('@/lib/motion-lite', () => {
  const strip = ({ initial, animate, exit, transition, whileInView, whileHover, whileTap, viewport, variants, layout, ...rest }) => rest;
  const make = (Tag) => ({ children, ...props }) => <Tag {...strip(props)}>{children}</Tag>;
  return {
    motion: new Proxy({}, { get: (_target, tag) => make(tag) }),
    AnimatePresence: ({ children }) => <>{children}</>,
  };
});

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useTranslation: () => ({ t: (key) => key, i18n: { language: 'pt', resolvedLanguage: 'pt' } }),
  };
});

// O bloco do ICCRI so lista as ferramentas com a liberacao comercial ligada; o teste forca
// esse estado para nao passar sem exercitar a lista.
vi.mock('@/data/iccriPageI18n', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, ICCRI_COMMERCIAL_RELEASE_ENABLED: true };
});

import { ROOM_VISUALIZER_ENABLED } from '@/data/featureFlags';
import Footer from '@/components/layout/Footer';
import ICCRILinksBlock from '@/components/ICCRILinksBlock';
import MoodboardExport from '@/components/moodboard/MoodboardExport';
import FAQPage from '@/pages/FAQ';
import BuildTech from '@/pages/BuildTech';

// Verifica o que o visitante e o rastreador realmente recebem: destinos renderizados e o
// schema emitido, nao a presenca do nome da chave no codigo-fonte.
const enabled = ROOM_VISUALIZER_ENABLED;
const visualizerHrefs = (container) =>
  [...container.querySelectorAll('a[href]')]
    .map((a) => a.getAttribute('href'))
    .filter((href) => /room-visualizer|visualizador-ambientes/i.test(href));
const inRouter = (ui) => <MemoryRouter>{ui}</MemoryRouter>;

beforeEach(() => {
  captured.seo.length = 0;
});
afterEach(() => cleanup());

describe(`links e schema do visualizador renderizados (${enabled ? 'ligado' : 'oculto'})`, () => {
  it('rodape', () => {
    const { container } = render(inRouter(<Footer />));
    expect(visualizerHrefs(container).length > 0).toBe(enabled);
  });

  it('bloco de links do ICCRI (lista completa de ferramentas renderizada)', () => {
    const { container } = render(inRouter(<ICCRILinksBlock />));
    expect(container.querySelectorAll('a[href]').length).toBeGreaterThan(5);
    expect(container.querySelector('a[href="/moodboard-generator"]')).toBeTruthy();
    expect(visualizerHrefs(container).length > 0).toBe(enabled);
  });

  it('CTA da exportacao do moodboard', () => {
    const { container } = render(inRouter(<MoodboardExport colors={[]} styles={[]} onExport={vi.fn()} />));
    expect(visualizerHrefs(container).length > 0).toBe(enabled);
  });

  it('FAQ: links, resposta visivel e schema FAQPage emitido', () => {
    const { container } = render(inRouter(<FAQPage />));
    expect(visualizerHrefs(container).length > 0).toBe(enabled);
    const faqProps = captured.seo.find((p) => p.schema);
    expect(faqProps).toBeTruthy();
    expect(/room visualizer/i.test(JSON.stringify(faqProps.schema))).toBe(enabled);
    expect(/room visualizer/i.test(container.textContent)).toBe(enabled);
  });

  it('BuildTech: schema emitido nao cita o aplicativo quando oculto', () => {
    const { container } = render(inRouter(<BuildTech />));
    // A pagina nao tem link proprio para o visualizador: nenhum quando oculto.
    if (!enabled) expect(visualizerHrefs(container)).toHaveLength(0);
    const props = captured.seo.find((p) => Array.isArray(p.schema));
    expect(props).toBeTruthy();
    expect(/room-visualizer/i.test(JSON.stringify(props.schema))).toBe(enabled);
  });
});
