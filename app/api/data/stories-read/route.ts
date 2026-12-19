import { NextRequest, NextResponse } from 'next/server';
import { getStoriesRead, setStoriesRead } from '@/lib/db';

// Which stories a profile has marked as read, shared across all their devices.

export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id') ?? 'default';
  return NextResponse.json(await getStoriesRead(userId));
}

// Body: { read?: string[], unread?: string[] }. Changes only the ids named, on the
// server's current list, so two devices can't overwrite each other. Returns the new list.
export async function POST(req: NextRequest) {
  const userId = req.headers.get('x-user-id') ?? 'default';
  const body = (await req.json()) as { read?: unknown; unread?: unknown };
  const strings = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length < 200) : [];
  const ids = new Set(await getStoriesRead(userId));
  for (const id of strings(body.read)) ids.add(id);
  for (const id of strings(body.unread)) ids.delete(id);
  const next = [...ids];
  await setStoriesRead(userId, next);
  return NextResponse.json(next);
}
