import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConsultoriaArquitetura from '@/pages/ConsultoriaArquitetura';
import { ETAPAS, FAQ, MODALIDADES } from '@/data/consultoriaArquitetura';

const read = (file) => readFileSync(join(process.cwd(), file), 'utf8');
const pageSource = read('src/pages/ConsultoriaArquitetura.jsx');
const dataSource = read('src/data/consultoriaArquitetura.js');
const appSource = read('src/App.jsx');
const seoSource = read('src/data/seoConfig.js');

vi.mock('@/components/SEO', () => ({ default: () => null }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <ConsultoriaArquitetura />
    </MemoryRouter>
  );

afterEach(() => cleanup());

describe('landing /consultoria-arquitetura', () => {
  it('renderiza h1 e CTAs como links validos (sem botao dentro de link)', () => {
    const { container } = renderPage();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Decida certo/);
    const ctas = screen.getAllByRole('link', { name: /Solicitar consultoria/ });
    expect(ctas.length).toBeGreaterThanOrEqual(2);
    ctas.forEach((a) => expect(a.getAttribute('href')).toBe('/solicite-proposta'));
    expect(container.querySelectorAll('a button').length).toBe(0);
  });

  it('mostra as 4 etapas do metodo e as 3 modalidades', () => {
    renderPage();
    expect(ETAPAS.map((e) => e.titulo)).toEqual(['Atendimento', 'Briefing', 'Diagnóstico', 'Solução']);
    expect(MODALIDADES).toHaveLength(3);
    MODALIDADES.forEach((m) => expect(screen.getByText(m.titulo)).toBeTruthy());
  });

  it('declara o que nao esta incluido, nao inventa preco e define o ICCRI como metodologia interna', () => {
    renderPage();
    expect(screen.getByText(/O que não está incluído/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/R\$\s?\d/);
    expect(document.body.textContent).toContain('metodologia interna WG, ICCRI');
    expect(FAQ.length).toBeGreaterThanOrEqual(4);
  });

  it('imagem decorativa do hero tem alt vazio', () => {
    const { container } = renderPage();
    expect(container.querySelector('img').getAttribute('alt')).toBe('');
  });

  it('nao usa travessao nem emoji no texto', () => {
    [pageSource, dataSource].forEach((src) => {
      expect(src).not.toMatch(/\u2014/);
      expect(src).not.toMatch(/\p{Extended_Pictographic}/u);
    });
  });

  it('a rota esta registrada no App e no seoConfig', () => {
    expect(appSource).toMatch(/path="\/consultoria-arquitetura"/);
    expect(seoSource).toMatch(/"\/consultoria-arquitetura": page\(/);
  });
});
