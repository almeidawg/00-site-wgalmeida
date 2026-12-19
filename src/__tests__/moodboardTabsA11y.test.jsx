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
