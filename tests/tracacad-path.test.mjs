import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
const root = new URL('../', import.meta.url);

for (const suffix of ['', '.ca', '.es', '.fr']) {
  const name = 'index' + suffix + '.html';
  const page = suffix ? name : '';
  test('Traca CAD canonical page and legacy redirect: ' + (suffix || 'en'), () => {
    const source = readFileSync(new URL('tracacad/' + name, root), 'utf8');
    assert.ok(source.includes('rel="canonical" href="https://ismigar.github.io/tracacad/' + page + '"'));
    assert.doesNotMatch(source, /http-equiv="refresh"/);
    for (const match of source.matchAll(/(?:href|src)="((?:app-icon\.png|model\.webp|site\.css)[^"]*)"/g)) {
      assert.ok(existsSync(new URL('tracacad/' + match[1].split('?')[0], root)));
    }
    const legacy = readFileSync(new URL('traca/' + name, root), 'utf8');
    const script = legacy.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    let actual;
    vm.runInNewContext(script, { window: { location: {
      search: '?lang=ca', hash: '#download', replace: value => { actual = value; },
    } } });
    assert.equal(new URL(actual, 'https://ismigar.github.io/traca/' + page).href,
      'https://ismigar.github.io/tracacad/' + page + '?lang=ca#download');
  });
}
