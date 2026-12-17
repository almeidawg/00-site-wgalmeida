import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, process.env.SMOKE_DIST_DIR || 'dist');
const defaultPort = Number.parseInt(process.env.SMOKE_PORT || '3010', 10);
const defaultRoutes = [
  '/',
  '/blog',
  '/blog/guia-estilos-ambientes-residenciais',
  '/blog/guia-estilos-decoracao',
  '/arquitetura',
  '/engenharia',
  '/processo',
];

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.vtt': 'text/vtt; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
};

const ignoredConsolePatterns = [
  /locize\.com/i,
  /chrome-extension:\/\//i,
  /chrome-error:\/\//i,
  /content\.js/i,
  /ct\.pinterest\.com/i,
  /unsafe attempt to load url/i,
];

const ignoredRequestUrlPatterns = [
  /^data:/i,
  /^blob:/i,
  /chrome-extension:\/\//i,
  /ct\.pinterest\.com/i,
];

const allowedAssetHosts = [
  'res.cloudinary.com',
];

const parseArgs = () => {
  const options = {};

  for (const arg of process.argv.slice(2)) {
    if (!arg.startsWith('--')) continue;
    const [rawKey, ...rest] = arg.slice(2).split('=');
    const value = rest.join('=');
    options[rawKey] = value === '' ? 'true' : value;
  }

  return options;
};

const cli = parseArgs();

const routes = (cli.routes || process.env.SMOKE_ROUTES || defaultRoutes.join(','))
  .split(',')
  .map((route) => route.trim())
  .filter(Boolean);

const shouldStartLocalServer = !(cli.url || process.env.SMOKE_URL);

const normalizeRoutePath = (route) => {
  if (!route) return '/';
  if (/^https?:\/\//i.test(route)) return route;
  return route.startsWith('/') ? route : `/${route}`;
};

const ensureDir = (target) => {
  fs.mkdirSync(target, { recursive: true });
};

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const reportsDir = path.join(projectRoot, '.monitor-data', 'reports');
const reportPath = path.join(reportsDir, `console-smoke-${timestamp}.json`);

const shouldIgnoreConsoleMessage = (text = '') =>
  ignoredConsolePatterns.some((pattern) => pattern.test(text));

const shouldIgnoreRequestUrl = (value = '') =>
  ignoredRequestUrlPatterns.some((pattern) => pattern.test(value));

const isRelevantHttpUrl = (targetUrl, baseOrigin) => {
  try {
    const url = new URL(targetUrl);
    return url.origin === baseOrigin || allowedAssetHosts.includes(url.hostname);
  } catch {
    return false;
  }
};

const getFileFromDist = (pathname) => {
  const decodedPath = decodeURIComponent(pathname);
  const safeRelativePath = decodedPath.replace(/^\/+/, '');
  const directPath = path.join(distDir, safeRelativePath);
  const hasExplicitExtension = Boolean(path.extname(decodedPath));

  if (fs.existsSync(directPath) && fs.statSync(directPath).isFile()) {
    return { filePath: directPath, statusCode: 200 };
  }

  if (fs.existsSync(directPath) && fs.statSync(directPath).isDirectory()) {
    const indexPath = path.join(directPath, 'index.html');
    if (fs.existsSync(indexPath)) return { filePath: indexPath, statusCode: 200 };
  }

  if (hasExplicitExtension) {
    return null;
  }

  const fallbackIndex = path.join(distDir, 'index.html');
  return { filePath: fallbackIndex, statusCode: 200 };
};

const startStaticServer = async (port) => {
  if (!fs.existsSync(distDir)) {
    throw new Error(`Dist nao encontrado em ${distDir}. Rode npm run build antes do smoke.`);
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    const resolvedFile = getFileFromDist(url.pathname);

    if (!resolvedFile) {
      res.statusCode = 404;
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Not found');
      return;
    }

    const { filePath, statusCode } = resolvedFile;
    const extension = path.extname(filePath);

    res.statusCode = statusCode;
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Content-Type', mimeTypes[extension] || 'application/octet-stream');

    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });

  return server;
};

