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

function chooseLanguage({
  address = "https://ismigar.github.io/gnosi/?q=x#download",
  languages = ["fr-CA"],
  saved,
  storageDisabled = false,
} = {}) {
  const location = new URL(address);
  const links = ["ca", "en", "es", "fr"].map(locale => ({
    hreflang: locale,
    href: new URL(locale === "en" ? "index.html" : `index.${locale}.html`, location).href,
    addEventListener(_type, listener) { this.choose = listener; },
  }));
  let redirected, stored;
  location.replace = target => { redirected = target; };

  vm.runInNewContext(read("language-picker.js"), {
    URL, location,
    navigator: { languages },
    localStorage: {
      getItem() {
        if (storageDisabled) throw new Error("storage disabled");
        return saved;
      },
      setItem(key, value) { stored = [key, value]; },
    },
    document: {
      documentElement: { lang: location.pathname.match(/index\.(ca|es|fr)\.html$/)?.[1] || "en" },
      querySelector: () => ({ querySelectorAll: () => links, addEventListener() {} }),
      addEventListener() {},
    },
  });
  return { redirected, links, stored: () => stored };
}

test("site entry points use the first supported browser language and retain the URL context", () => {
  const gnosi = chooseLanguage({ languages: ["de-DE", "fr-CA", "es"] });
  assert.equal(gnosi.redirected, "https://ismigar.github.io/gnosi/index.fr.html?q=x#download");
  const traca = chooseLanguage({
    address: "https://ismigar.github.io/tracacad/#features",
    languages: ["ca-ES"],
    storageDisabled: true,
  });
  assert.equal(traca.redirected, "https://ismigar.github.io/tracacad/index.ca.html#features");
  assert.equal(chooseLanguage({ languages: ["de-DE"] }).redirected, undefined);
});

test("explicit locale URLs win and menu choices are remembered per site", () => {
  for (const file of ["index.html", "index.es.html"]) {
    const address = `https://ismigar.github.io/tracacad/${file}#features`;
    const choice = chooseLanguage({ address, saved: "ca" });
    assert.equal(choice.redirected, undefined);
    const english = choice.links.find(link => link.hreflang === "en");
    english.choose();
    assert.equal(english.href, "https://ismigar.github.io/tracacad/index.html#features");
    assert.deepEqual(choice.stored(), ["site-language:/tracacad/", "en"]);
  }
  assert.equal(chooseLanguage({ saved: "es" }).redirected,
    "https://ismigar.github.io/gnosi/index.es.html?q=x#download");
  assert.equal(chooseLanguage({ saved: "en" }).redirected, undefined);
});

test('the Gnosi dashboard serves its scripts and styles under the project mount', () => {
  const page = new URL('../gnosi/dashboard/', import.meta.url);
  const html = readFileSync(new URL('index.html', page), 'utf8');
  const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)];
  assert.equal(assets.length, 2);
  for (const [, asset] of assets) {
    assert.match(asset, /^\.\/assets\//);
    assert.ok(readFileSync(new URL(asset, page)).length > 0);
  }
});
