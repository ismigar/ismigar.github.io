# Gnosi Growth Dashboard

Private growth intelligence for the Gnosi project. The dashboard separates the
independent discovery and distribution signals from community and sponsorship
outcomes, stores historical snapshots in D1, and runs entirely on Cloudflare's
free tier. It is localized in Catalan, Spanish, and English.

Current Worker URL:
`https://gnosi-growth-dashboard.gnosi-ismigar-growth.workers.dev`

The private static shell is published by GitHub Pages under `/gnosi/dashboard/`.
The `/dashboard/` shell remains available as a legacy entry point.
It is intentionally absent from the landing navigation and marked `noindex`.
The Worker still owns OAuth and all data APIs.

## Local development

1. Install dependencies with `npm install`.
2. Copy `.dev.vars.example` to `.dev.vars` and fill only the credentials needed
   for live synchronization.
3. Apply the local D1 migration with `npm run db:migrate:local`.
4. Run the static dashboard with `npm run dev`. When the Worker API is absent,
   development mode shows clearly labelled sample data.
5. Run the complete Worker locally with
   `npx wrangler dev --local --persist-to .wrangler/state`.
6. Generate the GitHub Pages shell with `npm run build:gnosi-pages`.

## Cloudflare setup

1. Create a free D1 database named `gnosi-growth` and replace the placeholder
   `database_id` in `wrangler.jsonc`.
2. Store `GITHUB_TOKEN`, `GITHUB_WEBHOOK_SECRET`, `GA4_CLIENT_EMAIL`,
   `GA4_PRIVATE_KEY`, `JINA_API_KEY`, `GITHUB_OAUTH_CLIENT_ID`,
   `GITHUB_OAUTH_CLIENT_SECRET`, and a random `SESSION_SECRET` with
   `wrangler secret put`. Never commit them. `JINA_API_KEY` is optional; without
   it, AlternativeTo stays on the authenticated manual snapshot.
3. Replace the non-secret `GA4_PROPERTY_ID` placeholder.
4. Grant the GA4 service account Viewer access to the existing property.
5. Configure a GitHub Sponsors webhook at
   `/api/webhooks/github/sponsors` with the same webhook secret.
6. Create a GitHub OAuth App with callback URL
   `https://gnosi-growth-dashboard.gnosi-ismigar-growth.workers.dev/auth/callback`.
   The Worker requests only public profile access and allows only the GitHub
   login configured in `GITHUB_ALLOWED_LOGIN`.
7. Keep the dashboard and `/api/*` behind the signed session. Only
   `/auth/*`, `/go/alternativeto/*`, and the signature-verified Sponsors
   webhook are public.
8. The GitHub Pages shell starts OAuth on the Worker and receives an
   eight-hour signed session in the URL fragment. The fragment is removed
   immediately and retained only in browser session storage.
9. The Gnosi API accepts CORS from the configured `DASHBOARD_PUBLIC_URL`
   origin and the Gnosi GitHub Pages origin.

## Marketplace submission broker

The Worker also exposes `POST /api/marketplace/submissions` for the Gnosi
backend. Store a dedicated `MARKETPLACE_SUBMISSION_TOKEN` with
`wrangler secret put`, and point Gnosi at the endpoint with
`GNOSI_MARKETPLACE_SUBMISSION_URL` plus the matching
`GNOSI_MARKETPLACE_SUBMISSION_TOKEN`.

The private dashboard has a Marketplace section (`?view=marketplace`) with
status filters, paginated submissions, verified package downloads, review notes
and explicit decision confirmation. It remains usable when growth metrics are
unavailable.

