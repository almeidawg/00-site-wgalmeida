// Cliente Supabase dos links curtos do Moodboard (/moodboard/s/<codigo>).
// Usa o projeto CANONICO da WG Store (mesmo contrato publico das ofertas), nunca o projeto legado.
// Sem sessao, sem chave privada: so a chave anon publica ja validada por publicStoreConfig.
import { createClient } from '@supabase/supabase-js';
import { publicStoreConfig } from '@/api/publicCommerceOffers';

let instance;

export function getShareClient() {
  if (instance) return instance;
  const config = publicStoreConfig();
  if (!config) throw new Error('MOODBOARD_SHARE_NOT_CONFIGURED');
  instance = createClient(config.origin, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return instance;
}

export function resetShareClientForTests() {
  instance = undefined;
}
