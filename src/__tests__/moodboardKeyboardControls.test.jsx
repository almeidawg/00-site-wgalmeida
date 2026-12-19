import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ColorPicker from '@/components/moodboard/ColorPicker';
import StyleCard from '@/components/moodboard/StyleCard';

describe('moodboard nested keyboard controls', () => {
  it('defers offscreen style images while keeping keyboard selection and loading on intersection', () => {
    let notify;
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal('IntersectionObserver', class { constructor(callback) { notify = callback; } observe = observe; disconnect = disconnect; });
    try {
      const style = {id:'boho',slug:'boho',name:'Boho',image:'/images/estilos/boho.webp'};
      const change = vi.fn();
      const {unmount}=render(<StyleCard style={style} isSelected={false} onSelect={change}/>);
      const card=screen.getByRole('button',{name:'Selecionar estilo Boho'});
      expect(card).toBeInTheDocument();
      expect(screen.queryByRole('img',{name:'Boho'})).not.toBeInTheDocument();
      expect(observe).toHaveBeenCalledTimes(1);
      act(()=>notify([{isIntersecting:true}]));
      expect(screen.getByRole('img',{name:'Boho'})).toBeInTheDocument();
      fireEvent.keyDown(card,{key:'Enter'});
      expect(change).toHaveBeenCalledWith(style);
      unmount();expect(disconnect).toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
  it('does not let the style card cancel keyboard activation of the favorite button', () => {
    const onSelect = vi.fn();
    const onFavorite = vi.fn();
    const style = {
      id: 'boho',
      slug: 'boho',
      name: 'Boho',
      image: '/images/estilos/boho.webp',
      tags: ['acolhedor'],
    };

    render(
      <StyleCard
        style={style}
        isSelected={false}
        onSelect={onSelect}
        onFavorite={onFavorite}
      />
    );

    const favoriteButton = screen.getByRole('button', {
      name: 'Adicionar Boho dos favoritos',
    });

    expect(fireEvent.keyDown(favoriteButton, { key: 'Enter', code: 'Enter' })).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(favoriteButton);
    expect(onFavorite).toHaveBeenCalledWith(style);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('does not let the color swatch cancel keyboard activation of the remove button', () => {
    const onColorsChange = vi.fn();

    render(
      <ColorPicker
        selectedColors={['#112233']}
        onColorsChange={onColorsChange}
      />
    );

    const removeButton = screen.getByRole('button', {
      name: 'Remover cor #112233',
    });

    expect(fireEvent.keyDown(removeButton, { key: ' ', code: 'Space' })).toBe(true);
    expect(onColorsChange).not.toHaveBeenCalled();

    fireEvent.click(removeButton);
    expect(onColorsChange).toHaveBeenCalledWith([]);
  });
  it('shows selected colors without the redundant style tags section', () => {
    render(<ColorPicker selectedColors={['#112233']} onColorsChange={vi.fn()} />);
    expect(screen.queryByText('Inspirado nos Estilos')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Boho' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remover cor #112233' })).toBeInTheDocument();
    expect(screen.getByRole('region',{name:'Ferramentas de cores'})).toContainElement(screen.getByRole('button',{name:'Upload'}));
    expect(screen.getByRole('region',{name:'Ferramentas de cores'})).toContainElement(screen.getByRole('button',{name:'Link / URL'}));
    expect(screen.getByRole('region',{name:'Ferramentas de cores'})).toContainElement(screen.getByRole('textbox',{name:'Código hexadecimal da cor personalizada'}));
  });
});
