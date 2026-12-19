'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

// Which stories a profile has marked as read. The server (/api/data/stories-read) is the
// source of truth, so it's the same on every device. localStorage keeps a copy so the
// list shows instantly (and offline); it's replaced by the server's list after each sync.
const key = (profileId: string) => `spanisch_stories_read_${profileId}`;
// Set once this device's old local-only marks have been uploaded.
const uploadedKey = (profileId: string) => `spanisch_stories_read_uploaded_${profileId}`;
const EVENT = 'spanisch-stories-read-changed';
const API = '/api/data/stories-read';

// Bumped on every local change, so a slow sync can't overwrite a newer mark.
let changeCounter = 0;

function parse(raw: string | null): Set<string> {
  try {
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeLocal(profileId: string, ids: Iterable<string>) {
  localStorage.setItem(key(profileId), JSON.stringify([...ids]));
  window.dispatchEvent(new Event(EVENT));
}

async function call(profileId: string, body?: { read?: string[]; unread?: string[] }): Promise<string[]> {
  const res = await fetch(API, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'x-user-id': profileId },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${API}: HTTP ${res.status}`);
  const ids = (await res.json()) as unknown;
  return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [];
}

async function sync(profileId: string) {
  const startedAt = changeCounter;
  let ids = await call(profileId);
  // First sync on this device: upload marks that only exist here (from before syncing).
  if (!localStorage.getItem(uploadedKey(profileId))) {
    const server = new Set(ids);
    const localOnly = [...parse(localStorage.getItem(key(profileId)))].filter(id => !server.has(id));
    if (localOnly.length) ids = await call(profileId, { read: localOnly });
    localStorage.setItem(uploadedKey(profileId), '1');
  }
  if (changeCounter === startedAt) writeLocal(profileId, ids);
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

  // Pull the latest list whenever a page using it opens (and when the app regains focus).
  useEffect(() => {
    if (!profileId) return;
    const run = () => void sync(profileId).catch(() => {});
    run();
    const onVisible = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [profileId]);

  const setStoryRead = useCallback(
    (storyId: string, isRead: boolean) => {
      if (!profileId) return;
      const before = parse(localStorage.getItem(key(profileId)));
      const next = new Set(before);
      if (isRead) next.add(storyId);
      else next.delete(storyId);
      const myChange = ++changeCounter;
      writeLocal(profileId, next); // show it right away
      call(profileId, isRead ? { read: [storyId] } : { unread: [storyId] })
        .then(ids => {
          if (changeCounter === myChange) writeLocal(profileId, ids);
        })
        .catch(() => {
          // Not saved: undo, so the screen never shows a mark the server doesn't have.
          if (changeCounter === myChange) writeLocal(profileId, before);
        });
    },
    [profileId],
  );

  return { read, setStoryRead };
}
