import React, { useCallback, useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import PhoneInput, { isValidPhoneNumber } from 'react-phone-number-input';
import flags from 'react-phone-number-input/flags';
import labelsPt from 'react-phone-number-input/locale/pt.json';
import 'react-phone-number-input/style.css';
import TurnstileWidget, { TURNSTILE_SITE_KEY } from '@/components/TurnstileWidget';

export const LEAD_STORAGE_KEY = 'wg-moodboard-lead-v1';
export const PROFILES = [
  ['architect', 'Sou arquiteto(a) ou profissional do ramo', 'Compartilhar com meu cliente'],
  ['client', 'Sou cliente', 'Compartilhar com meu arquiteto(a)'],
  ['family', 'Família e amigos', 'Compartilhar uma apresentação'],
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
  const [country, setCountry] = useState('BR');
  const expire = useCallback(() => setToken(''), []);

  // Pais inicial pelo IP (cabecalho da Vercel). Sem resposta, fica Brasil.
  useEffect(() => {
    let alive = true;
    fetch('/api/health?geo=1').then(r => (r.ok ? r.json() : null)).then(d => { if (alive && d?.country) setCountry(d.country); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => { if (isOpen) { setProfile(initialProfile); setError(''); } }, [isOpen, initialProfile]);
  if (!isOpen) return null;

  const submit = async event => {
    event.preventDefault();
    setError('');
    if (!profile) { setError('Escolha como você vai usar o dossiê.'); return; }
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

  const field = 'min-h-[44px] w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white outline-none focus:border-wg-orange/60';
  return (
    <div role="dialog" aria-modal="true" aria-label="Cadastro para continuar" className="fixed inset-0 z-[220] flex items-end justify-center bg-slate-950/90 p-0 sm:items-center sm:p-4">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl border border-white/10 bg-slate-900 p-5 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-light text-white">Antes de continuar</h2>
            <p className="mt-1 text-xs text-slate-300">Para compartilhar, salvar ou baixar seu dossiê, precisamos de um contato. Você recebe o material e podemos ajudar com a viabilidade técnica.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:text-white"><X size={18} /></button>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-xs text-slate-300">Como você vai usar?</legend>
          {PROFILES.map(([id, label, desc]) => (
            <label key={id} className={'flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ' + (profile === id ? 'border-wg-orange bg-wg-orange/10 text-white' : 'border-white/10 text-slate-300')}>
              <input type="radio" name="perfil" value={id} checked={profile === id} onChange={() => setProfile(id)} className="accent-orange-500" />
              <span><span className="block">{label}</span><span className="block text-xs text-slate-400">{desc}</span></span>
            </label>
          ))}
        </fieldset>
        <label className="block space-y-1 text-xs text-slate-300">Nome
          <input required autoComplete="name" maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={field} />
        </label>
        <label className="block space-y-1 text-xs text-slate-300">E-mail
          <input required type="email" autoComplete="email" maxLength={180} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={field} />
        </label>
        <div className="space-y-1 text-xs text-slate-300">
          <label htmlFor="lead-whatsapp">WhatsApp (DDI + DDD + número)</label>
          <PhoneInput id="lead-whatsapp" international withCountryCallingCode flags={flags} labels={labelsPt} defaultCountry={country} value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v || '' }))} placeholder="+55 11 99999-9999" className="wg-phone" numberInputProps={{ required: true, autoComplete: 'tel', maxLength: 24, className: field }} countrySelectProps={{ 'aria-label': 'País (DDI)' }} />
        </div>
        <TurnstileWidget onVerify={setToken} onExpire={expire} disabled={loading} label="Verificação anti-spam" />
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        <p className="text-[11px] text-slate-400">Usamos seus dados apenas para entregar o dossiê e contato sobre o projeto.</p>
        <button type="submit" disabled={loading} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-wg-orange px-4 text-sm font-medium text-white disabled:opacity-60">
          {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} Continuar
        </button>
      </form>
    </div>
  );
}
