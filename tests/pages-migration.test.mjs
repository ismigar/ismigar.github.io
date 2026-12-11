import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('the staged Catalan chooser keeps section links inside Gnosi', () => {
  const page = read('gnosi/download/index.ca.html');
  for (const id of ['workflow', 'why-gnosi', 'community']) {
    assert.ok(page.includes('href="/gnosi/index.ca.html#' + id + '"'));
    assert.ok(read('gnosi/index.ca.html').includes('id="' + id + '"'));
  }
});
const fallback = 'https://github.com/ismigar/Gnosi/releases/latest';
const makeAsset = suffix => {
  const name = 'Gnosi-3.2.0-' + suffix;
  return { name, browser_download_url: 'https://github.com/ismigar/Gnosi/releases/download/v3.2.0/' + name };
};
async function chooser(assets) {
  const status = {};
  const links = Object.fromEntries(['linux-x64','linux','mac-intel'].map(key =>
    [key, { dataset: { releaseAsset: key }, href: fallback, before() {} }]));
  vm.runInNewContext(read('download.js'), {
    document: {
      querySelectorAll: () => Object.values(links), getElementById: () => status,
      createElement: () => ({}), documentElement: { lang: 'ca' },
    },
    fetch: async () => ({ ok: assets !== null, json: async () => ({ tag_name: 'v3.2.0', assets }) }),
    AbortController, setTimeout: () => 1, clearTimeout() {},
  });
  await new Promise(resolve => setImmediate(resolve));
  return { links, status };
}
test('ARM64 never matches the Linux x64 choice or Intel Mac', async () => {
  const asset = makeAsset('arm64.AppImage');
  const { links } = await chooser([asset]);
  assert.equal(links.linux.href, asset.browser_download_url);
  assert.equal(links['linux-x64'].href, fallback);
  assert.equal(links['mac-intel'].href, fallback);
});
test('both Linux choices find only their own packages', async () => {
  const x = makeAsset('x86_64.AppImage'), arm = makeAsset('arm64.AppImage');
  const { links } = await chooser([x, arm]);
  assert.equal(links['linux-x64'].href, x.browser_download_url);
  assert.equal(links.linux.href, arm.browser_download_url);
});
test('an API failure leaves official release links and a localized explanation', async () => {
  const { links, status } = await chooser(null);
  assert.ok(Object.values(links).every(link => link.href === fallback));
  assert.match(status.textContent, /No s’han pogut/);
});

for (const [legacy, target] of [
  ['index.html', '/gnosi/'],
  ['index.ca.html', '/gnosi/index.ca.html'],
  ['download/index.es.html', '/gnosi/download/index.es.html'],
  ['learn/ca/index.html', '/gnosi/learn/ca/'],
  ['engineering/index.html', '/gnosi/engineering/'],
  ['privacy.html', '/gnosi/privacy.html'],
]) {
  test(legacy + ' forwards to its moved page and preserves the query and fragment', () => {
    const html = read(legacy);
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    let actual;
    vm.runInNewContext(script, { window: { location: {
      search: '?q=a%20b', hash: '#section', replace: value => { actual = value; },
    } } });
    assert.equal(actual, target + '?q=a%20b#section');
    assert.ok(html.includes('href="' + target + '"'));
    assert.ok(read(target.slice(1) + (target.endsWith('/') ? 'index.html' : '')).startsWith('<!'));
  });
}
