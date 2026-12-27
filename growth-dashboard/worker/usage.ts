import type { Env } from './types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const release = /^\d{1,5}\.\d{1,5}\.\d{1,5}(?:-[a-zA-Z0-9.-]{1,32})?$/;

export async function collect(request: Request, env: Env, product: string) {
  const db = product === 'gnosi' ? env.DB : env.TRACACAD_DB;
  const reply = (status: number) => new Response(null, { status });
  if (!db || !env.USAGE_LIMIT) return reply(503);
  if (request.method !== 'POST') return reply(405);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json'
      || request.headers.has('origin')) return reply(400);
  const size = Number(request.headers.get('content-length'));
  if (!size || size > 512 || request.headers.has('content-encoding')) return reply(413);
  // Cloudflare's short-lived rate counter only. Never persist network identifiers in D1.
  const key = product + ':' + (request.headers.get('cf-connecting-ip') || 'local');
  if (!(await env.USAGE_LIMIT.limit({ key })).success) return reply(429);
  const data = await request.json<Record<string, unknown>>().catch(() => null);
  if (!data || Object.keys(data).length !== 4) return reply(400);
  const { id, version, platform, kind } = data;
  if (typeof id !== 'string' || !uuid.test(id) || typeof version !== 'string' || !release.test(version)
    || typeof platform !== 'string' || !['macos','windows','linux'].includes(platform)
    || typeof kind !== 'string' || !['start','active','update'].includes(kind)) return reply(400);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(product + ':' + id.toLowerCase()));
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  await db.prepare(`INSERT INTO usage_days VALUES (?, date('now'), ?, ?, ?, ?)
    ON CONFLICT(installation,day) DO UPDATE SET
      version=excluded.version, platform=excluded.platform,
      started=max(started,excluded.started), updated=max(updated,excluded.updated)`)
    .bind(hash, version, platform, Number(kind === 'start'), Number(kind === 'update')).run();
  return reply(204);
}

export function prune(db: D1Database) {
  return db.prepare("DELETE FROM usage_days WHERE day < date('now','-89 days')").run();
}

// Only fully observed cohorts enter the denominator. Day 30 through 36 inclusive.
export async function usage(db: D1Database, from?: string, to = new Date().toISOString().slice(0,10)) {
  const today = new Date().toISOString().slice(0,10);
  if (to > today) to = today;
  const end = Date.parse(to);
  const day = 86400000;
  const start = Math.max(from ? Date.parse(from) : end - 29*day, Date.parse(today) - 89*day);
  const first = new Date(start).toISOString().slice(0,10);
  if (first > to) return null;
  const result = await db.prepare(`WITH installs AS (
    SELECT installation, max(day) last_day,
      min(CASE WHEN started THEN day END) first_day,
      sum(day >= ?1) days,
      max(updated AND day >= ?1) changed
    FROM usage_days WHERE day BETWEEN date(?2,'-89 days') AND ?2 GROUP BY installation
  ), cohort AS (
    SELECT installation, EXISTS (
      SELECT 1 FROM usage_days d WHERE d.installation=i.installation
      AND d.day BETWEEN date(first_day,'+30 days') AND date(first_day,'+36 days')
    ) returned FROM installs i
    WHERE first_day BETWEEN date(?2,'-66 days') AND date(?2,'-37 days')
  )
  SELECT date(?2) as today,
    count(*) FILTER (WHERE last_day=date(?2)) AS daily,
    count(*) FILTER (WHERE last_day>=date(?2,'-6 days')) AS weekly,
    count(*) FILTER (WHERE days>0) AS active,
    count(*) FILTER (WHERE days>=2) AS recurring,
    count(*) FILTER (WHERE first_day>=?1) AS starts,
    count(*) FILTER (WHERE changed) AS updates,
    (SELECT count(*) FROM cohort) AS eligible,
    (SELECT count(*) FROM cohort WHERE returned) AS retained,
    count(*) FILTER (WHERE days>0 AND platform='macos') AS macos,
    count(*) FILTER (WHERE days>0 AND platform='windows') AS windows,
    count(*) FILTER (WHERE days>0 AND platform='linux') AS linux,
    (SELECT json_group_object(day,n) FROM (
      SELECT day,count(*) n FROM usage_days WHERE day BETWEEN ?1 AND ?2 GROUP BY day
    )) AS per_day
  FROM installs i JOIN usage_days d ON d.installation=i.installation AND d.day=i.last_day`).bind(first,to).all();
  const row = result.results[0];
  if (!row) return null;
  const {per_day, ...summary} = row;
  const counts = JSON.parse(String(per_day)) as Record<string,number>;
  const length = (end - Date.parse(first))/day + 1;
  const history = Array.from({length}, (_,index) => {
    const date = new Date(end - (length-1-index)*day).toISOString().slice(0,10);
    return {date, count:counts[date] ?? 0};
  });
  return {...summary, history};
}
