import {
  ClipboardList,
  Home,
  Lightbulb,
  MessageSquare,
  Ruler,
  Search,
  Wallet,
} from 'lucide-react';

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
      'Prazo de referência pela metragem (metodologia interna WG, ICCRI)',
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
