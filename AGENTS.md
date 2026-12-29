# Wakachi Project Guidelines (SSOT)

Wakachi (와카치) is a lightweight static web app that helps travelers and business travelers read and speak Japanese using natural meaning-unit spacing (分かち書き, wakachigaki).

## Tech Stack and Architecture

- **Framework**: Next.js 16 (Static Export, `output: 'export'`), React 19, TypeScript 5.7.
- **Styling and UI**: Tailwind CSS v4, shadcn/ui conventions (`src/components/ui/`), Lucide React.
- **Lint and Test**: `oxlint` + `@shadcn/lint` (`.oxlintrc.json`), Vitest (`vitest.config.mts`).
- **Offline (Opt-in PWA)**: Custom Service Worker (`public/sw.js`), `scripts/generate-cache-manifest.mjs`, `src/lib/offline.ts`.
- **Hosting and CI**: GitHub Pages (`out/` static export with `.nojekyll`) via `.github/workflows/deploy.yml`.
- **Dual License Boundary**:
  - Source code (`src/`, `scripts/`, config): MIT License (`LICENSE`).
  - Curated content and datasets (`data/`, phrase lists, chunking rules, tips): CC BY-NC-ND 4.0 (`data/LICENSE`).

## Build, Data, Lint and Test Commands

- `npm run validate:data`: Validate `data/categories.json` and `data/phrases/*.json` against `data/schema.json`.
- `npm run build:data`: Merge datasets into `src/data/generated/dataset.json` and `public/data/dataset.json`.
- `npm run lint`: Run `oxlint` and `@shadcn/lint` design-system checks.
- `npm run typecheck`: Run `tsc --noEmit`.
- `npm run test:unit`: Run Vitest unit tests.
- `npm run build`: Validate data, build dataset, run `next build`, and generate `out/cache-manifest.json` + `out/.nojekyll`.
- `npm run dev`: Validate/build data and start local Next.js dev server.

## Core Engineering Principles

1. **Simple > Complex / Design for Today**: Avoid speculative abstractions, heavy runtime dependencies, or real-time AI features. Keep the app focused on verified, readable phrase curation.
2. **Fail Fast on Data (`data/`)**: Never silently swallow invalid schema fields. Always run `npm run validate:data && npm run build:data` after editing `data/`.
3. **React 19 Compliance**: Synchronize browser storage and external events (`localStorage`, `online`/`offline`, theme) with `useSyncExternalStore`, never synchronous `setState` inside `useEffect`.
4. **Static Export Safety**: Keep all local asset references relative (`./favicon.svg`, `./sw.js`, `./cache-manifest.json`, `./data/dataset.json`) so GitHub Pages subpath (`/wakachi/`) works identically everywhere.
5. **Keyboard Punctuation Only**: Never use middle dot (`U+00B7`) or em-dash (`U+2014`) in UI text, `data/`, comments, or Markdown. Use standard keyboard punctuation (`/`, `,`, `:`, `-`) or natural conjunctions (`and`, `및`, `와`, `과`) instead.

## UI Guidelines (Minimalist IDE Monochrome)

See `.agents/rules/ui.md` for full rules.
- **Palette**: Monochrome IDE Dark and White (`neutral-*`, `white`, `black`) with subtle semantic accents only (`brand` token in `src/app/globals.css`, Light `#d46822` / Dark `#fb923c`, for logo, active tabs, primary CTAs, and focus rings; `emerald` for online/saved; `amber` for update/essential/tip; `red` for errors/destructive actions).
- **Theme Support**: Support both Light (`#fafafa` / `#ffffff`) and Dark (`#0a0a0a` / `#171717`) via `.dark` class (`@custom-variant dark`).
- **Lint Gate**: Always run `npm run lint` after UI edits and resolve all `oxlint` and `@shadcn/lint` errors.

## Workflows and Skills

- **Phrase Curation**: Read `.agents/rules/data.md` and use `.agents/skills/add-phrases/SKILL.md` when adding or editing phrases.
- **Non-Trivial Design Changes**: Use `.agents/skills/design-review/SKILL.md` before changing `data/schema.json`, offline caching behavior, search ranking, or core architecture.
- **Commit Messages**: Use `.agents/skills/git-commit/SKILL.md` to generate conventional commit messages from staged changes.

## AI Context Sync

- `.agents/` is the source of truth for rules and skills.
- Mirror rule edits from `.agents/rules/` to `.claude/rules/` (using `paths:` frontmatter).
- Mirror skill edits from `.agents/skills/` to `.claude/skills/` (stripping `// turbo` markers).

## Git and PR Rules

- Do not run `git push` or create pull requests unless explicitly asked by the user.
- Keep commit titles conventional and concise (`<= 50` characters).
- When committing with bullets, keep all body bullets in a single multi-line `-m` (or `-F -`) separated by single newlines; never pass one `-m` per bullet, which adds blank lines between bullets.
- When creating a feature branch from a remote branch (e.g., `origin/main`), use `--no-track` so the branch never tracks `main`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
