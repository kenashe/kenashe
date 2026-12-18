#!/usr/bin/env node
// Video sync: the only code that talks to YouTube. No dependencies. Safe to run any time, any number
// of times. The site never talks to YouTube at build time: it reads the archive this script maintains
// (src/data/videos.json) and the thumbnails beside it (src/assets/videos/), both committed to the repo.
// If YouTube, this script or the workflow that runs it is down, the site keeps building from the archive.
//
//   node scripts/sync-videos.mjs             ordinary run (every 30 minutes in .github/workflows/sync-videos.yml)
//   node scripts/sync-videos.mjs --all       also re-check the pictures of videos YouTube's feeds no longer list
//   node scripts/sync-videos.mjs --dry-run   report what would change, write nothing
//
// WHAT IT DOES
//   1. Lists the channel's public uploads from three keyless YouTube feeds: the channel feed, the
//      full-length playlist (UULF…) and the Shorts playlist (UUSH…). Which playlist a video is in decides
//      whether it is a Short. Each feed lists the latest 15, so up to 30 uploads are covered per run.
//      With YOUTUBE_API_KEY set, the same two playlists are read in full through the YouTube Data API
//      instead (about 6 quota units a run, roughly 300 of the 10,000 daily units at 48 runs a day),
//      which also covers older videos' titles and descriptions and reports privacy exactly.
//   2. Adds new videos, and updates the title, description and Short/full-length type of known ones.
//      Records are keyed by video id, so a video can never be listed twice.
//   3. Checks every archived video that no listing mentioned: is it still public? A video is taken off
//      the site only after YouTube has clearly said "deleted" or "private" on two separate runs. A
//      timeout, a 5xx, a rate limit or a missing feed is never read as "gone". Nor is an answer that
//      could also mean "public, but embedding is switched off": that video stays on the site and the
//      run asks for a look. If an implausible share of the archive looks gone at once, nothing is
//      removed and the run reports that it needs a look.
//      A removed video is marked, not erased: if it becomes public again it comes back by itself.
//   3b. Honours src/data/video-exclusions.json, the list of public videos Ken keeps off the site. A
//      listed video is never added, and one already in the archive is marked "excluded" and stays so
//      on every later run, whatever YouTube says. Taking it off the list brings it back.
//   4. Refreshes thumbnails by fingerprint, validates every download, keeps the last good picture on
//      any failure, and fetches a portrait picture for each Short.
//   5. Writes the archive only when something changed, prints a JSON summary, and reports to GitHub
//      Actions (outputs + step summary) so the workflow commits, and raises an issue, only when needed.
//
// It always exits 0 unless the archive itself is unreadable: a failed sync must never fail a build.
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, renameSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(`--${k}`);

const CHANNEL = process.env.YOUTUBE_CHANNEL_ID || 'UCD74fTmfkcY7J-0RMYyRIbw';
const KEY = process.env.YOUTUBE_API_KEY || '';
const YT = arg('youtube', 'https://www.youtube.com');            // feeds, oEmbed, /shorts/ probe
const THUMB_HOST = arg('thumb-host', 'https://i.ytimg.com');
const API = arg('api', 'https://www.googleapis.com/youtube/v3');
const ARCHIVE = arg('archive', join(ROOT, 'src/data/videos.json'));
const THUMBS = arg('thumbs', join(ROOT, 'src/assets/videos'));
const EXCLUSIONS = arg('exclusions', join(ROOT, 'src/data/video-exclusions.json'));
const TIMEOUT = Number(arg('timeout', 15000));
// Test-only override keeps simulated failures fast; production uses exponential backoff.
const FEED_RETRY_MS = Math.min(10000, Math.max(0, Number(arg('feed-retry-ms', 1000)) || 0));
const REMOVE_AFTER = Number(arg('remove-after', 2));             // separate runs that must agree a video is gone
const CONFIRM_GAP_MS = Number(arg('confirm-gap', 10 * 60 * 1000)); // and how far apart they must be
const MAX_CHECKS = Number(arg('max-checks', 60));                 // availability checks per run (oldest first)
const ALL = flag('all'); const DRY = flag('dry-run'); const ALLOW_MASS = flag('allow-mass-removal');
const NOW = () => new Date(arg('now', new Date().toISOString())); // --now is for tests

