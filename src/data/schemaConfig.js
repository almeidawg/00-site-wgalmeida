import { COMPANY } from './company';
import { ROOM_VISUALIZER_ENABLED } from './featureFlags';

const BASE_URL = "https://wgalmeida.com.br";
const ORG_ID = `${BASE_URL}/#organization`;
const PERSON_WILLIAM_ID = `${BASE_URL}/william-almeida#person`;
const PROFILE_WILLIAM_ID = `${BASE_URL}/william-almeida#profile`;
const WEBSITE_ID = `${BASE_URL}/#website`;
const PROJECTS_SERIES_ID = `${BASE_URL}/projetos#creativework-series`;
const SERVICE_ARCH_ID = `${BASE_URL}/servicos/arquitetura#service`;
const SERVICE_ENG_ID = `${BASE_URL}/servicos/engenharia#service`;
const SERVICE_WOOD_ID = `${BASE_URL}/servicos/marcenaria#service`;
const SERVICE_TURNKEY_ID = `${BASE_URL}/servicos/turn-key#service`;
const SERVICE_EXPERIENCE_ID = `${BASE_URL}/servicos/experiencia-visual#service`;
const APP_BUILDTECH_ID = `${BASE_URL}/buildtech#softwareapplication`;
const APP_MOODBOARD_ID = `${BASE_URL}/moodboard#softwareapplication`;
const APP_ROOM_ID = `${BASE_URL}/room-visualizer#softwareapplication`;

const breadcrumb = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: item.url,
  })),
});

const service = (name, description, url) => ({
  "@context": "https://schema.org",
  "@type": "Service",
  name,
  description,
  url,
  provider: {
    "@id": ORG_ID,
  },
  areaServed: {
    "@type": "City",
    name: "São Paulo",
  },
});

// Preserve caller-owned JSON-LD and add a default breadcrumb only when absent.
export function composePageSchemas(schema, fallbackBreadcrumb = null) {
  const entries = Array.isArray(schema) ? [...schema] : schema ? [schema] : [];
  const visited = new WeakSet();
  const hasBreadcrumb = (node) => {
    if (!node || typeof node !== "object" || visited.has(node)) return false;
    visited.add(node);
    if (Array.isArray(node)) return node.some(hasBreadcrumb);
    const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
    if (types.some(type => ["BreadcrumbList", "https://schema.org/BreadcrumbList", "http://schema.org/BreadcrumbList"].includes(type))) return true;
    return hasBreadcrumb(node["@graph"]);
  };
  if (fallbackBreadcrumb && !hasBreadcrumb(entries)) entries.push(fallbackBreadcrumb);
  return entries;
}

