import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
const schemaPath = path.join(dataDir, 'schema.json');
const categoriesPath = path.join(dataDir, 'categories.json');
const phrasesDir = path.join(dataDir, 'phrases');

const errors = [];
const FORBIDDEN_PUNCTUATION = [
  { char: '\u00b7', name: 'middle dot (U+00B7)' },
  { char: '\u2014', name: 'em-dash (U+2014)' },
];
const KANJI_PATTERN = /[\u4e00-\u9faf\u3400-\u4dbf々]/;

function fail(msg) {
  errors.push(msg);
}

function assertNoForbiddenPunctuation(value, context) {
  if (typeof value === 'string') {
    for (const rule of FORBIDDEN_PUNCTUATION) {
      if (value.includes(rule.char)) {
        fail(`${context}: contains forbidden ${rule.name}.`);
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const [idx, item] of value.entries()) {
      assertNoForbiddenPunctuation(item, `${context}[${idx}]`);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      assertNoForbiddenPunctuation(val, `${context}.${key}`);
    }
  }
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
const categories = JSON.parse(fs.readFileSync(categoriesPath, 'utf8'));
assertNoForbiddenPunctuation(categories, 'data/categories.json');

if (!Array.isArray(categories) || categories.length === 0) {
  fail('data/categories.json must be a non-empty array.');
}

const catIds = new Set();
const catOrders = new Set();
for (const cat of categories) {
  if (!isNonEmptyString(cat.id)) {
    fail('Each category must have a non-empty string id.');
    continue;
  }
  if (catIds.has(cat.id)) fail(`Duplicate category id: ${cat.id}`);
  catIds.add(cat.id);
  if (typeof cat.order !== 'number' || catOrders.has(cat.order)) {
    fail(`Category ${cat.id} must have a unique numeric order.`);
  }
  catOrders.add(cat.order);
  for (const field of ['labelKo', 'labelJp', 'description', 'icon']) {
    if (!isNonEmptyString(cat[field])) {
      fail(`Category ${cat.id} is missing non-empty string field "${field}".`);
    }
  }
}

const enumCats = new Set(schema.properties.category.enum);
for (const id of catIds) {
  if (!enumCats.has(id)) {
    fail(`Category "${id}" in categories.json is missing from schema.json enum.`);
  }
}
for (const id of enumCats) {
  if (!catIds.has(id)) {
    fail(`Category "${id}" in schema.json enum is missing from categories.json.`);
  }
}

const phraseRequired = schema.$defs.phrase.required;
const phraseAllowed = new Set(Object.keys(schema.$defs.phrase.properties));
const chunkRequired = schema.$defs.chunk.required;
const chunkAllowed = new Set(Object.keys(schema.$defs.chunk.properties));
const politenessEnum = new Set(schema.$defs.phrase.properties.politeness.enum);
const tripTypeEnum = new Set(schema.$defs.phrase.properties.tripTypes.items.enum);
const roleEnum = new Set(schema.$defs.phrase.properties.role.enum);
const idPattern = new RegExp(schema.$defs.phrase.properties.id.pattern);
const datePattern = new RegExp(schema.$defs.phrase.properties.addedAt.pattern);

const files = fs
  .readdirSync(phrasesDir)
  .filter((name) => name.endsWith('.json'))
  .sort();

if (files.length === 0) {
  fail('No JSON files found in data/phrases/.');
}

const seenPhraseIds = new Set();
let totalPhrases = 0;

for (const file of files) {
  const stem = path.basename(file, '.json');
  const fullPath = path.join(phrasesDir, file);
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (err) {
    fail(`${file}: invalid JSON (${err.message})`);
    continue;
  }

  assertNoForbiddenPunctuation(doc, file);

  for (const key of Object.keys(doc)) {
    if (!['$schema', 'category', 'phrases'].includes(key)) {
      fail(`${file}: unexpected root key "${key}".`);
    }
  }

  if (doc.category !== stem) {
    fail(`${file}: category "${doc.category}" does not match filename stem "${stem}".`);
  }
  if (!catIds.has(doc.category)) {
    fail(`${file}: unknown category "${doc.category}".`);
  }

  if (!Array.isArray(doc.phrases) || doc.phrases.length === 0) {
    fail(`${file}: "phrases" must be a non-empty array.`);
    continue;
  }

  for (const p of doc.phrases) {
    const label = `${file} (${p?.id ?? 'unknown'})`;
    for (const req of phraseRequired) {
      if (!(req in p)) fail(`${label}: missing required field "${req}".`);
    }
    for (const key of Object.keys(p)) {
      if (!phraseAllowed.has(key)) fail(`${label}: unexpected field "${key}".`);
    }
    if (!isNonEmptyString(p.id) || !idPattern.test(p.id)) {
      fail(`${label}: invalid id format "${p.id}".`);
    } else if (seenPhraseIds.has(p.id)) {
      fail(`${label}: duplicate phrase id "${p.id}".`);
    } else {
      seenPhraseIds.add(p.id);
    }

    if (!isNonEmptyString(p.situation)) fail(`${label}: "situation" must be non-empty.`);
    if (!isNonEmptyString(p.ko)) fail(`${label}: "ko" must be non-empty.`);
    if (!isNonEmptyString(p.tip)) fail(`${label}: "tip" must be non-empty.`);
    if (!politenessEnum.has(p.politeness)) {
      fail(`${label}: invalid politeness "${p.politeness}".`);
    }
    if ('role' in p && !roleEnum.has(p.role)) {
      fail(`${label}: invalid role "${p.role}".`);
    }
    if (typeof p.essential !== 'boolean') {
      fail(`${label}: "essential" must be a boolean.`);
    }
    if (typeof p.showToStaff !== 'boolean') {
      fail(`${label}: "showToStaff" must be a boolean.`);
    }
    if (!Array.isArray(p.tripTypes) || p.tripTypes.length === 0) {
      fail(`${label}: "tripTypes" must be a non-empty array.`);
    } else {
      const seenTripTypes = new Set();
      for (const tt of p.tripTypes) {
        if (!tripTypeEnum.has(tt)) {
          fail(`${label}: invalid tripType "${tt}".`);
        } else if (seenTripTypes.has(tt)) {
          fail(`${label}: duplicate tripType "${tt}".`);
        }
        seenTripTypes.add(tt);
      }
    }
    if (!isNonEmptyString(p.addedAt) || !datePattern.test(p.addedAt)) {
      fail(`${label}: "addedAt" must match YYYY-MM-DD.`);
    }

    if (!Array.isArray(p.keywords) || p.keywords.length === 0) {
      fail(`${label}: "keywords" must be a non-empty array.`);
    } else {
      const seenKw = new Set();
      for (const kw of p.keywords) {
        if (!isNonEmptyString(kw)) {
          fail(`${label}: keyword must be a non-empty string.`);
        } else if (seenKw.has(kw)) {
          fail(`${label}: duplicate keyword "${kw}".`);
        }
        seenKw.add(kw);
      }
    }

    if (!Array.isArray(p.chunks) || p.chunks.length === 0) {
      fail(`${label}: "chunks" must be a non-empty array.`);
    } else {
      for (const [idx, ch] of p.chunks.entries()) {
        for (const req of chunkRequired) {
          if (!(req in ch)) fail(`${label} chunk[${idx}]: missing required field "${req}".`);
        }
        for (const key of Object.keys(ch)) {
          if (!chunkAllowed.has(key)) fail(`${label} chunk[${idx}]: unexpected field "${key}".`);
        }
        if (!isNonEmptyString(ch.jp)) fail(`${label} chunk[${idx}]: "jp" must be non-empty.`);
        if (!isNonEmptyString(ch.kana)) {
          fail(`${label} chunk[${idx}]: "kana" must be non-empty.`);
        } else if (KANJI_PATTERN.test(ch.kana)) {
          fail(`${label} chunk[${idx}]: "kana" must not contain kanji ("${ch.kana}").`);
        }
        if (!isNonEmptyString(ch.koPron)) {
          fail(`${label} chunk[${idx}]: "koPron" must be non-empty.`);
        }
        if ('gloss' in ch && !isNonEmptyString(ch.gloss)) {
          fail(`${label} chunk[${idx}]: "gloss" must be non-empty when provided.`);
        }
        if ('pauseAfter' in ch) {
          if (typeof ch.pauseAfter !== 'boolean') {
            fail(`${label} chunk[${idx}]: "pauseAfter" must be a boolean.`);
          } else if (ch.pauseAfter === true && idx === p.chunks.length - 1) {
            fail(`${label} chunk[${idx}]: "pauseAfter" must not be true on the last chunk.`);
          }
        }
      }
    }

    totalPhrases += 1;
  }
}

if (errors.length > 0) {
  console.error('Data validation failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `OK: validated ${catIds.size} categories and ${totalPhrases} phrases across ${files.length} files.`
);
