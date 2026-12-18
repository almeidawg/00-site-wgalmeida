import { BarChart3, Calculator, ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getICCRIWidgetCopy, getICCRICommercialHoldCopy, ICCRI_COMMERCIAL_RELEASE_ENABLED } from '@/data/iccriPageI18n'
import { Link } from 'react-router-dom'
import { trackCtaClick } from '@/lib/analytics'
import { PRODUCT_URLS } from '@/data/company';
import { ROOM_VISUALIZER_ENABLED } from '@/data/featureFlags';

const CONTEXT_LABEL = {
  custo: 'custo de reforma',
  tempo: 'prazos de obra',
  investimento: 'valorização e investimento',
}

const RELATED_CONTENT = [
  { to: '/blog/tabela-precos-reforma-2026-iccri', label: 'Tabela de preços de reforma atualizada (ICCRI)' },
  { to: '/blog/custo-reforma-m2-sao-paulo', label: 'Custo de reforma por m² em 2026' },
  { to: '/blog/quanto-custa-reforma-apartamento-100m2', label: 'Quanto custa reformar um apartamento de 100 m²' },
  { to: '/blog/quanto-tempo-leva-reforma-completa-alto-padrao', label: 'Quanto tempo leva uma reforma completa' },
  { to: '/blog/como-calcular-custo-de-obra', label: 'Como calcular o custo de uma obra' },
  { to: '/blog/custo-marcenaria-planejada', label: 'Custo de marcenaria planejada' },
]

const TOOL_LINKS = [
  { href: `${PRODUCT_URLS.obraeasy}/evf4`, label: 'Simulador de custo de obra (Obra Easy)', external: true },
  { href: `${PRODUCT_URLS.easyrealstate}/calculo`, label: 'Avaliacao imobiliaria (AVM)', external: true },
  { to: '/easy-real-state', label: 'Calculadora de investimento imobiliário (EasyRealState)' },
  { to: '/moodboard-generator', label: 'Gerador de moodboard (WG/Build.tech)' },
  ...(ROOM_VISUALIZER_ENABLED ? [{ to: '/room-visualizer', label: 'Visualizador de ambientes' }] : []),
]

const renderNavLink = (item) => {
  if (item.external) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center text-[#334155] font-light transition-colors hover:text-wg-blue"
      >
        {item.label}
      </a>
    )
  }

  return (
    <Link to={item.to} className="inline-flex min-h-11 items-center text-[#334155] font-light transition-colors hover:text-wg-blue">
      {item.label}
    </Link>
  )
}

export default function ICCRILinksBlock({ context = 'custo', className = '' }) {
  const { i18n } = useTranslation()
  const copy = getICCRIWidgetCopy(i18n.resolvedLanguage || i18n.language)
  const hold = getICCRICommercialHoldCopy(i18n.resolvedLanguage || i18n.language)
  if (!ICCRI_COMMERCIAL_RELEASE_ENABLED) {
    return <section className={`rounded-2xl border border-gray-200 bg-[#FAFAFA] p-6 md:p-8 ${className}`.trim()}>
      <h2 className="mb-3 font-playfair text-xl font-light text-wg-black">{hold.title}</h2>
      <p className="mb-4 text-sm text-wg-gray">{hold.message}</p>
      <Link to="/iccri" className="text-wg-blue underline">ICCRI</Link>
      <Link to="/contato" className="ml-4 text-wg-blue underline">{hold.contact}</Link>
    </section>
  }
  const contextLabel = copy.context[context] || copy.context.custo
  const related = RELATED_CONTENT.map((item, index) => ({ ...item, label: copy.related[index] }))
  const tools = TOOL_LINKS.map((item, index) => ({ ...item, label: copy.tools[index] }))

  return (
    <section className={`rounded-2xl border border-gray-200 bg-[#FAFAFA] p-6 md:p-8 ${className}`.trim()}>
      <p className="mb-2 text-xs font-light uppercase tracking-[0.12em] text-wg-gray">
        {copy.kicker}
      </p>

      <h2 className="mb-3 font-playfair text-[clamp(1.45rem,1.9vw,1.92rem)] font-light leading-[1.06] text-wg-black">
        {copy.title}
      </h2>

      <p className="mb-6 text-[15px] font-light leading-[1.65] text-[#4C4C4C]">
        {copy.paragraph.replace('{{context}}', contextLabel)}
      </p>

      <div className="mb-8 rounded-xl border border-[#E5E7EB] bg-white p-5">
        <h3 className="mb-2 flex items-center gap-2 font-playfair text-[clamp(1.02rem,1.15vw,1.14rem)] font-light text-wg-black">
          <Calculator className="h-4 w-4 text-wg-orange" />
          {copy.estimatorTitle}
        </h3>
        <p className="mb-4 text-sm font-light text-[#4C4C4C]">
          {copy.estimatorText}
        </p>
        <a
          href={`${PRODUCT_URLS.obraeasy}/evf4`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            trackCtaClick({
              ctaId: 'iccri_links_calculadora',
              ctaLabel: 'Acessar calculadora',
              ctaContext: `iccri_links_${context}`,
              ctaDestination: `${PRODUCT_URLS.obraeasy}/evf4`,
            })
          }}
          className="wg-cta-canonical wg-cta-canonical-accent"
        >
          {copy.estimatorCTA}
          <ExternalLink />
        </a>
      </div>

      <div className="mb-6 grid gap-8 lg:grid-cols-3 lg:gap-6">
        <div>
          <h3 className="mb-3 font-playfair text-[clamp(0.92rem,1.02vw,1.02rem)] font-light text-wg-black">{copy.relatedTitle}</h3>
          <ul className="space-y-2 text-sm font-light text-[#334155]">
            {related.map((item) => (
              <li key={item.to}>{renderNavLink(item)}</li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 flex items-center gap-2 font-playfair text-[clamp(0.92rem,1.02vw,1.02rem)] font-light text-wg-black">
            <BarChart3 className="h-4 w-4 text-wg-blue" />
            {copy.toolsTitle}
          </h3>
          <ul className="space-y-2 text-sm font-light text-[#334155]">
            {tools.map((item) => (
              <li key={item.to || item.href}>{renderNavLink(item)}</li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 font-playfair text-[clamp(0.92rem,1.02vw,1.02rem)] font-light text-wg-black">{copy.audienceTitle}</h3>
          <ul className="space-y-1 text-sm font-light text-[#334155]">
            <li className="font-light" style={{ fontWeight: 300 }}>{copy.audience[0]}</li>
            <li className="font-light" style={{ fontWeight: 300 }}>{copy.audience[1]}</li>
            <li className="font-light" style={{ fontWeight: 300 }}>{copy.audience[2]}</li>
            <li className="font-light" style={{ fontWeight: 300 }}>{copy.audience[3]}</li>
            <li className="font-light" style={{ fontWeight: 300 }}>{copy.audience[4]}</li>
          </ul>
        </div>
      </div>

      <p className="text-sm font-light leading-relaxed text-[#6B7280]">
        {copy.footnote}
      </p>
    </section>
  )
}