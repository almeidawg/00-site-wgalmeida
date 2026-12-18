import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkHideToolLinks from '../lib/remarkHideToolLinks.js';

// Renderiza o Markdown pelo mesmo caminho do Blog (ReactMarkdown + remarkGfm + plugin),
// com o estado explicito, sem depender da constante do repositorio.
const render = (md, enabled = false) =>
  renderToStaticMarkup(
    <ReactMarkdown remarkPlugins={[remarkGfm, [remarkHideToolLinks, { enabled }]]}>{md}</ReactMarkdown>,
  );
const hidesVisualizer = (html) => !/room(-|%2d)visualizer|visualizador-ambientes/i.test(html);

const DESTINATIONS = [
  '/room-visualizer',
  '/tools/room-visualizer',
  '/visualizador-ambientes',
  '/room-visualizer?utm_source=blog',
  '/room-visualizer/',
  '/room-visualizer#topo',
  '/Room-Visualizer',
  'https://wgalmeida.com.br/room-visualizer',
  'https://www.wgalmeida.com.br/tools/room-visualizer?x=1',
  '/visualizador-ambientes/',
  '/room%2Dvisualizer',
  '/room-visualizer/index.html',
];

describe('filtro de links do visualizador na renderizacao (desligado)', () => {
  it.each(DESTINATIONS)('link inline avulso em lista some com o item: %s', (destination) => {
    const html = render(`- [Moodboard](/moodboard)\n- [Abrir](${destination})\n- [Contato](/contato)`);
    expect(hidesVisualizer(html)).toBe(true);
    expect(html).toContain('href="/moodboard"');
    expect(html).toContain('href="/contato"');
    expect(html.match(/<li>/g)).toHaveLength(2);
  });

  it.each(DESTINATIONS)('link inline no meio da frase vira texto: %s', (destination) => {
    const html = render(`Use o [Moodboard](/moodboard) e o [Room Visualizer](${destination}) no briefing.`);
    expect(hidesVisualizer(html)).toBe(true);
    expect(html).toContain('href="/moodboard"');
    expect(html).toContain('Room Visualizer');
    expect(html).toContain('no briefing.');
  });

  it('URL pelada (GFM) sozinha na linha some; no meio da frase some sem deixar a URL', () => {
    const solo = render('Antes.\n\nhttps://wgalmeida.com.br/room-visualizer\n\nDepois.');
    expect(hidesVisualizer(solo)).toBe(true);
    expect(solo).toContain('Antes.');
    expect(solo).toContain('Depois.');
    expect(solo.match(/<p>/g)).toHaveLength(2);

    const inline = render('Veja https://wgalmeida.com.br/room-visualizer agora.');
    expect(hidesVisualizer(inline)).toBe(true);
    expect(inline).toContain('Veja');
    expect(inline).toContain('agora.');
  });

  it('autolink <...> some', () => {
    expect(hidesVisualizer(render('- <https://wgalmeida.com.br/tools/room-visualizer>\n- [x](/contato)'))).toBe(true);
  });

  it('link de referencia: completo, colapsado e atalho, com a definicao removida', () => {
    const md = [
      'A [ferramenta][viz] aqui.',
      '',
      '- [Visualizador][viz]',
      '- [viz][]',
      '- [Contato](/contato)',
      '',
      'Por fim [viz] e fim.',
      '',
      '[viz]: /room-visualizer?utm=1',
    ].join('\n');
    const html = render(md);
    expect(hidesVisualizer(html)).toBe(true);
    expect(html).toContain('ferramenta');
    expect(html).toContain('href="/contato"');
    expect(html.match(/<li>/g)).toHaveLength(1);
  });

  it('item avulso em negrito ou italico tambem some', () => {
    const html = render('- **[Abrir](/room-visualizer)**\n- _[Abrir](/tools/room-visualizer)_\n- [ok](/contato)');
    expect(hidesVisualizer(html)).toBe(true);
    expect(html.match(/<li>/g)).toHaveLength(1);
  });

  it('lista que fica vazia sai inteira, sem <ul> vazio', () => {
    const html = render('Texto.\n\n- [Abrir](/room-visualizer)\n- [Abrir](/tools/room-visualizer)\n\nFim.');
    expect(html).not.toContain('<ul');
    expect(html).toContain('Texto.');
    expect(html).toContain('Fim.');
  });

  it('titulo e celula de tabela mantem o texto', () => {
    const html = render('## [Room Visualizer](/room-visualizer)\n\n| a | b |\n|---|---|\n| [Abrir](/room-visualizer) | x |');
    expect(hidesVisualizer(html)).toBe(true);
    expect(html).toContain('<h2>Room Visualizer</h2>');
    expect(html).toContain('Abrir');
  });

  it('aceita titulo opcional no link', () => {
    const html = render('Veja [o app](/room-visualizer "Visualizador") hoje.');
    expect(hidesVisualizer(html)).toBe(true);
    expect(html).toContain('Veja o app hoje.');
  });

  it.each([
    'https://outrosite.com/room-visualizer',
    'https://wgalmeida.com.br/room-visualizer-guia',
    'https://wgalmeida.com.br.evil.com/room-visualizer',
    '/blog/room-visualizer',
    'mailto:contato@wgalmeida.com.br',
  ])('nao toca em destino diferente: %s', (destination) => {
    const html = render(`- [Abrir](${destination})\n\nTexto [ref][r].\n\n[r]: ${destination}`);
    expect(html).toContain(`href="${destination}"`);
    expect(html.match(/<li>/g)).toHaveLength(1);
  });

  it('URL pelada de outro dominio e preservada como link', () => {
    expect(render('Veja https://outrosite.com/room-visualizer ok.')).toContain('href="https://outrosite.com/room-visualizer"');
  });
});

describe('filtro de links do visualizador na renderizacao (ligado)', () => {
  it('nao altera nada quando o visualizador esta ligado', () => {
    const md = '- [Abrir](/room-visualizer)\n\nVeja https://wgalmeida.com.br/room-visualizer e [x][r].\n\n[r]: /tools/room-visualizer';
    const html = render(md, true);
    expect(html).toContain('href="/room-visualizer"');
    expect(html).toContain('href="https://wgalmeida.com.br/room-visualizer"');
    expect(html).toContain('href="/tools/room-visualizer"');
  });
});
