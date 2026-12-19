import { useCallback, useEffect, useState } from 'react';

const KEY = 'wg-moodboard-theme';
const read = () => {
  try { return window.localStorage.getItem(KEY) === 'day' ? 'day' : 'night'; } catch { return 'night'; }
};

// Alterna entre noite (padrao) e dia. O modo dia aplica a classe wg-day no <html>;
// o CSS correspondente fica em index.css. A escolha persiste no navegador.
export default function useDayNight() {
  const [theme, setTheme] = useState(read);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('wg-day', theme === 'day');
    try { window.localStorage.setItem(KEY, theme); } catch { /* armazenamento indisponivel */ }
    return () => root.classList.remove('wg-day');
  }, [theme]);

  const toggle = useCallback(() => setTheme(current => (current === 'day' ? 'night' : 'day')), []);
  return { theme, toggle };
}
