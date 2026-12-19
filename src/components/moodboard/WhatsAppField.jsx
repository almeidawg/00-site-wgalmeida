import React, { useEffect, useState } from 'react';
import PhoneInput from 'react-phone-number-input';
import flags from 'react-phone-number-input/flags';
import labelsPt from 'react-phone-number-input/locale/pt.json';
import 'react-phone-number-input/style.css';

// WhatsApp com DDI + DDD + numero, bandeira e busca por pais ou DDI. O pais inicial vem do
// IP (cabecalho da Vercel em /api/health?geo=1); sem resposta, fica Brasil.
export default function WhatsAppField({ id = 'lead-whatsapp', value, onChange, inputClassName = '', label = 'WhatsApp (DDI + DDD + número)' }) {
  const [country, setCountry] = useState('BR');
  useEffect(() => {
    let alive = true;
    fetch('/api/health?geo=1').then(r => (r.ok ? r.json() : null)).then(d => { if (alive && d?.country) setCountry(d.country); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return (
    <div className="space-y-1 text-xs text-slate-300">
      <label htmlFor={id}>{label}</label>
      <PhoneInput
        id={id}
        international
        withCountryCallingCode
        flags={flags}
        labels={labelsPt}
        defaultCountry={country}
        value={value}
        onChange={v => onChange(v || '')}
        placeholder="+55 11 99999-9999"
        className="wg-phone"
        numberInputProps={{ required: true, autoComplete: 'tel', maxLength: 24, className: inputClassName }}
        countrySelectProps={{ 'aria-label': 'País do WhatsApp' }}
      />
    </div>
  );
}
