import { ActivityHistory } from './SupportVisits';
import type { Usage } from './types';
import type { DashboardLocale } from './i18n';

const labels = {
  ca: ['Activitat voluntària', 'Instal·lacions actives', 'Avui', '7 dies', '30 dies', '2 dies o més de 30', 'Primer consentiment · 30 dies', 'Canvi de versió · 30 dies', 'Retorn als dies 30–36', 'Pendent', 'Només instal·lacions amb consentiment. Una persona en pot tenir diverses. Períodes fixos fins avui. El retorn inclou els primers consentiments de fa 37 a 66 dies.', 'Dades no disponibles'],
  es: ['Actividad voluntaria', 'Instalaciones activas', 'Hoy', '7 días', '30 días', '2 días o más de 30', 'Primer consentimiento · 30 días', 'Cambio de versión · 30 días', 'Retorno en los días 30–36', 'Pendiente', 'Solo instalaciones con consentimiento. Una persona puede tener varias. Periodos fijos hasta hoy. El retorno incluye los primeros consentimientos de hace 37 a 66 días.', 'Datos no disponibles'],
  en: ['Opt-in activity', 'Active installations', 'Today', '7 days', '30 days', '2+ days out of 30', 'First opt-in · 30 days', 'Version change · 30 days', 'Return on days 30–36', 'Pending', 'Only consenting installations count. One person may have several. Fixed windows ending today. Return covers first opt-ins from 37 to 66 days ago.', 'Data unavailable'],
  fr: ['Participation volontaire', 'Installations actives', 'Aujourd’hui', '7 jours', '30 jours', 'Au moins 2 jours sur 30', 'Premier accord · 30 jours', 'Changement de version · 30 jours', 'Retour aux jours 30–36', 'En attente', 'Seules les installations avec accord sont comptées. Une personne peut en avoir plusieurs. Périodes fixes jusqu’à aujourd’hui. Le retour couvre les premiers accords donnés il y a 37 à 66 jours.', 'Données indisponibles'],
};

export function UsagePanel({usage, locale}: {usage?: Usage; locale: DashboardLocale}) {
  const [title, heading, daily, weekly, monthly, recurring, starts, updates, returns, pending, note, unavailable] = labels[locale];
  const metrics = [daily, weekly, monthly, recurring, starts, updates];
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  return <section className="panel usage-panel" aria-labelledby="usage-title">
    <span className="eyebrow">{title} {usage && ' · ' + usage.today + ' UTC'}</span>
    <h2 id="usage-title">{heading}</h2>
    {!usage ? <p>{unavailable}</p> : <>
      <dl>
        {([usage.daily, usage.weekly, usage.monthly, usage.recurring, usage.starts, usage.updates]).map((v,i) =>
          <div key={i}><dt>{metrics[i]}</dt><dd>{number.format(v)}</dd></div>)}
      </dl>
      <p>{monthly} · Windows {number.format(usage.windows)} · macOS {number.format(usage.macos)} · Linux {number.format(usage.linux)}</p>
      <ActivityHistory locale={locale} history={usage.history} />
      <div className="usage-return">
        <strong>{returns}</strong>
        {usage.eligible > 0 ? <>
          <progress aria-label={returns} max={usage.eligible} value={usage.retained} />
          <b>{percent.format(usage.retained / usage.eligible)} ({usage.retained}/{usage.eligible})</b>
        </> : <span>{pending}</span>}
      </div>
      <p>{note}</p>
    </>}
  </section>;
}
