---
name: design-review
description: Pre-implementation design review for Wakachi schema, offline PWA, search, and UI architecture changes.
---

# Design Review for Wakachi

Use this skill before non-trivial structural changes (editing `data/schema.json`, changing `public/sw.js` or offline caching, altering search ranking, or adding major learning features). Skip it for small bug fixes, typos, or routine phrase additions.

## Step 1: Clarify Critical Ambiguities (Only When Needed)

If core requirements or backward compatibility are unclear:
1. Summarize the inferred goal in 2 to 3 lines.
2. Ask at most 3 decisive questions, each with a concrete default option.

## Step 2: Red-Team Review

Audit the proposal against Wakachi standards (at most 5 real issues, ordered High / Medium / Low):
1. **Simplicity (`Simple > Complex`, `Design for Today`)**: Flag premature abstractions or unnecessary dependencies.
2. **Static Export Compatibility**: Confirm zero reliance on Node servers, API routes, or non-relative asset paths.
3. **Opt-in Offline Integrity**: Confirm caching remains user-controlled and `cache-manifest.json` stays network-only.
4. **Data Schema Stability**: Check impact on `data/schema.json`, `scripts/validate-data.mjs`, and existing phrase files.
5. **Minimalist IDE UX**: Check Light/Dark monochrome compliance and one-handed mobile usability.

| Severity | Finding | Violated Principle | Failure Scenario | Recommended Fix | Verification |
| :------: | ------- | ------------------ | ---------------- | --------------- | ------------ |

## Step 3: Option Trade-Off Matrix (When Alternatives Exist)

Compare viable approaches and state a single recommendation with its reversal condition and verification commands (`npm run validate:data`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`).
