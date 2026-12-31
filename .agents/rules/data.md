---
trigger: glob
globs: "data/**"
description: Guidelines for curating and validating Wakachi Japanese phrase datasets under data/ (CC BY-NC-ND 4.0).
---

# Wakachi Phrase Data Guidelines

Content inside `data/` is licensed separately under **CC BY-NC-ND 4.0**. Follow these rules for every edit.

## Wakachigaki Chunking Rules (Bunsetsu / 文節)

1. **Bunsetsu Unit (1 independent word + attached particles/auxiliaries)**: Keep particles (`は`, `を`, `に`, `で`, `の`, `が`, `へ`, `と`, `から`, `まで`, `だけ`) AND copulas/verbal suffixes (`です`, `ですか`, `でした`, `ます`, `ません`, `ました`, `たいです`) attached to the word they modify (e.g., `二人です。`, `どこですか？`, `わかりません。`, `大丈夫です。`, `だけです。`). Never split `です` or `ません` into a standalone chunk.
2. **Suru-verbs and Humble `お/ご...する`**: Keep single suru-verbs together (e.g., `失礼しました。`, `お願いします。`, `お願いできますか？`, `チャージしたいです。`, `試着しても`, `お送りします。`, `ご連絡いたします。`, `お会計できますか？`).
3. **Compound Nouns and Set Expressions**: Keep single compounds and set phrases together (e.g., `ポイントカードを`, `コインロッカーは`, `免税カウンターは`, `手荷物受取所は`, `もう一度`, `もうひとつ`, `ごちそうさまでした。`).
4. **Auxiliary Verbs (`補助動詞`)**: Split naturally at auxiliary verb boundaries (e.g., `待って | ください。`, `話して | いただけますか？`, `撮って | もらえますか？`, `されて | いますか？`, `ありがとう | ございます。`).
5. **Speaking Breath Pauses (`pauseAfter`)**: Set `pauseAfter: true` on a non-final chunk only where a native speaker naturally takes a brief breath pause (e.g., after a topic `は`, introductory clause like `恐れ入りますが、`, `本日は`, `確認のうえ、`, or multi-clause boundary). Never set `pauseAfter: true` on the last chunk.
6. **Pure Kana Reading and Concatenation Integrity**: `chunk.kana` must contain zero kanji characters (enforced by `scripts/validate-data.mjs`). Joining every `chunk.jp` with `""` must produce standard unspaced Japanese with proper punctuation (`。`, `？`).

## Field Quality Standards

- `id`: Globally unique semantic slug matching `^[a-z0-9]+(-[a-z0-9]+)*$`, prefixed by category (e.g., `biz-`, `rest-`, `trans-`, `shop-`, `hotel-`, `airport-`, `emerg-`).
- `kana`: Full hiragana/katakana reading for the chunk. `<ruby>` furigana is displayed automatically only when kanji is present.
- `koPron`: Natural, beginner-friendly Korean pronunciation guide matching native spoken Japanese. Mark Japanese long vowels (`ー`, o-column+`う`/`お`, u-column+`う`, i-column+`い`, single-morpheme e-column+`い`) with ASCII hyphen `-` (e.g., `아리가토-`, `카-도데`, `토-쿄-에키니`, `요테-`, `멘제-`). Use fortis consonants after sokuon `っ` before `k/t/p` (`맛떼`, `춋또`, `윳꾸리`, `잇빠이`, `롯뺘쿠`, `잇뿐`), `~데스까`/`~마스까` for question endings, and `ㅁ` batchim for `ん` before `p/b/m` (`삼바이`, `캄파이`, `남메-사마`). Do not insert `-` across morpheme boundaries or break Hangul syllables.
- `speechText` (optional on `chunk` / `swap`): Kana-friendly text passed strictly to TTS when a kanji phrase might be misread (e.g., `払います。` -> `はらいます。` to avoid `ばらい` rendaku).
- `gloss`: Concise Korean meaning of that chunk so learners understand why it splits there.
- `tip`: Practical, concise travel or business etiquette tip in Korean. Inline Japanese expressions inside `tip` must follow the same Wakachi conventions: Bunsetsu wakachigaki spaces, `' [쉼] '` strictly for speaking breath pauses (rendered as an inline amber pause badge), and Korean pronunciation in parentheses with ASCII `-` for long vowels.
- `keywords`: Unique Korean/Japanese synonyms for Search Mode (include common business/casual terms).
- `tripTypes`: Non-empty unique array of `casual` and/or `business`.
- `politeness`: Use `formal` for business Keigo, `polite` for standard `です/ます`, `casual` for informal speech.
- `addedAt`: Date in `YYYY-MM-DD` format.
- `role` (optional): Use `listen` for phrases local staff/partners ask you, or omit/`speak` for phrases you say.
- `swapBaseLabel` and `swaps` (optional on `chunk`): Allow at most 1 swappable chunk per phrase. Each swap must include unique `label`, `jp`, pure-kana `kana` (zero kanji), `koPron`, and full natural Korean translation `ko` so particle agreement stays accurate.
- `replies` (optional on `listen` phrases): One-tap reply choices with unique `label`, `ko`, and pure-kana `chunks[]` (no nested swaps inside reply chunks).
- Punctuation: Never use middle dot (`U+00B7`) or em-dash (`U+2014`) in any field (enforced by `scripts/validate-data.mjs`). Use `/`, `,`, `:`, `-`, or natural conjunctions instead.

## Verification

Always validate and rebuild generated datasets after modifying `data/`:

```bash
npm run validate:data && npm run build:data
```
