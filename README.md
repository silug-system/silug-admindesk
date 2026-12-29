# Silug AdminDesk

A staff website for board inventory, mobile users, organizations, separate staff
management and audit activity. Built with **Nuxt 4, Vue 3, Tailwind CSS 4, Vue Bits,
anime.js and pnpm**.

## Vercel deployment quickstart

Intended website: **https://admindesk.silugsystem.com**. The owner deploys it;
these instructions do not claim the website is live. The existing backend API
remains **https://api.silugsystem.com**.

1. Import private repository `silug-system/silug-admindesk` into Vercel using an
   account with repository access. Root Directory is the repository root.
2. Select **Nuxt.js**, **Node.js 22.x** and the pinned **pnpm 12.25.1**.
3. Keep `vercel.json` settings: Install Command `pnpm install --frozen-lockfile`,
   Build Command `pnpm build`, Output Directory `.output/public`.
4. Set these production build environment variables:

```text
NUXT_PUBLIC_API_BASE_URL=https://api.silugsystem.com
ENABLE_EXPERIMENTAL_COREPACK=1
```

5. Add `admindesk.silugsystem.com` as the production domain and complete Vercel's
   domain/DNS instructions. Confirm the backend trusts the exact HTTPS origin
   `https://admindesk.silugsystem.com` for CORS and staff authentication.
6. Deploy the reviewed website source, open the production URL, sign in, inspect
   inventory and Settings, then sign out. No deployment is performed by this guide.

The public API URL is compiled at build time; rebuild when changing it. Never
put Neon URLs, staff passwords, auth secrets, service-account keys or private
keys in frontend variables. Vercel hosts static website files; authentication,
inventory, audit and the existing Neon database stay in the separate backend.
No Vercel database is needed.

Do not trust `*.vercel.app` or a wildcard credential origin. Each preview URL
needs separate approval as an exact HTTPS backend origin. Production-domain
approval does not approve preview deployments.