const tryLaunchBrowser = async () => {
  const baseOptions = {
    headless: true,
    args: [
      '--disable-background-networking',
      '--disable-background-timer-throttling',
      '--disable-breakpad',
      '--disable-component-update',
      '--disable-default-apps',
      '--disable-dev-shm-usage',
      '--disable-extensions',
      '--disable-features=Translate,BackForwardCache',
      '--disable-renderer-backgrounding',
      '--metrics-recording-only',
      '--mute-audio',
      '--no-default-browser-check',
      '--no-first-run',
    ],
  };

  const attempts = [];
  const launchCandidates = [
    process.env.SMOKE_BROWSER_EXECUTABLE
      ? { label: 'custom-executable', options: { executablePath: process.env.SMOKE_BROWSER_EXECUTABLE } }
      : null,
    { label: 'msedge-channel', options: { channel: 'msedge' } },
    { label: 'chrome-channel', options: { channel: 'chrome' } },
    { label: 'playwright-chromium', options: {} },
  ].filter(Boolean);

  for (const candidate of launchCandidates) {
    try {
      const browser = await chromium.launch({
        ...baseOptions,
        ...candidate.options,
      });

      return { browser, launcher: candidate.label };
    } catch (error) {
      attempts.push(`${candidate.label}: ${error.message}`);
    }
  }

  throw new Error(`Falha ao iniciar navegador para smoke.\n${attempts.join('\n')}`);
};

