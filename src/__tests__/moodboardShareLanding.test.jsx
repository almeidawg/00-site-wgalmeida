import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import MoodboardShare from '@/pages/MoodboardShare';

const link = data => '/moodboard/share?v=' + encodeURIComponent(btoa(encodeURIComponent(JSON.stringify(data))));
const open = data => render(
  <HelmetProvider>
    <MemoryRouter initialEntries={[link(data)]}>
      <Routes><Route path="/moodboard/share" element={<MoodboardShare />} /></Routes>
    </MemoryRouter>
  </HelmetProvider>
);
const img = (name, extra) => ({ u: 'https://http2.mlstatic.com/' + name + '.webp', t: name, ...extra });

describe('landing de compartilhamento', () => {
  it('usa o nome do projeto e nao mostra o cabecalho antigo', () => {
    open({ p: 'Casa da Serra', n: 'Marina', c: [], s: [], i: [] });
    expect(screen.getAllByText('Casa da Serra').length).toBeGreaterThan(0);
    expect(screen.queryByText(/A Alma do Projeto/i)).toBeNull();
    expect(screen.queryByText(/Dossiê Técnico de Projeto/i)).toBeNull();
  });

  it('apresenta decoracao e acabamento e deixa material de obra de fora', () => {
    open({ p: 'X', c: [], s: [], i: [
      img('Torneira Gourmet', { k: 'finishes', c: 'metais' }),
      img('Cocotte Le Creuset', { k: 'decor', c: 'utensilios' }),
      img('Conduite Tigre', { k: 'finishes', c: 'eletrica' }),
      img('Caixa de Luz 4x2', { k: 'finishes', c: 'eletrica' }),
    ] });
    expect(screen.getByAltText('Torneira Gourmet')).toBeTruthy();
    expect(screen.getByAltText('Cocotte Le Creuset')).toBeTruthy();
    expect(screen.queryByAltText('Conduite Tigre')).toBeNull();
    expect(screen.queryByAltText('Caixa de Luz 4x2')).toBeNull();
  });

  it('avisa quando um link antigo traz referencia nao suportada', () => {
    open({ p: 'X', c: [], s: [], i: [img('ok'), { u: 'http://exemplo.com/a.jpg', t: 'insegura' }] });
    expect(screen.getByRole('note').textContent).toMatch(/1 referência/);
  });
});