const log = (...a) => console.log('[videos]', ...a);
const unesc = (s = '') => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const tag = (s, t) => s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1];
const validId = (id) => /^[A-Za-z0-9_-]{11}$/.test(id || '');
// The line shown on the site: the first line of the description long enough to be a sentence.
export const summaryOf = (desc = '') => desc.split('\n').map((l) => l.trim()).find((l) => l.length > 30 && !/^https?:\/\//.test(l)) ?? '';

// ---------------------------------------------------------------- the exclusion list
// One entry per video to keep off the site: a YouTube address or a bare 11-character id, either as a
// string or as { "video": "...", "note": "why" }. The same rule is in src/lib/site-model.ts (videoIdOf).
export function videoIdOf(entry) {
  const raw = String((entry && typeof entry === 'object' ? entry.video ?? entry.videoId ?? entry.url : entry) ?? '').trim();
  if (validId(raw)) return raw;
  const m = raw.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
  return m ? m[1] : null;
}
// Returns { ids, bad, known }. known=false means the file could not be read: nothing already excluded is let back in.
export function readExclusions(file) {
  if (!existsSync(file)) return { ids: new Set(), bad: [], known: true };
  try {
    const list = JSON.parse(readFileSync(file, 'utf8')); if (!Array.isArray(list)) throw new Error('not a list');
    const ids = new Set(); const bad = [];
    for (const e of list) { const id = videoIdOf(e); if (id) ids.add(id); else bad.push(JSON.stringify(e).slice(0, 80)); }
    return { ids, bad, known: true };
  } catch (e) { return { ids: new Set(), bad: [], known: false, error: e.message }; }
}

async function get(url, { json = false } = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), redirect: 'manual', headers: { 'user-agent': 'kenashe.ai video sync' } });
  return { status: r.status, body: r.ok ? (json ? await r.json() : await r.text()) : null, retryAfter: r.headers.get('retry-after') };
}

// ---------------------------------------------------------------- listing: keyless feeds
export function parseFeed(xml) {
  if (!/<feed[\s>]/.test(xml) || !/<\/feed\s*>\s*$/.test(xml) || (xml.match(/<entry[\s>]/g) || []).length !== (xml.match(/<\/entry\s*>/g) || []).length) throw new Error('not a complete Atom feed');
  return [...xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry\s*>/g)].map(([, e]) => {
    // Never turn a truncated required field into a valid-looking metadata update. This is a
    // conservative check of fields we consume, not a general-purpose XML validator.
    if (['yt:videoId', 'title', 'published'].some((t) => tag(e, t) === undefined) || (/<media:description(?:\s|>)/.test(e) && tag(e, 'media:description') === undefined)) throw new Error('incomplete Atom entry');
    const videoId = tag(e, 'yt:videoId'); if (!validId(videoId)) throw new Error('invalid Atom video id');
    const href = e.match(/<link rel="alternate" href="([^"]+)"/)?.[1] || '';
    const description = unesc(tag(e, 'media:description') || '');
    return { videoId, title: unesc(tag(e, 'title') || '').trim(), published: tag(e, 'published') || null, description, hint: href.includes('/shorts/') ? 'short' : null };
  }).filter(Boolean);
}
// Retry only listing feeds: transient outages must not be mistaken for an empty channel. A server's
// Retry-After longer than our bounded budget is honoured by not retrying early; the run is reported.
export async function retryFeed(request, { baseMs = FEED_RETRY_MS, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), random = Math.random, now = Date.now } = {}) {
  const maxAttempts = 3, maxWait = 30000; let waited = 0;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response, error;
    try { response = await request(); } catch (e) { error = e; }
    if (response?.status === 200) return { response, attempts: attempt };
    const transient = error || [429, 500, 502, 503, 504].includes(response?.status);
    const reason = error ? (error.name === 'TimeoutError' ? 'timed out' : 'unreachable') : `HTTP ${response.status}`;
    if (!transient || attempt === maxAttempts) throw new Error(`${reason} after ${attempt} attempt${attempt === 1 ? '' : 's'}`);
    let delay = baseMs * (2 ** (attempt - 1)) * (0.75 + random() * 0.5);
    if (response?.retryAfter) {
      const value = response.retryAfter.trim();
      const seconds = /^\d+$/.test(value) ? Number(value) : NaN;
      const date = Number.isNaN(seconds) ? Date.parse(value) : NaN;
      const requested = !Number.isNaN(seconds) ? seconds * 1000 : Number.isFinite(date) ? Math.max(0, date - now()) : 0;
      if (requested > maxWait - waited) throw new Error(`${reason}; Retry-After exceeds retry budget`);
      delay = Math.max(delay, requested);
    }
    delay = Math.round(delay);
    if (waited + delay > maxWait) throw new Error(`${reason}; retry wait budget exhausted`);
    await sleep(delay); waited += delay;
  }
}
async function feed(name, query) {
  try {
    const result = await retryFeed(() => get(`${YT}/feeds/videos.xml?${query}`));
    return { name, ok: true, entries: parseFeed(result.response.body), attempts: result.attempts };
  } catch (e) { return { name, ok: false, error: e.message }; }
}