export const SCHEMAS = {
  organization: {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: "Grupo WG Almeida",
    url: BASE_URL,
    logo: `${BASE_URL}/images/logo-96.webp`,
    email: COMPANY.email,
    telephone: COMPANY.phoneRaw,
    founder: { "@id": PERSON_WILLIAM_ID },
    hasPart: [{ "@id": APP_MOODBOARD_ID }, ...(ROOM_VISUALIZER_ENABLED ? [{ "@id": APP_ROOM_ID }] : [])],
    makesOffer: [
      { "@id": SERVICE_ARCH_ID },
      { "@id": SERVICE_ENG_ID },
      { "@id": SERVICE_WOOD_ID },
      { "@id": SERVICE_TURNKEY_ID },
      { "@id": SERVICE_EXPERIENCE_ID },
    ],
  },

  personWilliam: {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": PERSON_WILLIAM_ID,
    name: "William Almeida",
    jobTitle: "Founder, Operator & Builder | Advisor Estratégico",
    description: "Fundador do Grupo WG Almeida e da WG/Build.tech. Advisor Estratégico para fundadores e empresários em estratégia, operações, produto, tecnologia, automação e IA.",
    url: `${BASE_URL}/william-almeida`,
    image: `${BASE_URL}/images/about/william-almeida-1200.webp`,
    worksFor: { "@id": ORG_ID },
    affiliation: [{ "@id": ORG_ID }, { "@id": APP_BUILDTECH_ID }],
    sameAs: ["https://www.linkedin.com/in/wgalmeida/"],
    knowsAbout: [
      "Estratégia empresarial",
      "Operações empresariais",
      "Produto digital",
      "Transformação digital",
      "Software B2B",
      "Automação de processos",
      "Inteligência artificial aplicada a negócios",
      "Agentes de IA e governança",
      "Vertical SaaS",
      "Arquitetura",
      "Engenharia",
      "Marcenaria",
    ],
  },

  profileWilliam: {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": PROFILE_WILLIAM_ID,
    url: `${BASE_URL}/william-almeida`,
    name: "William Almeida | Founder, Operator & Builder | Advisor Estratégico",
    description: "Perfil oficial de William Almeida, fundador do Grupo WG Almeida e da WG/Build.tech e Advisor Estratégico para fundadores e empresários.",
    mainEntity: { "@id": PERSON_WILLIAM_ID },
    about: { "@id": PERSON_WILLIAM_ID },
    isPartOf: { "@id": WEBSITE_ID },
  },

  website: {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: BASE_URL,
    name: "Grupo WG Almeida",
    publisher: { "@id": ORG_ID },
    inLanguage: "pt-BR",
  },

  softwareBuildTech: {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": APP_BUILDTECH_ID,
    name: "WG/Build.tech",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: `${BASE_URL}/buildtech`,
    provider: { "@id": ORG_ID },
    // Commercial offer omitted until pricing and availability are attested.
  },

  softwareMoodboard: {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": APP_MOODBOARD_ID,
    name: "WG Moodboard Generator",
    applicationCategory: "DesignApplication",
    operatingSystem: "Web",
    url: `${BASE_URL}/moodboard`,
    provider: { "@id": ORG_ID },
    // Commercial offer omitted until pricing and availability are attested.
  },

  softwareRoomVisualizer: {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": APP_ROOM_ID,
    name: "WG Room Visualizer",
    applicationCategory: "DesignApplication",
    operatingSystem: "Web",
    url: `${BASE_URL}/room-visualizer`,
    provider: { "@id": ORG_ID },
    // Commercial offer omitted until pricing and availability are attested.
  },

  knowledgeGraph: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: "Grupo WG Almeida",
        url: BASE_URL,
        logo: `${BASE_URL}/images/logo-96.webp`,
        email: COMPANY.email,
        telephone: COMPANY.phoneRaw,
        areaServed: { "@type": "City", name: "São Paulo" },
        founder: { "@id": PERSON_WILLIAM_ID },
        hasPart: [{ "@id": APP_MOODBOARD_ID }, ...(ROOM_VISUALIZER_ENABLED ? [{ "@id": APP_ROOM_ID }] : [])],
        makesOffer: [
          { "@id": SERVICE_ARCH_ID },
          { "@id": SERVICE_ENG_ID },
          { "@id": SERVICE_WOOD_ID },
          { "@id": SERVICE_TURNKEY_ID },
          { "@id": SERVICE_EXPERIENCE_ID },
        ],
      },
      {
        "@type": "Person",
        "@id": PERSON_WILLIAM_ID,
        name: "William Almeida",
        jobTitle: "Founder, Operator & Builder | Advisor Estratégico",
        url: `${BASE_URL}/william-almeida`,
        image: `${BASE_URL}/images/about/william-almeida-1200.webp`,
        worksFor: { "@id": ORG_ID },
        sameAs: ["https://www.linkedin.com/in/wgalmeida/"],
      },
      {
        "@type": "Service",
        "@id": SERVICE_ARCH_ID,
        name: "Arquitetura de Alto Padrão",
        serviceType: "Arquitetura",
        url: `${BASE_URL}/arquitetura`,
        provider: { "@id": ORG_ID },
      },
      {
        "@type": "Service",
        "@id": SERVICE_ENG_ID,
        name: "Engenharia Integrada",
        serviceType: "Engenharia",
        url: `${BASE_URL}/engenharia`,
        provider: { "@id": ORG_ID },
      },
      {
        "@type": "Service",
        "@id": SERVICE_WOOD_ID,
        name: "Marcenaria Sob Medida",
        serviceType: "Marcenaria",
        url: `${BASE_URL}/marcenaria`,
        provider: { "@id": ORG_ID },
      },
      {
        "@type": "Service",
        "@id": SERVICE_TURNKEY_ID,
        name: "Obra Turn Key",
        serviceType: "Execucao turn key",
        url: `${BASE_URL}/obra-turn-key`,
        provider: { "@id": ORG_ID },
      },
      {
        "@type": "Service",
        "@id": SERVICE_EXPERIENCE_ID,
        name: "Sistema de Experiência Visual",
        serviceType: "Experiência visual aplicada a projeto e pré-venda",
        url: `${BASE_URL}/moodboard`,
        provider: { "@id": ORG_ID },
      },
      {
        "@type": "SoftwareApplication",
        "@id": APP_MOODBOARD_ID,
        name: "WG Moodboard Generator",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web",
        url: `${BASE_URL}/moodboard`,
        provider: { "@id": ORG_ID },
      },
      ...(ROOM_VISUALIZER_ENABLED
        ? [{
            "@type": "SoftwareApplication",
            "@id": APP_ROOM_ID,
            name: "WG Room Visualizer",
            applicationCategory: "DesignApplication",
            operatingSystem: "Web",
            url: `${BASE_URL}/room-visualizer`,
            provider: { "@id": ORG_ID },
          }]
        : []),
      {
        "@type": "CreativeWorkSeries",
        "@id": PROJECTS_SERIES_ID,
        name: "Projetos Grupo WG Almeida",
        url: `${BASE_URL}/projetos`,
        creator: { "@id": ORG_ID },
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: BASE_URL,
        name: "Grupo WG Almeida",
        publisher: { "@id": ORG_ID },
        inLanguage: "pt-BR",
      },
    ],
  },

  localBusiness: {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: "Grupo WG Almeida",
    url: BASE_URL,
    telephone: COMPANY.phoneRaw,
    email: COMPANY.email,
    address: {
      "@type": "PostalAddress",
      addressLocality: "São Paulo",
      addressRegion: "SP",
      addressCountry: "BR",
    },
    areaServed: {
      "@type": "City",
      name: "São Paulo",
    },
  },

  serviceArchitecture: service(
    "Arquitetura de Alto Padrão em São Paulo",
    "Projetos de arquitetura residencial e corporativa com execução integrada.",
    `${BASE_URL}/arquitetura`
  ),
  serviceEngineering: service(
    "Engenharia Integrada em São Paulo",
    "Engenharia para obras com planejamento, controle e previsibilidade.",
    `${BASE_URL}/engenharia`
  ),
  serviceWoodworking: service(
    "Marcenaria Sob Medida em São Paulo",
    "Marcenaria premium integrada ao projeto arquitetônico.",
    `${BASE_URL}/marcenaria`
  ),
  serviceExperienceVisual: service(
    "Sistema de Experiência Visual em São Paulo",
    "Camada de alinhamento visual e decisão estética para briefing, pré-venda, projeto e obra.",
    `${BASE_URL}/moodboard`
  ),

  breadcrumbHome: breadcrumb([{ name: "Home", url: `${BASE_URL}/` }]),
  breadcrumbAbout: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "Sobre", url: `${BASE_URL}/sobre` },
  ]),
  breadcrumbWilliam: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "William Almeida", url: `${BASE_URL}/william-almeida` },
  ]),
  breadcrumbProjects: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "Projetos", url: `${BASE_URL}/projetos` },
  ]),
  breadcrumbProcess: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "Processo", url: `${BASE_URL}/processo` },
  ]),
  breadcrumbArchitecture: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "Arquitetura", url: `${BASE_URL}/arquitetura` },
  ]),
  breadcrumbEngineering: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "Engenharia", url: `${BASE_URL}/engenharia` },
  ]),
  breadcrumbWoodworking: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "Marcenaria", url: `${BASE_URL}/marcenaria` },
  ]),
  breadcrumbBuildTech: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "WG/Build.tech", url: `${BASE_URL}/buildtech` },
  ]),
  breadcrumbStore: breadcrumb([
    { name: "Home", url: `${BASE_URL}/` },
    { name: "Loja", url: `${BASE_URL}/store` },
  ]),

  contactPage: {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contato | Grupo WG Almeida",
    url: `${BASE_URL}/contato`,
    description: "Solicite orçamento de arquitetura, engenharia e marcenaria em São Paulo.",
    mainEntity: {
      "@type": "Organization",
      name: "Grupo WG Almeida",
      telephone: COMPANY.phoneRaw,
      email: COMPANY.email,
      contactPoint: {
        "@type": "ContactPoint",
        telephone: COMPANY.phoneRaw,
        contactType: "customer service",
        availableLanguage: "Portuguese",
        areaServed: "BR",
      },
      address: {
        "@type": "PostalAddress",
        addressLocality: "São Paulo",
        addressRegion: "SP",
        addressCountry: "BR",
      },
    },
  },

  faq: (questions) => ({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((q) => ({
      "@type": "Question",
      name: q.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: q.answer,
      },
    })),
  }),
};

export default SCHEMAS;