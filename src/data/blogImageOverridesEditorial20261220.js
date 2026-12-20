// Correcoes editoriais de imagem do blog (auditoria 20/12/2026).
// Prioridade maxima sobre as demais camadas. Cada slug usa imagens locais
// distintas de hero e card, coerentes com o tema do post.
const local = (src) => ({ source: 'local', src });

// Fotos gratuitas do Unsplash (licenca Unsplash, sem Unsplash+), escolhidas por tema.
const remote = (id, alt) => ({
  source: 'unsplash',
  src: `https://images.unsplash.com/${id}?auto=format&fit=crop&q=80&w=1600`,
  alt,
  page: `https://images.unsplash.com/${id}`,
});

const remoteEntry = (hero, card) => ({
  hero,
  seo: hero,
  card,
  thumb: card,
  square: card,
  default: hero,
});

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
    'arquiteto-vs-mestre-de-obras-direto': remoteEntry(
      remote('photo-1608303588026-884930af2559', 'Mãos sobre plantas arquitetônicas com calculadora, comparando projeto e execução de obra'),
      remote('photo-1772442198624-4fc4d7281e89', 'Profissional revisando uma planta de obra diante da janela'),
    ),
    'bim-construcao-civil-como-funciona': remoteEntry(
      remote('photo-1782879549420-7cd9dc53d334', 'Maquete de edifício diante de pranchas de projeto na parede'),
      remote('photo-1772442198907-765685249ea4', 'Arquiteto trabalhando em uma maquete de edificação na mesa'),
    ),
    'marcenaria-sob-medida-vs-planejados': remoteEntry(
      remote('photo-1626081063434-79a2169791b1', 'Marceneiro medindo uma tábua de madeira com trena'),
      remote('photo-1659930087003-2d64e33181f7', 'Mãos marcando uma peça de madeira com lápis na bancada'),
    ),
    'reforma-saiu-mais-caro-o-que-fazer': remoteEntry(
      remote('photo-1711437757489-f739a581c55b', 'Calculadora vermelha sobre bloco de cimento ao lado de maços de dinheiro'),
      remote('photo-1768839722382-d483ad9b079a', 'Calculadora, lupa, óculos e dinheiro sobre superfície branca'),
    ),
    'sistema-easy-metodologia-wg-almeida': {
      card: local('/images/blog/onboarding-processo-wg-almeida/hero.webp'),
      thumb: local('/images/blog/onboarding-processo-wg-almeida/hero.webp'),
      square: local('/images/blog/onboarding-processo-wg-almeida/hero.webp'),
    },
  },
};

export default BLOG_IMAGE_OVERRIDES_EDITORIAL_20261220;
