import { PRODUCT_URLS } from './companyPublic.js';

// Visualizador de ambientes OCULTO ate a migracao do login (decisao do owner, 18/12/2026,
// opcao B): exige sessao local, mas /login agora redireciona ao WGEasy, que nao cria sessao
// no site. A chave e fixa no codigo, sem leitura de ambiente, para build, SEO e deploy nunca
// divergirem entre ambientes. Os links em artigos sao filtrados na renderizacao do Markdown
// (src/lib/remarkHideToolLinks.js), que usa isHiddenVisualizerDestination daqui.
//
// PARA RELIGAR (um unico PR):
//   1. mude ROOM_VISUALIZER_ENABLED para true;
//   2. em vercel.json remova os redirects 307 de /room-visualizer e /tools/room-visualizer e
//      volte /visualizador-ambientes para um 301 (permanent: true) com destino /room-visualizer;
//   3. recoloque <url> de /room-visualizer em public/sitemap.xml;
//   4. rode a suite: os testes roomVisualizerHidden e roomVisualizerVisibility seguem o estado
//      da chave sozinhos e falham se sitemap, vercel.json, SEO, JSON-LD ou links divergirem.
export const ROOM_VISUALIZER_ENABLED = false;

const SITE_ORIGIN = new URL(PRODUCT_URLS.site).origin;
const SITE_HOST = new URL(PRODUCT_URLS.site).hostname.replace(/^www\./, '');
const SITE_HOSTS = new Set([SITE_HOST, `www.${SITE_HOST}`]);
export const HIDDEN_VISUALIZER_PATHS = ['/room-visualizer', '/tools/room-visualizer', '/visualizador-ambientes'];

// Forma canonica do caminho: decodifica percent-encoding (/%72oom = /room), remove parametros
// de segmento (;x=1) e /index.html, barras finais e maiusculas. Sequencia invalida (%zz) nao
// decodifica e fica como esta, sem lancar.
const normalizePathname = (pathname) => {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // mantem o caminho como veio
  }
  return path
    .split('/')
    .map((segment) => segment.split(';')[0])
    .join('/')
    .replace(/\/index\.html$/i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
};

// Compara o PATHNAME do destino (ignora query, hash, barra final, maiusculas e o host
// absoluto do proprio site, derivado de PRODUCT_URLS.site).
export const isHiddenVisualizerDestination = (destination) => {
  try {
    const url = new URL(String(destination ?? '').trim(), SITE_ORIGIN);
    if (!SITE_HOSTS.has(url.hostname)) return false;
    return HIDDEN_VISUALIZER_PATHS.includes(normalizePathname(url.pathname));
  } catch {
    return false;
  }
};