Uploaded packages remain private as bounded D1 chunks. Metadata, downloads, and
review state are available only through OAuth-protected moderation endpoints.
Approval records human review but never signs or publishes the package; the
official release workflow remains the only signing boundary. Decisions are final:
concurrent reviews return HTTP 409 rather than overwriting the audit record.
Approved Vault templates expose an authenticated `GET
/api/marketplace/submissions/{id}/receipt` download. The receipt binds the review
to the package hash and is consumed by the Gnosi secretless validator; it is
an audit record, not a cryptographic signature. Download it only from the
authenticated dashboard. See
[the release handoff guide](https://github.com/ismigar/Gnosi/blob/main/extensions/marketplace/MODERATION.md).

The AlternativeTo listing should link to one of:

- `https://gnosi-growth-dashboard.gnosi-ismigar-growth.workers.dev/go/alternativeto/github`
- `https://gnosi-growth-dashboard.gnosi-ismigar-growth.workers.dev/go/alternativeto/releases`
- `https://gnosi-growth-dashboard.gnosi-ismigar-growth.workers.dev/go/alternativeto/sponsors`

AlternativeTo does not provide a maintained public metrics API and blocks both
direct Worker requests and Cloudflare Browser Run. The daily job reads the
normal public product page through Jina Reader, using the full listing, strict
product-marker validation, and the optional `JINA_API_KEY` Worker secret. A
free personal key is required for scheduled collection because anonymous quotas
are applied to shared Cloudflare egress IPs and are therefore unreliable. The
job honors a transient `429 Retry-After` with at most two retries. Without the
secret, the scheduled job leaves the manual snapshot untouched. If the reader
remains unavailable or its output changes, the dashboard shows the date and values of the last valid snapshot through the selected end date. Verification pages and incomplete listings are rejected. The
likes, comments, reviews, and rating can still be updated through the
authenticated dashboard form. Redirect clicks and GitHub referrer traffic
remain automatic because those signals are collected by Gnosi and GitHub
respectively.

## Data interpretation

- Redirect events measure intent.
- `desktop_download_click` measures visits from the landing CTA to the platform
  chooser; `installer_download_click` measures a platform-specific asset click.
  Neither is treated as a confirmed download.
- GitHub traffic, redirects, and release downloads use different attribution
  models and windows. They are a journey overview, not a conversion funnel.
- Release asset counter deltas measure confirmed asset downloads, not installs
  or people.
- Desktop installers are counted separately from Word/LibreOffice/Web Clipper
  connectors, updater metadata, and other release artifacts.
- The daily download series and headline use installer deltas in the selected UTC period.
  Platform bars use the same deltas. Version and file bars include all asset types.
  Selecting All uses the latest counter per asset for the headline and all breakdowns.
  Each initial count covers the UTC interval from GitHub asset creation to first observation.
  Include it when the whole interval falls within the selection. Only single-day intervals
  enter the daily chart. Overlapping intervals appear as possible additional downloads.
  A missing creation date contributes to All only. Match by asset ID, even after reuploads.
- GitHub traffic is snapshotted because the upstream window is fourteen days.
- Later readings use positive changes from the previous observation.
- No IP address or full user agent is stored.

Apply 0004 to both databases before updating the Worker. It indexes changed readings
and observation days without deleting any snapshots. GitHub sync stores the original
creation timestamps in release_asset_origins and can populate historical IDs still
available from the releases API.

## Response compatibility

The static shell normalizes dashboard responses before rendering. A Worker
response from the previous contract that omits `journey` is reconstructed from
the available download and AlternativeTo fields, while unrelated or incomplete
error payloads produce the explicit error screen. Never pass unchecked API JSON
directly into the React state: a staggered Pages/Worker deployment must not turn
the private dashboard into a blank page.

## Traca CAD

The private Traca CAD shell is served at
`https://tracacad.temenosismael.org/dashboard/` and
`https://ismigar.github.io/tracacad/dashboard/`. Both use the same dashboard
and GitHub sign-in. Relative asset paths support the two deployment paths. Its API lives under
`/tracacad/api/` on the existing Worker and uses a separate D1 binding,
`TRACACAD_DB`. The Worker reads issues, pull requests, releases and repository
metrics from `ismigar/TracaCAD`. The optional Worker secret `TRACACAD_GITHUB_TOKEN` must have repository
traffic access to collect traffic metrics. The public GitHub metrics work
without that secret. The first release counters establish the
baseline for subsequent daily changes.

Deploy with a D1 database named `tracacad-growth`. Add it to the Worker
configuration as `TRACACAD_DB`, then apply the migrations before deploying.
Traca CAD syncs at minute 5 every six hours. Both projects also sync GitHub at
23:59 UTC each day. This narrows the interval across midnight. A download
between the last reading and midnight can still appear in the next day’s count.
Run
`npm run build:tracacad-pages` to regenerate the Pages shell after UI changes.

AlternativeTo snapshots can be entered manually. To measure outbound
AlternativeTo redirects, use the Worker paths
`/tracacad/go/alternativeto/github` and `/tracacad/go/alternativeto/releases`.
The listing is awaiting moderation. Traca CAD has no configured GA4 source or
attributed sponsorship feed.

## Voluntary desktop statistics

Before updating the Worker, apply migration 0003 to **both** gnosi-growth and
tracacad-growth with Wrangler D1 migrations. Keep both database bindings, the
USAGE_LIMIT binding and the existing six-hour cron. Build all three Pages shells
(build:github-pages, build:gnosi-pages, build:tracacad-pages). Release desktop
clients after the API. An older Worker shows an unavailable state in the new UI.
Download counts never contribute to voluntary activity.

POST /api/usage/{gnosi,tracacad} accepts only JSON with a random installation UUID
(id), platform (macos/windows/linux), version and kind (start/active/update).
The public write endpoint is rate limited, not attested. Cloudflare sees network
metadata and uses the address for rate limiting. Do not log bodies or addresses.
D1 stores a product-specific hash, UTC day, version, platform and two flags.
Pruning retains today and 89 prior UTC dates. Turning off participation stops
future reports and forgets the local ID. It does not erase existing daily records
immediately. A subsequent opt-in is counted separately.

Only authenticated dashboard responses contain counts. Active means a report
was received. A first opt-in is not necessarily a first launch. A version
change can include a downgrade. Activity counts, platform, repeat use, opt-ins and changes use the selected dates
within the retained 90 days. Categories may overlap. Retention
counts installations opting in 37–66 days ago with another report on days
30–36 after consent, divided by all such opt-ins. These numbers cannot identify
people, measure nonparticipants or exclude all scripted clients.

## Website sponsorship links

The /go/support/gnosi and /go/support/tracacad routes redirect to the shared
GitHub Sponsors profile. Each product records one aggregate daily counter in
metric_snapshots for user-activated browser navigations. Prefetches, HEAD,
requests without Fetch Metadata and rate-limited visits do not increment it.
No referring URL or individual event is saved. Website visits can include
repeat clicks. They do not prove payment. Sponsor totals shown on the Gnosi
dashboard cover the entire maintainer account. Never sum them across products.
