'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useProfile } from '@/lib/use-profile';
import { useReadStories } from '@/lib/use-read-stories';
import { STORIES, STORY_LEVELS, storyWordCount } from '@/lib/stories';

export default function StoriesPage() {
  const { profile, ready } = useProfile();
  const router = useRouter();
  const { read } = useReadStories(profile?.id);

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

  return (
    <main className="md:ml-56 min-h-screen bg-gray-50 pb-24 md:pb-8">
      <div className="max-w-xl mx-auto p-5 space-y-7">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stories</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            Short Spanish stories. Tap any word to see it in German and add it to your vocabulary.
          </p>
        </div>

        {STORY_LEVELS.map(level => {
          const stories = STORIES.filter(s => s.level === level.id);
          const readCount = stories.filter(s => read.has(s.id)).length;
          return (
            <section key={level.id} className="space-y-2.5">
              <div className="flex items-baseline justify-between">
                <div>
                  <h2 className="font-semibold text-gray-900">{level.label}</h2>
                  <p className="text-xs text-gray-400">{level.hint}</p>
                </div>
                <span className="text-xs font-medium text-gray-400">
                  {readCount}/{stories.length} read
                </span>
              </div>

              {stories.map(story => {
                const isRead = read.has(story.id);
                return (
                  <Link
                    key={story.id}
                    href={`/geschichten/${story.id}`}
                    className={`flex items-center gap-3 bg-white rounded-2xl border px-4 py-3.5 transition-colors hover:border-red-200 ${
                      isRead ? 'border-green-100' : 'border-gray-100'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className={`font-semibold truncate ${isRead ? 'text-gray-500' : 'text-gray-900'}`}>
                        {story.title}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5 truncate">
                        {story.titleDe} · {story.topic} · {storyWordCount(story)} words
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