// ---------------------------------------------------------------- listing: YouTube Data API (optional)
async function apiPlaylist(playlistId) {
  const ids = []; let page = '';
  for (let i = 0; i < 40; i++) { // 40 pages of 50 = 2,000 videos per playlist
    const r = await get(`${API}/playlistItems?part=contentDetails&maxResults=50&playlistId=${playlistId}${page ? `&pageToken=${page}` : ''}&key=${KEY}`, { json: true });
    if (r.status === 404) return ids; // the channel has no videos of this type yet
    if (r.status !== 200) throw new Error(`playlistItems HTTP ${r.status}`);
    ids.push(...(r.body.items || []).map((x) => x.contentDetails?.videoId).filter(validId));
    page = r.body.nextPageToken; if (!page) break;
  }
  return ids;
}
async function apiVideos(ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const r = await get(`${API}/videos?part=snippet,status&maxResults=50&id=${ids.slice(i, i + 50).join(',')}&key=${KEY}`, { json: true });
    if (r.status !== 200) throw new Error(`videos HTTP ${r.status}`);
    for (const v of r.body.items || []) out.set(v.id, { videoId: v.id, title: (v.snippet?.title || '').trim(), published: v.snippet?.publishedAt || null, description: v.snippet?.description || '', privacy: v.status?.privacyStatus || 'public' });
  }
  return out;
}

