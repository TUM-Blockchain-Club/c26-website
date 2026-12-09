# CMS Snapshot

The conference CMS (formerly Strapi at `strapi.rbg.tum-blockchain.com`) has
been retired. Its published content is frozen in a read-only Supabase archive
(`wqhsaarqvvbyhsegpybr`), and this repository ships a **committed static
snapshot** of that content so the deployed site makes zero runtime calls to
Strapi or Supabase and serves every image from its own deployment.

## What is committed

- `content/cms/*.json` — JSON snapshots of the published CMS collections:
  - `speakers26.json` — 2026 speakers (ordered by editorial `priority`)
  - `agenda26.json` — 2026 agenda sessions (with linked speakers resolved in `position` order; CMS slides excluded)
  - `side-events26.json` — 2026 side events
  - `sponsors26.json` — 2026 sponsors (with card `background` tone pre-measured via `util/logoTone.ts`)
  - `community-partners26.json` — 2026 community partners (with `logoBackground` tone pre-measured)
  - `speakers25.json`, `agenda25.json`, `workshops25.json` — 2025 archive collections used by `/now` and `/workshops`
- `public/cms/<collection>/<document_id><ext>` — local copies of every
  referenced image. Pure SVG wrappers around embedded JPEGs (speaker portraits
  and the Softstack Dinner side-event visual) are unwrapped and saved as `.jpg`
  so `next/image` can optimize them. Session slide PDFs are intentionally
  skipped.

## How the app reads it

- `components/service/conference26.ts` reads `speakers26.json`, `agenda26.json`,
  `side-events26.json`, and `sponsors26.json`.
- `components/service/cmsContent.ts` reads `speakers25.json`, `workshops25.json`,
  and `community-partners26.json`.
- `components/service/cmsArchive25.ts` reads `agenda25.json`.

There is no runtime revalidation webhook and no `STRAPI_*` environment variable.

## Re-running the snapshot script

The content is frozen and will not change again, so the build never invokes the
snapshot script. If you ever need to regenerate `content/cms/` and `public/cms/`
from the Supabase archive, run manually:

```bash
SUPABASE_URL=https://wqhsaarqvvbyhsegpybr.supabase.co \
SUPABASE_ANON_KEY=<public-anon-key> \
node scripts/snapshot-cms.mjs
```

The script uses only the public `SUPABASE_ANON_KEY` (which has read-only access
to published `cms_*` rows and the public `cms-archive` Storage bucket). It is
idempotent: existing files under `public/cms/` are skipped without re-downloading.
Never commit `SUPABASE_ANON_KEY` or any other secret to the repository.
