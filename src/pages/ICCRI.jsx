import SEO from '@/components/SEO'
import { useTranslation } from 'react-i18next'
import { normalizeLanguageTag } from '@/i18n'
import { getICCRIPageCopy, getICCRICommercialHoldCopy, ICCRI_COMMERCIAL_RELEASE_ENABLED } from '@/data/iccriPageI18n'
import ICCRILinksBlock from '@/components/ICCRILinksBlock'
import WGEasyEstimateCalculator from '@/components/WGEasyEstimateCalculator'
import { motion } from '@/lib/motion-lite'
import { ArrowRight, BarChart3, Building2, Landmark, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PRODUCT_URLS } from '@/data/company';
import { ROOM_VISUALIZER_ENABLED } from '@/data/featureFlags';
import {
  getCommercialPackages,
  getCommercialService,
} from '@/data/commercialGovernance';

const ICCRI_PAGE_URL = 'https://wgalmeida.com.br/iccri'
const ICCRI_SERVICE_ID = 'iccri-reforma-civil-sp'

export default function ICCRI() {
  const { i18n } = useTranslation()
  const locale = normalizeLanguageTag(i18n.resolvedLanguage || i18n.language)
  const hold = getICCRICommercialHoldCopy(locale)
  if (!ICCRI_COMMERCIAL_RELEASE_ENABLED) {
    return (
      <>
        <SEO pathname="/iccri" title={hold.title} description={hold.message} url={ICCRI_PAGE_URL} />
        <section className="wg-page-hero wg-page-hero--default hero-under-header bg-wg-black text-white">
          <div className="container-custom py-14 md:py-20">
            <h1 className="text-4xl md:text-5xl font-inter font-light mb-4">{hold.title}</h1>
            <p className="max-w-4xl text-lg text-white/80">{hold.message}</p>
            <Link to="/contato" className="mt-6 inline-flex rounded-lg bg-wg-orange px-4 py-2 text-white">{hold.contact}</Link>
          </div>
        </section>
      </>
    )
  }
  return <ICCRICommercial />
}

