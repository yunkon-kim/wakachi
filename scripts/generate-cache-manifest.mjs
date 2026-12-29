import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const outDir = path.join(rootDir, 'out');
const datasetPath = path.join(outDir, 'data', 'dataset.json');
const staticDir = path.join(outDir, '_next', 'static');
const ALLOWED_EXTENSIONS = new Set(['.js', '.css', '.woff2', '.woff']);

if (!fs.existsSync(outDir)) {
  console.error('Error: out/ directory does not exist. Run next build first.');
  process.exit(1);
}

// Required so GitHub Pages serves _next/ static directories without Jekyll filtering.
fs.writeFileSync(path.join(outDir, '.nojekyll'), '', 'utf8');

const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

function collectStaticAssets(dir, list = []) {
  if (!fs.existsSync(dir)) return list;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectStaticAssets(fullPath, list);
    } else if (ALLOWED_EXTENSIONS.has(path.extname(entry.name))) {
      const rel = path.relative(outDir, fullPath).split(path.sep).join('/');
      list.push(`./${rel}`);
    }
  }
  return list;
}

const staticAssets = collectStaticAssets(staticDir).sort();
const assets = [
  './',
  './favicon.svg',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './manifest.webmanifest',
  './data/dataset.json',
  ...staticAssets,
];

const version = crypto
  .createHash('sha256')
  .update(JSON.stringify({ dataVersion: dataset.version, assets }))
  .digest('hex')
  .slice(0, 12);

const cacheManifest = {
  version,
  dataVersion: dataset.version,
  phraseCount: dataset.phraseCount,
  categoryCount: dataset.categoryCount,
  assets,
};

fs.writeFileSync(
  path.join(outDir, 'cache-manifest.json'),
  JSON.stringify(cacheManifest, null, 2) + '\n',
  'utf8'
);

console.log(
  `Generated out/cache-manifest.json v${version} (${assets.length} assets) and out/.nojekyll.`
);
