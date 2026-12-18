// Visualizador de ambientes: exige sessao local, mas /login agora redireciona ao WGEasy,
// que nao cria sessao no site. Fica oculto ate a migracao do login (decisao do owner,
// 18/12/2026, opcao B). Para religar: VITE_ROOM_VISUALIZER_ENABLED=true no build E remover
// do vercel.json os redirects 302 de /room-visualizer, /tools/room-visualizer e
// /visualizador-ambientes (o teste roomVisualizerHidden falha se ficarem inconsistentes com a chave).
// Le import.meta.env (Vite/navegador) e process.env (scripts de build em Node, que
// geram sitemap e rotas SEO a partir do mesmo SEO_CONFIG).
const readFlag = () => {
  const fromVite = import.meta.env?.VITE_ROOM_VISUALIZER_ENABLED;
  const fromNode = typeof process !== 'undefined' ? process.env?.VITE_ROOM_VISUALIZER_ENABLED : undefined;
  return String(fromVite ?? fromNode ?? '').trim().toLowerCase() === 'true';
};

export const ROOM_VISUALIZER_ENABLED = readFlag();

const VISUALIZER_HREF = '(?:\\/tools\\/room-visualizer|\\/room-visualizer|\\/visualizador-ambientes)\\/?';
const STANDALONE_LINK = new RegExp(`^\\s*(?:[-*+]|\\d+\\.)?\\s*\\[[^\\]]*\\]\\(${VISUALIZER_HREF}\\)\\s*$`);
const INLINE_LINK = new RegExp(`\\[([^\\]]*)\\]\\(${VISUALIZER_HREF}\\)`, 'g');

// Em artigos em Markdown: remove o item que e so o link do visualizador; em link inline,
// mantem o texto e o restante da frase (sem o link, que levaria ao moodboard).
export const stripHiddenToolLinks = (markdown = '') =>
  ROOM_VISUALIZER_ENABLED
    ? markdown
    : String(markdown)
        .split(/\r?\n/)
        .filter((line) => !STANDALONE_LINK.test(line))
        .map((line) => line.replace(INLINE_LINK, '$1'))
        .join('\n');
