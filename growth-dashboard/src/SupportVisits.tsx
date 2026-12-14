import type { DashboardLocale } from './i18n';

const text = {
  ca: ['Activitat diària · 30 dies', 'Clics de suport des del web', 'Els clics no confirmen una aportació. Els imports i patrocinadors corresponen al conjunt del compte.', 'Veure el perfil compartit'],
  es: ['Actividad diaria · 30 días', 'Clics de apoyo desde la web', 'Los clics no confirman una aportación. Los importes y patrocinadores corresponden a toda la cuenta.', 'Ver el perfil compartido'],
  en: ['Daily activity · 30 days', 'Support clicks from the website', 'Clicks do not confirm a contribution. Revenue and sponsors are account-wide.', 'View shared profile'],
  fr: ['Activité quotidienne · 30 jours', 'Clics de soutien depuis le site', 'Les clics ne confirment pas un don. Les montants et les soutiens concernent tout le compte.', 'Voir le profil partagé'],
};

export function SupportVisits({locale, visits}: {locale: DashboardLocale; visits: number}) {
  const [,title,note,link] = text[locale];
  return <div className="support-visits">
    <strong>{new Intl.NumberFormat(locale).format(visits)}</strong> {title}
    <p>{note}</p>
    <a href="https://github.com/sponsors/ismigar" rel="noreferrer" target="_blank">{link} · GitHub Sponsors ↗</a>
  </div>;
}

export function ActivityHistory({locale, history}: {
  locale: DashboardLocale; history: {date:string; count:number}[];
}) {
  if (!history.length) return null;
  const peak = Math.max(1,...history.map(p=>p.count));
  return <figure className="usage-history">
    <figcaption>{text[locale][0]}</figcaption>
    <div>{history.map(({date,count})=>
      <span key={date} title={date+' · '+count} aria-label={date+' · '+count} role="img">
        <i style={{height:(count/peak*100)+'%'}}/>
      </span>)}</div>
    <small><span>{history[0].date}</span><span>{history[history.length-1].date}</span></small>
  </figure>;
}
