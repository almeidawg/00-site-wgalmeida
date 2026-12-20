import React from 'react';
import SEO from '@/components/SEO';
import { motion } from '@/lib/motion-lite';
import { withBasePath } from '@/utils/assetPaths';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle,
  ClipboardList,
  MessageSquare,
  Search,
  Lightbulb,
  Video,
  Home,
  Ruler,
  Wallet,
  Phone,
  Mail,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { COMPANY } from '@/data/company';

const PAGE_PATH = '/consultoria-arquitetura';
const PAGE_URL = `https://wgalmeida.com.br${PAGE_PATH}`;
const HERO_IMAGE = withBasePath('/images/banners/ARQ.webp');
const CONSULTORIA_EMAIL = 'arquitetura@wgalmeida.com.br';

export const MODALIDADES = [
  {
    icon: Home,
    titulo: 'Consultoria de Interiores',
    para: 'Para quem quer dar uma nova cara a um ambiente, sem quebra-quebra.',
    itens: [
      'Nova disposição de móveis e circulação',
      'Cores, texturas, iluminação e acabamentos',
      'Aproveitamento do que você já tem',
      'Indicação de fornecedores, modelos e objetos de decoração',
    ],
  },
  {
    icon: Ruler,
    titulo: 'Consultoria Pré-Reforma',
    para: 'Para quem vai reformar e quer entender escopo, prazo e custo antes de contratar.',
    itens: [
      'Leitura do que precisa mesmo ser feito',
      'Escopo organizado por etapa',
      'Prazo de referência pela metragem (base ICCRI)',
      'Perguntas certas para comparar propostas de obra',
    ],
  },
  {
    icon: Wallet,
    titulo: 'Consultoria de Decisão',
    para: 'Para quem está em dúvida: reformar, mudar, comprar ou construir.',
    itens: [
      'Análise do imóvel e do seu objetivo',
      'Faixa de investimento prevista por padrão de acabamento',
      'Riscos que costumam passar despercebidos',
      'Recomendação escrita do próximo passo',
    ],
  },
];

export const ETAPAS = [
  {
    icon: MessageSquare,
    titulo: 'Atendimento',
    texto: 'Online ou presencial. Você envia fotos e vídeos do espaço, as medidas e o que precisa em cada ambiente.',
  },
  {
    icon: ClipboardList,
    titulo: 'Briefing',
    texto: 'Entendemos gostos, rotina, estilo, hobbies, objetivos e o limite de investimento.',
  },
  {
    icon: Search,
    titulo: 'Diagnóstico',
    texto: 'Analisamos tudo o que foi coletado, estudamos o espaço e identificamos os problemas reais.',
  },
  {
    icon: Lightbulb,
    titulo: 'Solução',
    texto: 'Apresentamos de forma digital como o layout será resolvido, o que mudar, o que manter e uma prévia de custos.',
  },
];

export const ENTREGAVEIS = [
  'Relatório de diagnóstico do ambiente',
  'Proposta de layout e circulação',
  'Direção de cores, materiais e iluminação',
  'Lista de indicações e fornecedores',
  'Prévia de custos por item',
  'Reunião de devolutiva por vídeo',
];

export const NAO_INCLUI = [
  'Projeto executivo de interiores (marcenaria, elétrica, gesso, paginação)',
  'Reformas estruturais complexas',
  'Acompanhamento de obra (podemos propor em contrato separado)',
];

export const DORES = [
  {
    titulo: 'Orçamento que cresce no meio da obra',
    texto: 'Escopo mal definido vira aditivo. Com o escopo claro antes, você compara propostas iguais.',
  },
  {
    titulo: 'Prazo sem referência',
    texto: 'Sem etapas e datas, o prazo vira promessa. Mostramos um prazo de referência pela metragem.',
  },
  {
    titulo: 'Compra de móvel que não cabe',
    texto: 'Medidas e circulação conferidas antes de comprar evitam devolução e retrabalho.',
  },
];

