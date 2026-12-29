---
trigger: glob
globs: "src/**"
description: Guidelines for Wakachi UI components, minimalist IDE Dark/White monochrome palette, React 19, and oxlint verification.
---

# Wakachi UI Guidelines

## Minimalist IDE Monochrome Palette

Wakachi uses a calm, high-contrast IDE-inspired monochrome theme in both Light and Dark modes.

- **Light Mode (Default)**:
  - Page surface: `bg-neutral-50` (`#fafafa`)
  - Card / modal surface: `bg-white` (`#ffffff`)
  - Primary text: `text-neutral-950`
  - Secondary / muted text: `text-neutral-600`, `text-neutral-500`
  - Borders: `border-neutral-200` (hairline borders over heavy shadows)
- **Dark Mode (`.dark` class)**:
  - Page surface: `dark:bg-neutral-950` (`#0a0a0a`)
  - Card / modal surface: `dark:bg-neutral-900` (`#171717`)
  - Primary text: `dark:text-neutral-50`
  - Secondary / muted text: `dark:text-neutral-400`
  - Borders: `dark:border-neutral-800`
- **Allowed Semantic Accents Only**:
  - `brand` (Warm Persimmon / Orange semantic accent defined in `src/app/globals.css`: Light `#d46822` / Dark `#fb923c`): Brand logo icon, active navigation tabs, primary CTA buttons (`Button` default variant), input focus ring, and text selection. Always use semantic `brand*` tokens rather than raw `orange-*` classes.
  - `emerald-*`: Online status, saved offline state, copy success, casual-only badge.
  - `amber-*`: Update available, essential badge, tip icon accent.
  - `red-*`: Errors, destructive actions (delete offline cache).
- **Forbidden Decorative Colors**:
  - Enforced by `.oxlintrc.json`: do not use `indigo`, `blue`, `sky`, `cyan`, `teal`, `violet`, `purple`, `fuchsia`, `pink`, `rose`, `lime`, `yellow`, or `orange`.

## Typography and Readability

- Use standard Tailwind CSS v4 text sizes only (`text-xs`, `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-2xl`, `text-3xl`, `text-5xl`). Never use arbitrary font sizes (`text-[10px]`, `text-[11px]`).
- Keep `<ruby>` furigana readable with balanced line height (`leading-relaxed` / `leading-snug`).
- Keep chunk pills flat and scannable with crisp 1px borders (`border-neutral-200 dark:border-neutral-800`).
- Never use middle dot (`U+00B7`) or em-dash (`U+2014`) in UI strings or comments. Use standard keyboard punctuation (`/`, `,`, `:`, `-`) or natural conjunctions instead.

## React 19 and Static Export Rules

- Avoid synchronous `setState` inside `useEffect` (`react(set-state-in-effect)`). Use `useSyncExternalStore` for `localStorage`, theme, and `navigator.onLine`.
- Do not use Next.js server-only APIs, API routes, or middleware (`output: 'export'`).
- Always use relative URLs (`./`) for static assets in `public/`.

## Verification

After editing any file under `src/`, run:

```bash
npm run lint && npm run typecheck && npm run test:unit
```
