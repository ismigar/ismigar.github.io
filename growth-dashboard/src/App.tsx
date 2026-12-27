import { SupportVisits } from './SupportVisits';
import { UsagePanel } from './UsagePanel';
import {
  GNOSI_PAGES_DASHBOARD,
  GNOSI_PAGES_ORIGIN,
  TRACACAD_CUSTOM_DASHBOARD,
  TRACACAD_CUSTOM_ORIGIN,
  TRACACAD_PAGES_DASHBOARD,
} from '../dashboard-addresses';
import { useEffect, useMemo, useState } from 'react';
import tracaLogo from '../../tracacad/app-icon.png?inline';
import { MarketplacePanel } from './MarketplacePanel';
import { DashboardLanguagePicker } from './DashboardLanguagePicker';
import { demoData } from './demo';
import {
  dashboardLocales,
  localeTags,
  translate,
  type DashboardLocale,
} from './i18n';
import { normalizeDashboardData } from './normalize';
import type { DashboardData, TimelinePoint } from './types';

type RangeKey = '7' | '30' | '90' | 'all';
type TimelineMetric = 'redirects' | 'repositoryViews' | 'releaseViews' | 'downloads';

const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/$/, '');
const isTraca = import.meta.env.MODE === 'tracacad';
const productName = isTraca ? 'Traca CAD' : 'Gnosi';
function BrandMark() {
  return isTraca
    ? <img className="brand-mark brand-mark--image" src={tracaLogo} width={42} height={42} alt="" />
    : <div className="brand-mark">G</div>;
}
const projectKey = isTraca ? 'tracacad' : 'gnosi';
const SESSION_STORAGE_KEY = `${projectKey}_growth_session`;
const LEGACY_LOCALE_STORAGE_KEY = `${projectKey}_growth_locale`;
// The public picker stores its choice by home path, separately on each origin.
const isGnosiBrandedOrigin = !isTraca && window.location.origin === 'https://gnosi.temenosismael.org';
const isTracaBrandedOrigin = isTraca && window.location.origin === TRACACAD_CUSTOM_ORIGIN;
const SHARED_LOCALE_STORAGE_KEY = `site-language:${isTracaBrandedOrigin ? '/' : `/${projectKey}/`}`;
const LOCALE_STORAGE_KEYS = [
  SHARED_LOCALE_STORAGE_KEY,
  ...(isGnosiBrandedOrigin ? ['site-language:/'] : []),
  LEGACY_LOCALE_STORAGE_KEY,
];
const alternativeToUrl = isTraca
  ? 'https://alternativeto.net/software/traca-cad/about/'
  : 'https://alternativeto.net/software/gnosi--your-digital-second-brain-/about/';

function captureStaticSession(): string {
  if (!API_ORIGIN) return '';
  try {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const receivedToken = fragment.get('session');
    if (receivedToken) {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, receivedToken);
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

let staticSessionToken = captureStaticSession();

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (staticSessionToken) headers.set('Authorization', `Bearer ${staticSessionToken}`);
  const prefix = isTraca ? '/tracacad' : '';
  const response = await fetch(`${API_ORIGIN}${prefix}${path}`, {
    ...init,
    headers,
    credentials: API_ORIGIN ? 'omit' : 'same-origin',
  });
  if (response.status === 401 && API_ORIGIN) {
    staticSessionToken = '';
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Session storage can be unavailable in hardened browser modes.
    }
    const { origin, pathname } = window.location;
    const tracaDashboard = origin === TRACACAD_CUSTOM_ORIGIN
      ? TRACACAD_CUSTOM_DASHBOARD
      : TRACACAD_PAGES_DASHBOARD;
    const gnosiDashboard = origin === GNOSI_PAGES_ORIGIN
      ? GNOSI_PAGES_DASHBOARD
      : `${origin}${pathname}`;
    const returnTo = isTraca ? tracaDashboard : gnosiDashboard;
    window.location.replace(
      `${API_ORIGIN}/auth/login?return_to=${encodeURIComponent(returnTo)}`,
    );
    return new Promise<Response>(() => undefined);
  }
  return response;
}

const ranges: RangeKey[] = ['7', '30', '90', 'all'];

