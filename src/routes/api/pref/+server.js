// Remembered choices that must outlive a storage purge (2026-12-17).
//
// The newcomer hint on the chart kept coming back for people who had already
// dismissed it: browsers may drop script-written storage (WebKit's ITP purge
// after ~7 days, storage pressure, a PWA reinstall), and localStorage went with
// it. Server-set first-party cookies survive that, which is why the saved
// charts already live in the cookie vault (/api/backup). This endpoint stores
// NOTHING server-side: POST /api/pref?k=<key> just sets `hdp_<key>=1`, readable
// by the page, for ~400 days (the browsers' cap).
import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';

const KEYS = new Set(['hint']);
const MAX_AGE = 400 * 24 * 60 * 60;

export async function POST({ url, cookies }) {
  const k = url.searchParams.get('k') ?? '';
  if (!KEYS.has(k)) return json({ error: 'bad-key' }, { status: 400 });
  cookies.set(`hdp_${k}`, '1', { path: '/', maxAge: MAX_AGE, httpOnly: false, sameSite: 'lax', secure: !dev });
  return json({ ok: true });
}
