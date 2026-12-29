---
name: add-phrases
description: Curate, chunk, validate, and rebuild new travel or business Japanese phrases for Wakachi datasets.
---

# Add Phrases to Wakachi

Follow `.agents/rules/data.md` whenever adding or modifying phrases in `data/phrases/*.json`.

1. **Inspect Existing Categories and IDs**
   Read `data/categories.json` and the target `data/phrases/<category>.json` file to avoid duplicate IDs or overlapping meanings.
2. **Draft Structured Entries**
   For each phrase, include all required fields from `data/schema.json`:
   - `id` (unique semantic slug with category prefix)
   - `situation` (concise Korean sub-situation label)
   - `ko` (natural Korean meaning)
   - `chunks[]` (wakachigaki meaning units with `jp`, `kana`, `koPron`, and short `gloss`; attach particles to preceding words)
   - `tip` (practical travel or business etiquette tip)
   - `keywords` (unique Korean/Japanese synonyms for Search Mode)
   - `politeness` (`formal` / `polite` / `casual`)
   - `essential` (boolean)
   - `showToStaff` (boolean)
   - `tripTypes` (`["casual"]`, `["business"]`, or `["casual", "business"]`)
   - `addedAt` (`YYYY-MM-DD`)
3. **Update Dataset File**
   Append validated entries to the appropriate `data/phrases/<category>.json`.
4. **Validate and Rebuild**
   // turbo
   Run `npm run validate:data && npm run build:data && npm run test:unit` and verify zero errors.
