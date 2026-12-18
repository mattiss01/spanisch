// Links story words to the vocabulary list: which entry a tapped word would add,
// and whether the learner already has it.
import type { CatalogWord } from '../vocab-catalog';
import type { VocabEntry } from '../types';
import { effectiveVocabLevel, VOCAB_KNOWN_LEVEL } from '../srs';

/** Same normalization as normWord in lib/db.ts (the vocab row key). */
export function normVocabWord(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/^(el|la|los|las|un|una|unos|unas|der|die|das|ein|eine|einen|einem|einer)\s+/i, '')
    .replace(/\s*\(.*?\)\s*/g, '')
    .trim();
}

/** Catalog + starter words keyed by normalized Spanish. Loaded lazily (the catalog is large). */
export async function loadCatalogIndex(): Promise<Map<string, CatalogWord>> {
  const [{ VOCAB_CATALOG }, { STARTER_VOCAB }] = await Promise.all([
    import('../vocab-catalog'),
    import('../vocab-starter'),
  ]);
  const index = new Map<string, CatalogWord>();
  // Catalog wins over the starter set, as on the Vocabulary page.
  for (const w of [...VOCAB_CATALOG, ...STARTER_VOCAB]) {
    const key = normVocabWord(w.es);
    if (!index.has(key)) index.set(key, w);
  }
  return index;
}

/** Current SRS level of a vocab row (1–7 learning, 8 known), handling legacy rows. */
export function vocabLevel(v: VocabEntry): number {
  const raw = v.level !== undefined ? v.level : v.status === 'bekannt' ? VOCAB_KNOWN_LEVEL : 1;
  return effectiveVocabLevel(raw, v.nextReview);
}

export function levelLabel(level: number): string {
  return level >= VOCAB_KNOWN_LEVEL ? 'Known' : `Phase ${level}`;
}
