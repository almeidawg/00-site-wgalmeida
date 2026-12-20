// Correcoes editoriais de imagem do blog (auditoria 20/12/2026).
// Prioridade maxima sobre as demais camadas. Cada slug usa imagens locais
// distintas de hero e card, coerentes com o tema do post.
const local = (src) => ({ source: 'local', src });

const entry = (hero, card) => ({
  hero: local(hero),
  seo: local(hero),
  card: local(card),
  thumb: local(card),
  square: local(card),
  default: local(hero),
});

const BLOG_IMAGE_OVERRIDES_EDITORIAL_20261220 = {
  source: 'editorial-audit-20261220',
  slugs: {
    'reforma-banheiro-moderno-2026': entry(
      '/images/blog/reforma-banheiro-pequeno-otimizacao/card.webp',
      '/images/blog/reforma-banheiro-pequeno-otimizacao/hero.webp',
    ),
    'tendencias-construcao-civil-2026': entry(
      '/images/blog/sustentabilidade-construcao-civil-2026/card.webp',
      '/images/blog/sustentabilidade-construcao-civil-2026/hero.webp',
    ),
    'laca-vs-melamina-vs-folha-natural': entry(
      '/images/blog/closet-planejado-organizacao-otimizacao/hero.webp',
      '/images/blog/closet-planejado-organizacao-otimizacao/card.webp',
    ),
    'como-calcular-custo-de-obra': entry(
      '/images/blog/calculadora-preco-m2-corretores-imobiliarias/hero.webp',
      '/images/blog/calculadora-preco-m2-corretores-imobiliarias/card.webp',
    ),
    'quanto-custa-reformar-apartamento-2026': entry(
      '/images/blog/evf-estudo-viabilidade-financeira/card.webp',
      '/images/blog/tabela-precos-reforma-2026-iccri/hero.webp',
    ),
    'sistema-easy-metodologia-wg-almeida': {
      card: local('/images/blog/onboarding-processo-wg-almeida/hero.webp'),
      thumb: local('/images/blog/onboarding-processo-wg-almeida/hero.webp'),
      square: local('/images/blog/onboarding-processo-wg-almeida/hero.webp'),
    },
  },
};

export default BLOG_IMAGE_OVERRIDES_EDITORIAL_20261220;
