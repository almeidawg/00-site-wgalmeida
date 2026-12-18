import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRODUCT_URLS } from '../data/companyPublic.js';

const app = readFileSync(join(process.cwd(), 'src/App.jsx'), 'utf8');
const vercel = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'));

describe('login e conta de cliente vivem no WGEasy', () => {
  it.each(['/login', '/register', '/account'])('rota %s redireciona para a Area do Cliente do WGEasy', (path) => {
    expect(app).toMatch(new RegExp('path="' + path + '" element=\\{<ExternalRedirect to=\\{WGEASY_CLIENT_AREA_URL\\} />\\}'));
    const r = vercel.redirects.find((x) => x.source === path);
    expect(r?.destination).toBe('https://easy.wgalmeida.com.br/login');
    expect(r?.permanent).toBe(false);
  });

  it('a URL central do WGEasy resolve para o dominio esperado', () => {
    expect(`${PRODUCT_URLS.wgeasy}/login`).toBe('https://easy.wgalmeida.com.br/login');
  });

  it('o site nao importa mais as paginas de Auth proprias', () => {
    expect(app).not.toMatch(/import\('@\/pages\/(Login|Register|Account)'\)/);
  });
});
