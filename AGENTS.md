# AstraPress

AstraPress is an Astro-based digital magazine and newsroom, with a 3D
scrollytelling homepage, curated and crawled news, and a handbook. It builds
primarily as a static site for Netlify, with React and Svelte interactive
islands and deferred server-rendered components.

## Repository structure

When the repository structure changes, keep the relevant structures in both
this file and `docs/AGENTS.md` in sync.

```text
.
├── src/
│   ├── pages/           # Astro routes (incl. paginated categories), RSS, và /globe-lab
│   ├── components/      # Astro, React, Svelte, 3D (CinematicGlobe), and server components
│   ├── layouts/         # Shared page layouts
│   ├── styles/          # Global styles & cinematic-globe.css
│   ├── lib/             # Shared utilities (news, storyLocation, globeStories, fallbacks, state)
│   ├── data/            # Crawled news, article-metadata.json, and editorial Markdown/MDX
│   └── content.config.ts # Content collections and schemas
├── public/              # Static assets, cover images, globe-lab/ Earth textures & credit
├── scripts/             # News crawler, editorial metadata normalization, and search indexing
├── docs/                # GLOBE_LAB.md, superpowers/{specs,plans}/ và site handbook
├── tests/               # Vitest tests, primarily for crawler utilities
├── .github/workflows/   # CI and scheduled news crawling
├── Dockerfile           # Node.js container build and runtime
├── astro.config.mjs     # Astro build configuration
├── netlify.toml         # Deployment configuration
└── vitest.config.mjs    # Test configuration
```

## Docs

Always sync the requirements, code changes and documentation.
Written in Vietnamese.

## Common commands

Use pnpm: `pnpm dev`, `pnpm test`, `pnpm check`, `pnpm build`.
The build also generates the Pagefind search index.
Run `pnpm crawl` to refresh news data.

## Rules

- Use Conventional Commits
