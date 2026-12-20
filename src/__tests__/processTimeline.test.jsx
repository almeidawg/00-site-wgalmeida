import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Process from '@/pages/Process';

vi.mock('@/components/SEO', () => ({ default: () => null }));

vi.mock('@/components/ResponsiveWebpImage', () => ({
  default: (props) => <img alt={props.alt || ''} />,
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal()),
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'pt', resolvedLanguage: 'pt' } }),
}));

afterEach(() => cleanup());

function renderProcess() {
  return render(
    <MemoryRouter>
      <Process />
    </MemoryRouter>,
  );
}

function setScenario(container, projectType, area) {
  const label = projectType === 'build' ? 'Construção' : 'Reforma';
  fireEvent.click(screen.getAllByRole('button', { name: label })[0]);
  fireEvent.change(container.querySelector('input[type="range"]'), { target: { value: String(area) } });
}

function readTotals(container) {
  const weeks = Number(container.querySelector('.text-5xl').textContent.trim().split(/\s+/)[0]);
  const monthsText = screen.getByTestId('process-iccri-months').textContent;
  const months = Number(monthsText.trim().split(/\s+/)[0].replace(',', '.'));
  return { weeks, months, monthsText };
}

describe('timeline de /processo proporcional a metragem (ICCRI)', () => {
  it('reforma de 160 m2 fica perto de 21 semanas', () => {
    const { container } = renderProcess();
    setScenario(container, 'reform', 160);
    const { weeks, months } = readTotals(container);
    expect(weeks).toBeGreaterThanOrEqual(20);
    expect(weeks).toBeLessThanOrEqual(22);
    expect(months).toBeCloseTo(4.9, 1);
  });

  it('reforma de 20 m2 fica perto de 8 semanas', () => {
    const { container } = renderProcess();
    setScenario(container, 'reform', 20);
    const { weeks } = readTotals(container);
    expect(weeks).toBeGreaterThanOrEqual(7);
    expect(weeks).toBeLessThanOrEqual(9);
  });

  it('reforma de 500 m2 respeita o teto de 12 meses (~52 semanas)', () => {
    const { container } = renderProcess();
    setScenario(container, 'reform', 500);
    const { weeks, months } = readTotals(container);
    expect(months).toBe(12);
    expect(weeks).toBeGreaterThanOrEqual(51);
    expect(weeks).toBeLessThanOrEqual(53);
  });

  it('construcao de 20 m2 respeita o piso de 6 meses (~26 semanas)', () => {
    const { container } = renderProcess();
    setScenario(container, 'build', 20);
    const { weeks, months } = readTotals(container);
    expect(months).toBe(6);
    expect(weeks).toBeGreaterThanOrEqual(25);
    expect(weeks).toBeLessThanOrEqual(27);
  });

  it('construcao de 500 m2 respeita o teto de 24 meses (~104 semanas)', () => {
    const { container } = renderProcess();
    setScenario(container, 'build', 500);
    const { weeks, months } = readTotals(container);
    expect(months).toBe(24);
    expect(weeks).toBeGreaterThanOrEqual(103);
    expect(weeks).toBeLessThanOrEqual(105);
  });

  it('o total nunca diminui quando a metragem aumenta, nos dois tipos', () => {
    const areas = [20, 50, 100, 160, 200, 300, 400, 500];
    for (const projectType of ['reform', 'build']) {
      const { container, unmount } = renderProcess();
      let previous = -Infinity;
      for (const area of areas) {
        setScenario(container, projectType, area);
        const { weeks } = readTotals(container);
        expect(weeks).toBeGreaterThanOrEqual(previous);
        previous = weeks;
      }
      unmount();
    }
  });

  it('mostra a faixa do perfil ICCRI e mantem o texto de transparencia atualizado nos dois idiomas', () => {
    const { container } = renderProcess();
    setScenario(container, 'reform', 160);
    expect(readTotals(container).monthsText).toContain('dentro da faixa do perfil (2 a 8 meses)');
    expect(screen.getByTestId('process-estimate-note').textContent).toContain('metodologia interna WG (ICCRI)');
    const processSource = readFileSync(join(process.cwd(), 'src/pages/Process.jsx'), 'utf8');
    expect(processSource).toContain('WG internal methodology (ICCRI)');
    expect(processSource).not.toContain('calculadas localmente a partir da metodologia WG Almeida');
  });

  it('avisa quando a metragem esta fora da faixa do perfil, sem contradizer o numero exibido', () => {
    const { container } = renderProcess();
    setScenario(container, 'reform', 500);
    const reform = readTotals(container);
    expect(reform.months).toBe(12);
    expect(reform.monthsText).toContain('além da faixa do perfil (2 a 8 meses)');
    expect(reform.monthsText).toContain('limitada a 1 a 12 meses');
    setScenario(container, 'build', 20);
    const build = readTotals(container);
    expect(build.months).toBe(6);
    expect(build.monthsText).toContain('limitada a 6 a 24 meses');
  });

  it('usa virgula decimal em pt-BR', () => {
    const { container } = renderProcess();
    setScenario(container, 'reform', 160);
    expect(readTotals(container).monthsText).toMatch(/^\d+,\d meses/);
  });
});
