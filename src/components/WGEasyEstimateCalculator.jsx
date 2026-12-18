import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getICCRIWidgetCopy, getICCRICommercialHoldCopy, ICCRI_COMMERCIAL_RELEASE_ENABLED } from '@/data/iccriPageI18n'
import { Link } from 'react-router-dom'

const money = (value) =>
  Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export default function WGEasyEstimateCalculator() {
  const { i18n } = useTranslation()
  const hold = getICCRICommercialHoldCopy(i18n.resolvedLanguage || i18n.language)
  if (!ICCRI_COMMERCIAL_RELEASE_ENABLED) {
    return (
      <section aria-label={hold.title} className="rounded-2xl border border-wg-orange/30 bg-white p-6">
        <h2 className="text-2xl font-inter font-light text-wg-black">{hold.title}</h2>
        <p className="mt-3 text-wg-gray">{hold.message}</p>
        <Link to="/contato" className="mt-4 inline-flex rounded-lg bg-wg-orange px-4 py-2 text-white">{hold.contact}</Link>
      </section>
    )
  }
  return <CommercialEstimateCalculator />
}

function CommercialEstimateCalculator() {
  const { i18n } = useTranslation()
  const copy = getICCRIWidgetCopy(i18n.resolvedLanguage || i18n.language).calculator
  const [area, setArea] = useState('80')
  const [standard, setStandard] = useState('equilibrado')
  const [uf, setUf] = useState('SP')
  const [result, setResult] = useState(null)
  const [status, setStatus] = useState('idle')

  const calculate = async (event) => {
    event.preventDefault()
    setStatus('loading')
    setResult(null)
    try {
      const params = new URLSearchParams({ area, standard, uf })
      const response = await fetch(`/api/wgeasy-public-estimate?${params}`)
      const payload = await response.json()
      if (!response.ok || !payload.ok) throw new Error(payload.error)
      setResult(payload)
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }

  return (
    <form onSubmit={calculate} className="rounded-2xl border border-wg-orange/30 bg-white p-6 shadow-sm">
      <h2 className="text-2xl font-inter font-light text-wg-black">{copy.title}</h2>
      <p className="mt-2 text-wg-gray">
        {copy.intro}
      </p>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        <label className="flex flex-col gap-2 text-sm text-wg-gray">
          {copy.area}
          <input required type="number" min="1" max="100000" value={area} onChange={(e) => setArea(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-base text-wg-black" />
        </label>
        <label className="flex flex-col gap-2 text-sm text-wg-gray">
          {copy.standard}
          <select value={standard} onChange={(e) => setStandard(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-base text-wg-black">
            <option value="basico">{copy.standards.basico}</option>
            <option value="essencial">{copy.standards.essencial}</option>
            <option value="equilibrado">{copy.standards.equilibrado}</option>
            <option value="superior">{copy.standards.superior}</option>
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm text-wg-gray">
          {copy.state}
          <select value={uf} onChange={(e) => setUf(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-base text-wg-black">
            <option value="SP">São Paulo</option>
          </select>
        </label>
      </div>
      <button type="submit" disabled={status === 'loading'}
        className="mt-5 rounded-lg bg-wg-orange px-5 py-3 text-white disabled:opacity-60">
        {status === 'loading' ? copy.loading : copy.submit}
      </button>
      <div aria-live="polite" className="mt-5 rounded-xl bg-wg-black p-5 text-white">
        {status === 'idle' && <p className="text-white/75">{copy.idle}</p>}
        {status === 'error' && <p>{copy.error}</p>}
        {result && (
          <>
            <p className="text-sm text-white/70">{result.area} m², {copy.standards[standard] || result.standard.label}, {result.region.label}</p>
            <p className="mt-1 text-2xl font-light">
              {money(result.total.minimum)} a {money(result.total.maximum)}
            </p>
            <p className="mt-2 text-sm text-white/70">
              {copy.range}: {money(result.total.likely)}. {copy.reference}: {result.referenceDate}.
            </p>
            <p className="mt-2 text-xs text-white/60">{copy.disclaimerNote} {result.disclaimer}</p>
          </>
        )}
      </div>
    </form>
  )
}