function ICCRICommercial() {
  const { i18n } = useTranslation()
  const locale = normalizeLanguageTag(i18n.resolvedLanguage || i18n.language)
  const copy = getICCRIPageCopy(locale)
  const commercialService = getCommercialService(ICCRI_SERVICE_ID)
  const commercialPackages = getCommercialPackages(ICCRI_SERVICE_ID)

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${ICCRI_PAGE_URL}#webpage`,
      url: ICCRI_PAGE_URL,
      name: copy.seoTitle,
      description: copy.seoDescription,
      inLanguage: locale,
      isPartOf: { '@id': 'https://wgalmeida.com.br/#website' },
      about: { '@id': `${ICCRI_PAGE_URL}#dataset-iccri` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      '@id': `${ICCRI_PAGE_URL}#dataset-iccri`,
      name: 'ICCRI 2026 - Índice de Custo de Construção e Reforma Inteligente',
      description: copy.dataDescription,
      url: ICCRI_PAGE_URL,
      creator: {
        '@type': 'Organization',
        '@id': 'https://wgalmeida.com.br/#organization',
        name: 'Grupo WG Almeida',
      },
      inLanguage: locale,
      temporalCoverage: '2020/2026',
      spatialCoverage: {
        '@type': 'City',
        name: 'São Paulo',
      },
      isAccessibleForFree: true,
      variableMeasured: [
        { '@type': 'PropertyValue', name: 'custo_reforma_m2_essencial' },
        { '@type': 'PropertyValue', name: 'custo_reforma_m2_equilibrado' },
        { '@type': 'PropertyValue', name: 'custo_reforma_m2_superior' },
        { '@type': 'PropertyValue', name: 'custo_reforma_m2_exclusivo' },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: locale,
      mainEntity: copy.faq.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
  ]

  return (
    <>
      <SEO
        pathname="/iccri"
        title={copy.seoTitle}
        description={copy.seoDescription}
        keywords="iccri, custo reforma m2, tabela custo reforma 2026, simulador custo obra, evf, avm, easyrealstate, obraeasy"
        url={ICCRI_PAGE_URL}
        schema={schema}
      />

      <section className="wg-page-hero wg-page-hero--default hero-under-header bg-wg-black text-white">
        <div className="container-custom py-14 md:py-20">
          <motion.h1
            className="text-4xl md:text-5xl font-inter font-light mb-4"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {copy.title}
          </motion.h1>
          <motion.p
            className="max-w-4xl text-lg text-white/80"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
          >
            {copy.intro}
          </motion.p>
          <motion.p
            className="mt-4 max-w-4xl text-base text-white/65"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.18 }}
          >
            {copy.trust}
          </motion.p>
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="container-custom grid grid-cols-1 lg:grid-cols-12 gap-8">
          <article className="lg:col-span-8 space-y-10">
            <div className="rounded-2xl border border-gray-200 bg-wg-gray-light p-6">
              <h2 className="text-2xl font-inter font-light text-wg-black mb-3">{copy.costTitle}</h2>
              <p className="text-wg-gray leading-relaxed mb-4">
                {copy.costIntro}
              </p>
              <ul className="space-y-2 text-wg-black">
                {commercialPackages.map((entry) => (
                  <li key={entry.key}>{copy.packageNames[entry.key] || entry.label}: {entry.rangeLabel}</li>
                ))}
              </ul>
              {commercialService?.sourceOfTruth && (
                <p className="mt-4 text-sm leading-relaxed text-wg-gray">
                  {copy.source}: {commercialService.sourceOfTruth}.
                </p>
              )}
            </div>

            <div>
              <WGEasyEstimateCalculator />
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href={`${PRODUCT_URLS.obraeasy}/evf4`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-wg-orange px-4 py-2 text-white"
                >
                  {copy.costNow}
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href={`${PRODUCT_URLS.easyrealstate}/calculo`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-wg-blue px-4 py-2 text-wg-blue"
                >
                  {copy.avm}
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-wg-gray">
                {copy.simNote}
              </p>
            </div>

            <div>
              <h2 className="text-2xl font-inter font-light text-wg-black mb-3">{copy.methodsTitle}</h2>
              <ul className="space-y-2 text-wg-gray leading-relaxed">
                <li>{copy.methods[0]}</li>
                <li>{copy.methods[1]}</li>
                <li>{copy.methods[2]}</li>
                <li>{copy.methods[3]}</li>
                <li>{copy.methodsRef}</li>
              </ul>
              <p className="mt-4 text-sm leading-relaxed text-wg-gray">
                {copy.methodsNote}
              </p>
            </div>

            <ICCRILinksBlock context="custo" />
          </article>

          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-inter font-light text-wg-black mb-4">{copy.audienceTitle}</h3>
              <div className="space-y-4 text-sm text-wg-gray">
                <p className="flex items-start gap-2">
                  <Building2 className="w-4 h-4 mt-0.5 text-wg-blue" />
                  {copy.audiences[0]}
                </p>
                <p className="flex items-start gap-2">
                  <Users className="w-4 h-4 mt-0.5 text-wg-blue" />
                  {copy.audiences[1]}
                </p>
                <p className="flex items-start gap-2">
                  <Landmark className="w-4 h-4 mt-0.5 text-wg-blue" />
                  {copy.audiences[2]}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-inter font-light text-wg-black mb-3">{copy.relatedTitle}</h3>
              <ul className="space-y-2 text-sm">
                <li><Link className="text-wg-blue hover:underline" to="/blog/tabela-precos-reforma-2026-iccri">{copy.related[0]}</Link></li>
                <li><Link className="text-wg-blue hover:underline" to="/blog/custo-reforma-m2-sao-paulo">{copy.related[1]}</Link></li>
                <li><Link className="text-wg-blue hover:underline" to="/blog/quanto-custa-reforma-apartamento-100m2">{copy.related[2]}</Link></li>
                <li><Link className="text-wg-blue hover:underline" to="/blog/como-calcular-custo-de-obra">{copy.related[3]}</Link></li>
                <li><Link className="text-wg-blue hover:underline" to="/blog/custo-marcenaria-planejada">{copy.related[4]}</Link></li>
              </ul>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex items-center gap-2 mb-3">
                <BarChart3 className="w-4 h-4 text-wg-orange" />
                <h3 className="text-lg font-inter font-light text-wg-black">{copy.toolsTitle}</h3>
              </div>
              <ul className="space-y-2 text-sm">
                <li><a className="text-wg-blue hover:underline" href={`${PRODUCT_URLS.obraeasy}/evf4`} target="_blank" rel="noopener noreferrer">{copy.tools[0]}</a></li>
                <li><a className="text-wg-blue hover:underline" href={`${PRODUCT_URLS.easyrealstate}/calculo`} target="_blank" rel="noopener noreferrer">{copy.tools[1]}</a></li>
                <li><Link className="text-wg-blue hover:underline" to="/easy-real-state">{copy.tools[2]}</Link></li>
                <li><Link className="text-wg-blue hover:underline" to="/buildtech">{copy.tools[3]}</Link></li>
                <li><Link className="text-wg-blue hover:underline" to="/tools/moodboard-generator">{copy.tools[4]}</Link></li>
                {ROOM_VISUALIZER_ENABLED && <li><Link className="text-wg-blue hover:underline" to="/tools/room-visualizer">{copy.tools[5]}</Link></li>}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}