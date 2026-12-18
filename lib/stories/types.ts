export type StoryLevel = 'easy' | 'intermediate' | 'hard';

/** [base form as it would appear in the vocab list, German meaning]. Nouns carry their article. */
export type Gloss = [lemma: string, de: string];

/** Word forms (lowercase, accents kept) → base form + German. */
export type Glossary = Record<string, Gloss>;

export interface StoryParagraph {
  es: string;
  de: string;
}

export interface StoryText {
  id: string; // URL slug
  level: StoryLevel;
  topic: string; // English label shown on the card
  title: string; // Spanish
  titleDe: string;
  paragraphs: StoryParagraph[];
  /** Proper names: shown as plain text, not tappable. */
  names?: string[];
}

export interface Story extends StoryText {
  /** This story's own word forms. Wins over the common glossary. */
  glossary: Glossary;
}
