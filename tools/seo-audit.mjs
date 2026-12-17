import fs from "node:fs/promises";
import path from "node:path";
import { getBlogImageAsset } from "../src/data/blogImageManifest.js";

const root = process.cwd();
const publicDir = path.join(root, "public");
const contentDirs = [
  path.join(root, "src", "content", "blog"),
  path.join(root, "src", "content", "estilos"),
];

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const found = line.match(/^(\w+):\s*"?([^"]*)"?\s*$/);
    if (found) data[found[1]] = found[2].trim();
  }
  return data;
}

async function walkMarkdown(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) return walkMarkdown(fullPath);
      if (entry.isFile() && entry.name.endsWith(".md")) return [fullPath];
      return [];
    }),
  );
  return files.flat();
}

// Editorial audit is informational: a source link or image is not proof of
// rendered coverage, lead persistence or search indexing. Keep the existing
// missing-asset gate strict and report editorial debt separately.
async function auditEditorial(markdownFiles) {
  const blogDir = contentDirs[0];
  const dist = path.join(root, "dist-qa");
  const staticAvailable = await fs.stat(path.join(dist, "index.html")).then(s => s.isFile(), () => false);
  const primary = markdownFiles.filter(file => path.dirname(file) === blogDir).sort();
  const groups = new Map();
  const withoutDirectCta = [];
  const moneyReview = [];
  const unresolved = [];
  const seenSlugs = new Map();
  const headingReview = [];
  for (const file of primary) {
    const raw = await fs.readFile(file, "utf8");
    const fm = parseFrontmatter(raw);
    const slug = fm.slug || path.basename(file, ".md");
    seenSlugs.set(slug, (seenSlugs.get(slug) || 0) + 1);
    const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---/, "");
    const image = fm.image || "(missing)";
    groups.set(image, (groups.get(image) || 0) + 1);
    // Review source links, not image markup. Include bare HTTPS links.
    const links = [...new Set([
      ...Array.from(body.matchAll(/(?<!!)\[[^\]\n]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g), m => m[1]),
      ...Array.from(body.matchAll(/https?:\/\/[^\s<>"')]+/g), m => m[0].replace(/[.,;]+$/, "")),
    ])];
    let direct = false;
    for (const target of links) {
      if (/^https:\/\/(?:wa\.me|api\.whatsapp\.com)\//i.test(target)) direct = true;
      if (!/^(?:\/(?!\/)|https:\/\/(?:www\.)?wgalmeida\.com\.br(?:\/|$))/i.test(target)) continue;
      let route;
      try {
        const url = new URL(target, "https://wgalmeida.com.br");
        if (!["wgalmeida.com.br", "www.wgalmeida.com.br"].includes(url.hostname)) continue;
        route = url.pathname.replace(/\/+$/, "") || "/";
      } catch { continue; }
      if (["/contato", "/solicite-proposta"].includes(route)) direct = true;
      if (!staticAvailable || route === "/" || /\.[a-z0-9]+$/i.test(route) || /%|\\/.test(route)) continue;
      const candidates = [path.join(dist, route.slice(1), "index.html"), path.join(dist, route.slice(1) + ".html")];
      const exists = await Promise.all(candidates.map(candidate => fs.stat(candidate).then(s => s.isFile(), () => false)));
      if (!exists.some(Boolean)) unresolved.push({ slug, route });
    }
    if (!direct) withoutDirectCta.push(slug);
    if (/\bR\$\s*\d|R\$\s*\d/i.test(body)) moneyReview.push(slug);
    if ((body.match(/^#\s+\S/gm) || []).length !== 1) headingReview.push(slug);
  }
  console.log("editorial audit (primary PT markdown; advisory): " + JSON.stringify({
    articles: primary.length,
    withoutDirectContactLink: withoutDirectCta.length,
    currencyReferencesToReview: moneyReview.length,
    headingReview: headingReview.length,
    duplicateSlugs: [...seenSlugs].filter(([, count]) => count > 1),
    unresolvedStaticTargets: staticAvailable ? unresolved.length : null,
    repeatedSourceImages: [...groups].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]),
  }));
  const imageReview = [];
  const heroIdentities = new Map();
  for (const file of primary) {
    const fm = parseFrontmatter(await fs.readFile(file, "utf8"));
    const slug = fm.slug || path.basename(file, ".md");
    const assets = Object.fromEntries(["hero", "card", "thumb"].map(variant => [
      variant, getBlogImageAsset({ slug, variant, allowCategoryFallback: false }),
    ]));
    const hero = assets.hero;
    const missing = Object.entries(assets).filter(([, asset]) => !asset?.src).map(([variant]) => variant);
    if (missing.length || !hero?.alt) imageReview.push({ slug, missing, heroAltMissingInManifest: !hero?.alt });
    const identity = hero?.publicId ? "cloudinary:" + hero.publicId : hero?.src?.split("?")[0];
    if (identity) {
      const slugs = heroIdentities.get(identity) || [];
      slugs.push(slug);
      heroIdentities.set(identity, slugs);
    }
  }
  const repeatedHeroes = [...heroIdentities.values()].filter(slugs => slugs.length > 1);
  console.log("editorial image resolution (slug-specific, offline): " + JSON.stringify({
    articles: primary.length,
    missingSlugSpecificHero: imageReview.filter(item => item.missing.includes("hero")).length,
    missingSlugSpecificCard: imageReview.filter(item => item.missing.includes("card")).length,
    missingSlugSpecificThumb: imageReview.filter(item => item.missing.includes("thumb")).length,
    missingManifestHeroAlt: imageReview.filter(item => item.heroAltMissingInManifest).length,
    repeatedHeroIdentityGroups: repeatedHeroes.length,
    articlesInRepeatedHeroGroups: repeatedHeroes.reduce((sum, slugs) => sum + slugs.length, 0),
  }));
  console.log("editorial image metadata review: " + JSON.stringify(imageReview));
  console.log("editorial shared hero identities (review relevance): " + JSON.stringify(repeatedHeroes));
  console.log("editorial no direct contact link: " + JSON.stringify(withoutDirectCta));
  console.log("editorial currency review: " + JSON.stringify(moneyReview));
  console.log("editorial heading review: " + JSON.stringify(headingReview));
  console.log("editorial unresolved static targets (check SPA/redirects): " + JSON.stringify(unresolved));
}

async function main() {
  const markdownFiles = (await Promise.all(contentDirs.map(walkMarkdown))).flat();
  const missing = [];
  await auditEditorial(markdownFiles);

  for (const filePath of markdownFiles) {
    const raw = await fs.readFile(filePath, "utf8");
    const frontmatter = parseFrontmatter(raw);
    if (!frontmatter.image || !frontmatter.image.startsWith("/")) continue;

    const assetPath = path.join(publicDir, frontmatter.image.replace(/^\//, ""));
    try {
      await fs.access(assetPath);
    } catch {
      missing.push({
        markdown: path.relative(root, filePath),
        image: frontmatter.image,
      });
    }
  }

  console.log(`markdown checked: ${markdownFiles.length}`);
  console.log(`missing frontmatter assets: ${missing.length}`);

  if (missing.length) {
    for (const item of missing.slice(0, 20)) {
      console.log(`- ${item.markdown} -> ${item.image}`);
    }
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
