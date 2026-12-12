import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const FORBIDDEN_PATTERNS = [
  /CG-[A-Za-z0-9]{12,}/g,
  /x-cg-pro-api-key/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
];

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === '.git' ||
      entry.name === 'data'
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function assertCleanDirectory(dir, label, allowHeaderName = false) {
  const files = walkFiles(dir);
  const violations = [];
  for (const file of files) {
    // Skip markdown docs (they may reference patterns like CG-* as examples),
    // the scanner script, and local .env (not .env.example)
    const base = path.basename(file);
    if (
      file.endsWith('release-gate.mjs') ||
      (label === 'repo-source' && base === '.env' && base !== '.env.example')
    ) {
      continue;
    }
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of FORBIDDEN_PATTERNS) {
      if ((allowHeaderName || file.endsWith('.md')) && pattern.source === 'x-cg-pro-api-key') {
        continue;
      }
      pattern.lastIndex = 0;
      if (pattern.test(content)) {
        violations.push(`${label}: ${path.relative(ROOT, file)} matched ${pattern}`);
      }
    }
  }
  return violations;
}

const distDir = path.join(ROOT, 'apps/web/dist');
if (!fs.existsSync(distDir)) {
  console.error('Missing apps/web/dist — run `npm run build` first.');
  process.exit(1);
}

// 1. Scan built client bundle strictly (must have zero API keys or Pro header)
const distViolations = assertCleanDirectory(distDir, 'client-bundle', false);

// 2. Scan repo source files for accidental live keys / private keys
const srcViolations = assertCleanDirectory(ROOT, 'repo-source', true);

// 3. Verify CoinGecko attribution & non-endorsement disclaimer exist in built JS bundle
const distAssets = walkFiles(distDir).filter((f) => f.endsWith('.js'));
const bundleText = distAssets.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const hasAttribution = bundleText.includes('Data by CoinGecko');
const hasDisclaimer = bundleText.includes('computed by Runway Treasury');

// 4. Verify .env.example has placeholders only
const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
const envHasPlaceholder = envExample.includes('COINGECKO_API_KEY=replace-with-your-key');

const failures = [
  ...distViolations,
  ...srcViolations,
  ...(hasAttribution ? [] : ['client-bundle missing "Data by CoinGecko" attribution']),
  ...(hasDisclaimer ? [] : ['client-bundle missing computed-by-Runway disclaimer']),
  ...(envHasPlaceholder ? [] : ['.env.example missing COINGECKO_API_KEY placeholder']),
];

if (failures.length > 0) {
  console.error('Release gate FAILED:\n' + failures.map((f) => ` - ${f}`).join('\n'));
  process.exit(1);
}

console.log('Release gate PASSED:');
console.log(' - Client bundle (apps/web/dist): clean of secrets and Pro headers');
console.log(' - Repo sources: clean of hardcoded CG-* keys and private keys');
console.log(' - Attribution & UI disclaimer verified in built bundle');
console.log(' - .env.example placeholders verified');
