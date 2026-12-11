import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
const root = new URL('../', import.meta.url);

for (const suffix of ['', '.ca', '.es', '.fr']) {
  const name = 'index' + suffix + '.html';
  const page = suffix ? name : '';
  test('Traca CAD canonical page: ' + (suffix || 'en'), () => {
    const source = readFileSync(new URL('tracacad/' + name, root), 'utf8');
    assert.ok(source.includes('rel="canonical" href="https://ismigar.github.io/tracacad/' + page + '"'));
    assert.doesNotMatch(source, /http-equiv="refresh"/);
    for (const match of source.matchAll(/(?:href|src)="((?:app-icon\.png|model\.webp|site\.css)[^"]*)"/g)) {
      assert.ok(existsSync(new URL('tracacad/' + match[1].split('?')[0], root)));
    }
  });
}

test('Traca CAD has only one published directory', () => {
  assert.equal(existsSync(new URL('traca/', root)), false);
});
