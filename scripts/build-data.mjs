import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const dataDir = path.join(rootDir, 'data');
const categoriesPath = path.join(dataDir, 'categories.json');
const phrasesDir = path.join(dataDir, 'phrases');

const categories = JSON.parse(fs.readFileSync(categoriesPath, 'utf8')).sort(
  (a, b) => a.order - b.order
);

const phrases = [];
for (const category of categories) {
  const filePath = path.join(phrasesDir, `${category.id}.json`);
  const doc = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  for (const phrase of doc.phrases) {
    phrases.push({
      ...phrase,
      category: category.id,
    });
  }
}

const canonicalPayload = JSON.stringify({ categories, phrases });
const version = crypto.createHash('sha256').update(canonicalPayload).digest('hex').slice(0, 12);

const dataset = {
  version,
  categoryCount: categories.length,
  phraseCount: phrases.length,
  categories,
  phrases,
};

const cacheManifest = {
  version,
  dataVersion: version,
  phraseCount: phrases.length,
  categoryCount: categories.length,
  assets: [
    './',
    './favicon.svg',
    './apple-touch-icon.png',
    './icon-192.png',
    './icon-512.png',
    './manifest.webmanifest',
    './data/dataset.json',
  ],
};

const generatedDir = path.join(rootDir, 'src', 'data', 'generated');
const publicDataDir = path.join(rootDir, 'public', 'data');
const publicDir = path.join(rootDir, 'public');

fs.mkdirSync(generatedDir, { recursive: true });
fs.mkdirSync(publicDataDir, { recursive: true });

fs.writeFileSync(
  path.join(generatedDir, 'dataset.json'),
  JSON.stringify(dataset, null, 2) + '\n',
  'utf8'
);
fs.writeFileSync(
  path.join(publicDataDir, 'dataset.json'),
  JSON.stringify(dataset) + '\n',
  'utf8'
);
fs.writeFileSync(
  path.join(publicDir, 'cache-manifest.json'),
  JSON.stringify(cacheManifest, null, 2) + '\n',
  'utf8'
);

console.log(
  `Built dataset v${version} (${dataset.categoryCount} categories, ${dataset.phraseCount} phrases).`
);
