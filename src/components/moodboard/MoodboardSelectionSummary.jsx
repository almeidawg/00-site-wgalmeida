import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from '@/lib/motion-lite';
import { CheckCircle2, Layers, Trophy } from 'lucide-react';
import { useMoodboard } from '@/contexts/MoodboardContext';
import { getStyleImageUrl } from '@/data/styleImageManifest';
import { useTranslation } from 'react-i18next';

const Step = ({ num, label, done, children }) => (
  <div className="flex gap-3 items-start">
    <div className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center transition-all duration-500 ${done ? 'bg-wg-orange text-white shadow-[0_0_8px_rgba(242,92,38,0.5)]' : 'border border-white/10 text-slate-700'}`}>
      {done ? <CheckCircle2 className="w-3 h-3" /> : <span className="text-[8px] font-bold">{num}</span>}
    </div>
    <div className="flex-1 min-w-0">
      <p className={`text-[9px] font-bold uppercase tracking-widest mb-1.5 transition-colors ${done ? 'text-white' : 'text-slate-600'}`}>{label}</p>
      {children}
    </div>
  </div>
);

const StyleThumb = ({ style }) => {
  const url = getStyleImageUrl?.({ slug: style.slug, variant: 'card' }) || style.image || '/images/banners/MARCENARIA.webp';
  return (
    <motion.div
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="relative w-8 h-8 rounded-lg overflow-hidden border border-white/10 flex-shrink-0"
      title={style.title || style.name}
    >
      <img src={url} alt={style.title} className="w-full h-full object-cover" />
    </motion.div>
  );
};

const ColorSwatch = ({ color }) => (
  <motion.div
    initial={{ scale: 0 }}
    animate={{ scale: 1 }}
    transition={{ type: 'spring', stiffness: 300 }}
    className="w-5 h-5 rounded-full border border-white/10 flex-shrink-0 shadow-md"
    style={{ backgroundColor: color }}
    title={color}
  />
);

const ImageThumb = ({ img }) => {
  const src = img.thumb || img.url || '';
  return (
    <motion.div
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="relative w-8 h-8 rounded-lg overflow-hidden border border-white/10 flex-shrink-0 bg-slate-900"
    >
      {src ? (
        <img src={src} alt={img.name || ''} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-slate-700">
          <Layers className="w-3 h-3" />
        </div>
      )}
    </motion.div>
  );
};

const MoodboardSelectionSummary = ({ compact = false, onTabChange, activeTab } = {}) => {
  const { t, i18n } = useTranslation();
  const { colors, styles, customImages, totalBudget, budgetTier } = useMoodboard();
  const prevCountRef = useRef(0);
  const [pulse, setPulse] = useState(false);

  const assets = customImages.filter(i => i.source === 'upload' || ['upload', 'local', 'url'].includes(i.type));
  const decor = customImages.filter(i => !assets.includes(i) && i.category === 'decor');
  const finishes = customImages.filter(i => !assets.includes(i) && i.category === 'finishes');

  const totalCount = styles.length + colors.length + customImages.length;
  const maxSteps = 5;
  const completedSteps = [
    styles.length > 0,
    colors.length > 0,
    finishes.length > 0,
    decor.length > 0,
    assets.length > 0,
  ].filter(Boolean).length;
  const progress = Math.round((completedSteps / maxSteps) * 100);

  useEffect(() => {
    if (totalCount > prevCountRef.current) {
      setPulse(true);
      const timer = setTimeout(() => setPulse(false), 800);
      prevCountRef.current = totalCount;
      return () => clearTimeout(timer);
    }
    prevCountRef.current = totalCount;
  }, [totalCount]);

  const formattedBudget = totalBudget > 0
    ? new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language || 'pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(totalBudget)
    : null;

  if (compact) {
    const steps = [
      { id: 'styles', label: t('moodboardCore.summary.styles'), done: styles.length > 0 },
      { id: 'colors', label: t('moodboardCore.summary.colors'), done: colors.length > 0 },
      { id: 'finishes', label: t('moodboardCore.summary.finishes'), done: finishes.length > 0 },
      { id: 'decor', label: t('moodboardCore.summary.decor'), done: decor.length > 0 },
      { id: 'assets', label: t('moodboardCore.summary.references'), done: assets.length > 0 },
    ];
    return <div data-testid="studio-summary" className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
        <span className="flex items-center gap-2"><Layers className="h-4 w-4 text-wg-orange" />{t('moodboardCore.summary.title')}</span>
        <span role="status" aria-live="polite" className="font-medium tabular-nums">{completedSteps}/{maxSteps}</span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {steps.map((step, index) => <button key={step.id} type="button" onClick={() => onTabChange?.(step.id)}
          aria-label={step.label + ' ' + (index + 1) + '/' + maxSteps} aria-current={activeTab === step.id ? 'step' : undefined}
          className={`flex min-h-11 min-w-0 items-center justify-center rounded-md border text-xs font-medium ${step.done ? 'border-wg-orange/60 bg-wg-orange/15 text-orange-300' : 'border-white/15 text-slate-300'} ${activeTab === step.id ? 'ring-1 ring-wg-orange' : ''}`}>
          {step.done ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
        </button>)}
      </div>
    </div>;
  }

  return (
    <motion.div
      animate={pulse ? { boxShadow: '0 0 0 2px rgba(242,92,38,0.5)' } : { boxShadow: '0 0 0 0px rgba(242,92,38,0)' }}
      transition={{ duration: 0.4 }}
      className="bg-[#0d0d0f] border border-white/5 rounded-2xl p-4 space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-wg-orange" />
          <span className="text-[9px] font-bold uppercase tracking-[0.3em] text-slate-400">{t('moodboardCore.summary.title')}</span>
        </div>
        <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${progress === 100 ? 'bg-wg-orange text-white' : 'bg-white/5 text-slate-500'}`}>
          {completedSteps}/{maxSteps}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-0.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-wg-orange rounded-full"
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>

      {/* Steps */}
      <div className="space-y-3">
        {/* Step 1: Estilos */}
        <Step num={1} label={t('moodboardCore.summary.styles')} done={styles.length > 0}>
          <AnimatePresence>
            {styles.length > 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-1.5 flex-wrap">
                {styles.slice(0, 3).map(s => <StyleThumb key={s.slug || s.id} style={s} />)}
              </motion.div>
            ) : (
              <p className="text-[8px] text-slate-700">{t('moodboardCore.summary.noStyles')}</p>
            )}
          </AnimatePresence>
        </Step>

        {/* Step 2: Paleta */}
        <Step num={2} label={t('moodboardCore.summary.colors')} done={colors.length > 0}>
          <AnimatePresence>
            {colors.length > 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-1.5 flex-wrap">
                {colors.slice(0, 8).map(c => <ColorSwatch key={c} color={c} />)}
              </motion.div>
            ) : (
              <p className="text-[8px] text-slate-700">{t('moodboardCore.summary.definePalette')}</p>
            )}
          </AnimatePresence>
        </Step>

        {/* Step 3: Acabamentos */}
        <Step num={3} label={t('moodboardCore.summary.finishes')} done={finishes.length > 0}>
          <AnimatePresence>
            {finishes.length > 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-1.5 flex-wrap">
                {finishes.slice(0, 5).map((img, i) => <ImageThumb key={img.id || i} img={img} />)}
                {finishes.length > 5 && (
                  <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[7px] text-slate-500 font-bold">
                    +{finishes.length - 5}
                  </div>
                )}
              </motion.div>
            ) : (
              <p className="text-[8px] text-slate-700">{t('moodboardCore.summary.findFinishes')}</p>
            )}
          </AnimatePresence>
        </Step>

        {/* Step 4: Decoração */}
        <Step num={4} label={t('moodboardCore.summary.decor')} done={decor.length > 0}>
          <AnimatePresence>
            {decor.length > 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-1.5 flex-wrap">
                {decor.slice(0, 5).map((img, i) => <ImageThumb key={img.id || i} img={img} />)}
              </motion.div>
            ) : (
              <p className="text-[8px] text-slate-700">{t('moodboardCore.summary.addDecor')}</p>
            )}
          </AnimatePresence>
        </Step>

        {/* Step 5: Ativos */}
        <Step num={5} label={t('moodboardCore.summary.references')} done={assets.length > 0}>
          <AnimatePresence>
            {assets.length > 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-1.5 flex-wrap">
                {assets.slice(0, 5).map((img, i) => <ImageThumb key={img.id || i} img={img} />)}
              </motion.div>
            ) : (
              <p className="text-[8px] text-slate-700">{t('moodboardCore.summary.uploadReferences')}</p>
            )}
          </AnimatePresence>
        </Step>
      </div>

      {/* Budget summary */}
      {formattedBudget && budgetTier && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-t border-white/5 pt-3 flex items-center justify-between"
        >
          <div>
            <p className="text-[7px] uppercase tracking-widest text-slate-600 mb-0.5">{t('moodboardCore.summary.investment')}</p>
            <p className="text-sm font-medium text-white">{formattedBudget}</p>
          </div>
          <div
            className="px-2 py-1 rounded-lg text-[7px] font-bold uppercase tracking-widest"
            style={{ backgroundColor: `${budgetTier.color}20`, color: budgetTier.color, border: `1px solid ${budgetTier.color}30` }}
          >
            <Trophy className="w-2.5 h-2.5 inline mr-1" />
            {budgetTier.label}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};

export default MoodboardSelectionSummary;