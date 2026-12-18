import type { Gloss, Glossary, Story, StoryLevel } from './types';
import { EASY_STORIES } from './easy';
import { INTERMEDIATE_STORIES } from './intermediate';
import { HARD_STORIES } from './hard';
import { COMMON_GLOSSARY } from './common-glossary';
import { EASY_GLOSSARIES } from './glossary-easy';
import { INTERMEDIATE_GLOSSARIES } from './glossary-intermediate';
import { HARD_GLOSSARIES } from './glossary-hard';

export type { Gloss, Story, StoryLevel } from './types';

const GLOSSARIES: Record<string, Glossary> = {
  ...EASY_GLOSSARIES,
  ...INTERMEDIATE_GLOSSARIES,
  ...HARD_GLOSSARIES,
};

export const STORIES: Story[] = [...EASY_STORIES, ...INTERMEDIATE_STORIES, ...HARD_STORIES].map(
  s => ({ ...s, glossary: GLOSSARIES[s.id] ?? {} }),
);

export const STORY_LEVELS: { id: StoryLevel; label: string; hint: string }[] = [
  { id: 'easy', label: 'Easy', hint: 'Present tense, everyday words' },
  { id: 'intermediate', label: 'Intermediate', hint: 'Past tenses, longer stories' },
  { id: 'hard', label: 'Hard', hint: 'Subjunctive, richer vocabulary' },
];

export function getStory(id: string): Story | undefined {
  return STORIES.find(s => s.id === id);
}

export function storyWordCount(story: Story): number {
  return story.paragraphs.reduce((n, p) => n + (p.es.match(/\p{L}+/gu)?.length ?? 0), 0);
}

export interface Token {
  text: string;
  isWord: boolean;
}

/** Splits text into word / non-word runs, so the text can be rebuilt exactly. */
export function tokenize(text: string): Token[] {
  return text
    .split(/(\p{L}+)/u)
    .filter(t => t !== '')
    .map(t => ({ text: t, isWord: /^\p{L}+$/u.test(t) }));
}

/** Splits a paragraph into sentences (keeps the punctuation and closing dialogue marks). */
export function splitSentences(text: string): string[] {
  // Don't split before a lowercase dialogue tag ("…fresas? —pregunta Pablo.").
  return text.split(/(?<=[.!?])\s+(?=—?[¡¿\p{Lu}])/u).filter(Boolean);
}

/** Base form + German for a word as it appears in the story; undefined for names / unknown words. */
export function lookupWord(story: Story, word: string): Gloss | undefined {
  if (story.names?.includes(word)) return undefined;
  const key = word.toLowerCase();
  return story.glossary[key] ?? COMMON_GLOSSARY[key];
}
