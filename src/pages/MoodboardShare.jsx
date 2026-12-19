import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import { Download, ShieldCheck, Sparkles, ArrowRight, ChevronDown } from 'lucide-react';
import BrandStar from '@/components/BrandStar';
import Seo from '@/components/SEO';
import { styleCatalog } from '@/utils/styleCatalog';
import { decodeSharePayload, parseRawSharePayload } from '@/utils/moodboardSharePayload';
import { OBRA_CATEGORIES, classifyOffer } from '@/services/moodboardCatalog';
import { loadPublicOffers } from '@/api/publicCommerceOffers.js';
import { MATERIAL_DATA } from '@/lib/moodboard-constants';
import useDayNight from '@/hooks/useDayNight';
import DayNightToggle from '@/components/moodboard/DayNightToggle';
import MoodboardLeadGate, { readLead } from '@/components/moodboard/MoodboardLeadGate';

const SectionTitle = ({ kicker, title, sub }) => (
  <div className="space-y-2">
    <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-wg-orange">{kicker}</p>
    <h2 className="font-playfair text-3xl italic leading-tight text-white sm:text-4xl">{title}</h2>
    {sub && <p className="max-w-2xl text-sm font-light leading-relaxed text-slate-400">{sub}</p>}
  </div>
);

const ItemGrid = ({ items }) => (
  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
    {items.map(img => (
      <li key={img.id} className="overflow-hidden rounded-2xl border border-white/5 bg-slate-900/50">
        <div className="aspect-square bg-white/5">
          <img src={img.url} referrerPolicy="no-referrer" loading="lazy" alt={img.title || 'Item selecionado'} className="h-full w-full object-cover" />
        </div>
        <p className="line-clamp-2 p-3 text-xs leading-snug text-slate-200">{img.title || 'Item selecionado'}</p>
      </li>
    ))}
  </ul>
);

