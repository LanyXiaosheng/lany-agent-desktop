# @lany/docs

This package contains the product documentation and public media intended to
ship alongside Lany's source code.

Open-source product documentation for [Lany](https://agent.lanyxiaosheng.com), served at `/docs` (same URL shape as `https://agent.lanyxiaosheng.com/docs`).

This package is a **self-contained Next.js app**. It is intentionally **not** a root monorepo workspace member, so installing Electron app dependencies does not pull Next/fumadocs.

## Local development

Use Node.js 24 and the pnpm version pinned in `package.json`. CI reads the
Node.js version from this package's `engines.node` field.

```bash
cd docs/site
pnpm install
pnpm dev
```

Open [http://localhost:3004/docs](http://localhost:3004/docs).

## Linting

Run `pnpm lint` inside this directory. The isolated Oxlint
configuration keeps the native equivalents of the previous Next.js, React,
React hooks and accessibility checks at their existing severities, including
alt text on Next.js `Image` components. Generated Next.js and MDX output is
excluded. Oxlint also reports its default correctness warnings.

The migration does not provide equivalents for React's deprecated-API check,
React Compiler configuration/gating diagnostics, or Next.js's relative
`location.assign` advisory. JSX variable-use bookkeeping is handled by Oxlint's
parser. Keep TypeScript and the production Next.js build in the validation
workflow; this is not a claim of complete ESLint rule parity.

## Production build

```bash
cd docs/site
pnpm install
pnpm build
```

`pnpm build` static-exports the site to `docs/site/out/` (`output: 'export'`). `pnpm start` (`next start`) is not supported with static export. Paths:

| Path                | Purpose                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `/`                 | Worker redirects to `/docs`; Cloudflare asset routing redirects `/index.html` to `/`                                            |
| `/robots.txt`       | `Allow: /` and `Sitemap: https://agent.lanyxiaosheng.com/docs/sitemap.xml`                                                      |
| `/docs`             | Docs index                                                                                                                      |
| `/docs/...`         | Nested doc pages from `content/docs`                                                                                            |
| `/docs/api/search`  | Static Fumadocs search index JSON (Worker sets `Content-Type` and cache headers)                                                |
| `/docs/og/...`      | Per-page Open Graph PNG (1200×630); static export flattens slugs: `/docs/og/_root`, `/docs/og/agents__claude-code`              |
| `/docs/sitemap.xml` | XML sitemap with per-page `lastModified` timestamps                                                                             |
| `/docs/llms.txt`    | Structured AI/LLM documentation index                                                                                           |
| `/docs/raw/...`     | Clean raw Markdown per page, flattened like OG (`/docs/raw/_root`; Worker sets `Content-Type`, `X-Robots-Tag: noindex, follow`) |

## Layout

- `content/docs/` — MDX pages + `meta.json` navigation
- `public/docs/` — docs-only media, logo, and favicon (GIFs, posters, screenshots)
- `src/app/docs/` — fumadocs routes, OG images
- `src/components/` — docs-scoped chrome (header/footer/search), not marketing site

## Media budget & large assets

To prevent binary bloat in the public `LanyXiaosheng/lany-multi-agent-desktop` repository, `pnpm check:media` (enforced in `.github/workflows/docs.yml`) enforces:

- **No video or GIF binaries in `docs/site/public/`** (`.gif`, `.mp4`, `.mov`, `.webm`, etc.). Animated demo clips resolve via `src/lib/demoMedia.mjs` from `NEXT_PUBLIC_DOCS_MEDIA_BASE` (defaulting to Cloudflare R2 at `https://media.lanyxiaosheng.com/docs`).
- **250 KB max per static image** under `docs/site/public/` (prefer compressed WebP/AVIF screenshots) and **3 MB total budget** for `docs/site/public/`.
- **Reference integrity**: every `/docs/...` image referenced in `content/docs/**/*.mdx` must exist on disk, and `/whats-new/` or legacy `orca.dev`/`onorca.dev` site links are rejected.

## SEO checks & structured data

`pnpm check:seo` (also enforced in CI) verifies every MDX page has a unique `title`, a unique meta `description` (40–220 chars), and zero broken internal `/docs/...` links.

- Every page emits canonical `https://agent.lanyxiaosheng.com/docs/...` URLs, `openGraph` / `twitter` metadata with per-page 1200×630 OG PNGs, `googleBot` large-preview directives, and JSON-LD structured data (`BreadcrumbList`, `TechArticle`, `SoftwareApplication` on `/docs`, and `FAQPage` on `/docs/troubleshooting`).
- `src/app/robots.ts` emits `Allow: /` plus the sitemap URL; the static host sets `X-Robots-Tag: noindex, follow` on `/docs/raw/*` so search engines index the canonical HTML route.
- When cutting over `lany-marketing-website`, add `https://agent.lanyxiaosheng.com/docs/sitemap.xml` to `lany-marketing-website/src/app/robots.ts` (or merge it in `sitemap.ts`) before deleting the old `content/docs/` directory.

## Updating content

Treat the documentation tree as a deliberate publication boundary. Before
importing source material, review the diff for internal references, credentials,
third-party media rights, and feature/version claims, then copy only approved
pages and assets. Keep the app shell and deployment configuration in this
repository so a docs-only pull request can be reviewed and built independently.

## Static hosting (agent.lanyxiaosheng.com)

Production is the static export in `out/`, uploaded to the Cloudflare Worker `lany-agent-docs`
with Static Assets bound to `agent.lanyxiaosheng.com`. Because `out/` contains extensionless
files for the dynamic routes, the Worker owns the response headers those routes used to emit:

- `/` and `/docs/index` → 308 `/docs`
- `/docs/raw/*` → `text/markdown; charset=utf-8`, `X-Robots-Tag: noindex, follow`, 1h cache
- `/docs/og/*` → `image/png`, 30d cache
- `/docs/**/*.{png,jpg,jpeg,webp,avif,svg,ico}` → 30d cache
- `/docs/api/search` → `application/json; charset=utf-8`, 1h cache

`_next/static` assets are referenced from the domain root (the old `/docs-static` `assetPrefix`
was removed for static export). Do not add `basePath: '/docs'` to this app: its route tree and
Fumadocs `baseUrl` already include `/docs`, so doing so would publish `/docs/docs/...` URLs.
If a future deployment needs `basePath`, first move the route tree to an unprefixed
`src/app/[[...slug]]` shape and update every generated/link URL together.

`.github/workflows/docs.yml` runs credential-free checks for every non-draft pull request. Its
production job still targets Vercel from the earlier docs-zone architecture (triggered by stable
releases) and does not deploy the Cloudflare Worker; until it is migrated, production docs updates
use the manual static export + Worker deploy flow.

## Versioning

`versioning.config.ts` keeps the current unversioned `/docs` URLs stable while
reserving `content/versions/<id>` for future snapshots. Versioned routes are not
live yet; when they are needed, add the corresponding loader/routes and a
version entry. The release workflow can then deploy them without a trigger
change.

## Isolation from the desktop app

- Own `package.json` + `pnpm-lock.yaml` under `docs/site/`
- Not listed in the root `pnpm-workspace.yaml`; its own `pnpm-workspace.yaml` makes it a separate workspace root and holds its pnpm settings, which pnpm 12 ignores under `--ignore-workspace`
- Engineering notes remain in repo-root `docs/` — do not confuse with this package
