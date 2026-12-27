import { ActivityHistory } from './SupportVisits';
import type { Usage } from './types';
import type { DashboardLocale } from './i18n';

const labels = {
  ca: ['Activitat voluntària', 'Instal·lacions actives', 'Avui', '7 dies', 'Període', '2 dies o més', 'Primer consentiment', 'Canvi de versió', 'Retorn als dies 30–36', 'Pendent', 'Només instal·lacions amb consentiment. Una persona en pot tenir diverses. Es conserven fins a 90 dies. El retorn inclou els primers consentiments de fa 37 a 66 dies.', 'Dades no disponibles'],
  es: ['Actividad voluntaria', 'Instalaciones activas', 'Hoy', '7 días', 'Período', '2 días o más', 'Primer consentimiento', 'Cambio de versión', 'Retorno en los días 30–36', 'Pendiente', 'Solo instalaciones con consentimiento. Una persona puede tener varias. Se conservan hasta 90 días. El retorno incluye los primeros consentimientos de hace 37 a 66 días.', 'Datos no disponibles'],
  en: ['Opt-in activity', 'Active installations', 'Today', '7 days', 'Period', '2+ days', 'First opt-in', 'Version change', 'Return on days 30–36', 'Pending', 'Only consenting installations count. One person may have several. Up to 90 days of history are retained. Return covers first opt-ins from 37 to 66 days ago.', 'Data unavailable'],
  fr: ['Participation volontaire', 'Installations actives', 'Aujourd’hui', '7 jours', 'Période', 'Au moins 2 jours', 'Premier accord', 'Changement de version', 'Retour aux jours 30–36', 'En attente', 'Seules les installations avec accord sont comptées. Une personne peut en avoir plusieurs. Historique limité à 90 jours. Le retour couvre les premiers accords donnés il y a 37 à 66 jours.', 'Données indisponibles'],
};

export function UsagePanel({usage, locale}: {usage?: Usage; locale: DashboardLocale}) {
  const [title, heading, daily, weekly, period, recurring, starts, updates, returns, pending, note, unavailable] = labels[locale];
  const metrics = [period, recurring, starts, updates];
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  return <section className="panel usage-panel" aria-labelledby="usage-title">
    <span className="eyebrow">{title} {usage && ' · ' + [usage.history[0]?.date, usage.today].join(' — ') + ' UTC'}</span>
    <h2 id="usage-title">{heading}</h2>
    {!usage ? <p>{unavailable}</p> : <>
      <dl>
        {([usage.active, usage.recurring, usage.starts, usage.updates]).map((v,i) =>
          <div key={i}><dt>{metrics[i]}</dt><dd>{number.format(v)}</dd></div>)}
      </dl>
      <p>Windows {number.format(usage.windows)} · macOS {number.format(usage.macos)} · Linux {number.format(usage.linux)}</p>
      <ActivityHistory locale={locale} history={usage.history} />
      <p>{daily} · {number.format(usage.daily)} · {weekly} · {number.format(usage.weekly)}</p>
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
