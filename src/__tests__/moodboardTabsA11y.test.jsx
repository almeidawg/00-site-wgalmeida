import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MoodboardStudioLayout from '@/components/moodboard/MoodboardStudioLayout';

const setup = (activeTab = 'styles') => {
  const onTabChange = vi.fn();
  render(
    <MemoryRouter>
      <MoodboardStudioLayout activeTab={activeTab} onTabChange={onTabChange} renderCanvas={() => <div>canvas</div>}>
        <p>conteudo</p>
      </MoodboardStudioLayout>
    </MemoryRouter>
  );
  return onTabChange;
};

describe('abas do Studio (teclado)', () => {
  it('expoe tablist, tabs e tabpanel', () => {
    setup();
    expect(screen.getByRole('tablist')).toBeTruthy();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('tabindex')).toBe('-1');
    expect(screen.getByRole('tabpanel')).toBeTruthy();
  });

  it('seta direita avanca, esquerda volta e Home/End vao as pontas', () => {
    const onTabChange = setup('styles');
    const [first] = screen.getAllByRole('tab');
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(onTabChange).toHaveBeenLastCalledWith('colors');
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(onTabChange).toHaveBeenLastCalledWith('assets');
    fireEvent.keyDown(first, { key: 'End' });
    expect(onTabChange).toHaveBeenLastCalledWith('assets');
    fireEvent.keyDown(first, { key: 'Home' });
    expect(onTabChange).toHaveBeenLastCalledWith('styles');
  });
});

describe('modo foco (tela cheia)', () => {
  it('esconde o painel ao entrar e restaura ao sair, mesmo sem API de tela cheia', async () => {
    setup();
    const enter = screen.getByRole('button', { name: /Entrar em tela cheia|Enter fullscreen|fullscreen/i });
    expect(enter.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(enter);
    const exit = await screen.findByRole('button', { name: /Sair da tela cheia|Exit fullscreen|fullscreen/i });
    expect(exit.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(exit);
    expect((await screen.findAllByRole('tab')).length).toBe(5);
  });
});
