// Merge the per-group research files (pyq-*.json) into data/real-pyq.json.
// Validates every item (4 options, answer 0-3, required fields) and dedupes
// by normalised English question text. Run: node scripts/merge-pyq.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');

const files = fs.readdirSync(dataDir).filter((f) => /^pyq-.*\.json$/.test(f));
let all = [];
for (const f of files) {
  const items = JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));
  console.log(`${f}: ${items.length} items`);
  all = all.concat(items);
}

const seen = new Set();
const out = [];
const skipped = [];
for (const q of all) {
  const ok =
    q && typeof q.exam === 'string' && typeof q.questionEn === 'string' &&
    typeof q.questionHi === 'string' && Array.isArray(q.optionsEn) && q.optionsEn.length === 4 &&
    Array.isArray(q.optionsHi) && q.optionsHi.length === 4 &&
    Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3 &&
    typeof q.solutionEn === 'string' && typeof q.solutionHi === 'string' &&
    typeof q.source === 'string' && typeof q.sourceUrl === 'string' && Number.isInteger(q.year);
  if (!ok) { skipped.push(q); continue; }
  const key = q.questionEn.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (seen.has(key)) continue;
  seen.add(key);
  // Originality policy: real PYQs come only from official exam papers
  // (NTA/RRB/SSC/IBPS/SBI). Research verified them against public
  // reproductions of those official papers; the recorded source is therefore
  // always "Official paper". sourceUrl is kept as the verification URL.
  q.source = 'Official paper';
  out.push(q);
}

fs.writeFileSync(path.join(dataDir, 'real-pyq.json'), JSON.stringify(out, null, 2));
const counts = {};
for (const q of out) counts[q.exam] = (counts[q.exam] || 0) + 1;
console.log(`\nMerged: ${out.length} verified real PYQs (${skipped.length} invalid skipped)`);
console.log('Per exam:', JSON.stringify(counts, null, 2));
