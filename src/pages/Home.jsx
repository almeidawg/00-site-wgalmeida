import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import Seo from '@/components/SEO';
import { Link } from 'react-router-dom';
import { motion } from '@/lib/motion-lite';
import {
  ArrowRight,
  Building2,
  MessageSquare,
  FileText,
  Calculator,
  HardHat,
  Sofa,
  CheckCircle2,
  Monitor,
  Calendar,
  Camera,
  MessagesSquare,
  FolderOpen,
  Palette,
  TrendingUp
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import AnimatedStrokes from '@/components/AnimatedStrokes';

import HeroVideo from '@/components/HeroVideo';

const ProjectGallery = lazy(() => import('@/components/ProjectGallery'));
const HomeColorTransformer = lazy(() => import('@/components/home/HomeColorTransformer'));
const GoogleReviewsBadge = lazy(() => import('@/components/GoogleReviewsBadge'));
import { Trans, useTranslation } from 'react-i18next';
import { SCHEMAS } from '@/data/schemaConfig';
import { buildUnsplashSrcSet, normalizeUnsplashImageUrl } from '@/lib/unsplash';
import { withBasePath } from '@/utils/assetPaths';
import { trackCtaClick } from '@/lib/analytics';
import { COMPANY, PRODUCT_URLS } from '@/data/company';

const editorialScale = {
  kicker: 'text-[11px] font-light uppercase tracking-[0.18em]',
  title: 'text-[22px] leading-tight text-wg-black md:text-[28px]',
  body: 'text-[15px] leading-[1.75] text-[#4C4C4C]'
};

const buildHomeStyleCardImage = (url) => ({
  src: normalizeUnsplashImageUrl(url, { width: 400, height: 500, quality: 58 }),
  srcSet: buildUnsplashSrcSet(url, [
    { width: 240, height: 300, quality: 50, descriptor: '240w' },
    { width: 320, height: 400, quality: 55, descriptor: '320w' },
    { width: 400, height: 500, quality: 58, descriptor: '400w' },
  ]),
});

const HOME_STYLE_CARD_IMAGES = {
  minimalismo: buildHomeStyleCardImage('https://images.unsplash.com/photo-1600210491892-03d54c0aaf87'),
  moderno: buildHomeStyleCardImage('https://images.unsplash.com/photo-1586023492125-27b2c045efd7'),
  industrial: buildHomeStyleCardImage('https://images.unsplash.com/photo-1600607687939-ce8a6c25118c'),
  contemporaneo: buildHomeStyleCardImage('https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3'),
  japandi: buildHomeStyleCardImage('https://images.unsplash.com/photo-1600585152220-90363fe7e115'),
  classico: buildHomeStyleCardImage('https://images.unsplash.com/photo-1506744038136-46273834b3fb'),
};

const logosNucleos = [
  { src: withBasePath('/Logos/logo-arquitetura-84.webp'), alt: 'Logo WG Arquitetura', href: '/arquitetura' },
  { src: withBasePath('/Logos/logo-engenharia-84.webp'), alt: 'Logo WG Engenharia', href: '/engenharia' },
  { src: withBasePath('/Logos/logo-marcenaria-84.webp'), alt: 'Logo WG Marcenaria', href: '/marcenaria' },
];

const logoStackAlignment = ['md:items-start', 'md:items-center', 'md:items-end'];

const ENGINEERING_BANNER_SRC = withBasePath('/images/banners/ENGENHARIA.webp');
const ENGINEERING_BANNER_SRCSET = [
  `${withBasePath('/images/banners/ENGENHARIA-640.webp')} 640w`,
  `${withBasePath('/images/banners/ENGENHARIA-960-opt.webp')} 960w`,
  `${withBasePath('/images/banners/ENGENHARIA-1280.webp')} 1280w`,
  `${ENGINEERING_BANNER_SRC} 1920w`,
].join(', ');

const EVF_URL = `${PRODUCT_URLS.obraeasy}/evf4`;

const LAZY_SECTION_VISIBILITY_OPTIONS = { rootMargin: '320px 0px', threshold: 0.01 };


const useVisibilityFlag = (options) => {
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!sectionRef.current || visible) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      options
    );

    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [visible, options]);

  return [sectionRef, visible];
};