const buildPageUrl = (baseUrl, route) => {
  if (/^https?:\/\//i.test(route)) return route;
  return `${baseUrl.replace(/\/+$/, '')}${normalizeRoutePath(route)}`;
};

const summarizeFindings = (entries) => ({
  total: entries.length,
  byKind: entries.reduce((acc, entry) => {
    acc[entry.kind] = (acc[entry.kind] || 0) + 1;
    return acc;
  }, {}),
});

const main = async () => {
  ensureDir(reportsDir);

  let server;
  const findings = [];
  const startedAt = new Date().toISOString();

  try {
    const targetPort = Number.parseInt(cli.port || process.env.SMOKE_PORT || String(defaultPort), 10);
    const targetBaseUrl = cli.url || process.env.SMOKE_URL || `http://127.0.0.1:${targetPort}`;

    if (shouldStartLocalServer) {
      server = await startStaticServer(targetPort);
    }

    const { browser, launcher } = await tryLaunchBrowser();

    try {
      for (const route of routes) {
        const context = await browser.newContext({
          bypassCSP: true,
          ignoreHTTPSErrors: true,
          serviceWorkers: 'block',
          viewport: { width: 1440, height: 960 },
        });
        const page = await context.newPage();
        const pageUrl = buildPageUrl(targetBaseUrl, route);
        const pageOrigin = new URL(pageUrl).origin;

        page.on('console', (message) => {
          const type = message.type();
          const text = message.text();
          if (!['error', 'warning'].includes(type)) return;
          if (shouldIgnoreConsoleMessage(text)) return;

          findings.push({
            kind: 'console',
            severity: type === 'error' ? 'high' : 'medium',
            route,
            url: pageUrl,
            text,
            type,
          });
        });

        page.on('pageerror', (error) => {
          findings.push({
            kind: 'pageerror',
            severity: 'high',
            route,
            url: pageUrl,
            text: error.message,
            stack: error.stack || '',
          });
        });

        page.on('requestfailed', (request) => {
          const failedUrl = request.url();
          if (shouldIgnoreRequestUrl(failedUrl)) return;
          if (!isRelevantHttpUrl(failedUrl, pageOrigin)) return;

          findings.push({
            kind: 'requestfailed',
            severity: 'high',
            route,
            url: pageUrl,
            requestUrl: failedUrl,
            method: request.method(),
            failureText: request.failure()?.errorText || 'unknown',
          });
        });

        page.on('response', async (response) => {
          const responseUrl = response.url();
          if (shouldIgnoreRequestUrl(responseUrl)) return;
          if (!isRelevantHttpUrl(responseUrl, pageOrigin)) return;
          if (response.status() < 400) return;

          findings.push({
            kind: 'http',
            severity: response.status() >= 500 ? 'high' : 'medium',
            route,
            url: pageUrl,
            requestUrl: responseUrl,
            status: response.status(),
            statusText: response.statusText(),
          });
        });

        try {
          const response = await page.goto(pageUrl, {
            waitUntil: 'domcontentloaded',
            timeout: 45000,
          });

          if (!response) {
            findings.push({
              kind: 'navigation',
              severity: 'high',
              route,
              url: pageUrl,
              text: 'Navegacao sem resposta inicial.',
            });
          } else if (response.status() >= 400) {
            findings.push({
              kind: 'navigation',
              severity: response.status() >= 500 ? 'high' : 'medium',
              route,
              url: pageUrl,
              status: response.status(),
              statusText: response.statusText(),
              text: 'Status HTTP invalido na navegacao inicial.',
            });
          }

          await page.waitForTimeout(Number.parseInt(cli.wait || process.env.SMOKE_WAIT_MS || '2500', 10));
        } catch (error) {
          findings.push({
            kind: 'navigation',
            severity: 'high',
            route,
            url: pageUrl,
            text: error.message,
          });
        } finally {
          await context.close();
        }
      }
    } finally {
      await browser.close();
    }

    const blockingFindings = findings.filter((entry) => entry.severity === 'high');
    const report = {
      startedAt,
      finishedAt: new Date().toISOString(),
      launcher,
      baseUrl: cli.url || process.env.SMOKE_URL || `http://127.0.0.1:${targetPort}`,
      routes,
      summary: summarizeFindings(findings),
      findings,
    };

    fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

    console.log(`Smoke report: ${reportPath}`);

    if (findings.length === 0) {
      console.log('Smoke de console sem ocorrencias relevantes.');
      return;
    }

    console.log(`Ocorrencias relevantes: ${findings.length}`);
    for (const entry of findings) {
      const detail = entry.requestUrl || entry.text || entry.statusText || '';
      console.log(`[${entry.severity}] ${entry.kind} ${entry.route} ${detail}`);
    }

    if (blockingFindings.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  }
};

// Exercise actual router links, not page.goto, and prove the document is not
// replaced. These assertions complement the direct-entry canonical checks.
async function inspectQaSpaTransition(page, base, destination, marker) {
  await page.waitForURL(base + destination, { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0 && Boolean(document.querySelector('main h1')), undefined, { timeout: 10000 });
  await page.waitForTimeout(1000);
  const state = await page.evaluate((expectedMarker) => ({
    sameDocument: window.__wgQaSpaDocument === expectedMarker,
    path: location.pathname,
    canonicalTags: [...document.querySelectorAll('link[rel="canonical"]')].map(node => node.getAttribute('href')),
    titlePresent: Boolean(document.title.trim()),
    h1Count: document.querySelectorAll('h1').length,
    overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
  }), marker);
  return {
    ...state,
    destination,
    pass: state.sameDocument && state.path === destination && state.canonicalTags.length === 1 &&
      state.canonicalTags[0] === 'https://wgalmeida.com.br' + destination &&
      state.titlePresent && state.h1Count === 1 && state.overflowPx <= 1,
  };
}

async function runQaSpaTransitions(page, base, viewport) {
  // The fresh local QA context has no stored consent. Reject optional tracking
  // through the real UI rather than bypassing overlays or seeding localStorage.
  const reject = page.getByRole('button', { name: 'Recusar opcionais', exact: true });
  if (await reject.isVisible()) {
    await reject.click({ timeout: 10000 });
    await page.waitForFunction(() => {
      try {
        const record = JSON.parse(localStorage.getItem('wg_institutional_consent_v1'));
        return record?.analytics === false && record?.marketing === false && !document.querySelector('.wg-consent__panel');
      } catch { return false; }
    }, undefined, { timeout: 10000 });
  }
  const marker = 'qa-' + Date.now() + '-' + viewport.width;
  await page.evaluate(value => { window.__wgQaSpaDocument = value; }, marker);
  const steps = [
    { destination: '/blog' },
    { destination: '/arquitetura' },
    { destination: '/solicite-proposta' },
    { destination: '/arquitetura', historyBack: true },
  ];
  const results = [];
  for (const step of steps) {
    try {
      if (step.historyBack) {
        await page.goBack({ waitUntil: 'domcontentloaded', timeout: 10000 });
      } else {
        const link = page.locator('footer a[href="' + step.destination + '"]').first();
        await link.click({ timeout: 10000 });
      }
      results.push({ ...await inspectQaSpaTransition(page, base, step.destination, marker), viewport, historyBack: Boolean(step.historyBack) });
    } catch (error) {
      results.push({ destination: step.destination, viewport, historyBack: Boolean(step.historyBack), pass: false, navigationFailed: true, reason: String(error.message).slice(0, 300) });
      break; // A broken route must not produce misleading downstream history results.
    }
  }
  return results;
}

// REV07: local-only experience smoke. Never use a tenant, real API, or external URL.
async function runQaExperience() {
  const qaRoot = fs.realpathSync(path.join(projectRoot, 'dist-qa'));
  const qaRoutes = ['/', '/blog', '/blog/guia-estilos-decoracao', '/arquitetura', '/solicite-proposta'];
  const viewports = [{ width: 375, height: 812 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }];
  const report = { scope: 'local-artifact-network-contained', startedAt: new Date().toISOString(), scenarios: [], spaTransitions: [] };
  // Dedicated server: exact artifact root, no API fallback, no writes or external binding.
  const server = http.createServer((req, res) => {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
      const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const relative = pathname.replace(/^\/+/, '');
      let target = path.resolve(qaRoot, relative);
      if (target !== qaRoot && !target.startsWith(qaRoot + path.sep)) { res.writeHead(403).end(); return; }
      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
      if (!fs.existsSync(target)) { res.writeHead(404).end(); return; }
      target = fs.realpathSync(target);
      if (!target.startsWith(qaRoot + path.sep) || !fs.statSync(target).isFile()) { res.writeHead(403).end(); return; }
      res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      if (req.method === 'HEAD') { res.end(); return; }
      const stream = fs.createReadStream(target);
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } catch { res.writeHead(400).end(); }
  });
  let browser;
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const base = 'http://127.0.0.1:' + server.address().port;
    const launched = await tryLaunchBrowser();
    browser = launched.browser;
    report.launcher = launched.launcher;
    for (const route of qaRoutes) {
      for (const viewport of viewports) {
        const row = { route, viewport, pageErrors: 0, consoleErrors: 0, policyBlockedConsoleErrors: 0, unexpectedConsoleErrors: 0, localHttpErrors: 0, localRequestFailures: 0, blockedNetwork: 0 };
        const intentionallyBlockedUrls = new Set();
        const context = await browser.newContext({ viewport, serviceWorkers: 'block', bypassCSP: false, ignoreHTTPSErrors: false });
        try {
          await context.route('**/*', async requestRoute => {
            const request = requestRoute.request();
            const url = new URL(request.url());
            if (url.origin === base && ['GET', 'HEAD'].includes(request.method()) && !url.pathname.startsWith('/api/')) {
              await requestRoute.continue();
            } else { row.blockedNetwork++; intentionallyBlockedUrls.add(request.url()); await requestRoute.abort('blockedbyclient'); }
          });
          await context.routeWebSocket('**/*', ws => { row.blockedNetwork++; ws.close(); });
          const page = await context.newPage();
          page.on('pageerror', () => { row.pageErrors++; });
          page.on('console', msg => {
            if (msg.type() !== 'error') return;
            row.consoleErrors++;
            const errorText = msg.text().trim();
            const resourceError = /^Failed to load resource: net::ERR_BLOCKED_BY_CLIENT$/.test(errorText);
            const locationMatches = intentionallyBlockedUrls.has(msg.location().url);
            const diagnosticKey = `${resourceError ? 'exact' : /net::ERR_BLOCKED_BY_CLIENT\b/.test(errorText) ? 'contains' : 'other'}:${locationMatches ? 'matched' : msg.location().url ? 'unmatched' : 'missing'}`;
            row.consoleAttribution = row.consoleAttribution || {};
            row.consoleAttribution[diagnosticKey] = (row.consoleAttribution[diagnosticKey] || 0) + 1;
            // Chromium resource messages are localized; require native console event with no JS arguments,
            // the specific blocking code and an exact URL intercepted in this context.
            const intentionalResourceError = /net::ERR_BLOCKED_BY_CLIENT\b/.test(errorText) && locationMatches && msg.args().length === 0;
            if (intentionalResourceError) row.policyBlockedConsoleErrors++;
            else row.unexpectedConsoleErrors++;
          });
          page.on('response', response => { if (response.url().startsWith(base + '/') && response.status() >= 400) row.localHttpErrors++; });
          page.on('requestfailed', request => { if (request.url().startsWith(base + '/') && !request.url().startsWith(base + '/api/') && request.method() === 'GET') row.localRequestFailures++; });
          const response = await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
          row.status = response?.status() ?? 0;
          await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0 && !document.querySelector('#wg-seo-fallback') && Boolean(document.querySelector('main h1')), undefined, { timeout: 10000 }).catch(() => { row.headingWaitTimedOut = true; });
          await page.waitForTimeout(1000);
          Object.assign(row, await page.evaluate(() => {
            const headings = [...document.querySelectorAll('main h1,main h2,main h3,main h4,main h5,main h6')].map(node => Number(node.tagName.slice(1)));
            const navigation = performance.getEntriesByType('navigation')[0];
            // Advisory only: local transfer cost, not remote media or production CWV.
            const localResources = performance.getEntriesByType('resource').filter(entry => {
              try { return new URL(entry.name).origin === location.origin; } catch { return false; }
            });
            const transferByType = {};
            for (const entry of localResources) {
              const kind = entry.initiatorType || 'other';
              transferByType[kind] = (transferByType[kind] || 0) + (entry.transferSize || 0);
            }
            const largestLocalResources = localResources.map(entry => ({
              path: new URL(entry.name).pathname,
              bytes: entry.transferSize || 0,
              type: entry.initiatorType || 'other',
            })).sort((a, b) => b.bytes - a.bytes).slice(0, 8);
            const touchTargets = [...document.querySelectorAll('button, a[href], [role="button"], input:not([type="hidden"]), select, textarea')].filter(node => {
              const rect = node.getBoundingClientRect();
              const css = getComputedStyle(node);
              return rect.width > 0 && rect.height > 0 && css.visibility === 'visible' && !node.matches(':disabled') && !node.closest('[inert], [aria-hidden="true"]');
            });
            const smallTargets = touchTargets.filter(node => {
              const rect = node.getBoundingClientRect();
              return rect.width < 44 || rect.height < 44;
            });
            const smallTargetsByRegion = {};
            for (const node of smallTargets) {
              const region = node.closest('header') ? 'header' : node.closest('footer') ? 'footer' : node.closest('.wg-consent') ? 'consent' : node.closest('main') ? 'main' : 'other';
              const key = region + ':' + node.tagName.toLowerCase();
              smallTargetsByRegion[key] = (smallTargetsByRegion[key] || 0) + 1;
            }
            return {
              transferByType, largestLocalResources,
              touchTargets: touchTargets.length, smallTargets: smallTargets.length, smallTargetsByRegion,
              homeJourney: location.pathname === '/' ? {
                institutional: document.querySelector('main h1')?.textContent.trim() === 'Arquitetura · Engenharia · Marcenaria.',
                proposal: Boolean(document.querySelector('main a.home-hero-button-primary[href="/solicite-proposta"]')),
                projects: Boolean(document.querySelector('main a.home-hero-button-secondary[href="/projetos"]')),
                evf: [...document.querySelectorAll('main a[href]')].filter(node => node.getAttribute('href') === 'https://obraeasy.wgalmeida.com.br/evf4').length,
                specialties: ['/arquitetura', '/engenharia', '/marcenaria'].every(path => document.querySelector('#home-specialties-title')?.closest('section')?.querySelector('a[href="' + path + '"]')),
              } : null,
              dashboardDisclosure: location.pathname === '/' ? {
                illustrative: Boolean(document.querySelector('main')?.innerText.includes('O painel abaixo é ilustrativo')),
                unsupportedAverageClaim: Boolean(document.querySelector('main')?.innerText.includes('Antecipação de 5 dias')),
              } : null,
              hydrated: Boolean(document.querySelector('#root')?.children.length && !document.querySelector('#wg-seo-fallback')),
              titlePresent: Boolean(document.title.trim()),
              canonicalCount: document.querySelectorAll('link[rel="canonical"]').length,
              canonicalTags: [...document.querySelectorAll('link[rel="canonical"]')].map(node => ({
                staticBootstrap: node.id === 'dynamic-canonical', helmet: node.hasAttribute('data-rh'),
              })),
              headingJumpPairs: headings.flatMap((level, index) => index > 0 && level > headings[index - 1] + 1 ? [[headings[index - 1], level]] : []),
              canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
              overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
              h1Count: document.querySelectorAll('h1').length,
              headingJumps: headings.filter((level, index) => index > 0 && level > headings[index - 1] + 1).length,
              domContentLoadedMs: Math.round(navigation?.domContentLoadedEventEnd || 0),
              transferBytes: performance.getEntriesByType('resource').reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
            };
          }));
          row.pass = row.status === 200 && row.hydrated && row.titlePresent && row.canonicalCount === 1 &&
            row.canonical === 'https://wgalmeida.com.br' + route && row.overflowPx <= 1 &&
            row.h1Count === 1 && row.headingJumps === 0 && row.pageErrors === 0 && row.localHttpErrors === 0 && row.localRequestFailures === 0 && row.unexpectedConsoleErrors === 0;
          if (route === '/' && row.status === 200 && row.hydrated) {
            report.spaTransitions.push(...await runQaSpaTransitions(page, base, viewport));
          }
        } catch { row.pass = false; row.navigationFailed = true; }
        finally {
          await context.close();
          if (row.unexpectedConsoleErrors > 0 || row.pageErrors > 0 || row.localHttpErrors > 0 || row.localRequestFailures > 0) row.pass = false;
          report.scenarios.push(row);
        }
      }
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  report.finishedAt = new Date().toISOString();
  report.passed = report.scenarios.filter(row => row.pass).length;
  report.total = report.scenarios.length;
  report.spaExpected = viewports.length * 4;
  report.spaTotal = report.spaTransitions.length;
  report.spaPassed = report.spaTransitions.filter(row => row.pass).length;
  report.consoleErrors = report.scenarios.reduce((sum, row) => sum + row.consoleErrors, 0);
  report.unexpectedConsoleErrors = report.scenarios.reduce((sum, row) => sum + row.unexpectedConsoleErrors, 0);
  report.policyBlockedConsoleErrors = report.scenarios.reduce((sum, row) => sum + row.policyBlockedConsoleErrors, 0);
  ensureDir(reportsDir);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log('QA experience report: ' + reportPath);
  console.log(JSON.stringify(report));
  if (report.total !== qaRoutes.length * viewports.length || report.passed !== report.total || report.spaTotal !== report.spaExpected || report.spaPassed !== report.spaExpected || report.unexpectedConsoleErrors) process.exitCode = 1;
}

const qaLocal = process.argv.slice(2).length === 1 && process.argv[2] === '--qa-local=true';
(qaLocal ? runQaExperience() : main()).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