// ---------------------------------------------------------------- is one video still public? (keyless)
// Two questions, the second only when the first is not a plain yes.
//   oEmbed          200 = public (or unlisted). 404/400 = no such video. 401/403 = "you may not embed
//                   this", which YouTube sends for a private video AND for a public one whose owner
//                   switched embedding off. On its own NO oEmbed answer removes anything: a video
//                   counts as gone only when its own page says so (private, or an error page).
//   the watch page  says what the video's own page reports: playable, private, or unavailable. From a
//                   data centre YouTube sometimes answers with a "confirm you're not a bot" page
//                   instead, which says nothing either way.
// Results: public | gone (clearly deleted or private) | unsure (kept on the site, reported) | unknown
// (could not ask; changes nothing).
export function readWatchPage(html = '') {
  const m = html.match(/"playabilityStatus":\{"status":"([A-Z_]+)"/);
  if (!m) return { state: 'unknown', reason: 'the video page could not be read' };
  const near = html.slice(m.index, m.index + 1500);
  if (m[1] === 'OK') return { state: 'public' };
  if (/private/i.test(near) || /"isPrivate":true/.test(html)) return { state: 'gone', reason: 'private' };
  if (m[1] === 'ERROR') return { state: 'gone', reason: 'deleted or not found' };
  return { state: 'unknown', reason: `the video page answered ${m[1]} without saying why` }; // e.g. the bot check, age or region limits
}
async function watchPage(videoId) {
  try {
    const r = await get(`${YT}/watch?v=${videoId}`);
    return r.status === 200 ? readWatchPage(r.body) : { state: 'unknown', reason: `the video page answered HTTP ${r.status}` };
  } catch (e) { return { state: 'unknown', reason: `the video page ${e.name === 'TimeoutError' ? 'timed out' : 'was unreachable'}` }; }
}
async function availability(videoId) {
  let status;
  try { status = (await get(`${YT}/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`)).status; }
  catch (e) { return { state: 'unknown', reason: e.name === 'TimeoutError' ? 'timed out' : 'unreachable' }; }
  if (status === 200) return { state: 'public' };
  if (![400, 401, 403, 404].includes(status)) return { state: 'unknown', reason: `HTTP ${status}` };
  const page = await watchPage(videoId);
  if (page.state === 'public') return { state: 'public', note: status === 401 || status === 403 ? 'public, with embedding switched off' : undefined };
  if (page.state === 'gone') return { state: 'gone', reason: page.reason };
  // The video's own page did not say (bot check, sign-in wall, error, no answer). Nothing is removed
  // on the first answer alone, whatever it was: the video stays and the run asks for a look.
  if (status === 404 || status === 400) return { state: 'unsure', reason: `YouTube's lookup answered HTTP ${status} ("no such video") but ${page.reason}, so nothing confirms it is gone` };
  return { state: 'unsure', reason: `YouTube refused to embed it (HTTP ${status}) and ${page.reason}: it is either private, or public with embedding switched off` };
}
// A Short answers 200 at /shorts/<id>; a full-length video redirects to /watch. Used only when no playlist said.
async function probeKind(videoId) {
  try { const r = await get(`${YT}/shorts/${videoId}`); return r.status === 200 ? 'short' : r.status >= 300 && r.status < 400 ? 'video' : null; } catch { return null; }
}

// ---------------------------------------------------------------- thumbnails
const SIZES = ['maxresdefault', 'sddefault', 'hqdefault']; // best first
const PORTRAIT = ['oar2', 'oar1', 'oar3'];                  // portrait frames YouTube keeps for Shorts
const rank = (q) => (SIZES.includes(q) ? SIZES.length - SIZES.indexOf(q) : 0);
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

// A download counts as a picture only if it is a complete image file with real dimensions.
export function imageInfo(buf) {
  if (!buf || buf.length < 2500) return null; // YouTube serves a tiny grey placeholder for missing sizes
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) { // JPEG: must end with the end-of-image marker
    let end = buf.length - 1; while (end > 2 && buf[end] === 0) end--;
    if (buf[end - 1] !== 0xff || buf[end] !== 0xd9) return null;
    for (let i = 2; i + 9 < buf.length;) {
      if (buf[i] !== 0xff) return null;
      const m = buf[i + 1]; const len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'jpg', height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      if (m === 0xda || len < 2) return null;
      i += 2 + len;
    }
    return null;
  }
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') { // WebP: declared length must match
    if (buf.readUInt32LE(4) + 8 !== buf.length) return null;
    const c = buf.toString('latin1', 12, 16);
    if (c === 'VP8X') return { type: 'webp', width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (c === 'VP8 ') return { type: 'webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (c === 'VP8L') { const b = buf.readUInt32LE(21); return { type: 'webp', width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) }; }
    return null;
  }
  if (buf.readUInt32BE(0) === 0x89504e47 && buf.toString('latin1', buf.length - 8, buf.length - 4) === 'IEND') return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  return null;
}
const landscape = (buf) => { const i = imageInfo(buf); return i && i.type === 'jpg' && i.width >= 320 && i.height >= 180 ? i : null; };
const portrait = (buf) => { const i = imageInfo(buf); return i && i.type === 'jpg' && i.height > i.width && i.width >= 360 ? i : null; };

// Download the best available size. Returns { buf, size, hash, width, height }, or { kept: reason } when the current picture should stay.
async function download(videoId, sizes, check, currentSize) {
  let unsure = null; // a better size failed for a reason that may be temporary
  for (const q of sizes) {
    let r;
    try { r = await fetch(`${THUMB_HOST}/vi/${videoId}/${q}.jpg`, { signal: AbortSignal.timeout(TIMEOUT) }); } catch (e) { unsure ??= `${q}: ${e.name === 'TimeoutError' ? 'timed out' : 'unreachable'}`; continue; }
    if (r.status === 404) continue; // this size does not exist for this video
    if (!r.ok) { unsure ??= `${q}: HTTP ${r.status}`; continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    const info = check(buf);
    if (!info) { if (buf.length >= 2500) unsure ??= `${q}: not a valid image`; continue; }
    if (unsure && currentSize && rank(q) < rank(currentSize)) return { kept: `${unsure}; not replacing a ${currentSize} picture with a smaller one` };
    return { buf, size: q, hash: sha(buf), width: info.width, height: info.height };
  }
  return { kept: unsure || 'none available' };
}
function store(name, buf) {
  const tmp = join(THUMBS, `.${name}.tmp`);
  writeFileSync(tmp, buf); renameSync(tmp, join(THUMBS, name)); // written whole, then swapped in
}

// ================================================================= run
async function main() {
  let archive;
  try { archive = existsSync(ARCHIVE) ? JSON.parse(readFileSync(ARCHIVE, 'utf8')) : []; if (!Array.isArray(archive)) throw new Error('not a list'); }
  catch (e) { log(`The archive ${ARCHIVE} cannot be read (${e.message}). Nothing was changed.`); process.exit(2); }

  const before = JSON.stringify(archive);
  const byId = new Map();
  const s = { outcome: 'ok', sources: {}, listed: 0, added: [], updated: [], retyped: [], unavailable: [], unsure: [], removed: [], restored: [], excluded: [], included: [], thumbnails: [], thumbnailsChanged: [], thumbnailsKept: [], thumbnailsPending: [], portraits: [], checkedAvailability: 0, checkedThumbnails: 0, duplicatesDropped: 0, notes: [], total: 0, public: 0, changed: false };
  for (const v of archive) { if (!validId(v.videoId) || byId.has(v.videoId)) { s.duplicatesDropped++; continue; } byId.set(v.videoId, v); }
  const now = NOW(); const iso = now.toISOString();

  // ---- 1. list
  const rest = CHANNEL.slice(2);
  const listed = new Map(); // videoId -> { title, published, description, kind? }
  let authoritative = false; // true when the API listed the channel's public videos in full
  const apiPrivacy = new Map();
  if (KEY) {
    try {
      const [long, shorts] = [await apiPlaylist(`UULF${rest}`), await apiPlaylist(`UUSH${rest}`)];
      const known = [...byId.keys()].filter((id) => !long.includes(id) && !shorts.includes(id));
      const details = await apiVideos([...new Set([...long, ...shorts, ...known])]);
      for (const id of [...long, ...shorts]) { const d = details.get(id); if (d && d.privacy === 'public') listed.set(id, { ...d, kind: shorts.includes(id) ? 'short' : 'video' }); }
      for (const id of known) apiPrivacy.set(id, details.get(id)?.privacy || 'missing');
      for (const id of [...long, ...shorts]) if (!listed.has(id)) apiPrivacy.set(id, details.get(id)?.privacy || 'missing');
      authoritative = true; s.sources.api = `ok (${long.length} full-length, ${shorts.length} Shorts)`;
    } catch (e) { s.sources.api = `unavailable (${e.name === 'TimeoutError' ? 'timed out' : e.message})`; }
  }
  if (!authoritative) {
    const feeds = await Promise.all([feed('channel', `channel_id=${CHANNEL}`), feed('full-length', `playlist_id=UULF${rest}`), feed('shorts', `playlist_id=UUSH${rest}`)]);
    for (const f of feeds) {
      s.sources[f.name] = f.ok ? `ok (${f.entries.length}${f.attempts > 1 ? `; ${f.attempts} attempts` : ''})` : `unavailable (${f.error})`;
      if (!f.ok) continue;
      for (const e of f.entries) {
        const kind = f.name === 'shorts' ? 'short' : f.name === 'full-length' ? 'video' : e.hint || undefined;
        const old = listed.get(e.videoId);
        listed.set(e.videoId, { ...old, ...e, kind: (f.name !== 'channel' ? kind : old?.kind) ?? kind });
      }
    }
    if (feeds.every((f) => !f.ok)) s.outcome = 'failed';
    else if (feeds.some((f) => !f.ok) || KEY) s.outcome = 'degraded'; // a missing feed, or the API key was set and the API did not answer
  }
  s.listed = listed.size;

  // ---- 1b. the exclusion list: videos Ken keeps off the site, whatever YouTube says
  const ex = readExclusions(EXCLUSIONS);
  if (!ex.known) { s.outcome = s.outcome === 'failed' ? 'failed' : 'attention'; s.notes.push(`The exclusion list (src/data/video-exclusions.json) cannot be read (${ex.error}). Videos already excluded stay excluded; fix the file to change the list.`); }
  if (ex.bad.length) { s.outcome = s.outcome === 'failed' ? 'failed' : 'attention'; s.notes.push(`The exclusion list has ${ex.bad.length} entr${ex.bad.length === 1 ? 'y' : 'ies'} that ${ex.bad.length === 1 ? 'is' : 'are'} not a YouTube address or video id, so ${ex.bad.length === 1 ? 'it has' : 'they have'} no effect: ${ex.bad.join(', ')}`); }
  const isExcluded = (v) => ex.ids.has(v.videoId) || (!ex.known && v.status === 'excluded');
  for (const v of byId.values()) {
    if (ex.ids.has(v.videoId)) {
      if (v.status !== 'excluded') { v.status = 'excluded'; v.excludedAt = iso; for (const k of ['unavailable', 'unsure', 'removedAt', 'removedReason']) delete v[k]; s.excluded.push(v.videoId); }
    } else if (v.status === 'excluded' && ex.known) { v.status = 'public'; delete v.excludedAt; v.restoredAt = iso; s.included.push(v.videoId); }
  }
  for (const id of [...listed.keys()]) if (ex.ids.has(id) || (!ex.known && byId.get(id)?.status === 'excluded')) listed.delete(id);

  // ---- 2. merge (new videos, changed details)
  for (const [id, e] of listed) {
    const old = byId.get(id);
    let kind = e.kind;
    if (!kind && (!old || !old.kindKnown)) kind = (await probeKind(id)) || undefined;
    const next = { title: e.title, summary: summaryOf(e.description), published: e.published };
    if (!old) {
      byId.set(id, { videoId: id, ...next, kind: kind || 'video', kindKnown: Boolean(kind), url: `https://www.youtube.com/${kind === 'short' ? 'shorts/' : 'watch?v='}${id}`, status: 'public', firstSeen: iso });
      s.added.push(id); continue;
    }
    if (old.status === 'removed') { old.status = 'public'; delete old.removedAt; delete old.removedReason; old.restoredAt = iso; s.restored.push(id); }
    if (old.unavailable) delete old.unavailable;
    if (old.unsure) delete old.unsure;
    const fields = Object.keys(next).filter((k) => next[k] != null && next[k] !== '' && old[k] !== next[k] && !(k === 'published' && old.published && Date.parse(old.published) === Date.parse(next.published)));
    if (fields.length) { for (const k of fields) old[k] = next[k]; old.updated = iso; s.updated.push(`${id} (${fields.join(', ')})`); }
    if (kind && (old.kind !== kind || !old.kindKnown)) {
      if (old.kind !== kind) { s.retyped.push(`${id} (${old.kind} → ${kind})`); old.kind = kind; old.url = `https://www.youtube.com/${kind === 'short' ? 'shorts/' : 'watch?v='}${id}`; }
      old.kindKnown = true;
    }
  }

  // ---- 3. availability of everything no listing mentioned
  if (s.outcome !== 'failed') {
    const pending = [...byId.values()].filter((v) => !listed.has(v.videoId) && !isExcluded(v)).sort((a, b) => (a.checkedAt || '') < (b.checkedAt || '') ? -1 : 1).slice(0, MAX_CHECKS);
    const toRemove = [];
    for (const v of pending) {
      let a;
      if (authoritative) { // the API answered for every archived video in one call
        const p = apiPrivacy.get(v.videoId);
        // The API's answer is exact, so nothing is ever "unsure" here.
        a = p === 'public' ? { state: 'public' } : p === 'unlisted' || p === 'private' ? { state: 'gone', reason: `${p} on YouTube` } : { state: 'gone', reason: 'deleted or not found' };
      }
      else a = await availability(v.videoId);
      s.checkedAvailability++;
      if (a.state === 'unknown') { s.notes.push(`${v.videoId}: could not check (${a.reason}); left as it is`); continue; }
      v.checkedAt = iso;
      if (a.state === 'unsure') { // kept on the site; a person decides (see docs/video-sync.md)
        if (v.unavailable) delete v.unavailable; // an unclear answer also cancels a removal in progress
        if (v.status === 'removed') continue;
        if (!v.unsure) v.unsure = { since: iso, reason: a.reason };
        s.unsure.push(v.videoId);
        continue;
      }
      if (v.unsure) delete v.unsure;
      if (a.state === 'public') {
        if (a.note) s.notes.push(`${v.videoId}: ${a.note}; kept`);
        if (v.unavailable) delete v.unavailable;
        // An unlisted video still answers "available" to the keyless check, so that answer cannot undo
        // a removal the API made for being unlisted. It returns when a listing shows it as public again.
        const unlisted = !authoritative && /^unlisted/.test(v.removedReason || '');
        if (v.status === 'removed' && !unlisted) { v.status = 'public'; delete v.removedAt; delete v.removedReason; v.restoredAt = iso; s.restored.push(v.videoId); }
        continue;
      }
      if (v.status === 'removed') continue; // already off the site
      const u = v.unavailable;
      if (!u) { v.unavailable = { since: iso, checks: 1, reason: a.reason }; s.unavailable.push(`${v.videoId} (${a.reason}; first report, not removed yet)`); continue; }
      if (now - new Date(u.last || u.since) < CONFIRM_GAP_MS) continue; // too soon to count as a separate confirmation
      u.checks++; u.last = iso; u.reason = a.reason;
      if (u.checks >= REMOVE_AFTER) toRemove.push(v); else s.unavailable.push(`${v.videoId} (${a.reason}; report ${u.checks} of ${REMOVE_AFTER})`);
    }
    // An implausible number of removals at once looks like an outage or a blocked request, not like Ken deleting videos.
    const publicCount = [...byId.values()].filter((v) => v.status !== 'removed' && v.status !== 'excluded').length;
    const limit = Math.max(2, Math.floor(publicCount * 0.3));
    if (toRemove.length > limit && !ALLOW_MASS) {
      for (const v of toRemove) v.unavailable.checks = REMOVE_AFTER - 1; // stay one confirmation short
      s.outcome = 'attention';
      s.notes.push(`${toRemove.length} of ${publicCount} videos looked unavailable at once. Nothing was removed. If this is real, run with --allow-mass-removal.`);
    } else {
      for (const v of toRemove) {
        v.status = 'removed'; v.removedAt = iso; v.removedReason = v.unavailable.reason; delete v.unavailable;
        s.removed.push(`${v.videoId} (${v.removedReason})`);
      }
    }
    if (s.unsure.length) {
      if (s.outcome === 'ok') s.outcome = 'attention';
      s.notes.push(`YouTube would not say clearly whether ${s.unsure.length === 1 ? 'this video is' : 'these videos are'} still public, so ${s.unsure.length === 1 ? 'it was' : 'they were'} left on the site: ${s.unsure.join(', ')}. If you made ${s.unsure.length === 1 ? 'it' : 'them'} private, add ${s.unsure.length === 1 ? 'it' : 'them'} to src/data/video-exclusions.json. If ${s.unsure.length === 1 ? 'it is' : 'they are'} public with embedding switched off, either allow embedding on YouTube or set YOUTUBE_API_KEY, which answers this exactly.`);
    }
  }

  // ---- 4. thumbnails (public videos only)
  if (!DRY) mkdirSync(THUMBS, { recursive: true });
  for (const v of byId.values()) {
    if (v.status === 'removed' || v.status === 'excluded') { // pictures of a video that is off the site are not kept
      for (const f of [v.thumb, v.portrait]) if (f && !DRY) rmSync(join(THUMBS, f), { force: true });
      for (const k of ['thumb', 'thumbHash', 'thumbSize', 'thumbWidth', 'thumbHeight', 'portrait', 'portraitHash', 'portraitWidth', 'portraitHeight']) delete v[k];
      continue;
    }
    const name = `${v.videoId}.jpg`;
    let present = Boolean(v.thumb) && existsSync(join(THUMBS, v.thumb));
    if (!present && existsSync(join(THUMBS, name))) { v.thumb = name; present = true; } // adopt a file that is already there
    const fresh = listed.has(v.videoId) || ALL || !present;
    if (fresh && s.outcome !== 'failed') {
      s.checkedThumbnails++;
      const got = await download(v.videoId, SIZES, landscape, v.thumbSize);
      if (got.kept) { if (present) s.thumbnailsKept.push(`${v.videoId} (${got.kept})`); else { delete v.thumb; s.thumbnailsPending.push(v.videoId); } }
      else if (!(present && v.thumbHash === got.hash)) {
        const first = !present || !v.thumbHash;
        if (!DRY) store(name, got.buf);
        Object.assign(v, { thumb: name, thumbHash: got.hash, thumbSize: got.size, thumbWidth: got.width, thumbHeight: got.height });
        if (!first) v.thumbUpdated = iso;
        (first ? s.thumbnails : s.thumbnailsChanged).push(v.videoId);
      }
    }
    // Shorts also get a portrait picture. Full-length videos never have one.
    const pname = `${v.videoId}-portrait.jpg`;
    if (v.kind !== 'short') { if (v.portrait) { if (!DRY) rmSync(join(THUMBS, v.portrait), { force: true }); for (const k of ['portrait', 'portraitHash', 'portraitWidth', 'portraitHeight']) delete v[k]; } continue; }
    let hasP = Boolean(v.portrait) && existsSync(join(THUMBS, v.portrait));
    if (!hasP && existsSync(join(THUMBS, pname))) { v.portrait = pname; hasP = true; }
    if ((listed.has(v.videoId) || ALL || !hasP) && s.outcome !== 'failed') {
      const got = await download(v.videoId, PORTRAIT, portrait, null);
      if (got.kept) { if (!hasP) delete v.portrait; }
      else if (!(hasP && v.portraitHash === got.hash)) {
        if (!DRY) store(pname, got.buf);
        Object.assign(v, { portrait: pname, portraitHash: got.hash, portraitWidth: got.width, portraitHeight: got.height });
        s.portraits.push(v.videoId);
      }
    }
  }

  // ---- 5. write and report
  const merged = [...byId.values()].sort((a, b) => (Date.parse(b.published || 0) - Date.parse(a.published || 0)) || (a.videoId < b.videoId ? -1 : 1));
  const after = JSON.stringify(merged);
  s.total = merged.length; s.public = merged.filter((v) => v.status !== 'removed' && v.status !== 'excluded').length;
  // checkedAt alone is bookkeeping: it must not cause a commit and a rebuild every 30 minutes.
  const strip = (j) => j.replace(/"checkedAt":"[^"]*",?/g, '');
  s.changed = strip(before) !== strip(after);
  if (s.changed && !DRY) writeFileSync(ARCHIVE, JSON.stringify(merged, null, 1) + '\n');
  if (DRY) s.dryRun = true;
  log(JSON.stringify(s));

  const md = [`### Video sync: ${s.outcome}`, '', `| | |`, `|---|---|`,
    ...Object.entries(s.sources).map(([k, v]) => `| Source: ${k} | ${v} |`),
    `| Public videos on the site | ${s.public} of ${s.total} archived |`,
    `| Added | ${s.added.join(', ') || 'none'} |`, `| Details updated | ${s.updated.join('; ') || 'none'} |`, `| Type corrected | ${s.retyped.join('; ') || 'none'} |`,
    `| Reported unavailable | ${s.unavailable.join('; ') || 'none'} |`, `| Unclear, left on the site | ${s.unsure.join(', ') || 'none'} |`, `| Kept off by the exclusion list | ${ex.known ? ex.ids.size : 'list unreadable'}${s.excluded.length ? ` (newly: ${s.excluded.join(', ')})` : ''}${s.included.length ? ` (back on: ${s.included.join(', ')})` : ''} |`, `| Removed from the site | ${s.removed.join('; ') || 'none'} |`, `| Restored | ${s.restored.join(', ') || 'none'} |`,
    `| Thumbnails new / changed / kept | ${s.thumbnails.length + s.portraits.length} / ${s.thumbnailsChanged.length} / ${s.thumbnailsKept.length} |`,
    `| Change to commit | ${s.changed ? 'yes' : 'no'} |`, '', ...s.notes.map((n) => `- ${n}`), ''].join('\n');
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (process.env.GITHUB_OUTPUT) {
    const what = [s.added.length && `${s.added.length} new`, s.updated.length && `${s.updated.length} updated`, s.removed.length && `${s.removed.length} removed`, s.restored.length && `${s.restored.length} restored`, s.excluded.length && `${s.excluded.length} excluded`, s.included.length && `${s.included.length} back on`, (s.thumbnails.length + s.thumbnailsChanged.length + s.portraits.length) && 'thumbnails'].filter(Boolean).join(', ') || 'details';
    const problem = s.outcome === 'ok' ? '' : [...Object.entries(s.sources).filter(([, v]) => /unavailable/.test(v)).map(([k, v]) => `${k}: ${v}`), ...s.notes].join(' | ').slice(0, 900);
    appendFileSync(process.env.GITHUB_OUTPUT, `changed=${s.changed}\noutcome=${s.outcome}\nwhat=${what}\nproblem=${problem.replace(/[\r\n]+/g, ' ')}\n`);
  }
}

// Run only when called as a script; the tests import the helpers above without starting a sync.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
