import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

// O SEO_CONFIG depende de VITE_ROOM_VISUALIZER_ENABLED (src/data/featureFlags.js). Este script
// roda em Node, fora do Vite, entao carrega o mesmo .env do modo (production por padrao) antes
// de importar o SEO_CONFIG. Modo fixo em "production", o mesmo de "vite build" sem --mode, para
// cliente e SEO nunca divergirem. Variaveis ja definidas no shell prevalecem.
for (const [key, value] of Object.entries(loadEnv("production", process.cwd(), "VITE_"))) {
  if (process.env[key] === undefined) process.env[key] = value;
}
const { SEO_CONFIG, getSEOConfig } = await import("./src/data/seoConfig.js");
import { getCloudinaryBlogImage } from "./src/data/blogImageManifest.js";
import { getBlogImageUrl } from "./src/data/blogImageManifest.js";
import { getCloudinaryStyleImage } from "./src/data/styleImageManifest.js";

const BASE_URL = "https://wgalmeida.com.br";
const STYLE_BANNERS = [
  "/images/banners/foto-obra-1.jpg",
  "/images/banners/foto-obra-2.jpg",
  "/images/banners/foto-obra-3.jpg",
  "/images/banners/foto-obra-4.jpg",
  "/images/banners/foto-obra-5.jpg",
  "/images/banners/foto-obra-6.jpg",
  "/images/banners/foto-obra-7.jpg",
  "/images/banners/ARQ.webp",
  "/images/banners/ENGENHARIA.webp",
  "/images/banners/MARCENARIA.webp",
];
/** Parse YAML frontmatter from markdown string */
function parseFrontmatterSimple(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const yaml = match[1];
  const result = {};
  for (const line of yaml.split(/\r?\n/)) {
    const m = line.match(/^(\w+):\s*"?([^"]*)"?\s*$/);
    if (m) result[m[1]] = m[2].trim();
  }
  return result;
}

function getStyleCoverPath(slug) {
  let hash = 0;

  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }

  return STYLE_BANNERS[hash % STYLE_BANNERS.length];
}
/** Get SEO config for a blog article from its markdown file */
function getBlogArticleSEO(slug) {
  const mdPath = path.join(process.cwd(), "src", "content", "blog", `${slug}.md`);
  if (!fs.existsSync(mdPath)) return null;
  const raw = fs.readFileSync(mdPath, "utf8");
  const fm = parseFrontmatterSimple(raw);
  const title = fm.title ? `${fm.title} | Grupo WG Almeida` : null;
  const description = fm.excerpt || null;
  const hasSpecificFrontmatterImage = Boolean(fm.image && !fm.image.startsWith("/images/banners/"));
  const slugSpecificManifestImage = getBlogImageUrl({
    slug,
    category: fm.category,
    variant: "seo",
    allowCategoryFallback: false,
  });
  const cloudinaryFallback = getCloudinaryBlogImage({
    slug,
    category: fm.category,
    variant: "seo",
  });
  const image = fm.image
    ? (
      slugSpecificManifestImage ||
      (hasSpecificFrontmatterImage
        ? (fm.image.startsWith("http") ? fm.image : `${BASE_URL}${fm.image}`)
        : (fm.image.startsWith("http") ? fm.image : `${BASE_URL}${fm.image}`))
    )
    : slugSpecificManifestImage || cloudinaryFallback || `${BASE_URL}/og-home-1200x630.jpg`;
  const canonical = `${BASE_URL}/blog/${slug}`;
  if (!title) return null;
  return { title, description, canonical, og: { title, description, image, url: canonical }, twitter: { card: "summary_large_image", title, description, image } };
}

/** Get SEO config for an estilo from its markdown file */
function getEstiloSEO(slug) {
  const mdPath = path.join(process.cwd(), "src", "content", "estilos", `${slug}.md`);
  if (!fs.existsSync(mdPath)) return null;
  const raw = fs.readFileSync(mdPath, "utf8");
  const fm = parseFrontmatterSimple(raw);
  const displayName = slug.split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  const title = fm.title ? `${fm.title} - Guia Completo de Estilo | WG Almeida` : `${displayName} - Guia Completo de Estilo | WG Almeida`;
  const description = fm.excerpt || `Descubra o estilo ${displayName}: caracteristicas, cores e como aplicar na sua casa com a curadoria do Grupo WG Almeida.`;
  const cloudinaryImage = getCloudinaryStyleImage({ slug, variant: "seo" });
  const image = cloudinaryImage || `${BASE_URL}${getStyleCoverPath(slug)}`;
  const canonical = `${BASE_URL}/estilos/${slug}`;
  return { title, description, canonical, og: { title, description, image, url: canonical }, twitter: { card: "summary_large_image", title, description, image } };
}

