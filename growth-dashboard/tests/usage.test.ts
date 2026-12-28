import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import worker, { assetChangesSql } from '../worker';
import { buildDashboard } from '../worker/metrics';
import { usage, prune } from '../worker/usage';

function database() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('migrations/0003_usage.sql','utf8'));
  const db = {
    batch: (statements: D1PreparedStatement[]) => Promise.all(statements.map(stmt => stmt.run())),
    prepare(query: string) {
    const stmt = sql.prepare(query);
    let params: string[] = [];
    return {
      bind(...values: string[]) { params = values; return this; },
      run: () => stmt.run(...params),
      all: () => ({results: stmt.all(...params)}),
    };
  }} as unknown as D1Database;
  return { sql, db };
}

test('ingestion separates products, validates, hashes and collapses retries', async () => {
  const gnosi = database(), traca = database();
  const env = { DB: gnosi.db, TRACACAD_DB: traca.db, USAGE_LIMIT: {limit: () => ({success:true})} } as never;
  const id = crypto.randomUUID();
  const post = (body: object, product='gnosi') => {
    const data = JSON.stringify({id, platform:'macos', version:'3.2.0', kind:'start', ...body});
    return worker.fetch(new Request('https://example.test/api/usage/'+product,{
      method:'POST', headers:{'content-type':'application/json','content-length':String(data.length)}, body:data,
    }),env);
  };
  for (const invalid of [{name:'x'}, {platform:'web'}, {id:'x'}, {version:'secret'}, {kind:'test'}]) {
    expect((await post(invalid)).status).toBe(400);
  }
  expect((await post({})).status).toBe(204);
  await post({kind:'update',version:'3.2.1'});
  await post({kind:'active'});
  expect(await usage(gnosi.db)).toMatchObject({daily:1, weekly:1, active:1, starts:1, updates:1, recurring:0});
  expect(await usage(traca.db)).toMatchObject({active:0});
  expect((await post({},'tracacad')).status).toBe(204);
  const values = [gnosi,traca].map(({sql}) => sql.prepare('select installation from usage_days').get()?.installation);
  expect(new Set([...values,id]).size).toBe(3);
  expect(values[0]).toMatch(/^[a-f0-9]{64}$/);
});

test('counts distinct installs in UTC windows, waits for full return window and expires history', async () => {
  const {sql,db} = database();
  const add = (id: string, age: number, start = 0) => sql.prepare(
    "INSERT INTO usage_days VALUES (?,date('now',?), '1.0.0','linux',?,0)"
  ).run(id,'-'+age+' days',start);
  add('a',37,1); add('a',7); add('a',6);
  add('b',66,1); add('b',29);
  add('c',36,1); add('c',0);
  add('d',90,1); add('e',89,1);
  expect(await usage(db)).toMatchObject({eligible:2,retained:1,daily:1,weekly:2,active:3,recurring:1,linux:3});
  const since = (age:number) => new Date(Date.now()-age*86400000).toISOString().slice(0,10);
  const week = await usage(db,since(6));
  expect(week).toMatchObject({active:2,recurring:0,linux:2,starts:0});
  expect(week?.history).toHaveLength(7);
  const all = await usage(db,since(180));
  expect(all?.history).toHaveLength(90);
  expect(all).toMatchObject({active:4,starts:4});
  await prune(db);
  expect(sql.prepare("SELECT installation FROM usage_days WHERE installation IN ('d','e')").all()).toEqual([{installation:'e'}]);
});

test('daily chart includes inactive dates and a single point per installation and day', async () => {
  const {db,sql} = database();
  sql.exec("INSERT INTO usage_days VALUES ('a',date('now','-29 days'),'1.0.0','linux',1,0),('a',date('now'),'1.0.1','linux',0,1)");
  const report = await usage(db);
  expect(report?.history).toHaveLength(30);
  expect(report?.history.map(p=>p.count)).toEqual([1,...Array(28).fill(0),1]);
});

test('counts website navigations separately and ignores prefetch and arbitrary redirect parameters', async () => {
  const g=database(), t=database();
  for(const instance of [g,t]) instance.sql.exec(readFileSync('migrations/0001_initial.sql','utf8'));
  const env = { DB:g.db, TRACACAD_DB:t.db, USAGE_LIMIT:{limit:()=>({success:true})} } as never;
  const url = 'https://example.test/go/support/tracacad?target=bad';
  await worker.fetch(new Request(url),env);
  for(let i=0;i<2;i++) {
    const response=await worker.fetch(new Request(url,{headers:{'sec-fetch-user':'?1','sec-fetch-mode':'navigate'}}),env);
    expect(response.headers.get('Location')).toBe('https://github.com/sponsors/ismigar?metadata_source=website&metadata_campaign=tracacad');
  }
  expect(t.sql.prepare('SELECT value FROM metric_snapshots').all()).toEqual([{value:2}]);
  expect(g.sql.prepare('SELECT value FROM metric_snapshots').all()).toEqual([]);
});


