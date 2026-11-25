import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from '@/lib/motion-lite';
import { ChevronDown, Check } from 'lucide-react';
import { normalizeLanguageTag } from '@/i18n';

const languages = [
  { code: 'pt-BR', name: 'Português', short: 'PT' },
  { code: 'en', name: 'English', short: 'EN' },
  { code: 'es', name: 'Español', short: 'ES' },
  { code: 'fr', name: 'Français (bêta)', short: 'FR', partial: true },
  { code: 'zh-CN', name: '简体中文（测试版）', short: '中', partial: true },
];

const partialNotice = {
  fr: 'Traduction en cours : certaines pages restent en anglais.',
  'zh-CN': '部分页面仍显示英文，翻译正在完善。',
};

const LanguageFlag = ({ code }) => (
  <svg viewBox="0 0 30 20" className="h-4 w-6 shrink-0 overflow-hidden rounded-[2px] shadow-sm" aria-hidden="true" focusable="false">
    {code === 'pt-BR' ? <>
      <path fill="#009739" d="M0 0h30v20H0z"/>
      <path fill="#FEDD00" d="m15 2 12 8-12 8L3 10z"/>
      <circle fill="#002776" cx="15" cy="10" r="5.3"/>
      <path fill="none" stroke="#fff" strokeWidth="1.15" d="M10 8.6q5-1 10 3"/>
    </> : code === 'en' ? <>
      <path fill="#fff" d="M0 0h30v20H0z"/>
      {Array.from({ length: 7 }, (_, i) => <path key={i} fill="#B31942" d={`M0 ${i * 20 / 6.5}h30v1.54H0z`}/>)}
      <path fill="#0A3161" d="M0 0h13v10.77H0z"/>
      {Array.from({ length: 9 }, (_, row) => Array.from({ length: row % 2 ? 5 : 6 }, (_, col) => <circle key={`${row}-${col}`} fill="#fff" cx={1.1 + col * 2.15 + (row % 2 ? 1.05 : 0)} cy={0.65 + row * 1.18} r=".3"/>))}
    </> : code === 'es' ? <>
      <path fill="#AA151B" d="M0 0h30v20H0z"/>
      <path fill="#F1BF00" d="M0 5h30v10H0z"/>
      <path fill="#AA151B" d="M7 8h4v4a2 2 0 0 1-4 0z"/>
      <path fill="#fff" d="M8 9h1v3H8z"/>
    </> : code === 'fr' ? <>
      <path fill="#0055A4" d="M0 0h10v20H0z"/>
      <path fill="#fff" d="M10 0h10v20H10z"/>
      <path fill="#EF4135" d="M20 0h10v20H20z"/>
    </> : <>
      <path fill="#DE2910" d="M0 0h30v20H0z"/>
      <path fill="#FFDE00" d="m6 2.4 1.05 3.23h3.4l-2.75 2 1.05 3.23L6 8.86l-2.75 2 1.05-3.23-2.75-2h3.4z"/>
      <circle cx="12" cy="3" r=".8" fill="#FFDE00"/>
      <circle cx="14" cy="6" r=".8" fill="#FFDE00"/>
      <circle cx="13" cy="9" r=".8" fill="#FFDE00"/>
      <circle cx="10" cy="11" r=".8" fill="#FFDE00"/>
    </>}
  </svg>
);

const LanguageSelector = ({ variant = 'default', buttonClassName = '' }) => {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const activeLanguageCode = normalizeLanguageTag(i18n.resolvedLanguage || i18n.language);

  const currentLanguage = languages.find((lang) => lang.code === activeLanguageCode) || languages[0];

  const changeLanguage = async (langCode) => {
    const nextLanguage = normalizeLanguageTag(langCode);
    if (nextLanguage === activeLanguageCode) {
      setIsOpen(false);
      return;
    }
    await i18n.changeLanguage(nextLanguage);
    setIsOpen(false);

    // Atualização reativa: sem recarregar a página ou reiniciar o vídeo de entrada.
    try {
      window.localStorage.setItem('i18nextLng', nextLanguage);
    } catch {
      // O navegador pode bloquear storage; a seleção vale durante esta sessão.
    }
  };

  // Variante compacta para mobile
  if (variant === 'compact') {
    return (
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('header.selectLanguage', { defaultValue: 'Selecionar idioma' })}>
        {languages.map((lang) => (
          <button
            type="button"
            key={lang.code}
            onClick={() => changeLanguage(lang.code)}
            aria-pressed={activeLanguageCode === lang.code}
            className={`min-h-11 min-w-11 rounded-xl border flex items-center justify-center px-3 text-xs font-semibold transition-colors ${
              activeLanguageCode === lang.code
                ? 'border-wg-orange bg-wg-orange text-white'
                : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
            }`}
            title={lang.name}
            aria-label={`${t('header.selectLanguage', { defaultValue: 'Selecionar idioma' })}: ${lang.name}`}
          >
            <span className="mr-1"><LanguageFlag code={lang.code} /></span>
            {lang.short}
          </button>
        ))}
        {currentLanguage.partial && (
          <p role="status" className="w-full text-xs leading-snug text-white/70">{partialNotice[currentLanguage.code]}</p>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={variant === 'header' ? `flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-all backdrop-blur-xl ${buttonClassName}` : `flex min-h-11 items-center gap-2 px-3 py-2 rounded-lg transition-all ${
          variant === 'navbar'
            ? 'text-white/80 hover:text-white hover:bg-white/10'
            : 'text-wg-gray hover:text-wg-black hover:bg-gray-100'
        }`}
        aria-label={`${t('header.languageLabel', { defaultValue: 'Idioma' })}: ${currentLanguage.name}. ${t('header.selectLanguage', { defaultValue: 'Selecionar idioma' })}`}
        aria-expanded={isOpen}
        onKeyDown={(event) => { if (event.key === 'Escape') setIsOpen(false); }}
      >
        <LanguageFlag code={currentLanguage.code} />
        {variant !== 'header' && <span className="text-xs font-bold tracking-wide">{currentLanguage.short}</span>}
        {variant !== 'header' && <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Overlay para fechar ao clicar fora */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 mt-2 w-44 bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden z-[100]"
            >
              {languages.map((lang) => (
                <button
                type="button"
                key={lang.code}
                onClick={() => changeLanguage(lang.code)}
                aria-pressed={activeLanguageCode === lang.code}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                    activeLanguageCode === lang.code
                      ? 'bg-wg-orange/10 text-wg-orange'
                      : 'hover:bg-gray-50 text-wg-gray'
                  }`}
                >
                  <LanguageFlag code={lang.code} />
                  <span className="text-sm font-medium flex-1">{lang.name}</span>
                  {activeLanguageCode === lang.code && (
                    <Check className="w-4 h-4 text-wg-orange" />
                  )}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LanguageSelector;
