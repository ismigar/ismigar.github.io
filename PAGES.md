# Website paths

- `gnosi/`: the canonical source files for the Gnosi product website, localized landing pages, downloads and release notes.
- `tracacad/`: the Traca CAD website in English, Catalan, Spanish and French.
- The previous Gnosi HTML paths at the root are compatibility redirects. Keep them to preserve links; update content under `gnosi/` only. Shared static assets and release feeds remain at their original paths.
- `/Gnosi/learn/` and `/Gnosi/engineering/` are separate GitHub project Pages routes. Do not rewrite these to lowercase or prepend `/gnosi/`. The private Gnosi dashboard is published at `/gnosi/dashboard/`, where `gnosi.temenosismael.org/dashboard/` forwards. The root `/dashboard/` is a legacy login entry point.
- The private Traca CAD dashboard is published at `/tracacad/dashboard/` and served through the Traca CAD proxy at `tracacad.temenosismael.org/dashboard/`.