function initialLocale(): DashboardLocale {
  try {
    for (const key of LOCALE_STORAGE_KEYS) {
      const stored = window.localStorage.getItem(key) as DashboardLocale | null;
      if (stored && dashboardLocales.includes(stored)) return stored;
    }
  } catch {
    // Local storage can be unavailable in hardened browser modes.
  }
  for (const language of [...(navigator.languages || []), navigator.language]) {
    const candidate = language?.toLowerCase().split('-')[0];
    if (dashboardLocales.includes(candidate as DashboardLocale)) return candidate as DashboardLocale;
  }
  return 'en';
}

function formatNumber(
  locale: DashboardLocale,
  value: number,
  decimals = 0,
): string {
  return new Intl.NumberFormat(localeTags[locale], {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(value);
}

function dashboardPath(range: RangeKey): string {
  if (range === 'all') return '/api/dashboard?range=all';
  const to = new Date();
  const from = new Date(to);
  from.setUTCDate(to.getUTCDate() - (Number(range) - 1));
  return `/api/dashboard?from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}`;
}

function Icon({ name }: { name: string }) {
  const icons: Record<string, string> = {
    spark: 'M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2z',
    arrow: 'M5 12h14m-5-5 5 5-5 5',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8m13 10v-2a4 4 0 0 0-3-3.87m1-11.26a4 4 0 0 1 0 7.75',
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8z',
    download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-5 5 5 5-5m-5 5V3',
    branch: 'M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm12-12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 9c0-3 2-4 5-4h4',
    issue: 'M12 8v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  };
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  );
}

function Delta({ value, locale }: { value: number; locale: DashboardLocale }) {
  const positive = value >= 0;
  return (
    <span className={`delta ${positive ? 'positive' : 'negative'}`}>
      {positive ? '↑' : '↓'} {formatNumber(locale, Math.abs(value), 1)}%
    </span>
  );
}

function Journey({
  allTime,
  data,
  locale,
}: {
  data: DashboardData;
  allTime: boolean;
  locale: DashboardLocale;
}) {
  const max = Math.max(...data.journey.map((step) => step.value ?? 0), 1);
  const stepDetail = (id: string, value: number | null): string => {
    if (id === 'repository' || id === 'releases') {
      return value === null
        ? translate(locale, 'journey.detail.unavailable')
        : translate(locale, `journey.detail.${id}`);
    }
    if (id === 'downloads') {
      return translate(locale, 'journey.detail.downloads', {
        total: formatNumber(locale, data.downloads.installerDownloads),
      });
    }
    return translate(locale, 'journey.detail.alternativeto');
  };
  return (
    <section className="panel funnel-panel" aria-labelledby="funnel-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{translate(locale, 'journey.eyebrow')}</span>
          <h2 id="funnel-title">{translate(locale, 'journey.title')}</h2>
        </div>
        <span className="hint">{translate(locale, 'journey.hint')}</span>
      </div>
      <div className="funnel" role="list" aria-label={translate(locale, 'journey.aria')}>
        {data.journey.map((step, index) => {
          const width = step.value === null ? 52 : 52 + (step.value / max) * 48;
          return (
            <div className="funnel-row" role="listitem" key={step.id}>
              <div className="funnel-meta">
                <span className="step-number">0{index + 1}</span>
                <span>
                  {translate(locale, allTime && step.id === 'downloads' ? 'hero.installers' : `journey.${step.id}`)}
                  <small className="step-detail">{stepDetail(step.id, step.value)}</small>
                </span>
                <strong>
                  {step.value === null
                    ? translate(locale, 'common.na')
                    : formatNumber(locale, step.value)}
                </strong>
              </div>
              <div className="funnel-track">
                <div
                  className={`funnel-fill step-${index + 1}`}
                  style={{ width: `${width}%` }}
                  aria-hidden="true"
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="funnel-note">
        <Icon name="spark" />
        <span>{translate(locale, 'journey.note')}</span>
      </div>
    </section>
  );
}

function TimelineChart({
  intervals = [],
  total,
  points,
  locale,
}: {
  intervals?: DashboardData['downloads']['installerIntervals'];
  total?: number;
  points: TimelinePoint[];
  locale: DashboardLocale;
}) {
  const [activeMetric, setActiveMetric] = useState<TimelineMetric>('downloads');
  const [hovered, setSelected] = useState<number | null>(null);
  const selected = hovered !== null && points[hovered] ? hovered : null;
  const values = points.map((point) => point[activeMetric]);
  const sum = values.reduce((a,b) => a+b, 0);
  const showSummary = activeMetric === 'downloads' && total !== undefined;
  const included = intervals.reduce((n, row) => n + (row.included ? row.count : 0), 0);
  const max = Math.max(...values, 1);
  const width = 760;
  const height = 230;
  const padding = { x: 18, y: 24 };
  const plotWidth = width - padding.x * 2;
  const plotHeight = height - padding.y * 2;
  const path = points
    .map((point, index) => {
      const x = padding.x + (index / Math.max(points.length - 1, 1)) * plotWidth;
      const y = padding.y + plotHeight - (point[activeMetric] / max) * plotHeight;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
  const area = `${path} L ${padding.x + plotWidth} ${padding.y + plotHeight} L ${padding.x} ${padding.y + plotHeight} Z`;
  const metricLabels = Object.fromEntries(
    (['redirects', 'repositoryViews', 'releaseViews', 'downloads'] as TimelineMetric[]).map(
      (metric) => [metric, translate(locale, `metric.${metric}`) + (metric === 'releaseViews' ? ' · 14 d' : '')],
    ),
  ) as Record<TimelineMetric, string>;

  return (
    <section className="panel timeline-panel" aria-labelledby="timeline-title">
      <div className="section-heading timeline-heading">
        <div>
          <span className="eyebrow">{translate(locale, 'timeline.eyebrow')}</span>
          <h2 id="timeline-title">{translate(locale, 'timeline.title')}</h2>
        </div>
        <div className="metric-tabs" aria-label={translate(locale, 'timeline.metricAria')}>
          {(Object.keys(metricLabels) as TimelineMetric[]).map((metric) => (
            <button
              type="button"
              key={metric}
              className={activeMetric === metric ? 'active' : ''}
              onClick={() => {
                setActiveMetric(metric);
                setSelected(null);
              }}
            >
              {metricLabels[metric]}
            </button>
          ))}
        </div>
      </div>
      {points.length ? (
        <>
          <div className="chart-wrap" onMouseLeave={() => setSelected(null)}>
            <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={translate(locale, 'timeline.perDay', { metric: metricLabels[activeMetric] })}>
              <defs>
                <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--mint)" stopOpacity=".34" />
                  <stop offset="100%" stopColor="var(--mint)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 0.5, 1].map((ratio) => (
                <line
                  key={ratio}
                  className="grid-line"
                  x1={padding.x}
                  x2={padding.x + plotWidth}
                  y1={padding.y + plotHeight * ratio}
                  y2={padding.y + plotHeight * ratio}
                />
              ))}
              <path d={area} fill="url(#area-fill)" />
              <path className="line-path" d={path} />
              {points.map((point, index) => {
                const x = padding.x + (index / Math.max(points.length - 1, 1)) * plotWidth;
                const y = padding.y + plotHeight - (point[activeMetric] / max) * plotHeight;
                return (
                  <circle
                    key={point.date}
                    className={selected === index ? 'point selected' : 'point'}
                    cx={x}
                    cy={y}
                    r={selected === index ? 5 : 3}
                    onMouseEnter={() => setSelected(index)}
                    onFocus={() => setSelected(index)}
                  >
                    <title>{`${point.date}: ${point[activeMetric]}`}</title>
                  </circle>
                );
              })}
            </svg>
          </div>
          {showSummary && <p>{translate(locale, intervals.length ? 'timeline.bounds' : 'timeline.lifetime', {
            bounded: formatNumber(locale, included),
            total: formatNumber(locale, total),
            dated: formatNumber(locale, sum),
            undated: formatNumber(locale, Math.max(0, total - sum - included)),
          })}</p>}
          {showSummary && intervals.length > 0 && <details className="download-intervals">
            <summary>{translate(locale, 'timeline.intervals')}</summary>
            <ul>{intervals.map(row => <li key={row.from + row.to}>
              {row.from} – {row.to} · {formatNumber(locale, row.count)} · {translate(locale, row.included ? 'timeline.included' : 'timeline.excluded')}
            </li>)}</ul>
          </details>}
          <div className="chart-caption">
            <span>{new Intl.DateTimeFormat(localeTags[locale], { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(points[0].date))}</span>
            <strong>
              {selected === null
                ? activeMetric === 'releaseViews'
                  ? `${points.at(-1)!.date} · ${formatNumber(locale, values.at(-1)!)}`
                  : showSummary ? '' : `${formatNumber(locale, sum)} ${translate(locale, 'common.period')}`
                : `${new Intl.DateTimeFormat(localeTags[locale], { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(points[selected].date))}: ${formatNumber(locale, points[selected][activeMetric])}`}
            </strong>
            <span>{new Intl.DateTimeFormat(localeTags[locale], { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(points.at(-1)!.date))}</span>
          </div>
        </>
      ) : (
        <EmptyState label={translate(locale, 'timeline.empty')} />
      )}
    </section>
  );
}

function BarList({
  title,
  items,
  locale,
  limit = 5,
}: {
  title: string;
  items: Array<{ label: string; value: number }>;
  locale: DashboardLocale;
  limit?: number;
}) {
  const visible = items.slice(0, limit);
  const max = Math.max(...visible.map((item) => item.value), 1);
  return (
    <div className="bar-group">
      <h3>{title}</h3>
      {visible.length ? (
        <div className="bar-list">
          {visible.map((item) => (
            <div className="bar-item" key={item.label}>
              <div className="bar-label">
                <span title={item.label}>{item.label}</span>
                <strong>{formatNumber(locale, item.value)}</strong>
              </div>
              <div className="bar-track">
                <span style={{ width: `${(item.value / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState label={translate(locale, 'bar.empty')} compact />
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: string;
}) {
  return (
    <article className="stat-card">
      <div className="stat-icon">
        <Icon name={icon} />
      </div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function EmptyState({ label, compact = false }: { label: string; compact?: boolean }) {
  return <div className={compact ? 'empty compact' : 'empty'}>{label}</div>;
}

function sourceStatusLabel(
  source: DashboardData['sources'][number],
  locale: DashboardLocale,
): string {
  if (
    source.id === 'alternativeto' &&
    source.message.toLowerCase().includes('manual snapshot')
  ) {
    return translate(locale, 'source.manual');
  }
  if (source.status === 'degraded') {
    return source.id === 'alternativeto' && /403|422|verification blocked/.test(source.message)
      ? translate(locale, 'source.blocked')
      : translate(locale, 'source.partial');
  }
  if (source.status === 'error') return translate(locale, 'source.error');
  if (!source.lastSuccessAt) return translate(locale, 'source.pending');
  return new Intl.DateTimeFormat(localeTags[locale], { hour: '2-digit', minute: '2-digit' }).format(
    new Date(source.lastSuccessAt),
  );
}

function SourceHealth({
  data,
  onSyncGitHub,
  syncing,
  syncMessage,
  locale,
}: {
  data: DashboardData;
  onSyncGitHub: () => void;
  syncing: boolean;
  syncMessage: string;
  locale: DashboardLocale;
}) {
  return (
    <section className="source-strip" aria-label={translate(locale, 'source.aria')}>
      <div className="source-title">
        <span className="live-dot" />
        <strong>{translate(locale, 'source.title')}</strong>
      </div>
      <div className="source-actions">
        <div className="sources">
          {data.sources.map((source) => (
            <div
              className="source"
              key={source.id}
              title={source.status === 'healthy'
                ? translate(locale, 'source.updated')
                : sourceStatusLabel(source, locale)}
            >
              <span className={`status-dot ${source.status}`} />
              <span>{source.label}</span>
              <small>{sourceStatusLabel(source, locale)}</small>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="sync-button"
          disabled={syncing}
          onClick={onSyncGitHub}
        >
          {syncing ? translate(locale, 'source.syncing') : translate(locale, 'source.sync')}
        </button>
        {syncMessage && (
          <span className="sync-message" role="status">
            {syncMessage}
          </span>
        )}
      </div>
    </section>
  );
}

interface AlternativeToDraft {
  likes: number;
  comments: number;
  reviews: number;
  rating: number;
}

function AlternativeToPanel({
  data,
  importing,
  importMessage,
  onImport,
  locale,
}: {
  data: DashboardData;
  importing: boolean;
  importMessage: string;
  onImport: (snapshot: AlternativeToDraft) => Promise<boolean>;
  locale: DashboardLocale;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AlternativeToDraft>({
    likes: data.alternativeTo.likes,
    comments: data.alternativeTo.comments,
    reviews: data.alternativeTo.reviews,
    rating: data.alternativeTo.rating,
  });

  useEffect(() => {
    setDraft({
      likes: data.alternativeTo.likes,
      comments: data.alternativeTo.comments,
      reviews: data.alternativeTo.reviews,
      rating: data.alternativeTo.rating,
    });
  }, [
    data.alternativeTo.comments,
    data.alternativeTo.likes,
    data.alternativeTo.rating,
    data.alternativeTo.reviews,
  ]);

  const updateDraft = (key: keyof AlternativeToDraft, value: string) => {
    setDraft((current) => ({ ...current, [key]: Number(value) }));
  };

  return (
    <section className="panel alternative-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{translate(locale, 'alternative.eyebrow')}</span>
          <h2>AlternativeTo</h2>
        </div>
        <div className="source-logo large">A</div>
      </div>
      {data.alternativeToDate && <small><time dateTime={data.alternativeToDate}>{data.alternativeToDate}</time></small>}
      {data.alternativeToDate === null || (data.alternativeToDate === undefined && isTraca && !data.sources.some((source) => source.id === 'alternativeto' && source.lastSuccessAt) && !data.alternativeTo.likes)
        ? <EmptyState label={translate(locale, 'alternative.noSnapshot')} /> : <>
      <div className="rating">
        <strong>{data.alternativeTo.rating
          ? translate(locale, 'alternative.rating', { rating: formatNumber(locale, data.alternativeTo.rating, 1) })
          : '—'}</strong>
        <div>
          <small>{translate(locale, 'alternative.reviews', { count: formatNumber(locale, data.alternativeTo.reviews) })}</small>
        </div>
      </div>
      <div className="alt-metrics">
        <div><strong>{formatNumber(locale, data.alternativeTo.likes)}</strong><span>{translate(locale, 'alternative.likes')}</span></div>
        <div><strong>{formatNumber(locale, data.alternativeTo.comments)}</strong><span>{translate(locale, 'alternative.comments')}</span></div>
        <div><strong>{formatNumber(locale, data.journey[0]?.value ?? 0)}</strong><span>{translate(locale, 'alternative.outbound')}</span></div>
      </div>
      </>}
      <div className="alt-import">
        <button type="button" className="sync-button" onClick={() => setEditing((value) => !value)}>
          {editing ? translate(locale, 'alternative.close') : translate(locale, 'alternative.update')}
        </button>
        {editing && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void onImport(draft).then((saved) => {
                if (saved) setEditing(false);
              });
            }}
          >
            <div className="alt-import-grid">
              <label>
                {translate(locale, 'alternative.likesField')}
                <input type="number" min="0" step="1" value={draft.likes} onChange={(event) => updateDraft('likes', event.target.value)} />
              </label>
              <label>
                {translate(locale, 'alternative.commentsField')}
                <input type="number" min="0" step="1" value={draft.comments} onChange={(event) => updateDraft('comments', event.target.value)} />
              </label>
              <label>
                {translate(locale, 'alternative.reviewsField')}
                <input type="number" min="0" step="1" value={draft.reviews} onChange={(event) => updateDraft('reviews', event.target.value)} />
              </label>
              <label>
                {translate(locale, 'alternative.ratingField')}
                <input type="number" min="0" max="5" step="0.1" value={draft.rating} onChange={(event) => updateDraft('rating', event.target.value)} />
              </label>
            </div>
            <button type="submit" className="import-submit" disabled={importing}>
              {importing ? translate(locale, 'alternative.saving') : translate(locale, 'alternative.save')}
            </button>
          </form>
        )}
        {importMessage && <span className="alt-import-message" role="status">{importMessage}</span>}
      </div>
      <a href={alternativeToUrl} target="_blank" rel="noreferrer">
        {translate(locale, 'alternative.view')} <Icon name="arrow" />
      </a>
    </section>
  );
}

export default function App() {
  const [view, setView] = useState<'overview' | 'marketplace'>(() => !isTraca && new URLSearchParams(window.location.search).get('view') === 'marketplace' ? 'marketplace' : 'overview');
  const [locale, setLocale] = useState<DashboardLocale>(initialLocale);
  const [range, setRange] = useState<RangeKey>('30');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [demo, setDemo] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [alternativeImporting, setAlternativeImporting] = useState(false);
  const [alternativeImportMessage, setAlternativeImportMessage] = useState('');

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translate(locale, 'document.title').replace('Gnosi', productName);
  }, [locale]);

  useEffect(() => {
    function refreshLocale(event: StorageEvent) {
      if (event.key !== SHARED_LOCALE_STORAGE_KEY) return;
      const next = event.newValue as DashboardLocale | null;
      if (next && dashboardLocales.includes(next)) setLocale(next);
    }
    window.addEventListener('storage', refreshLocale);
    return () => window.removeEventListener('storage', refreshLocale);
  }, []);

  function changeLocale(next: DashboardLocale) {
    setLocale(next);
    try {
      window.localStorage.setItem(SHARED_LOCALE_STORAGE_KEY, next);
    } catch {
      // The current page can still change language without storage.
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    apiFetch(dashboardPath(range), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(translate(locale, 'error.load', { status: response.status }));
        }
        return response.json() as Promise<unknown>;
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        setData(normalizeDashboardData(payload));
        setDemo(false);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (import.meta.env.DEV) {
          setData(demoData);
          setDemo(true);
        } else {
          setError(
            reason instanceof Error
              ? reason.message
              : translate(locale, 'error.loadGeneric'),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [locale, range]);

  async function syncGitHubNow(): Promise<void> {
    setSyncing(true);
    setSyncMessage('');
    try {
      const syncResponse = await apiFetch('/api/sync?source=github', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      if (!syncResponse.ok) {
        throw new Error(translate(locale, 'error.sync', { status: syncResponse.status }));
      }
      const dashboardResponse = await apiFetch(
        dashboardPath(range),
        { headers: { Accept: 'application/json' } },
      );
      if (!dashboardResponse.ok) {
        throw new Error(translate(locale, 'error.syncReload'));
      }
      setData(normalizeDashboardData(await dashboardResponse.json()));
      setDemo(false);
      setSyncMessage(translate(locale, 'status.githubUpdated'));
    } catch (reason: unknown) {
      setSyncMessage(
        reason instanceof Error ? reason.message : translate(locale, 'error.syncGeneric'),
      );
    } finally {
      setSyncing(false);
    }
  }

  async function importAlternativeToNow(snapshot: AlternativeToDraft): Promise<boolean> {
    setAlternativeImporting(true);
    setAlternativeImportMessage('');
    try {
      const importResponse = await apiFetch('/api/import/alternativeto', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
      if (!importResponse.ok) {
        throw new Error(translate(locale, 'error.import', { status: importResponse.status }));
      }
      const dashboardResponse = await apiFetch(
        dashboardPath(range),
        { headers: { Accept: 'application/json' } },
      );
      if (!dashboardResponse.ok) {
        throw new Error(translate(locale, 'error.importReload'));
      }
      setData(normalizeDashboardData(await dashboardResponse.json()));
      setDemo(false);
      setAlternativeImportMessage(translate(locale, 'status.alternativeUpdated'));
      return true;
    } catch (reason: unknown) {
      setAlternativeImportMessage(
        reason instanceof Error ? reason.message : translate(locale, 'error.importGeneric'),
      );
      return false;
    } finally {
      setAlternativeImporting(false);
    }
  }

  const totalCommunity = useMemo(
    () => (data ? data.community.issuesClosed + data.community.pullRequestsMerged : 0),
    [data],
  );

  if (view === 'overview' && loading && !data) {
    return (
      <main className="loading-screen">
        <BrandMark />
        <div className="loader" />
        <span>{translate(locale, 'loading')}</span>
      </main>
    );
  }

  if (view === 'overview' && (error || !data)) {
    return (
      <main className="error-screen">
        <BrandMark />
        <h1>{translate(locale, 'error.title')}</h1>
        <p>{error}</p>
        <button type="button" onClick={() => window.location.reload()}>
          {translate(locale, 'error.retry')}
        </button>
        {!isTraca && <button type="button" onClick={() => setView('marketplace')}>{translate(locale, 'marketplace.nav_marketplace')}</button>}
      </main>
    );
  }

  const allTime = range === 'all';
  const installers = allTime ? data?.downloads.installerDownloads : data?.downloads.newInstallerDownloadsInPeriod;
  const intervals = data?.downloads.installerIntervals ?? [];
  const possible = intervals.reduce((n, row) => n + (row.included ? 0 : row.count), 0);
  const scope = translate(locale, allTime ? 'range.all' : 'common.period');

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <div>
            <strong>{productName}</strong>
            <span>{translate(locale, 'top.subtitle')}</span>
          </div>
        </div>
        <div className="top-actions">
          {demo && <span className="demo-badge">{translate(locale, 'top.sample')}</span>}
          {view === 'overview' && <div className="range-switch" aria-label={translate(locale, 'top.period')}>
            {ranges.map((item) => (
              <button
                type="button"
                className={range === item ? 'active' : ''}
                aria-pressed={range === item}
                key={item}
                disabled={syncing || alternativeImporting}
                onClick={() => setRange(item)}
              >
                {translate(locale, `range.${item}`)}
              </button>
            ))}
          </div>}
          <DashboardLanguagePicker locale={locale} onChange={changeLocale} />
          <div className="avatar" aria-label={translate(locale, 'top.account')}>
            IG
          </div>
        </div>
      </header>

      {!isTraca && <nav className="dashboard-nav" aria-label={translate(locale, 'marketplace.navigation')}>
        {(['overview', 'marketplace'] as const).map((item) => <button type="button" key={item} aria-pressed={view === item} onClick={() => {
          setView(item);
          const url = new URL(window.location.href); url.searchParams.set('view', item); window.history.replaceState(null, '', url);
        }}>{translate(locale, `marketplace.nav_${item}`)}</button>)}
      </nav>}
      <main>
        {view === 'marketplace' && <MarketplacePanel locale={locale} apiFetch={apiFetch} />}
        {view === 'overview' && loading && <p role="status">{translate(locale, 'loading')}</p>}
        {view === 'overview' && !loading && data && <>
        <section className="hero-heading">
          <div>
            <span className="eyebrow">{translate(locale, 'hero.eyebrow', { from: data.range.from, to: data.range.to })}</span>
            <h1>{translate(locale, 'hero.title', { product: productName })}</h1>
            <p>{translate(locale, 'hero.description')}</p>
          </div>
          <div className="hero-stat">
            <span>{translate(locale, 'hero.installers')} · {scope}</span>
            <strong>{formatNumber(locale, installers ?? 0)}</strong>
            {possible > 0 && <small>{translate(locale, 'timeline.possible', {
              count: formatNumber(locale, possible),
            })}</small>}
            {!allTime && <small>{translate(locale, 'journey.detail.downloads', { total: formatNumber(locale, data.downloads.installerDownloads) })}</small>}
            <small>{translate(locale, 'hero.assetTotal', { count: formatNumber(locale, allTime ? data.downloads.totalAssetDownloads : data.downloads.newAssetDownloadsInPeriod) })} {allTime ? '' : scope}</small>
            {!isTraca && <small>{translate(locale, 'hero.downloadClicks', {
              intents: formatNumber(locale, data.downloads.downloadIntentClicks),
              installers: formatNumber(locale, data.downloads.installerLinkClicks),
            })}</small>}
          </div>
        </section>

        <UsagePanel usage={data.usage} locale={locale} />
        <SourceHealth
          data={data}
          onSyncGitHub={() => void syncGitHubNow()}
          syncing={syncing}
          syncMessage={syncMessage}
          locale={locale}
        />

        <div className="primary-grid">
          <Journey allTime={allTime} data={data} locale={locale} />
          <TimelineChart intervals={intervals} total={allTime || intervals.length ? installers : undefined} points={data.timeline} locale={locale} />
        </div>

        <section className="branch-intro">
          <div className="branch-line" />
          <span>{translate(locale, 'branch')}</span>
          <div className="branch-line" />
        </section>

        <div className="outcome-grid">
          <section className="panel outcome-panel community-panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">{translate(locale, 'community.eyebrow')}</span>
                <h2>{translate(locale, 'community.title')}</h2>
              </div>
              <div className="round-icon"><Icon name="users" /></div>
            </div>
            <div className="stat-grid">
              <Stat label={translate(locale, 'community.stars')} value={formatNumber(locale, data.community.stars)} detail={translate(locale, 'community.forks', { count: formatNumber(locale, data.community.forks) })} icon="spark" />
              <Stat label={translate(locale, 'community.issues')} value={formatNumber(locale, data.community.issuesClosed)} detail={translate(locale, 'community.open', { count: formatNumber(locale, data.community.issuesOpen) })} icon="issue" />
              <Stat label={translate(locale, 'community.prs')} value={formatNumber(locale, data.community.pullRequestsMerged)} detail={translate(locale, 'community.created', { count: formatNumber(locale, data.community.pullRequestsCreated) })} icon="branch" />
              <Stat label={translate(locale, 'community.response')} value={`${formatNumber(locale, data.community.medianIssueHours, 1)} h`} detail={translate(locale, 'community.median')} icon="arrow" />
            </div>
            <div className="outcome-footer">
              <span>{translate(locale, 'community.resolved', { count: formatNumber(locale, totalCommunity) })}</span>
              <span className="mini-progress"><i style={{ width: `${Math.min(100, totalCommunity * 4)}%` }} /></span>
            </div>
          </section>

          <section className="panel outcome-panel sponsor-panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">{translate(locale, 'sponsor.eyebrow')}</span>
                <h2>{translate(locale, 'sponsor.title')}</h2>
              </div>
              <div className="round-icon coral"><Icon name="heart" /></div>
            </div>
            <SupportVisits locale={locale} visits={data.sponsors.visits ?? 0} />
            {!isTraca && <>
            <div className="money-row">
              <div>
                <span>{translate(locale, 'sponsor.mrr')}</span>
                <strong>${formatNumber(locale, data.sponsors.mrr, 0)}</strong>
              </div>
              <div>
                <span>{translate(locale, 'sponsor.oneTime')}</span>
                <strong>${formatNumber(locale, data.sponsors.oneTimeRevenue, 0)}</strong>
              </div>
            </div>
            <div className="sponsor-flow">
              <div><strong>{formatNumber(locale, data.sponsors.active)}</strong><span>{translate(locale, 'sponsor.active')}</span></div>
              <Icon name="arrow" />
              <div><strong>+{formatNumber(locale, data.sponsors.started)}</strong><span>{translate(locale, 'sponsor.started')}</span></div>
              <Icon name="arrow" />
              <div><strong>{formatNumber(locale, data.sponsors.cancelled)}</strong><span>{translate(locale, 'sponsor.cancelled')}</span></div>
            </div>
            <div className="attribution">
              <span className="source-logo">A</span>
              <span>{translate(locale, 'sponsor.attribution', { count: formatNumber(locale, data.sponsors.fromAlternativeTo) })}</span>
            </div>
            </>}
          </section>
        </div>

        <div className="details-grid">
          <section className="panel downloads-panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">{translate(locale, 'downloads.eyebrow')}</span>
                <h2>{translate(locale, 'downloads.title')}</h2>
                <p>{translate(locale, 'downloads.summary', {
                  installers: formatNumber(locale, installers ?? 0),
                  connectors: formatNumber(locale, data.downloads.connectorDownloads),
                  updaters: formatNumber(locale, data.downloads.updaterDownloads),
                  other: formatNumber(locale, data.downloads.otherDownloads),
                })}</p>
              </div>
              <div className="round-icon"><Icon name="download" /></div>
            </div>
            <div className="bar-columns">
              <BarList title={translate(locale, 'downloads.platform')} items={data.downloads.byInstallerPlatform} locale={locale} />
              <BarList title={translate(locale, 'downloads.version')} items={data.downloads.byVersion} locale={locale} />
              <BarList title={translate(locale, 'downloads.assets')} items={data.downloads.byAsset} locale={locale} limit={4} />
            </div>
          </section>

          <AlternativeToPanel
            data={data}
            importing={alternativeImporting}
            importMessage={alternativeImportMessage}
            onImport={importAlternativeToNow}
            locale={locale}
          />
        </div>
        </>}
      </main>

      <footer>
        <span>{productName} · {translate(locale, 'top.subtitle')}</span>
        <span>
          {translate(locale, 'footer.updated', {
            date: new Intl.DateTimeFormat(localeTags[locale], { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(data?.generatedAt ?? Date.now())),
          })}
        </span>
      </footer>
    </div>
  );
}