test('compressed readings retain totals, dates, renames and counter resets', () => {
  const {sql} = database();
  sql.exec(readFileSync('migrations/0001_initial.sql','utf8'));
  const insert = sql.prepare('INSERT INTO release_asset_snapshots VALUES (1, ?, ?, ?, ?, ?)');
  const dates = [10,10,12,12,1,3,3,42].map((count,index) => {
    if (index === 3) sql.exec(readFileSync('migrations/0004_asset_history.sql','utf8'));
    const day = '2026-01-0'+(index+1);
    insert.run(index<6?'v1':'v2',index<3?'a.exe':'b.exe',day+'T12:00:00Z',day,count);
    return day;
  }).slice(0,7);
  const raw = sql.prepare('SELECT * FROM release_asset_snapshots WHERE period_date <= ?').all(dates[6]);
  const compressed = sql.prepare(assetChangesSql).all(dates[6]);
  expect(compressed.length).toBeLessThan(raw.length);
  for (const all of [true,false]) {
    const report = (rows:typeof raw, observed:string[]) => buildDashboard([],[],rows as never[],new Map(),[],[],
      dates[0],dates[6],'2025-12-25','2025-12-31',all,observed);
    expect(report(compressed,dates)).toEqual({...report(raw,[]), generatedAt:expect.any(String)});
  }
});

test('initial counts require a complete interval and are never added twice', () => {
  const {sql} = database();
  sql.exec(readFileSync('migrations/0001_initial.sql','utf8'));
  sql.exec(readFileSync('migrations/0004_asset_history.sql','utf8'));
  sql.exec(`
    INSERT INTO release_asset_origins VALUES (1,'2026-03-01T22:00:00Z'),(2,'2026-03-02T04:00:00Z');
    INSERT INTO release_asset_snapshots VALUES
      (1,'v1','a.exe','2026-03-02T10:00:00Z','2026-03-02',8),
      (1,'v1','a.exe','2026-03-03T10:00:00Z','2026-03-03',10),
      (1,'v1','a.exe','2026-03-02T08:00:00Z','2026-03-02',7),
      (2,'v2','a.dmg','2026-03-02T09:00:00Z','2026-03-02',3),
      (3,'v3','old.dmg','2026-03-02T09:00:00Z','2026-03-02',4);
  `);
  const assets = sql.prepare(assetChangesSql).all('2026-03-03');
  const report = (from:string, all=false) => buildDashboard([],[],assets as never[],new Map(),[],[],
    from,'2026-03-03','2026-02-01','2026-02-28',all);
  const full = report('2026-03-01');
  expect(full.downloads).toMatchObject({newInstallerDownloadsInPeriod:13, newAssetDownloadsInPeriod:13,
    installerIntervals:[{from:'2026-03-01',to:'2026-03-02',count:7,included:true}]});
  expect(full.timeline.map(row=>row.downloads)).toEqual([4,2]);
  expect(full.downloads.byVersion).toEqual([{label:'v1',value:10},{label:'v2',value:3}]);
  const partial = report('2026-03-02');
  expect(partial.journey[3].value).toBe(6);
  expect(partial.downloads.installerIntervals[0]).toMatchObject({count:7,included:false});
  expect(report('2026-03-03').downloads.installerIntervals).toEqual([]);
  expect(report('2026-03-01',true).journey[3].value).toBe(17);
});

test('the closing GitHub sync records both projects under the capture day across midnight', async () => {
  const gnosi = database(), traca = database();
  for (const {sql} of [gnosi, traca]) {
    sql.exec(readFileSync('migrations/0001_initial.sql','utf8'));
    sql.exec(readFileSync('migrations/0004_asset_history.sql','utf8'));
  }
  const env = { DB:gnosi.db, TRACACAD_DB:traca.db, GITHUB_OWNER:'owner', GITHUB_REPO:'Gnosi' };
  const jobs: Promise<unknown>[] = [];
  const ctx = { waitUntil: (job:Promise<unknown>) => jobs.push(job) };
  vi.useFakeTimers({now:new Date('2026-03-31T23:59:55Z')});
  try {
    vi.stubGlobal('fetch', async (url:string) => {
      const project = new URL(url).pathname.split('/')[3];
      if (url.includes('/releases?')) return Response.json([{tag_name:'v1', assets:[{
        id:1, name:project+'.exe', download_count:2, created_at:'2026-03-31T18:00:00Z',
      }]}]);
      if (url.includes('?')) return Response.json([]);
      return Response.json({stargazers_count:0,forks_count:0});
    });
    const run = worker.scheduled({cron:'59 23 * * *'} as ScheduledController,env as never,ctx as never);
    vi.setSystemTime(new Date('2026-04-01T00:00:02Z'));
    await run;
    await Promise.all(jobs);
    for (const [project, instance] of [['Gnosi',gnosi],['TracaCAD',traca]] as const) {
      expect(instance.sql.prepare('SELECT asset_name, period_date FROM release_asset_snapshots').all())
        .toEqual([{asset_name:project+'.exe',period_date:'2026-03-31'}]);
    }
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
