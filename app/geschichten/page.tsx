'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useProfile } from '@/lib/use-profile';
import { useReadStories } from '@/lib/use-read-stories';
import { STORIES, STORY_LEVELS, storyMinutes, storyWordCount, type StoryLevel } from '@/lib/stories';

// Levels the learner opened/closed by hand. Session-scoped, so going into a story and
// back keeps the list as it was.
const OPEN_KEY = 'spanisch_stories_open';
type OpenState = Partial<Record<StoryLevel, boolean>>;

function loadOpenState(): OpenState {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(sessionStorage.getItem(OPEN_KEY) ?? '{}') as OpenState;
  } catch {
    return {};
  }
}

export default function StoriesPage() {
  const { profile, ready } = useProfile();
  const router = useRouter();
  const { read } = useReadStories(profile?.id);
  const [openState, setOpenState] = useState<OpenState>(loadOpenState);

  useEffect(() => {
    if (!ready) return;
    if (!profile) router.push('/profile');
    // Spanish stories only — not for Spanish speakers learning German.
    else if (profile.direction !== 'de_to_es') router.push('/vokabeln');
  }, [ready, profile, router]);

  if (!ready || !profile || profile.direction !== 'de_to_es') {
    return (
      <main className="md:ml-56 min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400 text-sm">Loading…</p>
      </main>
    );
  }

  // Untouched levels: open the first one that still has unread stories.
  const firstUnread =
    STORY_LEVELS.find(l => STORIES.some(s => s.level === l.id && !read.has(s.id)))?.id ?? 'easy';
  const isOpen = (level: StoryLevel) => openState[level] ?? level === firstUnread;

  function toggle(level: StoryLevel) {
    const next = { ...openState, [level]: !isOpen(level) };
    setOpenState(next);
    sessionStorage.setItem(OPEN_KEY, JSON.stringify(next));
  }

  return (
    <main className="md:ml-56 min-h-screen bg-gray-50 pb-24 md:pb-8">
      <div className="max-w-xl mx-auto p-5 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stories</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            Short Spanish stories. Tap any word to see it in German and add it to your vocabulary.
          </p>
        </div>

        {STORY_LEVELS.map(level => {
          const stories = STORIES.filter(s => s.level === level.id);
          const readCount = stories.filter(s => read.has(s.id)).length;
          const open = isOpen(level.id);
          return (
            <section key={level.id} className="space-y-2.5">
              <button
                type="button"
                onClick={() => toggle(level.id)}
                aria-expanded={open}
                className="w-full flex items-center gap-3 bg-white rounded-2xl border border-gray-100 px-4 py-3.5 text-left hover:border-gray-200 transition-colors"
              >
                <span
                  className={`shrink-0 text-gray-400 text-sm transition-transform ${open ? 'rotate-90' : ''}`}
                >
                  ▶
                </span>
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-gray-900">{level.label}</h2>
                  <p className="text-xs text-gray-400">{level.hint}</p>
                </div>
                <div className="shrink-0 w-20 text-right">
                  <span
                    className={`text-xs font-medium ${
                      readCount === stories.length ? 'text-green-700' : 'text-gray-400'
                    }`}
                  >
                    {readCount}/{stories.length} read
                  </span>
                  <div className="mt-1 h-1 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full"
                      style={{ width: `${(readCount / stories.length) * 100}%` }}
                    />
                  </div>
                </div>
              </button>

              {open &&
                stories.map(story => {
                  const isRead = read.has(story.id);
                  return (
                    <Link
                      key={story.id}
                      href={`/geschichten/${story.id}`}
                      className={`ml-3 flex items-center gap-3 bg-white rounded-2xl border px-4 py-3.5 transition-colors hover:border-red-200 ${
                        isRead ? 'border-green-100' : 'border-gray-100'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold truncate ${isRead ? 'text-gray-500' : 'text-gray-900'}`}>
                          {story.long && (
                            <span className="mr-1.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide bg-amber-50 text-amber-700 rounded-full px-2 py-0.5">
                              Long read
                            </span>
                          )}
                          {story.title}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5 truncate">
                          {story.titleDe} · {story.topic} · {storyWordCount(story)} words
                          {story.long && ` · ~${storyMinutes(story)} min`}
                        </p>
                      </div>
                      {isRead ? (
                        <span className="shrink-0 text-xs font-semibold bg-green-50 text-green-700 rounded-full px-2.5 py-1">
                          ✓ Read
                        </span>
                      ) : (
                        <span className="shrink-0 text-gray-300 text-lg">›</span>
                      )}
                    </Link>
                  );
                })}
            </section>
          );
        })}
      </div>
    </main>
  );
}
