import React, { useCallback, useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { isValidPhoneNumber } from 'react-phone-number-input';
import WhatsAppField from '@/components/moodboard/WhatsAppField';
import TurnstileWidget, { TURNSTILE_SITE_KEY } from '@/components/TurnstileWidget';

export const LEAD_STORAGE_KEY = 'wg-moodboard-lead-v1';
export const PROFILES = [
  ['architect', 'Sou Arquiteto(a) ou Profissional', 'Vou compartilhar com meu cliente'],
  ['client', 'Sou Cliente', 'Vou compartilhar com meu Arquiteto(a) ou Profissional'],
  ['family', 'Sou Cliente', 'Vou compartilhar com minha família e amigos'],
];
const LABEL = { architect: 'Profissional do ramo', client: 'Cliente final', family: 'Família e amigos' };

export const readLead = () => {
  try { return JSON.parse(window.localStorage.getItem(LEAD_STORAGE_KEY) || 'null'); } catch { return null; }
};

// Cadastro obrigatorio antes de compartilhar, salvar ou baixar. O perfil vem da mesma
// pergunta do compartilhamento e segue para o CRM pelo pipeline /api/contact.
export default function MoodboardLeadGate({ isOpen, initialProfile = '', projectName = '', onClose, onDone }) {
  const [profile, setProfile] = useState(initialProfile);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const expire = useCallback(() => setToken(''), []);

  useEffect(() => { if (isOpen) { setProfile(initialProfile); setError(''); } }, [isOpen, initialProfile]);
  if (!isOpen) return null;

  const submit = async event => {
    event.preventDefault();
    setError('');
    if (!profile) { setError('Escolha como você vai usar o moodboard.'); return; }
    if (!form.phone || !isValidPhoneNumber(form.phone)) { setError('Informe um WhatsApp válido com DDI e DDD.'); return; }
    if (TURNSTILE_SITE_KEY && !token) { setError('Conclua a verificação anti-spam.'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          subject: 'Moodboard Studio: cadastro para compartilhar/salvar (' + LABEL[profile] + ')',
          message: 'Perfil: ' + LABEL[profile] + ' | Projeto: ' + (projectName || 'sem nome'),
          context: 'moodboard',
          turnstileToken: token || undefined,
          metadata: { perfil: profile, projectName },
        }),
      });
      if (!response.ok) throw new Error('status ' + response.status);
      const lead = { profile, name: form.name.trim().slice(0, 120), at: new Date().toISOString() };
      try { window.localStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify(lead)); } catch { /* sem armazenamento */ }
      onDone(lead);
    } catch {
      setError('Não foi possível registrar agora. Confira os dados e tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const field = 'min-h-[44px] w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-base text-white outline-none focus:border-wg-orange/60';
  return (
    <div role="dialog" aria-modal="true" aria-label="Cadastro para continuar" className="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/90 p-3">
      <form onSubmit={submit} className="max-h-[96dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl border border-white/10 bg-slate-900 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-light text-white">Cadastro rápido</h2>
            <p className="mt-0.5 text-xs text-slate-300">Uma vez, e salvar, baixar e compartilhar ficam liberados.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:text-white"><X size={18} /></button>
        </div>
        <fieldset>
          <legend className="mb-1 text-xs text-slate-300">Como você vai usar?</legend>
          <div className="space-y-1.5">
            {PROFILES.map(([id, label, sub]) => (
              <label key={id} className={'flex cursor-pointer flex-col justify-center rounded-xl border px-3 py-1.5 leading-tight ' + (profile === id ? 'border-wg-orange bg-wg-orange/10 text-white' : 'border-white/10 text-slate-300')}>
                <input type="radio" name="perfil" value={id} checked={profile === id} onChange={() => setProfile(id)} className="sr-only" />
                <span className="text-xs font-medium">{label}</span>
                <span className="text-[11px] text-slate-400">{sub}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block space-y-1 text-xs text-slate-300">Nome
          <input required autoComplete="name" maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={field} />
        </label>
        <label className="block space-y-1 text-xs text-slate-300">E-mail
          <input required type="email" autoComplete="email" maxLength={180} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={field} />
        </label>
        <WhatsAppField value={form.phone} onChange={phone => setForm(f => ({ ...f, phone }))} inputClassName={field} />
        <TurnstileWidget onVerify={setToken} onExpire={expire} disabled={loading} label="Verificação anti-spam" />
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        <button type="submit" disabled={loading} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-wg-orange px-4 text-sm font-medium text-white disabled:opacity-60">
          {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} Cadastrar e continuar
        </button>
        <p className="text-center text-[11px] text-slate-400">Seus dados são usados só para entregar o moodboard e falar sobre o projeto.</p>
      </form>
    </div>
  );
}
