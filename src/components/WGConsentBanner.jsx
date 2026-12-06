import { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isConsentSurface, readBrowserConsent, saveBrowserConsent, subscribeConsent } from '@/lib/wgConsent';
import './WGConsentBanner.css';

const emptyChoice = () => ({ analytics: false, marketing: false });
const choicesFrom = record => record ? { analytics: record.analytics, marketing: record.marketing } : emptyChoice();

export default function WGConsentBanner() {
  const { t } = useTranslation();
  const location = useLocation();
  const [record, setRecord] = useState(readBrowserConsent);
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState(() => choicesFrom(record));
  const [error, setError] = useState(false);
  const eligible = isConsentSurface();

  useEffect(() => {
    const refresh = () => {
      const latest = readBrowserConsent();
      setRecord(latest);
      setChoice(choicesFrom(latest));
    };
    refresh();
    return subscribeConsent(refresh);
  }, [location.pathname]);

  if (!eligible) return null;

  const apply = next => {
    const persisted = saveBrowserConsent(next);
    setError(!persisted);
    setRecord(readBrowserConsent());
    setChoice(choicesFrom(readBrowserConsent()));
    setEditing(!persisted);
  };
  const open = editing || !record;
  const title = t('consent.title');

  return (
    <aside className="wg-consent" aria-label={title}>
      {open ? (
        <section className="wg-consent__panel" aria-labelledby="wg-consent-title">
          <h2 id="wg-consent-title">{title}</h2>
          <p>{t('consent.description')} <Link to="/privacidade">{t('consent.privacy')}</Link></p>
          <fieldset>
            <legend>{t('consent.preferences')}</legend>
            <label><input type="checkbox" checked disabled /> {t('consent.essential')}</label>
            <label><input type="checkbox" checked={choice.analytics} onChange={e => setChoice(v => ({ ...v, analytics: e.target.checked }))} /> {t('consent.analytics')}</label>
            <label><input type="checkbox" checked={choice.marketing} onChange={e => setChoice(v => ({ ...v, marketing: e.target.checked }))} /> {t('consent.marketing')}</label>
          </fieldset>
          {error && <p role="alert">{t('consent.storageError')}</p>}
          <div className="wg-consent__actions">
            <button type="button" onClick={() => apply(emptyChoice())}>{t('consent.reject')}</button>
            <button type="button" onClick={() => apply(choice)}>{t('consent.save')}</button>
            <button type="button" onClick={() => apply({ analytics: true, marketing: true })}>{t('consent.accept')}</button>
            {record && <button type="button" onClick={() => { setEditing(false); setChoice(choicesFrom(record)); }}>{t('consent.close')}</button>}
          </div>
        </section>
      ) : (
        <button type="button" className="wg-consent__manage" onClick={() => { setChoice(choicesFrom(record)); setEditing(true); }}>{t('consent.manage')}</button>
      )}
    </aside>
  );
}