export const FAQ = [
  {
    q: 'A consultoria substitui o projeto de interiores?',
    a: 'Não. Ela é mais simples e rápida: orienta decisões e aponta soluções. O projeto completo, com detalhamento para execução, é outro serviço do núcleo de Arquitetura.',
  },
  {
    q: 'Posso fazer totalmente online?',
    a: 'Sim. O atendimento pode ser por vídeo, com fotos, medidas e descrição das necessidades. Também fazemos visita presencial quando fizer sentido.',
  },
  {
    q: 'Quanto custa?',
    a: 'O valor depende da modalidade e do número de ambientes. Informamos o valor fechado antes de você contratar, sem custo escondido.',
  },
  {
    q: 'Em quanto tempo recebo a devolutiva?',
    a: 'O prazo é combinado no início, conforme a modalidade e a quantidade de ambientes.',
  },
  {
    q: 'Se eu quiser reformar depois, vocês executam?',
    a: 'Podemos executar ou apenas orientar. A decisão é sua, e a consultoria serve igualmente para contratar outra equipe com mais segurança.',
  },
];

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

const ConsultoriaArquitetura = () => {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Consultoria de Arquitetura e Interiores',
    description:
      'Consultoria de arquitetura, interiores e pré-reforma, online ou presencial, com diagnóstico, direção de projeto e prévia de custos.',
    url: PAGE_URL,
    provider: {
      '@type': 'Organization',
      name: 'Grupo WG Almeida',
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
          alt="Consultoria de arquitetura e interiores"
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
              <Link to="/solicite-proposta">
                <Button className="btn-apple">
                  Solicitar consultoria
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <a href="#como-funciona" className="btn-hero-outline">
                Como funciona
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="container-custom">
          <Fade className="text-center mb-12">
            <span className="text-wg-orange font-light text-sm tracking-[0.18em] uppercase mb-4 block">
              O que evitamos
            </span>
            <h2 className="text-3xl md:text-4xl font-inter font-light text-wg-black">
              Os erros mais caros acontecem antes da obra
            </h2>
          </Fade>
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
          <Fade className="text-center mb-12">
            <span className="text-wg-orange font-light text-sm tracking-[0.18em] uppercase mb-4 block">
              Modalidades
            </span>
            <h2 className="text-3xl md:text-4xl font-inter font-light text-wg-black">
              Escolha o tamanho da ajuda que você precisa
            </h2>
          </Fade>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {MODALIDADES.map((m, i) => (
              <Fade key={m.titulo} delay={i * 0.15} className="bg-white rounded-2xl p-8 shadow-lg">
                {React.createElement(m.icon, { className: 'w-10 h-10 text-wg-orange mb-4' })}
                <h3 className="text-xl font-inter font-light text-wg-black mb-2">{m.titulo}</h3>
                <p className="text-wg-gray mb-4 font-light">{m.para}</p>
                <ul className="space-y-2">
                  {m.itens.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-wg-gray">
                      <CheckCircle className="w-4 h-4 text-wg-green flex-shrink-0 mt-1" />
                      <span className="font-light">{item}</span>
                    </li>
                  ))}
                </ul>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section id="como-funciona" className="section-padding bg-white">
        <div className="container-custom">
          <Fade className="text-center mb-12">
            <span className="text-wg-orange font-light text-sm tracking-[0.18em] uppercase mb-4 block">
              Como funciona
            </span>
            <h2 className="text-3xl md:text-4xl font-inter font-light text-wg-black">
              Quatro etapas, do atendimento à solução
            </h2>
          </Fade>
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
            <Link to="/processo" className="text-wg-orange underline underline-offset-4">
              Ver o prazo de referência por metragem
            </Link>
          </Fade>
        </div>
      </section>

      <section className="section-padding bg-wg-gray-light">
        <div className="container-custom grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl">
          <Fade className="bg-white rounded-2xl p-8">
            <Video className="w-10 h-10 text-wg-orange mb-4" />
            <h3 className="text-xl font-inter font-light text-wg-black mb-4">O que você recebe</h3>
            <ul className="space-y-2">
              {ENTREGAVEIS.map((item) => (
                <li key={item} className="flex items-start gap-2 text-wg-gray">
                  <CheckCircle className="w-4 h-4 text-wg-green flex-shrink-0 mt-1" />
                  <span className="font-light">{item}</span>
                </li>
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
              <Link to="/solicite-proposta">
                <Button className="btn-apple">
                  Solicitar consultoria
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <a href={`tel:${COMPANY.phoneRaw}`} className="btn-hero-outline">
                <Phone className="w-5 h-5" />
                {COMPANY.phone}
              </a>
              <a href={`mailto:${CONSULTORIA_EMAIL}`} className="btn-hero-outline">
                <Mail className="w-5 h-5" />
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