const MoodboardShare = () => {
  const [searchParams] = useSearchParams();
  const { shareId } = useParams();
  const { theme, toggle } = useDayNight();
  const [gateOpen, setGateOpen] = useState(false);
  const encodedData = searchParams.get('v');

  const resolveStyles = slugs => (slugs || []).map(slug => styleCatalog.find(s => (s.slug || s.id) === slug)).filter(Boolean);

  // Link por parametro (v=): mantem compatibilidade com links antigos (materiais e imagens).
  const legacyData = useMemo(() => {
    if (!encodedData) return null;
    try {
      const decoded = decodeSharePayload(encodedData);
      if (!decoded) return null;
      let rawCount = decoded.i.length;
      let materials = [];
      try {
        const raw = parseRawSharePayload(encodedData) || {};
        rawCount = Array.isArray(raw.i) ? raw.i.length : rawCount;
        materials = (Array.isArray(raw.m) ? raw.m : []).filter(id => typeof id === 'string' && MATERIAL_DATA[id]).slice(0, 30);
      } catch { /* usa so o conteudo validado */ }
      const all = decoded.i.map((img, index) => ({
        id: 'share-' + (index + 1), url: img.u, title: img.t, kind: img.k, category: img.c,
      }));
      // Curadoria: so acabamentos e decoracao. Material de obra fica no memorial tecnico.
      const items = all.filter(img => !OBRA_CATEGORIES.has(img.category));
      return {
        projectName: decoded.p || 'Meu Novo Refúgio',
        clientName: decoded.n || 'Visitante',
        colors: decoded.c || [],
        styles: resolveStyles(decoded.s),
        materials,
        offerIds: decoded.o || [],
        dropped: Math.max(0, rawCount - decoded.i.length),
        finishes: items.filter(i => i.kind === 'finishes'),
        decor: items.filter(i => i.kind === 'decor'),
        others: items.filter(i => i.kind !== 'finishes' && i.kind !== 'decor'),
      };
    } catch {
      return null;
    }
  }, [encodedData]);

  // Link persistente (/moodboard/s/:id): carrega do banco, como antes.
  const [dbData, setDbData] = useState(null);
  const [dbState, setDbState] = useState(shareId ? 'loading' : 'idle');
  useEffect(() => {
    if (!shareId) return undefined;
    let cancelled = false;
    setDbState('loading');
    import('@/services/moodboardShareService')
      .then(async ({ getMoodboardShare, incrementViews }) => {
        const row = await getMoodboardShare(shareId);
        if (cancelled) return;
        const rows = Array.isArray(row.images) ? row.images : [];
        const offerIds = rows.map(img => img?.o).filter(id => typeof id === 'string');
        const items = rows.filter(img => typeof img?.u === 'string' && /^https:\/\//.test(img.u))
          .map((img, index) => ({ id: 'db-' + index, url: img.u, title: img.t || 'Referência ' + (index + 1), kind: img.k, category: img.c }))
          .filter(img => !OBRA_CATEGORIES.has(img.category));
        setDbData({
          projectName: row.project_name || 'Meu Novo Refúgio',
          clientName: row.client_name || 'Visitante',
          colors: row.colors || [],
          styles: resolveStyles(row.styles),
          materials: [],
          offerIds,
          dropped: Math.max(0, rows.length - offerIds.length - items.length),
          finishes: items.filter(i => i.kind === 'finishes'), decor: items.filter(i => i.kind === 'decor'),
          others: items.filter(i => i.kind !== 'finishes' && i.kind !== 'decor'),
        });
        setDbState('ready');
        incrementViews(shareId).catch(() => {});
      })
      .catch(() => { if (!cancelled) setDbState('error'); });
    return () => { cancelled = true; };
  }, [shareId]);

  // Ofertas da WG Store chegam so por id no link: titulo e imagem vem da vitrine publica.
  const [offerState, setOfferState] = useState({ ids: '', items: [], done: true });
  const baseData = shareId ? dbData : legacyData;
  const offerKey = (baseData?.offerIds || []).join(',');
  useEffect(() => {
    const ids = baseData?.offerIds || [];
    if (!ids.length) { setOfferState({ ids: '', items: [], done: true }); return undefined; }
    let cancelled = false;
    setOfferState({ ids: offerKey, items: [], done: false });
    loadPublicOffers({ ids }).then(offers => {
      if (cancelled) return;
      const items = ids.map(id => offers.find(o => o.id === id)).filter(Boolean).flatMap(product => {
        const offer = classifyOffer(product, 'finishes') || classifyOffer(product, 'decor');
        return offer ? [{ id: 'offer-' + offer.id, url: offer.url, title: offer.title, kind: offer.catalogMode, category: offer.category }] : [];
      });
      setOfferState({ ids: offerKey, items, done: true });
    }).catch(() => { if (!cancelled) setOfferState({ ids: offerKey, items: [], done: true }); });
    return () => { cancelled = true; };
  }, [offerKey]);
  const data = useMemo(() => {
    if (!baseData) return null;
    const extra = offerState.ids === offerKey ? offerState.items.filter(img => !OBRA_CATEGORIES.has(img.category)) : [];
    const missing = offerState.ids === offerKey && offerState.done ? Math.max(0, (baseData.offerIds || []).length - offerState.items.length) : 0;
    return { ...baseData, dropped: baseData.dropped + missing, finishes: [...baseData.finishes, ...extra.filter(i => i.kind === 'finishes')], decor: [...baseData.decor, ...extra.filter(i => i.kind === 'decor')], others: [...baseData.others, ...extra.filter(i => i.kind !== 'finishes' && i.kind !== 'decor')] };
  }, [baseData, offerState, offerKey]);

  if (shareId && dbState === 'loading') {
    return <div role="status" className="flex min-h-screen items-center justify-center bg-[#0a0a0b] text-slate-300">Carregando moodboard...</div>;
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0a0b] p-6 text-center text-slate-200">
        <BrandStar className="mb-6 h-12 w-12 text-wg-orange" />
        <h1 className="mb-4 font-playfair text-2xl italic">{shareId ? 'Este moodboard não está disponível' : 'Moodboard não encontrado'}</h1>
        <Link to="/moodboard/studio" className="rounded-xl bg-wg-orange px-6 py-3 font-bold text-white">Criar meu projeto</Link>
      </div>
    );
  }

  const hasItems = data.finishes.length + data.decor.length + data.others.length > 0;
  const savePdf = () => { if (readLead()) window.print(); else setGateOpen(true); };
  const nav = [
    ['estilos', 'Estilos', data.styles.length > 0],
    ['paleta', 'Paleta', data.colors.length > 0],
    ['curadoria', 'Curadoria', hasItems],
  ].filter(([, , show]) => show);

  return (
    <>
      <Seo title={data.projectName + ' | Moodboard WG Almeida'} noindex />
      <style>{'@media print{header,[data-no-print]{display:none!important}body{background:#fff!important}}'}</style>

      <div id="share-dossie" className="min-h-screen bg-[#0a0a0b] text-slate-200">
        <header className="sticky top-0 z-40 border-b border-white/5 bg-[#0a0a0b]/90 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/" aria-label="Página inicial WG Almeida"><BrandStar className="h-7 w-7 text-wg-orange" /></Link>
              <span className="truncate font-playfair text-base italic text-white">{data.projectName}</span>
            </div>
            <nav aria-label="Seções do moodboard" className="hidden items-center gap-6 text-xs text-slate-400 md:flex">
              {nav.map(([id, label]) => <a key={id} href={'#' + id} className="hover:text-white">{label}</a>)}
            </nav>
            <div className="flex items-center gap-2">
              <DayNightToggle theme={theme} onToggle={toggle} />
              <button type="button" onClick={savePdf} aria-label="Salvar moodboard em PDF" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-wg-orange px-4 text-xs font-semibold text-white">
                <Download size={14} aria-hidden="true" /> <span className="hidden sm:inline">Salvar PDF</span>
              </button>
            </div>
          </div>
        </header>

        <main>
          <section className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pt-20">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-wg-orange">01. Conceito Visual</p>
            <h1 className="mt-3 break-words font-playfair text-4xl italic leading-tight text-white sm:text-6xl">{data.projectName}</h1>
            <p className="mt-4 max-w-2xl text-base font-light leading-relaxed text-slate-300">
              {data.clientName !== 'Visitante' ? 'Preparado para ' + data.clientName + '. ' : ''}
              Referências de estilo, paleta e peças selecionadas para este projeto. Apresentação visual, sem aprovação técnica.
            </p>
            {data.styles.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {data.styles.map(s => <span key={s.slug || s.id} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">{s.name}</span>)}
              </div>
            )}
            {data.dropped > 0 && <p role="note" className="mt-4 text-xs text-wg-orange">{data.dropped} referência(s) deste link não puderam ser exibidas por formato não suportado.</p>}
            <a href={'#' + (nav[0]?.[0] || 'curadoria')} className="mt-10 inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white">
              Ver o projeto <ChevronDown size={14} aria-hidden="true" />
            </a>
          </section>

          {data.styles.length > 0 && (
            <section id="estilos" className="mx-auto max-w-6xl scroll-mt-20 space-y-8 px-4 py-14 sm:px-6">
              <SectionTitle kicker="Estilos escolhidos" title="A identidade do projeto" sub="As imagens abaixo são as referências de estilo que guiam a composição." />
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.styles.map(style => (
                  <article key={style.slug || style.id || style.name} className="overflow-hidden rounded-3xl border border-white/5 bg-slate-900/50">
                    {style.image && <img src={style.image} alt={'Referência do estilo ' + style.name} loading="lazy" className="aspect-[4/3] w-full object-cover" />}
                    <div className="space-y-2 p-5">
                      <h3 className="text-lg text-white">{style.name}</h3>
                      {style.excerpt && <p className="text-sm font-light leading-relaxed text-slate-400">{style.excerpt}</p>}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {data.colors.length > 0 && (
            <section id="paleta" className="mx-auto max-w-6xl scroll-mt-20 space-y-8 px-4 py-14 sm:px-6">
              <SectionTitle kicker="Paleta" title="Cores do projeto" />
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-10">
                {data.colors.map(color => (
                  <li key={color}>
                    <div data-keep-color className="aspect-[3/4] rounded-2xl border border-white/10 shadow-xl" style={{ backgroundColor: color }} />
                    <p className="mt-2 text-center font-mono text-[11px] text-slate-400">{color.toUpperCase()}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.materials?.length > 0 && (
            <section id="materiais" className="mx-auto max-w-6xl scroll-mt-20 space-y-6 px-4 py-10 sm:px-6">
              <SectionTitle kicker="Materiais" title="Famílias de materiais" />
              <ul className="flex flex-wrap gap-2">
                {data.materials.map(id => <li key={id} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">{MATERIAL_DATA[id].title}</li>)}
              </ul>
            </section>
          )}

          {hasItems && (
            <section id="curadoria" className="mx-auto max-w-6xl scroll-mt-20 space-y-12 px-4 py-14 sm:px-6">
              <SectionTitle kicker="Curadoria" title="Acabamentos e decoração" sub="Peças e acabamentos visíveis no ambiente. Materiais de obra seguem no memorial técnico." />
              {data.finishes.length > 0 && <div className="space-y-4"><h3 className="text-sm font-medium uppercase tracking-widest text-slate-300">Acabamentos</h3><ItemGrid items={data.finishes} /></div>}
              {data.decor.length > 0 && <div className="space-y-4"><h3 className="text-sm font-medium uppercase tracking-widest text-slate-300">Decoração</h3><ItemGrid items={data.decor} /></div>}
              {data.others.length > 0 && <div className="space-y-4"><h3 className="text-sm font-medium uppercase tracking-widest text-slate-300">Referências</h3><ItemGrid items={data.others} /></div>}
            </section>
          )}

          <section data-no-print className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6">
            <div className="rounded-[32px] bg-gradient-to-br from-wg-orange to-wg-orange-dark p-8 text-center sm:p-14">
              <ShieldCheck size={36} className="mx-auto text-white" aria-hidden="true" />
              <h2 className="mt-5 whitespace-nowrap font-playfair text-[1.55rem] italic text-white sm:text-4xl">Sua obra em boas mãos.</h2>
              <p className="mx-auto mt-3 max-w-xl text-base font-light text-white/85">Esta apresentação reúne referências visuais. Se desejar, solicite uma avaliação técnica da proposta ao nosso time.</p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link to="/solicite-proposta" className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-white px-8 text-sm font-bold text-slate-900">Agendar reunião de viabilidade <ArrowRight size={16} aria-hidden="true" /></Link>
                <Link to="/moodboard/studio" className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-white/40 px-6 text-sm text-white"><Sparkles size={14} aria-hidden="true" /> Criar meu moodboard</Link>
              </div>
            </div>
            <p className="mt-8 text-center font-mono text-[10px] text-slate-500">WG Almeida · Apresentação visual</p>
          </section>
        </main>
      </div>

      <MoodboardLeadGate
        isOpen={gateOpen}
        initialProfile="client"
        projectName={data.projectName}
        onClose={() => setGateOpen(false)}
        onDone={() => { setGateOpen(false); setTimeout(() => window.print(), 100); }}
      />
    </>
  );
};

export default MoodboardShare;
