import type { Env } from './types';

// A fixed destination and an aggregate counter. No query strings or visitor records.
export async function support(request: Request, env: Env, product: string) {
  const headers = {
    Location: `https://github.com/sponsors/ismigar?metadata_source=website&metadata_campaign=${product}`,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  };
  if (request.method === 'GET' && request.headers.get('sec-fetch-user') === '?1'
      && request.headers.get('sec-fetch-mode') === 'navigate') {
    try {
      const db = product === 'gnosi' ? env.DB : env.TRACACAD_DB;
      const key = 'support:' + product + ':' + (request.headers.get('cf-connecting-ip') || 'local');
      if (db && (await env.USAGE_LIMIT?.limit({ key }))?.success) {
        await db.prepare(`INSERT INTO metric_snapshots
          (source,metric,dimension,captured_at,period_date,value)
          VALUES ('website','support_visits','',date('now'),date('now'),1)
          ON CONFLICT(source,metric,dimension,captured_at,period_date)
          DO UPDATE SET value=value+1`).run();
      }
    } catch { /* A missing counter must never prevent someone from sponsoring. */ }
  }
  return new Response(null, {status:302, headers});
}
