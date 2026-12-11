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

test('dashboard assets resolve under GitHub Pages and the custom-domain proxy', () => {
  const page = new URL('tracacad/dashboard/', root);
  const html = readFileSync(new URL('index.html', page), 'utf8');
  const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)];
  assert.equal(assets.length, 2);
  for (const [, asset] of assets) {
    assert.match(asset, /^\.\/assets\//);
    assert.ok(existsSync(new URL(asset, page)));
  }
});
