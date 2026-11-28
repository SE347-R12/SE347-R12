# AstraPress

AstraPress is an Astro-based digital magazine and newsroom, with a 3D
scrollytelling homepage, curated and crawled news, and a handbook. It builds
primarily as a static site for Netlify, with React and Svelte interactive
islands and deferred server-rendered components.

## Repository structure

- `src/pages/` — Astro routes, including news, articles, categories, docs,
  search, and the RSS endpoint.
- `src/components/` — UI components grouped by Astro, React, Svelte, 3D
  scenes, and server-rendered components.
- `src/layouts/` — shared page layouts.
- `src/styles/` — global styles.
- `src/lib/` — shared application utilities.
- `src/content.config.ts` — content collections and schemas.
- `src/data/` — crawled news, metadata, and editorial Markdown/MDX content.
- `public/` — static assets, including cover images.
- `scripts/` — news crawler and asset-caching utilities.
- `docs/` — project documentation and handbook content used by the site.
- `tests/` — Vitest tests, primarily for crawler utilities.
- `.github/workflows/` — CI and scheduled news crawling.
- `astro.config.mjs`, `netlify.toml`, `vitest.config.mjs` — build, deployment,
  and test configuration.

## Common commands

Use pnpm: `pnpm install`, `pnpm dev`, `pnpm test`, `pnpm check`, and
`pnpm build`. The build also generates the Pagefind search index. Run
`pnpm crawl` to refresh news data.