/** Resolve SEO config for any route, with rich data for blog/estilos */
function resolveSEO(route) {
  if (route.startsWith('/blog/')) {
    const slug = route.replace('/blog/', '');
    return getBlogArticleSEO(slug) || getSEOConfig(route);
  }
  if (route.startsWith('/estilos/')) {
    const slug = route.replace('/estilos/', '');
    return getEstiloSEO(slug) || getSEOConfig(route);
  }
  return getSEOConfig(route);
}

const root = process.cwd();
const outDirArg = process.argv[2];
const outDir = outDirArg || process.env.BUILD_OUT_DIR || "dist";
const outputRoot = path.join(root, outDir);
const templatePath = path.join(outputRoot, "index.html");

const sitemapPath = path.join(root, "public", "sitemap.xml");

function getBlogRoutes() {
  const blogPath = path.join(root, "src", "content", "blog");
  const routes = [];
  if (fs.existsSync(blogPath)) {
    const files = fs.readdirSync(blogPath).filter(f => f.endsWith('.md'));
    files.forEach(file => {
      const slug = file.replace('.md', '');
      routes.push(`/blog/${slug}`);
    });
    
    // Verificar subpastas de idiomas
    ['en', 'es'].forEach(lang => {
      const langPath = path.join(blogPath, lang);
      if (fs.existsSync(langPath)) {
        const langFiles = fs.readdirSync(langPath).filter(f => f.endsWith('.md'));
        langFiles.forEach(file => {
          const slug = file.replace('.md', '');
          routes.push(`/blog/${slug}`); // O sistema de tradução usa o mesmo slug no roteamento
        });
      }
    });
  }
  return routes;
}

function getRoutesFromSitemap() {
  if (!fs.existsSync(sitemapPath)) return [];

  const xml = fs.readFileSync(sitemapPath, "utf8");
  const locMatches = [...xml.matchAll(/<loc>(.*?)<\/loc>/gim)];
  const routes = [];

  for (const match of locMatches) {
    const loc = match[1]?.trim();
    if (!loc) continue;

    try {
      const url = new URL(loc);
      let route = url.pathname || "/";
      if (route.length > 1 && route.endsWith("/")) route = route.slice(0, -1);
      routes.push(route);
    } catch {
      // ignore malformed urls
    }
  }

  return routes;
}

const ROUTES = Array.from(
  new Set([
    "/", 
    ...Object.keys(SEO_CONFIG).filter((route) => route !== "/"), 
    ...getBlogRoutes(),
    ...getRoutesFromSitemap()
  ])
);

const GENERATED_HTML_KEEP = new Set([
  "index.html",
  "sitemap.xml",
  ...ROUTES.filter((route) => route !== "/").flatMap((route) => {
    const normalized = route.slice(1);
    return [`${normalized}.html`, path.posix.join(normalized, "index.html")];
  }),
]);

const replaceOne = (html, pattern, value) => {
  if (pattern.test(html)) {
    return html.replace(pattern, value);
  }
  return html;
};

