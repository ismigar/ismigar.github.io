# Website paths

- `gnosi/`: the canonical source files for the Gnosi product website, localized landing pages, downloads and release notes.
- `tracacad/`: the Traca CAD website in English, Catalan, Spanish and French. The old `traca/` URLs redirect to their corresponding localized pages.
- The previous Gnosi HTML paths at the root are compatibility redirects. Keep them to preserve links; update content under `gnosi/` only. Shared static assets, release feeds and the existing dashboard remain at their original paths.
- `/Gnosi/learn/` and `/Gnosi/engineering/` are separate GitHub project Pages routes. Do not rewrite these to lowercase or prepend `/gnosi/`. The dashboard login and assets depend on `gnosi.temenosismael.org/dashboard/`; verify them separately before any custom-domain cutover.
- Until a coordinated custom-domain cutover, GitHub Pages will still forward `ismigar.github.io` paths to the configured Gnosi hostname. The project directories do not by themselves change the DNS or that global redirect.
