// Visualizador de ambientes OCULTO ate a migracao do login (decisao do owner, 18/12/2026,
// opcao B): exige sessao local, mas /login agora redireciona ao WGEasy, que nao cria sessao
// no site. A chave e fixa no codigo, sem leitura de ambiente, para build, SEO e deploy nunca
// divergirem entre ambientes.
//
// PARA RELIGAR (um unico PR):
//   1. mude ROOM_VISUALIZER_ENABLED para true;
//   2. em vercel.json remova os redirects 307 de /room-visualizer e /tools/room-visualizer e
//      volte /visualizador-ambientes para um 301 (permanent: true) com destino /room-visualizer;
//   3. rode a suite: roomVisualizerHidden.test.js falha se a chave e o vercel.json divergirem.
export const ROOM_VISUALIZER_ENABLED = false;

const SITE = 'https://wgalmeida.com.br';
const SITE_HOSTS = new Set(['wgalmeida.com.br', 'www.wgalmeida.com.br']);
export const HIDDEN_VISUALIZER_PATHS = ['/room-visualizer', '/tools/room-visualizer', '/visualizador-ambientes'];

const LINK = /\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/g;
const STANDALONE = /^\s*(?:[-*+]|\d+\.)?\s*(\[[^\]]*\]\([^)]*\))\s*$/;

// Compara o PATHNAME do destino (ignora query, hash, barra final e host absoluto do proprio site).
const isHiddenDestination = (destination) => {
  try {
    const url = new URL(destination, SITE);
    if (!SITE_HOSTS.has(url.hostname)) return false;
    return HIDDEN_VISUALIZER_PATHS.includes(url.pathname.replace(/\/+$/, '').toLowerCase());
  } catch {
    return false;
  }
};

// Em artigos em Markdown: remove o item que e so o link do visualizador; em link inline,
// mantem o texto e o restante da frase (sem o link, que levaria ao moodboard).
export const stripHiddenToolLinks = (markdown = '') => {
  if (ROOM_VISUALIZER_ENABLED) return markdown;
  return String(markdown)
    .split(/\r?\n/)
    .filter((line) => {
      const match = line.match(STANDALONE);
      if (!match) return true;
      const links = [...match[1].matchAll(LINK)];
      return !(links.length === 1 && isHiddenDestination(links[0][2]));
    })
    .map((line) => line.replace(LINK, (full, text, destination) => (isHiddenDestination(destination) ? text : full)))
    .join('\n');
};
