// Visualizador de ambientes: exige sessao local, mas /login agora redireciona ao WGEasy,
// que nao cria sessao no site. Fica oculto ate a migracao do login (decisao do owner,
// 18/12/2026, opcao B). Para religar: VITE_ROOM_VISUALIZER_ENABLED=true no build.
// Le import.meta.env (Vite/navegador) e process.env (scripts de build em Node, que
// geram sitemap e rotas SEO a partir do mesmo SEO_CONFIG).
const readFlag = () => {
  const fromVite = import.meta.env?.VITE_ROOM_VISUALIZER_ENABLED;
  const fromNode = typeof process !== 'undefined' ? process.env?.VITE_ROOM_VISUALIZER_ENABLED : undefined;
  return String(fromVite ?? fromNode ?? '').trim().toLowerCase() === 'true';
};

export const ROOM_VISUALIZER_ENABLED = readFlag();

const VISUALIZER_LINK = /\]\((?:\/tools)?\/room-visualizer\/?\)/;

// Remove de artigos em Markdown as linhas que apontam para o visualizador oculto.
export const stripHiddenToolLinks = (markdown = '') =>
  ROOM_VISUALIZER_ENABLED
    ? markdown
    : String(markdown).split(/\r?\n/).filter((line) => !VISUALIZER_LINK.test(line)).join('\n');