const escapeHtml = (text = "") =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function stripMarkdownInline(text = "") {
  return text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getMarkdownPreviewBlocks(route) {
  let filePath = null;
  if (route.startsWith("/blog/")) {
    const slug = route.replace("/blog/", "");
    filePath = path.join(root, "src", "content", "blog", `${slug}.md`);
  } else if (route.startsWith("/estilos/")) {
    const slug = route.replace("/estilos/", "");
    filePath = path.join(root, "src", "content", "estilos", `${slug}.md`);
  }

  if (!filePath || !fs.existsSync(filePath)) return [];

  const raw = fs.readFileSync(filePath, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---/, "");
  const blocks = [];
  for (const line of raw.split(/\r?\n/)) {
    const clean = stripMarkdownInline(line.replace(/^#{1,3}\s+/, ""));
    if (clean.length < 45) continue;
    blocks.push(clean);
    if (blocks.length >= 5) break;
  }
  return blocks;
}

const CRITICAL_ROUTE_PRELOADS = {
  "/buildtech": [
    '<link rel="preload" as="image" href="/images/banners/PROCESSOS-640.webp" imagesrcset="/images/banners/PROCESSOS-640.webp 640w, /images/banners/PROCESSOS-960.webp 960w, /images/banners/PROCESSOS.webp 1200w" imagesizes="100vw" fetchpriority="high">',
  ],
  "/buildtech/solucoes.html": [
    '<link rel="preload" as="image" href="/images/banners/PROCESSOS-640.webp" imagesrcset="/images/banners/PROCESSOS-640.webp 640w, /images/banners/PROCESSOS-960.webp 960w, /images/banners/PROCESSOS.webp 1200w" imagesizes="100vw" fetchpriority="high">',
  ],
  "/buildtech/metodo.html": [
    '<link rel="preload" as="image" href="/images/banners/PROCESSOS-640.webp" imagesrcset="/images/banners/PROCESSOS-640.webp 640w, /images/banners/PROCESSOS-960.webp 960w, /images/banners/PROCESSOS.webp 1200w" imagesizes="100vw" fetchpriority="high">',
  ],
};

function applyRoutePreloads(html, route) {
  const preloads = CRITICAL_ROUTE_PRELOADS[route];
  if (!preloads?.length) return html;
  const preloadHtml = preloads.join("\n");
  if (html.includes(preloadHtml)) return html;
  return html.replace("</head>", `${preloadHtml}\n</head>`);
}

const routeLabel = (route) => {
  if (route === "/") return "Grupo WG Almeida";
  const raw = route.split("/").filter(Boolean).pop() || "";
  return raw
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const CORE_SEO_LINKS = [
  ["/arquitetura", "Arquitetura"],
  ["/engenharia", "Engenharia"],
  ["/marcenaria", "Marcenaria"],
  ["/obra-turn-key", "Obra Turn Key"],
  ["/arquitetura-corporativa", "Arquitetura Corporativa"],
  ["/construtora-alto-padrao-sp", "Construtora Alto Padrao SP"],
  ["/reforma-apartamento-itaim", "Reforma Apartamento Itaim"],
  ["/revista-estilos", "Revista de Estilos"],
  ["/blog", "Blog"],
  ["/solicite-proposta", "Solicite Proposta"],
  ["/projetos", "Projetos"],
  ["/faq", "FAQ"],
  ["/contato", "Contato"],
];

const ROUTE_SEO_LINKS = {
  "/blog/closet-planejado-organizacao-otimizacao": [
    ["/marcenaria", "Marcenaria sob medida"],
    ["/blog/custo-marcenaria-planejada", "Custo de marcenaria planejada"],
    ["/blog/marcenaria-sob-medida", "Guia de marcenaria sob medida"],
    ["/blog/reforma-cozinha-planejada-guia-completo", "Cozinha planejada"],
  ],
  "/blog/custo-reforma-m2-sao-paulo": [
    ["/iccri", "Indice ICCRI"],
    ["/blog/tabela-precos-reforma-2026-iccri", "Tabela de precos de reforma 2026"],
    ["/blog/quanto-custa-reforma-apartamento-100m2", "Reforma de apartamento de 100m2"],
    ["/blog/como-calcular-custo-de-obra", "Como calcular custo de obra"],
  ],
  "/estilos/neoclassico": [
    ["/revista-estilos", "Indice de estilos"],
    ["/estilos/classico", "Estilo Classico"],
    ["/estilos/mediterraneo", "Estilo Mediterraneo"],
    ["/arquitetura", "Projeto de arquitetura"],
  ],
  "/estilos/southwest": [
    ["/revista-estilos", "Indice de estilos"],
    ["/estilos/rustico", "Estilo Rustico"],
    ["/estilos/boho", "Estilo Boho"],
    ["/arquitetura", "Projeto de arquitetura"],
  ],
};

function buildSeoNavLinks(route) {
  const links = [...(ROUTE_SEO_LINKS[route] || []), ...CORE_SEO_LINKS];
  const seen = new Set();
  return links
    .filter(([href]) => {
      if (seen.has(href)) return false;
      seen.add(href);
      return true;
    })
    .map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`)
    .join(" ·\n    ");
}

function buildSeoFallback(route, config) {
  const heading = escapeHtml(config.og?.title || config.title || routeLabel(route));
  const description = escapeHtml(config.description || "");
  const canonical = `https://wgalmeida.com.br${route}`;
  const previewBlocks = getMarkdownPreviewBlocks(route);
  const previewHtml = previewBlocks.length
    ? previewBlocks.map((block) => `<p style="font-size:16px;margin:0 0 14px 0">${escapeHtml(block)}</p>`).join("\n  ")
    : `<p style="font-size:16px;margin:0 0 18px 0">
    Nesta pagina voce encontra informacoes objetivas sobre escopo, etapas, qualidade de execucao e orientacoes para tomar decisoes com seguranca. O foco e entregar clareza de investimento, previsibilidade de prazo e compatibilizacao entre arquitetura, obra e marcenaria, evitando retrabalho e ruido operacional ao longo de toda a jornada do cliente.
  </p>`;

  return `
<div id="wg-seo-fallback" style="max-width:980px;margin:48px auto;padding:0 20px;font-family:Inter,Arial,sans-serif;color:#222;line-height:1.6">
  <h1 style="font-size:36px;line-height:1.2;margin:0 0 16px 0;font-weight:500">${heading}</h1>
  <p style="font-size:18px;margin:0 0 14px 0">${description}</p>
  <p style="font-size:16px;margin:0 0 18px 0">
    O Grupo WG Almeida atua com arquitetura, engenharia e marcenaria integradas, do projeto a entrega da obra, com padrao tecnico e gestao unificada.
  </p>
  ${previewHtml}
  <nav aria-label="Navegacao interna">
    ${buildSeoNavLinks(route)}
  </nav>
  <p style="margin-top:12px;font-size:13px;color:#666">
    URL canonica: <a href="${canonical}">${canonical}</a>
  </p>
</div>`;
}

// Preserve the privacy/host bootstrap scripts. Never match across script boundaries.
function ensureStaticCanonical(html, canonical) {
  const headPattern = /<head\b[^>]*>[\s\S]*?<\/head\s*>/i;
  if (!headPattern.test(html)) throw new Error("SEO template has no head");
  const tag = `<link rel="canonical" id="dynamic-canonical" href="${escapeHtml(canonical)}" />`;
  return html.replace(headPattern, head => {
    let found = false;
    const updated = head.replace(/<link\b[^>]*\brel\s*=\s*(["'])canonical\1[^>]*>/gi, () => {
      if (found) return "";
      found = true;
      return tag;
    });
    return found ? updated : updated.replace(/<head\b[^>]*>/i, opening => opening + "\n" + tag);
  });
}

export function applySeo(template, route, config) {
  const title = escapeHtml(config.title);
  const desc = escapeHtml(config.description);
  const canonical = `https://wgalmeida.com.br${route}`;
  const ogTitle = escapeHtml(config.og?.title || config.title);
  const ogDesc = escapeHtml(config.og?.description || config.description);
  const ogImage = config.og?.image || "https://wgalmeida.com.br/og-home-1200x630.jpg";
  const ogUrl = canonical;
  const twTitle = escapeHtml(config.twitter?.title || config.og?.title || config.title);
  const twDesc = escapeHtml(config.twitter?.description || config.og?.description || config.description);
  const twImage = config.twitter?.image || ogImage;

  let html = template;
  html = replaceOne(html, /<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  html = replaceOne(html, /<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${desc}" />`);
  html = ensureStaticCanonical(html, canonical);
  html = replaceOne(html, /<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${ogTitle}" />`);
  html = replaceOne(html, /<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${ogDesc}" />`);
  html = replaceOne(html, /<meta property="og:image" content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${ogImage}" />`);
  html = replaceOne(html, /<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${ogUrl}" />`);
  html = replaceOne(html, /<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${twTitle}" />`);
  html = replaceOne(html, /<meta name="twitter:url" content="[^"]*"\s*\/?>/i, `<meta name="twitter:url" content="${ogUrl}" />`);
  html = replaceOne(html, /<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${twDesc}" />`);
  html = replaceOne(html, /<meta name="twitter:image" content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${twImage}" />`);
  html = applyRoutePreloads(html, route);
  if (route === "/") {
    html = replaceOne(
      html,
      /<div id="root">[\s\S]*?<\/div>/i,
      `<div id="root">${buildSeoFallback(route, config)}</div>`
    );
  } else {
    html = replaceOne(
      html,
      /<div id="root">\s*<\/div>/i,
      `<div id="root">${buildSeoFallback(route, config)}</div>`
    );
  }
  return html;
}

async function removeOrphanGeneratedHtml(currentRoot, currentDir = currentRoot) {
  const entries = await fs.promises.readdir(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const absolutePath = path.join(currentDir, entry.name);
    const relativePath = path.relative(currentRoot, absolutePath).replaceAll("\\", "/");

    if (entry.isDirectory()) {
      if (entry.name === "assets" || entry.name === "images") continue;
      await removeOrphanGeneratedHtml(currentRoot, absolutePath);

      const remaining = await fs.promises.readdir(absolutePath);
      if (remaining.length === 0) {
        await fs.promises.rmdir(absolutePath);
      }
      continue;
    }

    if (!entry.isFile()) continue;
    if (!relativePath.endsWith(".html")) continue;
    if (GENERATED_HTML_KEEP.has(relativePath)) continue;

    await fs.promises.unlink(absolutePath);
  }
}

async function run() {
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template not found: ${templatePath}`);
  }

  const rootTemplate = await fs.promises.readFile(templatePath, "utf8");
  await removeOrphanGeneratedHtml(outputRoot);

  for (const route of ROUTES) {
    const seo = resolveSEO(route);
    const routeDir = route === "/" ? outputRoot : path.join(outputRoot, route.slice(1));
    const routeIndexPath = path.join(routeDir, "index.html");
    const sourceHtml = fs.existsSync(routeIndexPath)
      ? await fs.promises.readFile(routeIndexPath, "utf8")
      : rootTemplate;
    const html = applySeo(sourceHtml, route, seo);

    await fs.promises.mkdir(routeDir, { recursive: true });
    await fs.promises.writeFile(routeIndexPath, html);
    console.log(`ok: ${path.join(outDir, route === "/" ? "index.html" : `${route.slice(1)}/index.html`)}`);

    // Create extensionless aliases for static preview servers that resolve
    // `/foo/bar` to `/foo/bar.html` (without requiring a trailing slash).
    if (route !== "/") {
      const routeHtmlAliasPath = path.join(outputRoot, `${route.slice(1)}.html`);
      await fs.promises.mkdir(path.dirname(routeHtmlAliasPath), { recursive: true });
      await fs.promises.writeFile(routeHtmlAliasPath, html);
      console.log(`ok: ${path.join(outDir, `${route.slice(1)}.html`)}`);
    }
  }

  // Geração do Sitemap dinâmico
  console.log("Generating dynamic sitemap.xml...");
  const sitemapEntries = ROUTES.map(route => {
    let priority = "0.8";
    if (route === "/") priority = "1.0";
    else if (["/arquitetura", "/engenharia", "/marcenaria", "/projetos"].includes(route)) priority = "0.9";
    else if (route.startsWith("/blog/")) priority = "0.7";

    return `  <url>
    <loc>https://wgalmeida.com.br${route === "/" ? "" : route}</loc>
    <changefreq>${route.startsWith("/blog/") ? "monthly" : "weekly"}</changefreq>
    <priority>${priority}</priority>
  </url>`;
  }).join("\n");

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries}
</urlset>`;

  const finalSitemapPath = path.join(outputRoot, "sitemap.xml");
  await fs.promises.writeFile(finalSitemapPath, sitemapXml);
  
  const sitemapIndexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://wgalmeida.com.br/sitemap.xml</loc>
  </sitemap>
  <sitemap>
    <loc>https://wgalmeida.com.br/video-sitemap.xml</loc>
  </sitemap>
</sitemapindex>
`;
  await fs.promises.writeFile(path.join(outputRoot, "sitemap-index.xml"), sitemapIndexXml);
  console.log(`Sitemap updated with ${ROUTES.length} routes.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}





