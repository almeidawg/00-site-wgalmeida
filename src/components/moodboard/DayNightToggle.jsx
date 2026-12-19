import React from 'react';
import { Moon, Sun } from 'lucide-react';

export default function DayNightToggle({ theme, onToggle, className = '' }) {
  const isDay = theme === 'day';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isDay}
      aria-label={isDay ? 'Mudar para modo noite' : 'Mudar para modo dia'}
      title={isDay ? 'Modo noite' : 'Modo dia'}
      className={'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:text-white ' + className}
    >
      {isDay ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
    </button>
  );
}
