import React from 'react';
import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConsultoriaArquitetura, { ETAPAS, MODALIDADES, FAQ } from '@/pages/ConsultoriaArquitetura';

vi.mock('@/components/SEO', () => ({ default: () => null }));

vi.mock('@/lib/motion-lite', () => {
  const strip = ({ initial, animate, exit, transition, whileInView, whileHover, whileTap, viewport, variants, layout, ...rest }) => rest;
  const make = (Tag) => ({ children, ...props }) => <Tag {...strip(props)}>{children}</Tag>;
  return { motion: new Proxy({}, { get: (_target, tag) => make(tag) }) };
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <ConsultoriaArquitetura />
    </MemoryRouter>
  );

afterEach(() => cleanup());

describe('landing /consultoria-arquitetura', () => {
  it('renderiza h1 e os CTAs para solicitar consultoria', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Decida certo/);
    const ctas = screen.getAllByRole('link', { name: /Solicitar consultoria/ });
    expect(ctas.length).toBeGreaterThanOrEqual(2);
    ctas.forEach((a) => expect(a.getAttribute('href')).toBe('/solicite-proposta'));
  });

  it('mostra as 4 etapas do metodo e as 3 modalidades', () => {
    renderPage();
    expect(ETAPAS.map((e) => e.titulo)).toEqual(['Atendimento', 'Briefing', 'Diagnóstico', 'Solução']);
    expect(MODALIDADES).toHaveLength(3);
    MODALIDADES.forEach((m) => expect(screen.getByText(m.titulo)).toBeTruthy());
  });

  it('declara o que nao esta incluido e nao inventa preco', () => {
    renderPage();
    expect(screen.getByText(/O que não está incluído/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/R\$\s?\d/);
    expect(FAQ.length).toBeGreaterThanOrEqual(4);
  });

  it('nao usa travessao nem emoji no texto', () => {
    const src = readFileSync('src/pages/ConsultoriaArquitetura.jsx', 'utf8');
    expect(src).not.toMatch(/\u2014/);
    expect(src).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('a rota esta registrada no App', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    expect(app).toMatch(/path="\/consultoria-arquitetura"/);
  });
});