const Home = () => {
  const { t } = useTranslation();
  const [projectGalleryRef, projectGalleryVisible] = useVisibilityFlag(LAZY_SECTION_VISIBILITY_OPTIONS);
  const [reviewsRef, reviewsVisible] = useVisibilityFlag(LAZY_SECTION_VISIBILITY_OPTIONS);


  const institutionalFacts = [
    { value: '2011', label: t('home.stats.since') },
    { value: '3', label: t('home.stats.nuclei') },
    { value: 'Turnkey', label: t('home.stats.turnkey') },
  ];

  // Etapas do processo / Metodologia
  const metodologia = [
    { icon: MessageSquare, title: t('home.methodology.steps.0.title'), desc: t('home.methodology.steps.0.desc') },
    { icon: FileText, title: t('home.methodology.steps.1.title'), desc: t('home.methodology.steps.1.desc') },
    { icon: Calculator, title: t('home.methodology.steps.2.title'), desc: t('home.methodology.steps.2.desc') },
    { icon: HardHat, title: t('home.methodology.steps.3.title'), desc: t('home.methodology.steps.3.desc') },
    { icon: Sofa, title: t('home.methodology.steps.4.title'), desc: t('home.methodology.steps.4.desc') },
    { icon: CheckCircle2, title: t('home.methodology.steps.5.title'), desc: t('home.methodology.steps.5.desc') },
  ];

  // Funcionalidades da área do cliente
  const clientAreaFeatures = [
    { icon: Calendar, title: t('home.dashboard.features.0') },
    { icon: Monitor, title: t('home.dashboard.features.1') },
    { icon: Camera, title: t('home.dashboard.features.2') },
    { icon: MessagesSquare, title: t('home.dashboard.features.3') },
    { icon: FolderOpen, title: t('home.dashboard.features.4') },
  ];

  return (
    <>
      <Seo
        pathname="/"
        schema={[SCHEMAS.knowledgeGraph, SCHEMAS.website, SCHEMAS.localBusiness, SCHEMAS.breadcrumbHome]}
      />

      {/* ========== HERO SECTION COM VÍDEO ========== */}
      <section className="wg-page-hero wg-page-hero--full hero-under-header bg-wg-black">
        <HeroVideo />
        <div className="pointer-events-none absolute inset-0 z-[8] opacity-80 mix-blend-screen">
          <AnimatedStrokes variant="beams" opacity={0.32} count={4} duration={3.8} />
        </div>
        <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-wg-black/40 via-wg-black/60 to-wg-black/80"></div>

        <div className="container-custom">
          <div className="wg-page-hero-content home-hero-content px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2, ease: 'easeOut' }}
            className="home-hero-overline mb-1 flex items-center justify-center gap-4 text-wg-orange"
          >
            <span className="hidden h-px w-10 bg-current/50 sm:block" />
            <span className="wg-page-hero-kicker home-hero-kicker text-wg-orange/95">
              {t('home.hero.eyebrow')}
            </span>
            <span className="hidden h-px w-10 bg-current/50 sm:block" />
          </motion.div>

          {/* H1 Principal - Responsivo para mobile */}
          <motion.h1
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.3, ease: 'easeOut' }}
            className="home-hero-title"
          >
            {t('home.hero.title').replace(/[.。]\s*$/, '').split('·').map((unit) => unit.trim()).filter(Boolean).map((unit, index) => (
              <React.Fragment key={unit}>
                {index > 0 ? ' ' : null}
                <span className="inline-flex items-center whitespace-nowrap">
                  <span aria-hidden="true" data-hero-unit-dot={index} className={`mr-[0.22em] inline-block h-[0.26em] w-[0.26em] shrink-0 rounded-full ring-1 ring-white/50 ${['bg-wg-green', 'bg-wg-blue', 'bg-wg-brown'][index] || 'bg-wg-orange'}`} />
                  {unit}
                </span>
              </React.Fragment>
            ))}
          </motion.h1>

          <div className="home-hero-support-block max-w-5xl mx-auto mt-12">
          {/* Subtítulo */}
          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.6, ease: 'easeOut' }}
            className="home-hero-subtitle px-4 mb-10 text-lg md:text-xl tracking-wide opacity-80"
          >
            {t('home.hero.subtitle', { defaultValue: 'Um ecossistema completo para construir com excelência.' })}
          </motion.p>

          {/* CTAs — Distribuição Ampla */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 1.35 }}
            className="flex flex-row flex-nowrap items-center justify-center gap-3 pt-4 sm:gap-8"
          >
            <Button asChild size="sm" className="home-hero-button home-hero-button-primary !h-auto !min-h-[44px] !px-5 !py-2.5 md:!px-6">
              <Link to="/solicite-proposta" onClick={() => trackCtaClick({ ctaId: 'home_hero_proposal', ctaLabel: t('home.hero.ctaPrimary'), ctaContext: 'home_hero', ctaDestination: '/solicite-proposta' })}>
                {t('home.hero.ctaPrimary')} <ArrowRight className="ml-2 w-5 h-5" />
              </Link>
            </Button>
            <Button asChild size="sm" className="home-hero-button home-hero-button-secondary !h-auto !min-h-[44px] !px-5 !py-2.5 md:!px-6">
              <Link to="/projetos" onClick={() => trackCtaClick({ ctaId: 'home_hero_projects', ctaLabel: t('home.hero.ctaSecondary'), ctaContext: 'home_hero', ctaDestination: '/projetos' })}>
                {t('home.hero.ctaSecondary')}
              </Link>
            </Button>
          </motion.div>
          </div>
          </div>
        </div>
      </section>

      {/* Planning entry point, available to every visitor. */}
      <div className="bg-wg-black border-b border-white/10 py-3 px-4">
        <div className="container-custom flex flex-wrap items-center justify-between gap-3">
          <p className="text-white text-sm font-light">{t('homeUi.iccri.strip')}</p>
          <a href={EVF_URL} target="_blank" rel="noopener noreferrer"
            onClick={() => trackCtaClick({ ctaId: 'home_evf_strip', ctaLabel: t('homeUi.iccri.stripCta'), ctaContext: 'home_evf_strip', ctaDestination: EVF_URL })}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-wg-orange-dark px-5 py-2 text-sm text-white transition-colors hover:bg-[#9d3f16]">
            {t('homeUi.iccri.stripCta')} <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* ========== MARCOS INSTITUCIONAIS VERIFICADOS ========== */}
      <section className="py-6 bg-wg-gray-light">
        <div className="container-custom">
          <div className="grid grid-cols-3 gap-3 md:gap-8">
            {institutionalFacts.map((fact, index) => (
              <motion.div
                key={fact.value}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
                className="text-center"
              >
                <div className="text-3xl md:text-4xl lg:text-5xl font-inter font-light text-wg-orange-dark mb-1">
                  {fact.value}
                </div>
                <p className="text-sm md:text-base text-wg-gray font-light">{fact.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== BLOCO ICCRI (AUTORIDADE + AQUISICAO) ========== */}
      <section className="py-10 bg-white border-y border-[#ECEFF3]">
        <div className="container-custom">
          <div className="rounded-2xl border border-[#DCE3EE] bg-[#F8FAFC] p-6 md:p-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8">
                <span className="text-wg-orange-dark font-bold text-[10px] tracking-[0.3em] uppercase mb-4 block">
                  {t('homeUi.iccri.kicker')}
                </span>
                <h2 className="wg-heading-display text-2xl md:text-3xl font-light text-wg-black mb-4 tracking-tight">
                  {t('homeUi.iccri.title')}
                </h2>
                <p className="text-[15px] md:text-base leading-relaxed text-[#4C4C4C] mb-5">
                  {t('homeUi.iccri.description')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-[#334155]">
                  <p className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-wg-orange" />
                    {t('homeUi.iccri.cost')}
                  </p>
                  <p className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-700" />
                    {t('homeUi.iccri.business')}
                  </p>
                  <p className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    {t('homeUi.iccri.value')}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-3">
                <a href={EVF_URL} target="_blank" rel="noopener noreferrer"
                  onClick={() => trackCtaClick({ ctaId: 'home_iccri_obraeasy', ctaLabel: t('homeUi.iccri.simulate'), ctaContext: 'home_iccri_block', ctaDestination: EVF_URL })}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-wg-orange-dark px-4 py-3 text-sm text-white hover:bg-[#9d3f16]">
                  {t('homeUi.iccri.simulate')} <ArrowRight className="w-4 h-4 shrink-0" />
                </a>
                <Link to="/iccri"
                  onClick={() => trackCtaClick({ ctaId: 'home_iccri_index', ctaLabel: t('homeUi.iccri.open'), ctaContext: 'home_iccri_block', ctaDestination: '/iccri' })}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-3 text-center text-sm text-wg-blue underline underline-offset-4">
                  {t('homeUi.iccri.open')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core services: clear routes before inspiration tools. */}
      <section className="py-10 md:py-14 bg-white" aria-labelledby="home-specialties-title">
        <div className="container-custom">
          <h2 id="home-specialties-title" className="wg-heading-display text-2xl md:text-3xl text-wg-black text-center mb-7">{t('footer.units')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { key: 'architecture', href: '/arquitetura', icon: Building2, description: 'architecturePage.hero.subtitle' },
              { key: 'engineering', href: '/engenharia', icon: HardHat, description: 'units.engineering.subtitle' },
              { key: 'carpentry', href: '/marcenaria', icon: Sofa, description: 'carpentryPage.hero.subtitle' },
            ].map(({ key, href, icon: Icon, description }) => (
              <Link key={key} to={href} onClick={() => trackCtaClick({ ctaId: 'home_service_' + key, ctaLabel: t('nav.' + key), ctaContext: 'home_specialties', ctaDestination: href })}
                className="group flex flex-col rounded-xl border border-[#DCE3EE] p-5 md:p-6 hover:border-wg-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-wg-orange">
                <Icon className="w-6 h-6 mb-4 text-wg-orange" aria-hidden="true" />
                <h3 className="text-xl font-light text-wg-black mb-3">{t('nav.' + key)}</h3>
                <p className="wg-text-body flex-1">{t(description)}</p>
                <span className="flex justify-end mt-4 text-wg-orange" aria-hidden="true"><ArrowRight className="w-5 h-5" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ========== CARDS DE ESTILOS EM DESTAQUE ========== */}
      <section className="pt-6 pb-0 bg-white">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-8"
          >
            <h2 className="wg-heading-display text-2xl md:text-3xl text-wg-black mb-2">
              {t('homeUi.styles.title')}
            </h2>
            <p className="wg-text-body">{t('homeUi.styles.subtitle')}</p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {/* Minimalismo */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0 }}
            >
              <Link to="/estilos/minimalismo" className="group block">
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                  <img
                    src={HOME_STYLE_CARD_IMAGES.minimalismo.src}
                    srcSet={HOME_STYLE_CARD_IMAGES.minimalismo.srcSet}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 20vw"
                    width="400"
                    height="500"
                    alt={t('homeUi.styles.cards.minimalismo.name')}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex gap-1 mb-2">
                      {['#FFFFFF', '#000000', '#808080'].map((color) => (
                        <div key={color} className="w-4 h-4 rounded-full border border-white/50" style={{ backgroundColor: color }} />
                      ))}
                    </div>
                    <h3 className="text-white font-light text-lg">{t('homeUi.styles.cards.minimalismo.name')}</h3>
                    <p className="text-white/70 text-xs line-clamp-2">{t('homeUi.styles.cards.minimalismo.description')}</p>
                  </div>
                </div>
              </Link>
            </motion.div>

            {/* Moderno */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <Link to="/estilos/moderno" className="group block">
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                  <img
                    src={HOME_STYLE_CARD_IMAGES.moderno.src}
                    srcSet={HOME_STYLE_CARD_IMAGES.moderno.srcSet}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 20vw"
                    width="400"
                    height="500"
                    alt={t('homeUi.styles.cards.moderno.name')}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex gap-1 mb-2">
                      {['#2C3E50', '#ECF0F1', '#3498DB'].map((color) => (
                        <div key={color} className="w-4 h-4 rounded-full border border-white/50" style={{ backgroundColor: color }} />
                      ))}
                    </div>
                    <h3 className="text-white font-light text-lg">{t('homeUi.styles.cards.moderno.name')}</h3>
                    <p className="text-white/70 text-xs line-clamp-2">{t('homeUi.styles.cards.moderno.description')}</p>
                  </div>
                </div>
              </Link>
            </motion.div>

            {/* Industrial */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <Link to="/estilos/industrial" className="group block">
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                  <img
                    src={HOME_STYLE_CARD_IMAGES.industrial.src}
                    srcSet={HOME_STYLE_CARD_IMAGES.industrial.srcSet}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 20vw"
                    width="400"
                    height="500"
                    alt={t('homeUi.styles.cards.industrial.name')}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex gap-1 mb-2">
                      {['#2C2C2C', '#B87333', '#708090'].map((color) => (
                        <div key={color} className="w-4 h-4 rounded-full border border-white/50" style={{ backgroundColor: color }} />
                      ))}
                    </div>
                    <h3 className="text-white font-light text-lg">{t('homeUi.styles.cards.industrial.name')}</h3>
                    <p className="text-white/70 text-xs line-clamp-2">{t('homeUi.styles.cards.industrial.description')}</p>
                  </div>
                </div>
              </Link>
            </motion.div>

            {/* Contemporâneo */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
            >
              <Link to="/estilos/contemporaneo" className="group block">
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                  <img
                    src={HOME_STYLE_CARD_IMAGES.contemporaneo.src}
                    srcSet={HOME_STYLE_CARD_IMAGES.contemporaneo.srcSet}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 20vw"
                    width="400"
                    height="500"
                    alt={t('homeUi.styles.cards.contemporaneo.name')}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex gap-1 mb-2">
                      {['#2F4F4F', '#FFFFFF', '#8B5E3C'].map((color) => (
                        <div key={color} className="w-4 h-4 rounded-full border border-white/50" style={{ backgroundColor: color }} />
                      ))}
                    </div>
                    <h3 className="text-white font-light text-lg">{t('homeUi.styles.cards.contemporaneo.name')}</h3>
                    <p className="text-white/70 text-xs line-clamp-2">{t('homeUi.styles.cards.contemporaneo.description')}</p>
                  </div>
                </div>
              </Link>
            </motion.div>

            {/* Japandi */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
            >
              <Link to="/estilos/japandi" className="group block">
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                  <img
                    src={HOME_STYLE_CARD_IMAGES.japandi.src}
                    srcSet={HOME_STYLE_CARD_IMAGES.japandi.srcSet}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 16vw"
                    width="400"
                    height="500"
                    alt={t('homeUi.styles.cards.japandi.name')}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex gap-1 mb-2">
                      {['#F5F5DC', '#2F4F4F', '#D4C5B9'].map((color) => (
                        <div key={color} className="w-4 h-4 rounded-full border border-white/50" style={{ backgroundColor: color }} />
                      ))}
                    </div>
                    <h3 className="text-white font-light text-lg">{t('homeUi.styles.cards.japandi.name')}</h3>
                    <p className="text-white/70 text-xs line-clamp-2">{t('homeUi.styles.cards.japandi.description')}</p>
                  </div>
                </div>
              </Link>
            </motion.div>

            {/* Novo Card: Clássico */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
            >
              <Link to="/estilos/classico" className="group block">
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                  <img
                    src={HOME_STYLE_CARD_IMAGES.classico.src}
                    srcSet={HOME_STYLE_CARD_IMAGES.classico.srcSet}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 16vw"
                    width="400"
                    height="500"
                    alt={t('homeUi.styles.cards.classico.name')}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex gap-1 mb-2">
                      {['#E5C07B', '#A67C52', '#FFFFFF'].map((color) => (
                        <div key={color} className="w-4 h-4 rounded-full border border-white/50" style={{ backgroundColor: color }} />
                      ))}
                    </div>
                    <h3 className="text-white font-light text-lg">{t('homeUi.styles.cards.classico.name')}</h3>
                    <p className="text-white/70 text-xs line-clamp-2">{t('homeUi.styles.cards.classico.description')}</p>
                  </div>
                </div>
              </Link>
            </motion.div>
          </div>

          {/* Espaço entre cards e link */}
          <div className="h-6 md:h-8" />
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mt-0 mb-0"
          >
            <Link
              to="/revista-estilos"
              className="inline-flex items-center gap-2 text-wg-orange-dark hover:text-wg-black font-bold transition-all hover:gap-3"
              style={{ marginBottom: 0, paddingBottom: 0 }}
            >
              {t('homeUi.styles.all')}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>
      </section>

      <div className="wg-neon-divider" aria-hidden="true" />

      {/* ========== BLOCO TURN KEY PREMIUM ========== */}
      <section className="py-[68px] bg-wg-black text-white relative overflow-hidden">
        <div className="container-custom relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="max-w-4xl mx-auto text-center"
          >
            <span className="text-wg-orange font-light text-sm tracking-widest uppercase mb-4 block">
              {t('home.turnKey.kicker')}
            </span>
            <h2 className="wg-heading-display text-3xl md:text-4xl lg:text-5xl mb-8 leading-tight">
              {t('home.turnKey.title')}
            </h2>

            <div className="flex flex-col md:flex-row justify-center items-center gap-6 md:gap-12 mb-10">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-wg-green rounded-full"></div>
                <span className="text-xl font-light">{t('home.turnKey.points.0')}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-wg-blue rounded-full"></div>
                <span className="text-xl font-light">{t('home.turnKey.points.1')}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-wg-orange rounded-full"></div>
                <span className="text-xl font-light">{t('home.turnKey.points.2')}</span>
              </div>
            </div>

            <p className="text-lg text-white/70 leading-relaxed max-w-3xl mx-auto mb-8 font-light">
              {t('home.turnKey.paragraph')}
            </p>

            <p className="text-xl italic text-wg-orange">
              {t('home.turnKey.quote')}
            </p>
          </motion.div>
        </div>
      </section>

      {/* ========== BLOCO INSTITUCIONAL - QUEM SOMOS ========== */}
      <section className="pt-8 pb-8 bg-white relative overflow-hidden">
        {/* Efeito neon atrás do bloco, mas sem sobrepor o conteúdo */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none">
          <AnimatedStrokes variant="colorCycle" opacity={0.08} count={5} duration={4} />
        </div>
        <div className="container-custom relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <div className="wg-card-editorial">
              <div className="p-6 md:p-8">
                <div className="grid grid-cols-1 md:grid-cols-[72px_1fr] gap-6 md:gap-8">
                  <div className="md:h-full">
                    <div className="grid grid-cols-3 md:grid-cols-1 md:grid-rows-3 gap-2 md:gap-0 h-full">
                      {logosNucleos.map((logo, index) => (
                        <div
                          key={logo.alt}
                          className={`flex justify-center ${logoStackAlignment[index] || 'md:items-center'}`}
                        >
                          {logo.src ? (
                            <img
                              src={logo.src}
                              alt={logo.alt}
                              width="84"
                              height="84"
                              loading="lazy"
                              decoding="async"
                              className="w-12 md:w-full h-auto max-h-14 object-contain opacity-70 scale-[1.45]"
                            />
                          ) : (
                            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-wg-orange/30 text-[10px] font-light uppercase tracking-[0.08em] text-wg-orange md:h-14 md:w-14">
                              {logo.label}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="md:grid md:grid-rows-[auto_auto_auto] md:gap-4">
                    <div>
                      <p className={`mb-2 text-wg-gray ${editorialScale.kicker}`}>{t('home.about.kicker')}</p>
                      <h2 className={`mb-4 normal-case tracking-tight font-light ${editorialScale.title}`}>{t('home.about.title')}</h2>
                    </div>
                    <p className={editorialScale.body}>
                      {t('home.about.paragraphs.0')}
                    </p>
                    <p className={editorialScale.body}>
                      <Trans i18nKey="home.about.paragraphs.1">
                        Entregamos <strong className="font-light text-wg-black">controle, previsibilidade e tranquilidade</strong> para quem valoriza excelencia.
                      </Trans>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ========== BLOCO FERRAMENTA MOODBOARD ========== */}
      <section className="py-12 md:py-16 bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white relative overflow-hidden">
        {/* Background decorativo */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-32 h-32 rounded-full bg-wg-orange blur-3xl"></div>
          <div className="absolute bottom-10 right-10 w-40 h-40 rounded-full bg-wg-blue blur-3xl"></div>
        </div>

        <div className="container-custom relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Conteúdo */}
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="wg-heading-display text-3xl md:text-4xl lg:text-5xl mb-6 leading-tight">
                {t('homeUi.moodboard.before')} <span className="text-wg-orange">Moodboard</span> {t('homeUi.moodboard.after')}
              </h2>

              <p className="text-lg text-white/70 leading-relaxed mb-8 font-light">
                {t('homeUi.moodboard.description')}
              </p>

              <div className="flex flex-wrap gap-4 mb-8">
                <div className="flex items-center gap-2 text-white/80">
                  <CheckCircle2 className="w-5 h-5 text-wg-orange" />
                  <span className="text-sm">{t('homeUi.moodboard.benefit1')}</span>
                </div>
                <div className="flex items-center gap-2 text-white/80">
                  <CheckCircle2 className="w-5 h-5 text-wg-orange" />
                  <span className="text-sm">{t('homeUi.moodboard.benefit2')}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-8">
                <Button asChild className="bg-orange-600 hover:bg-orange-500 text-white font-bold h-14 px-10 rounded-full shadow-2xl shadow-orange-900/30 transition-all hover:scale-105">
                  <Link to="/moodboard">
                    <Palette className="w-5 h-5 mr-3" />
                    {t('homeUi.moodboard.primary')}
                    <ArrowRight className="ml-3 w-5 h-5" />
                  </Link>
                </Button>
                <Link
                  to="/solicite-proposta?service=Sistema%20de%20Experi%C3%AAncia%20Visual&context=moodboard"
                  className="inline-flex items-center justify-center px-10 h-14 bg-white/5 border border-white/10 rounded-full text-white text-sm font-bold backdrop-blur-2xl hover:bg-white/10 transition-all shadow-xl"
                >
                  {t('homeUi.moodboard.secondary')}
                </Link>
              </div>
            </motion.div>

            {/* Interactive Color Transformer */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative"
            >
              <Suspense fallback={<div className="aspect-video rounded-2xl bg-white/5 border border-white/10" />}>
                <HomeColorTransformer />
              </Suspense>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ========== BLOCO DESTAQUE - UNIDADE DE ENGENHARIA TURN KEY ========== */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container-custom">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 items-stretch">
            {/* Bloco Visual - Imagem com overlay */}
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              className="relative h-[400px] lg:h-auto lg:min-h-[500px] overflow-hidden rounded-t-2xl lg:rounded-l-2xl lg:rounded-tr-none"
            >
              <img
                src={ENGINEERING_BANNER_SRC}
                srcSet={ENGINEERING_BANNER_SRCSET}
                sizes="(max-width: 1024px) 100vw, 50vw"
                alt={t('home.turnKeyBlock.imageAlt')}
                className="w-full h-full object-cover"
                width="1920"
                height="1080"
                loading="lazy"
                decoding="async"
              />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-wg-blue/90 via-wg-blue/70 to-transparent" />

              {/* Badge Turn Key */}
              <div className="absolute bottom-8 left-8 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:left-8">
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.3 }}
                  className="wg-overlay-panel-dark p-6"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center">
                      <Building2 className="w-6 h-6 text-wg-blue" />
                    </div>
                    <div>
                      <p className="text-white/70 text-xs uppercase tracking-wider">{t('home.turnKeyBadge.label')}</p>
                      <p className="text-white font-inter font-light text-lg">{t('home.turnKeyBadge.unit')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-wg-orange rounded-full animate-pulse" />
                    <span className="text-white/90 text-sm font-light">{t('home.turnKeyBadge.tag')}</span>
                  </div>
                </motion.div>
              </div>
            </motion.div>

            {/* Bloco Conteúdo */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="bg-wg-blue text-white p-8 lg:p-12 rounded-b-2xl lg:rounded-r-2xl lg:rounded-bl-none flex flex-col justify-center"
            >
              <span className="text-wg-orange font-light text-sm tracking-widest uppercase mb-4 block">
                {t('home.turnKeyBlock.kicker')}
              </span>

              <h2 className="text-2xl md:text-3xl lg:text-4xl font-inter font-light mb-6 leading-tight tracking-tight">
                <Trans i18nKey="home.turnKeyBlock.title">
                  Do projeto a entrega,<br />
                  <span className="text-white/70">sem ruidos.</span>
                </Trans>
              </h2>

              <p className="text-white/80 leading-relaxed mb-6 font-light">
                {t('home.turnKeyBlock.paragraph')}
              </p>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="flex items-center gap-3">
                  <div className="wg-overlay-icon-dark h-8 w-8">
                    <CheckCircle2 className="w-4 h-4 text-wg-orange" />
                  </div>
                  <span className="text-sm text-white/90">{t('home.turnKeyBlock.benefits.0')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="wg-overlay-icon-dark h-8 w-8">
                    <CheckCircle2 className="w-4 h-4 text-wg-orange" />
                  </div>
                  <span className="text-sm text-white/90">{t('home.turnKeyBlock.benefits.1')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="wg-overlay-icon-dark h-8 w-8">
                    <CheckCircle2 className="w-4 h-4 text-wg-orange" />
                  </div>
                  <span className="text-sm text-white/90">{t('home.turnKeyBlock.benefits.2')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="wg-overlay-icon-dark h-8 w-8">
                    <CheckCircle2 className="w-4 h-4 text-wg-orange" />
                  </div>
                  <span className="text-sm text-white/90">{t('home.turnKeyBlock.benefits.3')}</span>
                </div>
              </div>

              <p className="text-lg italic text-wg-orange mb-8">
                {t('home.turnKeyBlock.quote')}
              </p>

              <Link to="/engenharia" className="inline-flex items-center gap-2 text-white font-light group">
                {t('home.turnKeyBlock.cta')}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-2 transition-transform" />
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ========== BLOCO METODOLOGIA (antes PROCESSO) ========== */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10"
          >
            <span className="text-wg-orange font-light text-sm tracking-widest uppercase mb-4 block">
              {t('home.methodology.kicker')}
            </span>
            <h2 className="wg-heading-display text-3xl md:text-4xl lg:text-5xl text-wg-black mb-4">
              {t('home.methodology.title')}
            </h2>
            <p className="wg-text-body max-w-2xl mx-auto">
              {t('home.methodology.subtitle')}
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {metodologia.map((step, index) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="text-center group"
              >
                <div className="relative mb-4">
                  <div className="w-16 h-16 mx-auto bg-slate-50 rounded-2xl flex items-center justify-center group-hover:bg-orange-500 transition-colors duration-500 border border-slate-100 group-hover:border-orange-400 shadow-sm">
                    <step.icon className="w-7 h-7 text-slate-800 group-hover:text-white transition-colors duration-300" />
                  </div>
                  <span className="absolute -top-2 -right-2 w-7 h-7 bg-orange-600 text-white text-[11px] font-bold rounded-full flex items-center justify-center shadow-lg border-2 border-white">
                    {index + 1}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1 normal-case tracking-tight">
                  {step.title}
                </h3>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="text-center mt-12"
          >
            <p className="text-xl italic text-orange-600 font-playfair">
              {t('home.methodology.quote')}
            </p>
          </motion.div>
        </div>
      </section>

      {/* ========== GALERIA DE PROJETOS ========== */}
      <section ref={projectGalleryRef} aria-label="Galeria de projetos">
        {projectGalleryVisible ? (
          <Suspense fallback={<div className="h-[560px] bg-slate-50" aria-hidden="true" />}>
            <ProjectGallery />
          </Suspense>
        ) : (
          <div className="h-[560px] bg-slate-50" aria-hidden="true" />
        )}
      </section>
      {/* ========== BLOCO EXPERIÊNCIA & TECNOLOGIA ========== */}
      <section className="py-12 md:py-16 relative overflow-hidden bg-gradient-to-br from-white via-wg-gray-light to-white">
        <div className="absolute -top-24 -right-20 h-72 w-72 rounded-full bg-wg-orange/10 blur-3xl"></div>
        <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-wg-blue/10 blur-3xl"></div>
        <div className="container-custom relative">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <span className="text-wg-orange font-poppins text-xs tracking-[0.35em] uppercase mb-4 block">
                {t('home.dashboard.kicker')}
              </span>
              <h2 className="wg-heading-display text-3xl md:text-5xl text-wg-black mb-6 leading-tight">
                {t('home.dashboard.title')}
              </h2>
              <p className="wg-text-body mb-8">
                {t('home.dashboard.paragraph')}
              </p>

              <div className="flex flex-wrap gap-3 mb-8">
                {clientAreaFeatures.map((feature, index) => (
                  <motion.div
                    key={feature.title}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.35, delay: index * 0.08 }}
                    className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 backdrop-blur border border-wg-black/5 shadow-sm"
                  >
                    <feature.icon className="w-4 h-4 text-wg-orange" />
                    <span className="text-xs font-light text-wg-black">{feature.title}</span>
                  </motion.div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white/90 border border-wg-black/5 p-4 shadow-sm">
                  <p className="text-xs uppercase tracking-[0.2em] text-wg-gray">{t('home.dashboard.cards.0.label')}</p>
                  <p className="text-base font-light text-wg-black mt-2">
                    {t('home.dashboard.cards.0.value')}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/90 border border-wg-black/5 p-4 shadow-sm">
                  <p className="text-xs uppercase tracking-[0.2em] text-wg-gray">{t('home.dashboard.cards.1.label')}</p>
                  <p className="text-base font-light text-wg-black mt-2">
                    {t('home.dashboard.cards.1.value')}
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              <div className="absolute -inset-6 rounded-3xl bg-wg-black/5 blur-2xl"></div>
              <div className="relative bg-white rounded-3xl shadow-2xl p-5 md:p-7 border border-wg-black/5">
                <div className="bg-wg-black rounded-2xl p-4 mb-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-red-500"></div>
                      <div className="w-3 h-3 rounded-full bg-wg-orange"></div>
                      <div className="w-3 h-3 rounded-full bg-green-500"></div>
                    </div>
                    <span className="text-white text-xs font-poppins tracking-[0.2em] uppercase">WG Easy</span>
                  </div>
                  <div className="mt-3 text-white/60 text-xs font-mono">{t('home.dashboard.systemUrl')}</div>
                </div>

                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="rounded-xl bg-wg-gray-light p-3">
                    <p className="text-[11px] text-wg-gray uppercase tracking-[0.2em]">{t('home.dashboard.panel.phase.label')}</p>
                    <p className="text-sm font-light text-wg-black mt-1">{t('home.dashboard.panel.phase.value')}</p>
                  </div>
                  <div className="rounded-xl bg-wg-gray-light p-3">
                    <p className="text-[11px] text-wg-gray uppercase tracking-[0.2em]">{t('home.dashboard.panel.deadline.label')}</p>
                    <p className="text-sm font-light text-wg-black mt-1">{t('home.dashboard.panel.deadline.value')}</p>
                  </div>
                  <div className="rounded-xl bg-wg-gray-light p-3">
                    <p className="text-[11px] text-wg-gray uppercase tracking-[0.2em]">{t('home.dashboard.panel.control.label')}</p>
                    <p className="text-sm font-light text-wg-black mt-1">{t('home.dashboard.panel.control.value')}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-wg-gray-light rounded-xl">
                    <span className="text-sm font-light">{t('home.dashboard.panel.items.0.label')}</span>
                    <span className="text-xs text-white bg-green-500 px-2 py-1 rounded">{t('home.dashboard.panel.items.0.status')}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-wg-gray-light rounded-xl">
                    <span className="text-sm font-light">{t('home.dashboard.panel.items.1.label')}</span>
                    <span className="text-xs text-white bg-wg-orange px-2 py-1 rounded">{t('home.dashboard.panel.items.1.status')}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-wg-gray-light rounded-xl">
                    <span className="text-sm font-light">{t('home.dashboard.panel.items.2.label')}</span>
                    <span className="text-xs text-wg-gray bg-gray-200 px-2 py-1 rounded">{t('home.dashboard.panel.items.2.status')}</span>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl bg-wg-black px-4 py-4 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-white/60">{t('home.dashboard.panel.status.label')}</p>
                      <p className="text-sm font-light mt-1">{t('home.dashboard.panel.status.value')}</p>
                      <p className="text-xs text-white/70 mt-1">{t('home.dashboard.panel.status.helper')}</p>
                    </div>
                    <div className="relative h-14 w-14">
                      <div className="absolute inset-0 rounded-full bg-white/10"></div>
                      <div
                        className="absolute inset-0 rounded-full"
                        style={{
                          background: 'conic-gradient(#F25C26 0deg, #F25C26 240deg, rgba(255,255,255,0.15) 240deg 360deg)'
                        }}
                      ></div>
                      <div className="absolute inset-2 rounded-full bg-wg-black flex items-center justify-center text-[11px] font-light">
                        67%
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ========== GOOGLE REVIEWS ========== */}
      <section ref={reviewsRef} aria-label={t('homeUi.googleReviews')}>
        {reviewsVisible ? (
          <Suspense fallback={<div className="h-[160px] bg-white" aria-hidden="true" />}>
            <GoogleReviewsBadge />
          </Suspense>
        ) : (
          <div className="h-[160px] bg-white" aria-hidden="true" />
        )}
      </section>



      {/* ========== ENCERRAMENTO INSTITUCIONAL ========== */}
      <section className="relative overflow-hidden py-14 md:py-20 bg-wg-black text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 20% 10%, rgba(242,92,38,0.18), transparent 45%), radial-gradient(circle at 80% 90%, rgba(255,255,255,0.08), transparent 40%)",
          }}
        />
        <div className="container-custom text-center">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="relative max-w-2xl mx-auto"
          >
            <h2 className="text-2xl md:text-3xl lg:text-3xl font-inter font-light mb-5 leading-tight normal-case tracking-tight [text-wrap:balance] [text-shadow:0_8px_32px_rgba(0,0,0,0.35)] [&>span:first-of-type]:bg-gradient-to-r [&>span:first-of-type]:from-white/90 [&>span:first-of-type]:to-white/70 [&>span:first-of-type]:bg-clip-text [&>span:first-of-type]:text-transparent [&>span:last-of-type]:bg-gradient-to-r [&>span:last-of-type]:from-wg-orange [&>span:last-of-type]:to-wg-orange [&>span:last-of-type]:bg-clip-text [&>span:last-of-type]:text-transparent">
              <Trans i18nKey="home.closing.title">
                Grupo WG Almeida. <br />
                <span className="text-white/70">Onde ideias ganham forma, processos ganham controle</span> <br />
                <span className="text-wg-orange">e espaços ganham alma.</span>
              </Trans>
            </h2>

            <div className="flex flex-col sm:flex-row gap-3 justify-center mt-7">
              <Link to="/contato" className="inline-flex items-center justify-center wg-btn-pill-primary">
                {t('home.closing.ctaPrimary')}
                <ArrowRight className="ml-2 w-5 h-5" />
              </Link>
              <Link to="/projetos" className="inline-flex items-center justify-center wg-btn-pill-secondary">
                {t('home.closing.ctaSecondary')}
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
};

export default Home;