See official [Vercel build settings](https://vercel.com/docs/builds/configure-a-build),
[Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
and [Nuxt static deployment](https://nuxt.com/docs/4.x/getting-started/deployment).
The repository's explicit configuration controls this website's output.

## Local development

Use Node **22.22.3 or newer within Node 22** and pnpm **12.25.1**. The workspace
supports an ignored app-local Node 22.24.0 toolchain without changing other apps.

```powershell
pnpm install --frozen-lockfile
# Only if .env.local does not already exist:
Copy-Item .env.example .env.local
pnpm dev
```

Open `http://127.0.0.1:3200`. Preserve existing environment files. Loopback HTTP
is accepted locally; remote API origins require HTTPS. Workspace commands are
`./silug.ps1 install admindesk`, `./silug.ps1 start admindesk` and
`./silug.ps1 check admindesk`.

```powershell
pnpm typecheck
pnpm test
pnpm build
```

## Data and staff access

The separately deployed Silug backend owns staff authentication, inventory and
audit in dedicated `admindesk` tables/schema and runtime permissions within the
mobile app's Neon database. Limited mobile directory views support administrator
pages; raw mobile credentials and sessions remain inaccessible. Staff access uses
an API-host-only Secure, HttpOnly session cookie. Requests include credentials;
reload restores an unexpired server session without storing a bearer in localStorage.
Successful sign-out revokes the session; a failed sign-out must be retried before
leaving a shared browser. Cookie-authenticated CORS requires the exact approved
website origin and credentials support, never a wildcard.

Existing and future mobile registrations mirror into inventory without gating
mobile binding. Manual production metadata is preserved. Generated mobile serials
stay provisional until a physical serial is saved. Inventory status does not
control hardware or prove testing or a firmware update.

AdminDesk staff have only **Admin** (stored as `administrator`) and **Viewer**.
Admin manages staff and inventory and can view mobile directories, precise GPS
and telemetry. Viewer can read inventory/activity. The staff-role migration
converts legacy AdminDesk Operator grants to Viewer. Mobile account and
organization membership roles, including mobile Operator, are separate and
unchanged; they do not grant staff access. Public sign-up is disabled.
Initial administrator: `silugsystem@gmail.com`. Obtain its password privately;
there are no default credentials or client-side administrator grants.
Workspace-only backend procedures are in `silug-backend/ops/production/ADMINDESK.md`
and `silug-backend/README.md`, outside this repository.

The website requires **AdminDesk API version 1**, checks `GET /admin/compatibility`
and sends `X-Silug-Admin-Api-Version: 1`. Mismatch messages show required and
server-advertised versions, or unknown/none advertised. These are contract numbers,
not website release versions. HTTP 426 clears local authentication and returns
to sign-in; it does not revoke the server session.

## Staff workflows

Use the [website user guide](docs/user-guide.md). Sign in, search/filter inventory,
register or inspect boards, browse mobile directories, manage separate staff,
review Activity and open Settings. Dark is the default; Light/System preferences
are saved in this browser when storage is permitted. A storage warning leaves
current choices active. Motion follows the OS reduced-motion preference.

Settings is a full `/settings` page, including signed-out appearance controls.
Board rows open `/boards/<id>` with an inline inventory metadata editor.
Administrators additionally see mobile associations, a merged stored operational
snapshot and stored GPS. Map loading requires explicit **Show map**, shares only
coordinates with OpenStreetMap, and needs no map key or paid service. Report time
is not GPS fix time; recent merged reports do not establish live/per-field freshness.
Null, no-fix, invalid, stale and access-restricted states remain explicit. History
and signal strength are not stored. Inventory location is separate staff metadata.

The persistent 15px footer reports cached server observations. Neon measures a
query; AWS IoT/Firebase FCM measure reachability, not credential validity or delivery.
Checks pause while hidden/unfocused; stale results remain explicit. Failed
requests never substitute demo records.

## Automated browser tests

```powershell
pnpm test:e2e:install
pnpm test:e2e
```

The suite owns frontend port **3211** and intercepts mock API **3212** without
starting a database or API listener. Unexpected remote requests are blocked.
Artifacts remain under ignored `.local/playwright/`. Keep 3211 free. Installed
Chrome is optional with `$env:ADMINDESK_PLAYWRIGHT_CHANNEL='chrome'`.
`./silug.ps1 check admindesk -Full` combines type, unit and browser checks.

Real Vue screens run against controlled fixtures: sign-in/errors, compatibility,
inventory, directories, staff, Settings/storage failure, service observations and
reduced motion. These are UI tests, not real backend authorization, persistence,
cloud health or physical-board proof. No production credentials or hosted CI
execution are required.

## Dependency maintenance

Scoped overrides update `readdir-glob>minimatch` to 11.0.10 and
`@mapbox/node-pre-gyp>tar` to 8.2.3. The exact parent `@mapbox/node-pre-gyp@2.0.3`
has a checked-in compatibility patch for tar 8's asynchronous API. Extraction and
disk writes complete before callbacks; inputs close on success/failure and
standard file URLs decode correctly. Tar security defaults remain enabled.

Run `pnpm test:dependencies` after dependency changes. Eight checks exercise real
parent APIs with local/HTTP fixtures, corrupt archives, read/write errors and the
glob override. Also run `pnpm audit` and `pnpm install --frozen-lockfile`.
The exact `minimumReleaseAgeExclude: tar@8.2.3` permits the official security
release with lockfile integrity; the global age policy is unchanged. No audit
rules are suppressed. Remove the patch after upstream compatibility is verified.
See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for provenance/licenses.

## Brand assets and guide export

Real Silug assets are in `public/brand/`. Conceptual illustrations and prompts
are in `public/illustrations/`; they are not app screenshots. Vue Bits CountUp
attribution and licenses are retained in the third-party notices.

Editable guide, genuine sanitized browser figures and capture provenance live
under `docs/`. From the workspace root run
`python silug-admindesk/docs/export-user-guide.py` with ReportLab and Windows Arial
available. Output: ignored `output/pdf/admindesk-user-guide.pdf`. Isolated tooling
uses `PYTHONPATH=tmp/pdf-tools`. Render through Poppler and inspect before release.
PDF links default to GitHub website source on `main`; `--link-base` selects
another published source base. Do not distribute workstation file links.
