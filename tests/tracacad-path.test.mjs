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

test('all Traça CAD landing pages point to the same release and matching assets', () => {
  const versions = new Set();
  for (const [locale, suffix] of [['en', ''], ['ca', '.ca'], ['es', '.es'], ['fr', '.fr']]) {
    const source = readFileSync(new URL('tracacad/index' + suffix + '.html', root), 'utf8');
    const notesPattern = locale === 'ca'
      ? /href="https:\/\/github\.com\/ismigar\/TracaCAD\/releases\/tag\/v(\d+\.\d+\.\d+)" hreflang="ca"/
      : new RegExp('href="release-(\\d+\\.\\d+\\.\\d+)\\.' + locale + '\\.html" hreflang="' + locale + '"');
    const notes = source.match(notesPattern);
    assert.ok(notes, 'Missing release notes for ' + locale);
    const version = notes[1];
    versions.add(version);
    const prefix = 'https://github.com/ismigar/TracaCAD/releases/download/v' + version + '/';
    const expected = [
      'Traca-CAD-' + version + '-Mac-arm64.dmg',
      'Traca-CAD-Desktop-' + version + '-win-x64.exe',
      'Traca-CAD-Desktop-' + version + '-linux-x86_64.AppImage',
      'SHA256SUMS.txt',
    ].map(filename => prefix + filename).sort();
    const actual = [...source.matchAll(/href="(https:\/\/github\.com\/ismigar\/TracaCAD\/releases\/download\/[^"]+)"/g)].map(match => match[1]).sort();
    assert.deepEqual(actual, expected, 'Mismatched release assets for ' + locale);
    if (locale !== 'ca') {
      const localized = readFileSync(new URL('tracacad/release-' + version + '.' + locale + '.html', root), 'utf8');
      assert.ok(localized.includes('<html lang="' + locale + '">'));
      assert.ok(localized.includes('https://github.com/ismigar/TracaCAD/releases/tag/v' + version + '"'));
    }
  }
  assert.equal(versions.size, 1, 'All four languages must use the same release');
});
