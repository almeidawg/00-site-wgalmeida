import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const BASE_URL = "https://wgalmeida.com.br";
const NS = "http://www.sitemaps.org/schemas/sitemap/0.9";

// Read-only artifact gate. The parser does not execute scripts or load resources.
export async function validateSeoDist(distDir) {
  const root = path.resolve(distDir);
  const errors = [];
  const dom = new JSDOM("");
  const parser = new dom.window.DOMParser();
  const seen = new Set();
  const indexFiles = new Set();
  const read = async (rel) => {
    try {
      const file = path.resolve(root, rel);
      if (file !== root && !file.startsWith(root + path.sep)) throw new Error("outside artifact");
      const real = await fs.realpath(file);
      const realRoot = await fs.realpath(root);
      if (!real.startsWith(realRoot + path.sep)) throw new Error("outside artifact");
      return await fs.readFile(file, "utf8");
    } catch {
      errors.push(`missing or unsafe: ${rel}`);
      return null;
    }
  };
  const parseXml = (text, rel, expectedRoot) => {
    if (text === null) return null;
    const doc = parser.parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror") || doc.documentElement?.localName !== expectedRoot ||
        doc.documentElement?.namespaceURI !== NS) {
      errors.push(`invalid ${expectedRoot} XML: ${rel}`);
      return null;
    }
    return doc.documentElement;
  };
  const children = (element, name) => [...element.children].filter(node => node.localName === name && node.namespaceURI === NS);
  const loc = (element, label) => {
    const nodes = children(element, "loc");
    if (nodes.length !== 1 || !nodes[0].textContent.trim()) {
      errors.push(`expected one loc: ${label}`);
      return null;
    }
    return nodes[0].textContent.trim();
  };
  const canonicalPath = (value) => {
    try {
      const url = new URL(value);
      if (url.origin !== BASE_URL || url.username || url.password || url.search || url.hash) return null;
      const route = url.pathname;
      if (route !== "/" && (route.endsWith("/") || route.includes("//") || /%|\\\\/.test(route))) return null;
      if (value !== BASE_URL + route && !(route === "/" && value === BASE_URL)) return null;
      return route;
    } catch {
      return null;
    }
  };
  try {
    for (const rel of ["blog", "estilos"]) {
      try {
        if (!(await fs.stat(path.join(root, rel))).isDirectory()) throw new Error("not a directory");
      } catch { errors.push(`missing directory: ${rel}/`); }
    }
    await read("index.html");
    const index = parseXml(await read("sitemap-index.xml"), "sitemap-index.xml", "sitemapindex");
    if (index) {
      for (const entry of children(index, "sitemap")) {
        const value = loc(entry, "sitemap-index.xml");
        const route = value && canonicalPath(value);
        if (!route || !/^\/[a-zA-Z0-9_-]+\.xml$/.test(route) || route === "/sitemap-index.xml") {
          errors.push("invalid sitemap index destination");
          continue;
        }
        const rel = route.slice(1);
        if (indexFiles.has(rel)) { errors.push(`duplicate sitemap index entry: ${rel}`); continue; }
        indexFiles.add(rel);
        if (rel !== "sitemap.xml") parseXml(await read(rel), rel, "urlset");
      }
    }
    if (!indexFiles.has("sitemap.xml")) errors.push("sitemap.xml missing from index");
    const sitemap = parseXml(await read("sitemap.xml"), "sitemap.xml", "urlset");
    if (sitemap) {
      for (const entry of children(sitemap, "url")) {
        const value = loc(entry, "sitemap.xml");
        const route = value && canonicalPath(value);
        if (!route) { errors.push("invalid canonical sitemap URL"); continue; }
        if (seen.has(route)) { errors.push(`duplicate sitemap route: ${route}`); continue; }
        seen.add(route);
        const relative = route === "/" ? "index.html" : route.slice(1) + "/index.html";
        const html = await read(relative);
        if (html === null) continue;
        const doc = parser.parseFromString(html, "text/html");
        const canonicals = [...doc.querySelectorAll("link[rel]")].filter(node =>
          node.getAttribute("rel").toLowerCase().split(/\s+/).includes("canonical"));
        if (canonicals.length !== 1 || canonicalPath(canonicals[0].getAttribute("href")) !== route) {
          errors.push(`canonical mismatch: ${route}`);
        }
        if ([...doc.querySelectorAll("meta[name]")].some(node =>
          /^(robots|googlebot|bingbot)$/i.test(node.getAttribute("name")) &&
          /(?:^|[\s,])noindex(?:$|[\s,])/i.test(node.getAttribute("content") || ""))) {
          errors.push(`noindex route in sitemap: ${route}`);
        }
        for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
          try { JSON.parse(script.textContent); }
          catch { errors.push(`invalid JSON-LD: ${route}`); }
        }
      }
    }
    if (!seen.has("/")) errors.push("home missing from sitemap");
    return { ok: errors.length === 0, routeCount: seen.size, indexFiles: [...indexFiles], errors };
  } finally { dom.window.close(); }
}

async function main() {
  const distDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(process.cwd(), "dist");
  const result = await validateSeoDist(distDir);
  console.log(`dist root: ${distDir}`);
  console.log(`sitemap routes: ${result.routeCount}`);
  console.log(`dist validation: ${result.ok ? "ok" : "failed"}`);
  for (const error of result.errors) console.log(`- ${error}`);
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
