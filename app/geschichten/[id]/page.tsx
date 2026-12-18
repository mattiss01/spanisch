'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useProfile } from '@/lib/use-profile';
import { useReadStories } from '@/lib/use-read-stories';
import { loadVocabStrict, upsertVocabWord } from '@/lib/storage';
import type { VocabEntry } from '@/lib/types';
import type { CatalogWord } from '@/lib/vocab-catalog';
import {
  STORIES,
  STORY_LEVELS,
  getStory,
  lookupWord,
  splitSentences,
  storyMinutes,
  storyWordCount,
  tokenize,
  type Gloss,
} from '@/lib/stories';
import { levelLabel, loadCatalogIndex, normVocabWord, vocabLevel } from '@/lib/stories/vocab-link';

interface Selected {
  key: string; // paragraph/sentence/token position, to highlight the tapped word
  word: string;
  gloss: Gloss;
  sentence: string;
}

export default function StoryPage() {
  const { id } = useParams<{ id: string }>();
  const story = getStory(id);
  const { profile, ready } = useProfile();
  const router = useRouter();
  const { read, setStoryRead } = useReadStories(profile?.id);

  const [showGerman, setShowGerman] = useState(false);
  const [selected, setSelected] = useState<Selected | null>(null);
  // The learner's vocab keyed by normalized Spanish; null until loaded.
  const [vocab, setVocab] = useState<Map<string, VocabEntry> | null>(null);
  const [vocabError, setVocabError] = useState(false);
  const [catalog, setCatalog] = useState<Map<string, CatalogWord> | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [justAdded, setJustAdded] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!profile) router.push('/profile');
    else if (profile.direction !== 'de_to_es') router.push('/vokabeln');
  }, [ready, profile, router]);

  // Strict load: if it fails we must not offer "Add" — adding a word the learner already
  // has would reset its progress to phase 1.
  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    loadVocabStrict()
      .then(list => {
        if (!cancelled) setVocab(new Map(list.map(v => [normVocabWord(v.word), v])));
      })
      .catch(() => {
        if (!cancelled) setVocabError(true);
      });
    loadCatalogIndex().then(idx => {
      if (!cancelled) setCatalog(idx);
    });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  // Close the popup on Escape.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  // Paragraph → sentences → tokens, so each tapped word knows its sentence (used as the example).
  const parsed = useMemo(() => {
    let chapter = 0;
    return (
      story?.paragraphs.map(p => ({
        de: p.de,
        // Long stories: chapter number + title above the paragraph that opens a chapter.
        heading: p.heading ? { n: ++chapter, es: p.heading, de: p.headingDe } : undefined,
        sentences: splitSentences(p.es).map(s => ({ text: s, chunks: s.split(/(\s+)/).filter(Boolean) })),
      })) ?? []
    );
  }, [story]);
  const chapters = parsed.flatMap(p => (p.heading ? [p.heading] : []));

  if (!ready || !profile || profile.direction !== 'de_to_es') {
    return (
      <main className="md:ml-56 min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400 text-sm">Loading…</p>
      </main>
    );
  }

  if (!story) {
    return (
      <main className="md:ml-56 min-h-screen bg-gray-50 pb-24 md:pb-8">
        <div className="max-w-xl mx-auto p-5 space-y-3">
          <p className="text-gray-500">Story not found.</p>
          <Link href="/geschichten" className="text-red-700 text-sm font-medium">
            ← All stories
          </Link>
        </div>
      </main>
    );
  }

  const isRead = read.has(story.id);
  const level = STORY_LEVELS.find(l => l.id === story.level);
  const idx = STORIES.findIndex(s => s.id === story.id);
  const next = STORIES[idx + 1];

  // What "Add" would save for the selected word: the catalog entry when there is one
  // (same Spanish + German as the regular vocab cards), else the story's base form.
  const sel = selected
    ? (() => {
        const [lemma, de] = selected.gloss;
        const hit = catalog?.get(normVocabWord(lemma));
        const es = hit?.es ?? lemma;
        const translation = hit?.de ?? de;
        const existing = vocab?.get(normVocabWord(es));
        return { lemma, de, es, translation, existing };
      })()
    : null;

  async function addSelected() {
    if (!selected || !sel || !vocab || sel.existing) return;
    setAdding(true);
    setAddError('');
    const now = new Date().toISOString();
    const entry: VocabEntry = {
      id: crypto.randomUUID(),
      word: sel.es,
      translation: sel.translation,
      example: selected.sentence.replace(/^—\s*/, ''),
      level: 1,
      nextReview: now,
      addedAt: now,
      reviewCount: 0,
    };
    try {
      await upsertVocabWord(entry);
      setVocab(prev => new Map(prev).set(normVocabWord(entry.word), entry));
      setJustAdded(normVocabWord(entry.word));
    } catch {
      setAddError("Couldn't save the word. Please try again.");
    } finally {
      setAdding(false);
    }
  }

  function selectWord(s: Selected) {
    setSelected(prev => (prev?.key === s.key ? null : s));
    setAddError('');
    setJustAdded(null);
  }

  return (
    <main className={`md:ml-56 min-h-screen bg-gray-50 md:pb-8 ${selected ? 'pb-80' : 'pb-24'}`}>
      <div className="max-w-xl mx-auto p-5 space-y-5">
        <Link href="/geschichten" className="inline-block text-sm text-gray-400 hover:text-gray-600">
          ← All stories
        </Link>

        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold bg-red-50 text-red-700 rounded-full px-2.5 py-0.5">
              {level?.label}
            </span>
            {story.long && (
              <span className="font-semibold bg-amber-50 text-amber-700 rounded-full px-2.5 py-0.5">
                Long read
              </span>
            )}
            <span className="text-gray-400">
              {story.topic} · {storyWordCount(story)} words · ~{storyMinutes(story)} min
            </span>
            {isRead && (
              <span className="font-semibold bg-green-50 text-green-700 rounded-full px-2.5 py-0.5">
                ✓ Read
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">{story.title}</h1>
          <p className="text-gray-400 text-sm">{story.titleDe}</p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-gray-400">Tap a word to translate it.</p>
          <button
            type="button"
            onClick={() => setShowGerman(v => !v)}
            className={`shrink-0 text-xs font-medium rounded-full px-3 py-1.5 border transition-colors ${
              showGerman
                ? 'bg-gray-900 text-white border-gray-900'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
            }`}
          >
            {showGerman ? 'Hide German' : 'Show German'}
          </button>
        </div>

        {chapters.length > 0 && (
          <details className="bg-white rounded-2xl border border-gray-100 px-4 py-3 group">
            <summary className="cursor-pointer text-sm font-semibold text-gray-700 list-none flex items-center gap-2">
              <span className="text-gray-400 text-xs transition-transform group-open:rotate-90">▶</span>
              Chapters ({chapters.length})
            </summary>
            <ol className="mt-2 space-y-0.5">
              {chapters.map(c => (
                <li key={c.n}>
                  <a
                    href={`#chapter-${c.n}`}
                    onClick={e => {
                      // Scroll ourselves: the router doesn't reliably jump to in-page anchors.
                      e.preventDefault();
                      document
                        .getElementById(`chapter-${c.n}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="flex gap-2 rounded-lg px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <span className="w-5 shrink-0 text-right text-gray-400">{c.n}.</span>
                    <span>
                      {c.es}
                      {distinctDe(c) && <span className="text-gray-400"> · {c.de}</span>}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </details>
        )}

        <article className="bg-white rounded-2xl border border-gray-100 p-5 space-y-5">
          {parsed.map((p, pi) => (
            <div key={pi} className="space-y-2">
              {p.heading && (
                <h2
                  id={`chapter-${p.heading.n}`}
                  className={`scroll-mt-4 ${pi > 0 ? 'pt-4 border-t border-gray-100' : ''}`}
                >
                  <span className="block text-xs font-semibold uppercase tracking-wide text-gray-400">
                    Capítulo {p.heading.n}
                  </span>
                  <span className="text-lg font-bold text-gray-900">{p.heading.es}</span>
                  {showGerman && distinctDe(p.heading) && (
                    <span className="block text-sm text-gray-500 italic">{p.heading.de}</span>
                  )}
                </h2>
              )}
              <p className="text-[1.15rem] leading-relaxed text-gray-900">
                {p.sentences.map((s, si) => (
                  <span key={si}>
                    {si > 0 && ' '}
                    {s.chunks.map((chunk, ci) =>
                      /^\s+$/.test(chunk) ? (
                        <span key={ci}> </span>
                      ) : (
                        // nowrap keeps "—¿" / "?" glued to their word (buttons add line-break points).
                        <span key={ci} className="whitespace-nowrap">
                          {tokenize(chunk).map((t, ti) => {
                            const gloss = t.isWord ? lookupWord(story, t.text) : undefined;
                            if (!gloss) return <span key={ti}>{t.text}</span>;
                            const key = `${pi}-${si}-${ci}-${ti}`;
                            const active = selected?.key === key;
                            const known = vocab?.has(normVocabWord(gloss[0]));
                            return (
                              <button
                                key={ti}
                                type="button"
                                onClick={() => selectWord({ key, word: t.text, gloss, sentence: s.text })}
                                className={`inline rounded px-[1px] -mx-[1px] cursor-pointer transition-colors ${
                                  active ? 'bg-amber-200' : 'hover:bg-amber-50'
                                } ${known ? 'underline decoration-dotted decoration-green-500 underline-offset-4' : ''}`}
                              >
                                {t.text}
                              </button>
                            );
                          })}
                        </span>
                      ),
                    )}
                  </span>
                ))}
              </p>
              {showGerman && <p className="text-sm leading-relaxed text-gray-500 italic">{p.de}</p>}
            </div>
          ))}
        </article>

        {vocab && vocab.size > 0 && (
          <p className="text-xs text-gray-400">
            <span className="underline decoration-dotted decoration-green-500 underline-offset-4">
              Dotted
            </span>{' '}
            words are already in your vocabulary.
          </p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setStoryRead(story.id, !isRead)}
            className={`w-full rounded-xl py-3 text-sm font-semibold transition-colors ${
              isRead
                ? 'bg-green-50 text-green-700 border border-green-200 hover:bg-green-100'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            {isRead ? '✓ Read — tap to mark as unread' : 'Mark as read'}
          </button>
          {next && (
            <Link
              href={`/geschichten/${next.id}`}
              className="block w-full text-center rounded-xl py-3 text-sm font-medium bg-white border border-gray-100 text-gray-700 hover:border-gray-200"
            >
              Next: {next.title} →
            </Link>
          )}
        </div>
      </div>

      {/* ── Word popup ── */}
      {selected && sel && (
        <div className="fixed left-0 right-0 bottom-[4.75rem] md:bottom-6 md:left-56 z-40 px-3">
          <div className="max-w-xl mx-auto bg-white rounded-2xl border border-gray-200 shadow-xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-bold text-gray-900">{selected.word}</p>
                {sel.lemma.toLowerCase() !== selected.word.toLowerCase() && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    {/* Same word, just with its article ("el jardín"): show it as a gender hint. */}
                    {normVocabWord(sel.lemma) === selected.word.toLowerCase() ? '' : 'from '}
                    <span className="font-medium text-gray-600">{sel.lemma}</span>
                  </p>
                )}
                <p className="text-gray-700 mt-1.5">{sel.de}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="shrink-0 w-8 h-8 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="mt-3 pt-3 border-t border-gray-100">
              {vocabError ? (
                <p className="text-xs text-gray-400">
                  Couldn&apos;t load your vocabulary, so words can&apos;t be added right now.
                </p>
              ) : !vocab || !catalog ? (
                <p className="text-xs text-gray-400">Loading your vocabulary…</p>
              ) : sel.existing ? (
                <p className="text-sm text-green-700 font-medium">
                  {justAdded === normVocabWord(sel.es)
                    ? `✓ Added to your vocabulary (Phase 1)`
                    : `✓ In your vocabulary · ${levelLabel(vocabLevel(sel.existing))}`}
                </p>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={addSelected}
                    disabled={adding}
                    className="w-full rounded-xl py-2.5 text-sm font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {adding ? 'Adding…' : '+ Add to my vocabulary'}
                  </button>
                  <p className="text-xs text-gray-400 text-center">
                    Adds <span className="text-gray-600">{sel.es}</span> –{' '}
                    <span className="text-gray-600">{sel.translation}</span> to Phase 1
                  </p>
                  {addError && <p className="text-xs text-red-600 text-center">{addError}</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A chapter's German title, unless it just repeats the Spanish one ("Rocío", "Berlín"). */
function distinctDe(h: { es: string; de?: string }): string | undefined {
  return h.de && fold(h.de) !== fold(h.es) ? h.de : undefined;
}
