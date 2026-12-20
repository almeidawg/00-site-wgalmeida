import React from 'react';
import SEO from '@/components/SEO';
import { motion } from '@/lib/motion-lite';
import { withBasePath } from '@/utils/assetPaths';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle, Video, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { COMPANY } from '@/data/company';
import { DORES, ENTREGAVEIS, ETAPAS, FAQ, MODALIDADES, NAO_INCLUI } from '@/data/consultoriaArquitetura';

const PAGE_PATH = '/consultoria-arquitetura';
const PAGE_URL = `https://wgalmeida.com.br${PAGE_PATH}`;
const HERO_IMAGE = withBasePath('/images/banners/ARQ.webp');
const CONSULTORIA_EMAIL = 'arquitetura@wgalmeida.com.br';

const Fade = ({ children, delay = 0, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 30 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={{ delay }}
    className={className}
  >
    {children}
  </motion.div>
);

const RequestButton = () => (
  <Button asChild className="btn-apple">
    <Link to="/solicite-proposta">
      Solicitar consultoria
      <ArrowRight className="ml-2 w-5 h-5" />
    </Link>
  </Button>
);

const SectionHeader = ({ kicker, title }) => (
  <Fade className="text-center mb-12">
    <span className="text-wg-orange font-normal text-sm tracking-[0.18em] uppercase mb-4 block">{kicker}</span>
    <h2 className="text-3xl md:text-4xl font-inter font-light text-wg-black">{title}</h2>
  </Fade>
);

const CheckItem = ({ children }) => (
  <li className="flex items-start gap-2 text-wg-gray">
    <CheckCircle className="w-4 h-4 text-wg-green flex-shrink-0 mt-1" />
    <span className="font-light">{children}</span>
  </li>
);

const ConsultoriaArquitetura = () => {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Consultoria de Arquitetura e Interiores',
    serviceType: 'Consultoria de arquitetura e interiores',
    description:
      'Consultoria de arquitetura, interiores e pré-reforma, online ou presencial, com diagnóstico, direção de projeto e prévia de custos.',
    url: PAGE_URL,
    provider: {
      '@type': 'Organization',
      name: 'Grupo WG Almeida',
      url: 'https://wgalmeida.com.br',
      telephone: COMPANY.phoneRaw,
    },
    areaServed: { '@type': 'Country', name: 'Brasil' },
  };

  return (
    <>
      <SEO
        pathname={PAGE_PATH}
        title="Consultoria de Arquitetura e Interiores | Grupo WG Almeida"
        description="Consultoria de arquitetura e interiores online ou presencial: diagnóstico do espaço, direção de layout, cores e materiais, prazo de referência e prévia de custos antes de reformar."
        keywords="consultoria de interiores, consultoria de arquitetura, consultoria pré-reforma, consultoria online arquitetura, repaginar ambiente, decoração sem obra"
        url={PAGE_URL}
        schema={schema}
      />

      <section className="wg-page-hero hero-under-header bg-wg-black">
        <img
          className="absolute inset-0 h-full w-full object-cover opacity-30"
          src={HERO_IMAGE}
          alt=""
          aria-hidden="true"
          width="1920"
          height="1080"
          loading="eager"
          decoding="async"
          fetchpriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-wg-black/80 via-wg-black/60 to-wg-black" />
        <div className="relative z-10 container-custom text-center text-white px-4 py-12 md:py-16">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <span className="inline-block px-4 py-2 bg-wg-orange text-white rounded-full text-sm font-light uppercase tracking-[0.18em] mb-6">
              Arquitetura | Consultoria
            </span>
            <h1 className="wg-page-hero-title mb-6">
              Decida certo<br />antes de gastar
            </h1>
            <p className="text-xl text-white/80 mb-8 max-w-3xl mx-auto leading-relaxed">
              Orientação de arquiteto para repaginar, reformar ou decidir, sem precisar de um projeto completo.
              Online ou presencial.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <RequestButton />
              <a href="#como-funciona" className="btn-hero-outline">
                Como funciona
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="container-custom">
          <SectionHeader kicker="O que evitamos" title="Os erros mais caros acontecem antes da obra" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {DORES.map((d, i) => (
              <Fade key={d.titulo} delay={i * 0.1} className="text-center">
                <h3 className="text-xl font-inter font-light text-wg-black mb-2">{d.titulo}</h3>
                <p className="text-wg-gray font-light">{d.texto}</p>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section className="section-padding bg-wg-gray-light">
        <div className="container-custom">
          <SectionHeader kicker="Modalidades" title="Escolha o tamanho da ajuda que você precisa" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {MODALIDADES.map((m, i) => (
              <Fade key={m.titulo} delay={i * 0.15} className="bg-white rounded-2xl p-8 shadow-lg">
                <m.icon className="w-10 h-10 text-wg-orange mb-4" aria-hidden="true" />
                <h3 className="text-xl font-inter font-light text-wg-black mb-2">{m.titulo}</h3>
                <p className="text-wg-gray mb-4 font-light">{m.para}</p>
                <ul className="space-y-2">
                  {m.itens.map((item) => (
                    <CheckItem key={item}>{item}</CheckItem>
                  ))}
                </ul>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section id="como-funciona" className="section-padding bg-white">
        <div className="container-custom">
          <SectionHeader kicker="Como funciona" title="Quatro etapas, do atendimento à solução" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {ETAPAS.map((e, i) => (
              <Fade key={e.titulo} delay={i * 0.1} className="bg-wg-gray-light rounded-2xl p-6">
                <div className="w-10 h-10 bg-wg-orange text-white rounded-full flex items-center justify-center font-bold mb-4">
                  {i + 1}
                </div>
                <h3 className="text-lg font-inter font-light text-wg-black mb-2">{e.titulo}</h3>
                <p className="text-sm text-wg-gray font-light">{e.texto}</p>
              </Fade>
            ))}
          </div>
          <Fade className="text-center mt-10">
            <p className="text-wg-gray font-light mb-4">
              Quer saber quanto tempo uma obra costuma levar pela metragem?
            </p>
            <Link to="/processo" className="text-wg-orange font-normal underline underline-offset-4">
              Ver o prazo de referência por metragem
            </Link>
          </Fade>
        </div>
      </section>

      <section className="section-padding bg-wg-gray-light">
        <div className="container-custom grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl">
          <Fade className="bg-white rounded-2xl p-8">
            <Video className="w-10 h-10 text-wg-orange mb-4" aria-hidden="true" />
            <h3 className="text-xl font-inter font-light text-wg-black mb-4">O que você recebe</h3>
            <ul className="space-y-2">
              {ENTREGAVEIS.map((item) => (
                <CheckItem key={item}>{item}</CheckItem>
              ))}
            </ul>
          </Fade>
          <Fade delay={0.1} className="bg-white rounded-2xl p-8">
            <h3 className="text-xl font-inter font-light text-wg-black mb-4">O que não está incluído</h3>
            <p className="text-wg-gray font-light mb-4">
              Dizemos isso antes de você contratar, para não haver surpresa.
            </p>
            <ul className="space-y-2">
              {NAO_INCLUI.map((item) => (
                <li key={item} className="text-wg-gray font-light">
                  - {item}
                </li>
              ))}
            </ul>
          </Fade>
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="container-custom max-w-3xl">
          <Fade className="text-center mb-10">
            <h2 className="text-3xl md:text-4xl font-inter font-light text-wg-black">Perguntas frequentes</h2>
          </Fade>
          <div className="space-y-3">
            {FAQ.map((item) => (
              <details key={item.q} className="bg-wg-gray-light rounded-xl p-5 group">
                <summary className="cursor-pointer font-inter font-light text-wg-black">{item.q}</summary>
                <p className="mt-3 text-wg-gray font-light">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section-padding bg-gradient-to-br from-wg-black to-wg-black/90 text-white">
        <div className="container-custom text-center">
          <Fade className="max-w-3xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-inter font-light mb-6">
              Conte o que você quer mudar
            </h2>
            <p className="text-white/80 mb-8 text-lg">
              Envie fotos e medidas e receba a indicação da modalidade certa, com o valor antes de contratar.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <RequestButton />
              <a href={`tel:${COMPANY.phoneRaw}`} className="btn-hero-outline">
                <Phone className="w-5 h-5" aria-hidden="true" />
                {COMPANY.phone}
              </a>
              <a href={`mailto:${CONSULTORIA_EMAIL}`} className="btn-hero-outline">
                <Mail className="w-5 h-5" aria-hidden="true" />
                {CONSULTORIA_EMAIL}
              </a>
            </div>
          </Fade>
        </div>
      </section>
    </>
  );
};

export default ConsultoriaArquitetura;
