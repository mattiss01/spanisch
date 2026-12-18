// Checks the reading stories in lib/stories/: every word in every story must have a
// translation (story glossary or common glossary), unless it is listed as a name.
// Usage: node scripts/check-stories.mjs [--freq]
//   --freq  also print untranslated forms that appear in 2+ stories (common-glossary candidates)
import { createJiti } from 'jiti';

const jiti = createJiti(import.meta.url);
const { STORIES, lookupWord } = await jiti.import('../lib/stories/index.ts');
const { COMMON_GLOSSARY } = await jiti.import('../lib/stories/common-glossary.ts');

const showFreq = process.argv.includes('--freq');
const ids = new Set();
let missingTotal = 0;
const missingIn = new Map(); // lowercase form → set of story ids

for (const story of STORIES) {
  if (ids.has(story.id)) console.log(`DUPLICATE id: ${story.id}`);
  ids.add(story.id);
  const missing = new Set();
  const used = new Set();
  for (const p of story.paragraphs) {
    for (const w of p.es.match(/\p{L}+/gu) ?? []) {
      if (story.names?.includes(w)) continue;
      const key = w.toLowerCase();
      if (story.glossary[key]) used.add(key);
      if (!lookupWord(story, w)) {
        missing.add(key);
        if (!missingIn.has(key)) missingIn.set(key, new Set());
        missingIn.get(key).add(story.id);
      }
    }
  }
  for (const key of Object.keys(story.glossary)) {
    if (!used.has(key)) console.log(`${story.id}: unused glossary entry "${key}"`);
    if (key !== key.toLowerCase()) console.log(`${story.id}: glossary key must be lowercase: "${key}"`);
  }
  if (missing.size) {
    missingTotal += missing.size;
    console.log(`\n${story.id} — ${missing.size} untranslated:\n  ${[...missing].join(', ')}`);
  }
}

for (const key of Object.keys(COMMON_GLOSSARY)) {
  if (key !== key.toLowerCase()) console.log(`common: glossary key must be lowercase: "${key}"`);
}

if (showFreq) {
  const multi = [...missingIn.entries()].filter(([, s]) => s.size >= 2).map(([k]) => k);
  console.log(`\nIn 2+ stories (${multi.length}):\n  ${multi.sort().join(', ')}`);
}

console.log(`\n${STORIES.length} stories, ${missingTotal} untranslated word forms.`);
process.exit(missingTotal ? 1 : 0);
