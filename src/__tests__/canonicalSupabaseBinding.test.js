import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const apiDir = join(process.cwd(), 'api');
const files = readdirSync(apiDir).filter((f) => f.endsWith('.js'));

describe('vinculo Supabase canonico nas APIs do site', () => {
  it('nenhuma API referencia o projeto legado ahlqzzkxuutwoepirpzr', () => {
    for (const f of files) {
      const src = readFileSync(join(apiDir, f), 'utf8');
      const code = src.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
      expect(code, f).not.toContain('ahlqzzkxuutwoepirpzr');
    }
  });

  it('nenhuma API monta a origem do Supabase a partir de variavel de ambiente', () => {
    for (const f of files) {
      const src = readFileSync(join(apiDir, f), 'utf8');
      expect(src, f).not.toMatch(/(?:const|let)\s+SUPABASE_(?:URL|ORIGIN)\s*=\s*process\.env/);
    }
  });

  it('a origem canonica exportada e o ref do WGEasy de producao', async () => {
    const mod = await import('../../api/_supabaseCanonical.js');
    expect(mod.CANONICAL_SUPABASE_ORIGIN).toBe('https://xkvuhixxpfonfcwrvknm.supabase.co');
  });

  it('as APIs que falam com o Supabase importam e usam a constante canonica em codigo real', () => {
    const stripComments = (src) =>
      src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    for (const f of ['leads.js', 'campaigns.js', '_adminAuth.js']) {
      const code = stripComments(readFileSync(join(apiDir, f), 'utf8'));
      expect(code, f).toMatch(
        /import\s*\{[^}]*\bCANONICAL_SUPABASE_ORIGIN\b[^}]*\}\s*from\s*['"]\.\/_supabaseCanonical\.js['"]/,
      );
      expect(code, f).toMatch(/\bSUPABASE_URL\s*=\s*CANONICAL_SUPABASE_ORIGIN\b/);
    }
  });
});
