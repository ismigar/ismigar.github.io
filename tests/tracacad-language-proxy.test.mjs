import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("all Traca CAD locales use assets served within the proxy mount", () => {
  for (const locale of ["", ".ca", ".es", ".fr"]) {
    const page = `index${locale}.html`;
    const html = read(`tracacad/${page}`);
    const css = html.match(/href="([^"]*language-picker\.css)"/)?.[1];
    const js = html.match(/src="([^"]*language-picker\.js)"/)?.[1];
    for (const [asset, path] of [["language-picker.css", css], ["language-picker.js", js]]) {
      assert.equal(path, `./${asset}`);
      for (const root of ["https://tracacad.temenosismael.org/", "https://ismigar.github.io/tracacad/"]) {
        assert.equal(new URL(path, root + page).href, root + asset);
      }
      assert.equal(read(`tracacad/${asset}`), read(asset), "Keep the local copy of the shared picker in sync");
    }
  }
});
