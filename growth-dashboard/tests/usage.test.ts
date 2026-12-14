import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import worker from '../worker';
import { usage, prune } from '../worker/usage';

function database() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('migrations/0003_usage.sql','utf8'));
  const db = { prepare(query: string) {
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
  expect(await usage(gnosi.db)).toMatchObject({daily:1, weekly:1, monthly:1, starts:1, updates:1, recurring:0});
  expect(await usage(traca.db)).toMatchObject({monthly:0});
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
  expect(await usage(db)).toMatchObject({eligible:2,retained:1,daily:1,weekly:2,monthly:3,recurring:1,linux:3});
  await prune(db);
  expect(sql.prepare("SELECT installation FROM usage_days WHERE installation IN ('d','e')").all()).toEqual([{installation:'e'}]);
});
