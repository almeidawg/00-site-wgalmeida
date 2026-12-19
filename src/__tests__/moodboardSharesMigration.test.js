import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sql = readFileSync(join(process.cwd(), 'supabase/migrations/20261219120000_moodboard_shares_links.sql'), 'utf8');
const code = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();

describe('migracao moodboard_shares (banco canonico)', () => {
  it('liga RLS e nao cria politica de leitura publica da tabela', () => {
    expect(code).toContain('alter table public.moodboard_shares enable row level security');
    expect(code).not.toMatch(/create policy[^;]*for select/);
    expect(code).not.toMatch(/using\s*\(\s*true\s*\)/);
  });
  it('anonimo so insere colunas de conteudo; nao atualiza nem apaga', () => {
    expect(code).toContain('revoke all on public.moodboard_shares from anon, authenticated');
    expect(code).toMatch(/grant insert \(share_id, project_name, client_name, colors, styles, images\)/);
    expect(code).not.toMatch(/grant\s+(update|delete|select)[^;]*moodboard_shares/);
  });
  it('leitura e contagem so por codigo, em funcao com search_path fixo', () => {
    for (const fn of ['get_moodboard_share', 'increment_moodboard_views']) {
      expect(code).toMatch(new RegExp('function public\\.' + fn + '[\\s\\S]*?security definer set search_path = public'));
      expect(code).toContain('revoke all on function public.' + fn + '(text) from public');
    }
  });
  it('tem disjuntor global de criacao e nao toca em outras tabelas', () => {
    expect(code).toContain('moodboard_shares_rate_limited');
    // sem o lock, insercoes concorrentes passariam juntas pela mesma contagem
    expect(code).toMatch(/pg_advisory_xact_lock[\s\S]*select count\(\*\) from public\.moodboard_shares/);
    const touched = [...code.matchAll(/(?:alter table|drop table|insert into|update|delete from)\s+(?:if exists\s+)?public\.(\w+)/g)].map((m) => m[1]);
    expect(new Set(touched)).toEqual(new Set(['moodboard_shares']));
  });
  it('declara o projeto canonico e nunca o legado', () => {
    expect(sql).toContain('xkvuhixxpfonfcwrvknm');
    expect(code).not.toContain('ahlqzzkxuutwoepirpzr');
  });
});
