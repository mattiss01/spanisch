'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

// Which stories a profile has marked as read. Kept in localStorage (per device),
// keyed by profile id so each learner has their own list.
const key = (profileId: string) => `spanisch_stories_read_${profileId}`;
const EVENT = 'spanisch-stories-read-changed';

function parse(raw: string | null): Set<string> {
  try {
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange); // other tabs
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function useReadStories(profileId: string | undefined) {
  const raw = useSyncExternalStore(
    subscribe,
    () => (profileId ? localStorage.getItem(key(profileId)) : null),
    () => null,
  );
  const read = useMemo(() => parse(raw), [raw]);

  const setStoryRead = useCallback(
    (storyId: string, isRead: boolean) => {
      if (!profileId) return;
      const next = parse(localStorage.getItem(key(profileId)));
      if (isRead) next.add(storyId);
      else next.delete(storyId);
      localStorage.setItem(key(profileId), JSON.stringify([...next]));
      window.dispatchEvent(new Event(EVENT));
    },
    [profileId],
  );

  return { read, setStoryRead };
}
