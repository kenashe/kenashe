// Tests for the video sync. Each one proves a claim made in docs/video-sync.md.
//   npm test          (or: node --test scripts/sync-videos.test.mjs)
// A local HTTP server plays the part of YouTube (feeds, oEmbed, the video page, the /shorts/ probe, thumbnails and
// the Data API). Every run works in a scratch folder; the real archive is never touched.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageInfo, summaryOf, parseFeed, videoIdOf, readWatchPage, retryFeed } from './sync-videos.mjs';

const run = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, 'sync-videos.mjs');
const FX = (n) => readFileSync(join(HERE, 'fixtures', `${n}.jpg`));
const A = FX('thumb-a'), B = FX('thumb-b'), SMALL = FX('thumb-small'), TALL = FX('portrait');

// ---- the pretend YouTube. `yt.videos` is the channel; everything the server says follows from it.
const yt = { videos: [], down: new Set(), thumbs: 'ok', pictures: {}, oembed: {}, hits: [], apiKeyOk: true };
const vid = (n) => `VID${String(n).padStart(8, '0')}`;
const make = (n, o = {}) => ({ n, id: vid(n), short: false, state: 'public', embed: true, title: `Test upload ${n}`, desc: 'A description long enough to count as a summary line.', ...o });
const channel = (ns, o = {}) => { yt.videos = ns.map((n) => make(n, o[n])); };
const set = (n, o) => Object.assign(yt.videos.find((v) => v.n === n), o);
const newest = (list) => [...list].sort((a, b) => b.n - a.n);
const entry = (v) => `<entry><id>yt:video:${v.id}</id><yt:videoId>${v.id}</yt:videoId><title>${v.title}</title>
<link rel="alternate" href="https://www.youtube.com/${v.short ? 'shorts/' : 'watch?v='}${v.id}"/><published>2027-${String(1 + Math.floor((v.n - 1) / 28)).padStart(2, '0')}-${String(1 + ((v.n - 1) % 28)).padStart(2, '0')}T12:00:00+00:00</published>
<media:group><media:description>${v.desc}</media:description></media:group></entry>`;
const feedXml = (list) => `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">${newest(list).slice(0, 15).map(entry).join('')}</feed>`;
const pub = () => yt.videos.filter((v) => v.state === 'public');

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); yt.hits.push(req.url);
  const send = (code, body = '', type = 'text/plain') => { res.writeHead(code, { 'content-type': type }); res.end(body); };
  if (u.pathname === '/feeds/videos.xml') {
    const pl = u.searchParams.get('playlist_id') || ''; const which = pl.startsWith('UULF') ? 'long' : pl.startsWith('UUSH') ? 'shorts' : 'channel';
    if ((yt.feedFailures?.[which] || 0) > 0) { yt.feedFailures[which]--; return send(503); }
    if (yt.down.has(which) || yt.down.has('feeds')) return send(503);
    if (yt.down.has('garbage')) return send(200, '<html>rate limited</html>', 'text/html');
    if (yt.down.has('truncated')) return send(200, '<feed><entry><yt:videoId>VID00000001</yt:videoId>', 'application/xml');
    if (yt.down.has('broken-entry')) return send(200, '<feed><entry><yt:videoId>VID00000001</yt:videoId><title>Wrong</title><published>2027-01-01</published><media:description>cut off</entry></feed>', 'application/xml');
    const list = which === 'long' ? pub().filter((v) => !v.short) : which === 'shorts' ? pub().filter((v) => v.short) : pub();
    return send(200, feedXml(list), 'application/xml');
  }
  if (u.pathname === '/oembed') {
    const id = new URL(u.searchParams.get('url')).searchParams.get('v'); const v = yt.videos.find((x) => x.id === id);
    if (yt.down.has('oembed')) return send(yt.oembedCode || 503);
    if (yt.oembed[id]) return send(yt.oembed[id]);
    if (!v || v.state === 'deleted') return send(404);
    if (v.state === 'private') return send(403);
    if (!v.embed) return send(401); // public, but the owner switched embedding off
    return send(200, '{}', 'application/json'); // public and unlisted both answer 200
  }
  if (u.pathname === '/watch') { // the video's own page: what YouTube's player says about it
    const v = yt.videos.find((x) => x.id === u.searchParams.get('v'));
    if (yt.watch === 'down') return send(503);
    const page = (status) => send(200, `<html><script>var ytInitialPlayerResponse = {"responseContext":{},"playabilityStatus":${JSON.stringify(status)},"x":1};</script></html>`, 'text/html');
    if (yt.watch === 'gone') return page({ status: 'ERROR', reason: 'This video is unavailable' });
    if (yt.watch === 'bot') return page({ status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you’re not a bot' });
    if (yt.watch === 'blank') return send(200, '<html><body>Before you continue to YouTube</body></html>', 'text/html'); // consent page: no player data
    if (yt.watch === 'wall') return page({ status: 'LOGIN_REQUIRED' }); // a sign-in wall that gives no reason
    if (!v || v.state === 'deleted') return page({ status: 'ERROR', reason: 'This video is unavailable' });
    if (v.state === 'private') return page({ status: 'LOGIN_REQUIRED', messages: ['This is a private video. Please sign in to verify that you may see it.'] });
    return page({ status: 'OK', playableInEmbed: v.embed });
  }
  const sh = u.pathname.match(/^\/shorts\/([\w-]{11})$/);
  if (sh) { const v = yt.videos.find((x) => x.id === sh[1]); if (v?.short) return send(200, 'ok'); res.writeHead(303, { location: `/watch?v=${sh[1]}` }); return res.end(); }
  const th = u.pathname.match(/^\/vi\/([\w-]{11})\/(\w+)\.jpg$/);
  if (th) {
    const [, id, size] = th; const v = yt.videos.find((x) => x.id === id); const jpeg = 'image/jpeg';
    if (yt.thumbs === 'down') return send(503);
    if (size.startsWith('oar')) return v?.short && size === 'oar2' ? send(200, TALL, jpeg) : send(404);
    const pic = yt.pictures[id] || A;
    if (yt.thumbs === 'hq-only' && size !== 'hqdefault') return send(404);
    if (yt.thumbs === 'grey' && size === 'maxresdefault') return send(200, Buffer.alloc(900), jpeg);       // YouTube's tiny placeholder
    if (yt.thumbs === 'truncated') return send(200, pic.subarray(0, Math.floor(pic.length * 0.6)), jpeg);     // connection cut part-way
    if (yt.thumbs === 'error-page') return send(200, Buffer.from('<html><body>' + 'Service temporarily unavailable. '.repeat(200) + '</body></html>'), jpeg);
    if (yt.thumbs === 'best-size-down') return size === 'maxresdefault' ? send(503) : send(200, SMALL, jpeg);
    return send(200, pic, jpeg);
  }
  if (u.pathname.startsWith('/api/')) {
    if (yt.down.has('api')) return send(500);
    if (u.searchParams.get('key') !== 'test-key') return send(403);
    const json = (o) => send(200, JSON.stringify(o), 'application/json');
    if (u.pathname === '/api/playlistItems') {
      const pl = u.searchParams.get('playlistId'); const list = newest(pub().filter((v) => (pl.startsWith('UUSH') ? v.short : !v.short)));
      const start = Number(u.searchParams.get('pageToken') || 0); const page = list.slice(start, start + 50);
      return json({ items: page.map((v) => ({ contentDetails: { videoId: v.id } })), ...(start + 50 < list.length ? { nextPageToken: String(start + 50) } : {}) });
    }
    if (u.pathname === '/api/videos') {
      const ids = u.searchParams.get('id').split(',');
      return json({ items: yt.videos.filter((v) => ids.includes(v.id) && v.state !== 'deleted').map((v) => ({ id: v.id, snippet: { title: v.title, description: v.desc, publishedAt: `2027-01-01T12:00:${String(v.n % 60).padStart(2, '0')}Z` }, status: { privacyStatus: v.state } })) });
    }
  }
  send(404);
});
let PORT;
before(async () => { await new Promise((r) => server.listen(0, '127.0.0.1', r)); PORT = server.address().port; });
after(() => server.close());

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'video-sync-'));
  Object.assign(yt, { videos: [], down: new Set(), thumbs: 'ok', pictures: {}, oembed: {}, hits: [], oembedCode: 0, watch: 'ok', feedFailures: {} });
  mkdirSync(join(dir, 'thumbs'));
  return { dir, archive: join(dir, 'videos.json'), thumbs: join(dir, 'thumbs'), exclusions: join(dir, 'video-exclusions.json'), clock: Date.parse('2027-06-01T00:00:00Z') };
}
// Each run is 30 minutes after the last one, like the schedule.
async function sync(s, extra = [], env = {}) {
  s.clock += 30 * 60 * 1000;
  const base = `http://127.0.0.1:${PORT}`;
  const { stdout } = await run('node', [SCRIPT, '--youtube', base, '--thumb-host', base, '--api', `${base}/api`, '--archive', s.archive, '--thumbs', s.thumbs, '--exclusions', s.exclusions,
    '--timeout', '1500', '--feed-retry-ms', '0', '--now', new Date(s.clock).toISOString(), ...extra], { env: { ...process.env, YOUTUBE_API_KEY: '', GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '', ...env } });
  return JSON.parse(stdout.trim().split('\n').pop().replace('[videos] ', ''));
}
const archiveOf = (s) => JSON.parse(readFileSync(s.archive, 'utf8'));
const rec = (s, n) => archiveOf(s).find((v) => v.videoId === vid(n));
const onSite = (s) => archiveOf(s).filter((v) => v.status !== 'removed' && v.status !== 'excluded').map((v) => v.videoId); // what src/lib/site-model.ts shows
const fileOf = (s, n) => readFileSync(join(s.thumbs, `${vid(n)}.jpg`));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const done = (s) => rmSync(s.dir, { recursive: true, force: true });
// A channel that grew over time: the keyless feeds only ever list the latest 15, so older videos are
// in the archive because an earlier run saw them.
async function grown(s, upTo, opts = {}) {
  for (let n = 10; ; n += 10) { channel(range(1, Math.min(n, upTo)), opts); await sync(s); if (n >= upTo) break; }
}

test('sync 1 · a newly published public video appears with its thumbnail; a second run changes nothing', async () => {
  const s = scratch(); channel([1, 2, 3]);
  let r = await sync(s);
  assert.equal(r.outcome, 'ok'); assert.equal(r.changed, true); assert.equal(r.total, 3);
  r = await sync(s); assert.equal(r.changed, false, 'nothing new: no commit, no rebuild');
  yt.videos.push(make(4)); r = await sync(s);
  assert.deepEqual(r.added, [vid(4)]); assert.equal(r.changed, true);
  const v = rec(s, 4);
  assert.equal(v.thumb, `${vid(4)}.jpg`); assert.ok(existsSync(join(s.thumbs, `${vid(4)}.jpg`)), 'thumbnail downloaded');
  assert.equal(v.status, 'public'); assert.equal(archiveOf(s)[0].videoId, vid(4), 'newest first');
  done(s);
});

test('sync 2 · the archive keeps every video after it leaves YouTube’s 15-item feeds', async () => {
  const s = scratch();
  channel(range(1, 15)); await sync(s);
  channel(range(1, 20)); await sync(s);            // 1–5 are no longer listed by the feed
  channel(range(1, 28)); const r = await sync(s);  // 6–13 too
  assert.equal(r.total, 28); assert.equal(r.public, 28);
  assert.equal(r.checkedAvailability, 13, 'the videos outside the feeds were checked individually and found public');
  assert.deepEqual(r.removed, []); assert.deepEqual(onSite(s).sort(), range(1, 28).map(vid).sort());
  done(s);
});

test('sync 3 · Shorts and full-length videos are told apart by YouTube’s own playlists; Shorts get a portrait picture', async () => {
  const s = scratch(); channel([1, 2, 3, 4], { 2: { short: true }, 4: { short: true } });
  let r = await sync(s);
  assert.deepEqual(archiveOf(s).map((v) => [v.videoId, v.kind]).sort(), [[vid(1), 'video'], [vid(2), 'short'], [vid(3), 'video'], [vid(4), 'short']]);
  assert.deepEqual(r.portraits.sort(), [vid(2), vid(4)]);
  assert.ok(existsSync(join(s.thumbs, `${vid(2)}-portrait.jpg`))); assert.ok(!existsSync(join(s.thumbs, `${vid(1)}-portrait.jpg`)), 'full-length videos have no portrait picture');
  assert.ok(rec(s, 2).portraitHeight > rec(s, 2).portraitWidth, 'the portrait picture really is portrait');
  assert.match(rec(s, 2).url, /\/shorts\//); assert.match(rec(s, 1).url, /watch\?v=/);
  // The Shorts playlist is unavailable for a run: a new Short is still recognised (channel feed link, then the /shorts/ probe).
  yt.down.add('shorts'); yt.videos.push(make(5, { short: true })); r = await sync(s);
  assert.equal(r.outcome, 'degraded'); assert.equal(rec(s, 5).kind, 'short');
  // A record with the wrong type is corrected, and its portrait picture is added or dropped to match.
  yt.down.clear(); const a = archiveOf(s); a.find((v) => v.videoId === vid(1)).kind = 'short'; a.find((v) => v.videoId === vid(1)).kindKnown = false; writeFileSync(s.archive, JSON.stringify(a));
  r = await sync(s);
  assert.deepEqual(r.retyped, [`${vid(1)} (short → video)`]); assert.equal(rec(s, 1).kind, 'video'); assert.equal(rec(s, 1).portrait, undefined);
  done(s);
});

test('sync 4 · a title or description changed on YouTube is updated; the picture is left alone', async () => {
  const s = scratch(); channel([1, 2]); await sync(s); const hash = rec(s, 1).thumbHash;
  set(1, { title: 'A better title' }); let r = await sync(s);
  assert.deepEqual(r.updated, [`${vid(1)} (title)`]); assert.deepEqual(r.thumbnailsChanged, []); assert.deepEqual(r.thumbnails, []);
  assert.equal(rec(s, 1).title, 'A better title'); assert.equal(rec(s, 1).thumbHash, hash); assert.equal(rec(s, 1).thumbUpdated, undefined); assert.ok(fileOf(s, 1).equals(A));
  set(2, { desc: 'A completely rewritten description for the second video.' }); r = await sync(s);
  assert.deepEqual(r.updated, [`${vid(2)} (summary)`]); assert.equal(rec(s, 2).summary, 'A completely rewritten description for the second video.');
  done(s);
});

test('sync 5 · a thumbnail changed on YouTube (title untouched) replaces the picture', async () => {
  const s = scratch(); channel([1, 2]); await sync(s);
  assert.ok(fileOf(s, 1).equals(A)); const title = rec(s, 1).title;
  yt.pictures[vid(1)] = B;                         // only the thumbnail changes
  let r = await sync(s);
  assert.deepEqual(r.thumbnailsChanged, [vid(1)]); assert.deepEqual(r.updated, []); assert.equal(r.changed, true);
  assert.ok(fileOf(s, 1).equals(B)); assert.ok(fileOf(s, 2).equals(A), 'the other video is untouched');
  assert.equal(rec(s, 1).title, title); assert.ok(rec(s, 1).thumbUpdated);
  r = await sync(s); assert.equal(r.changed, false);
  done(s);
});

test('sync 6 · a corrupt or failed thumbnail download is rejected and the last good picture stays', async () => {
  const s = scratch(); channel([1]); await sync(s); const beforeRun = readFileSync(s.archive, 'utf8');
  yt.pictures[vid(1)] = B;
  for (const mode of ['truncated', 'error-page', 'down', 'best-size-down']) {
    yt.thumbs = mode; const r = await sync(s);
    assert.equal(r.changed, false, `${mode}: nothing to commit`); assert.equal(r.thumbnailsKept.length, 1, `${mode}: reported as kept`);
    assert.ok(fileOf(s, 1).equals(A), `${mode}: picture A still in place`); assert.equal(readFileSync(s.archive, 'utf8'), beforeRun, `${mode}: archive untouched`);
    assert.deepEqual(readdirSync(s.thumbs), [`${vid(1)}.jpg`], `${mode}: no partial files left behind`);
  }
  yt.thumbs = 'ok'; const r = await sync(s);
  assert.deepEqual(r.thumbnailsChanged, [vid(1)]); assert.ok(fileOf(s, 1).equals(B));
  // A new video while the thumbnail host is down is archived without a picture and retried next run.
  yt.thumbs = 'down'; yt.videos.push(make(2)); let r2 = await sync(s);
  assert.deepEqual(r2.thumbnailsPending, [vid(2)]); assert.equal(rec(s, 2).thumb, undefined);
  yt.thumbs = 'grey'; r2 = await sync(s); assert.deepEqual(r2.thumbnails, [vid(2)], 'rejects the tiny grey placeholder and takes the next size'); assert.equal(rec(s, 2).thumbSize, 'sddefault');
  assert.equal(imageInfo(Buffer.from('<html>')), null); assert.equal(imageInfo(A.subarray(0, 5000)), null); assert.deepEqual(imageInfo(A).type, 'jpg');
  done(s);
});

test('sync 7 · an older video outside the feeds: its thumbnail is refreshed by --all, not by the ordinary run', async () => {
  const s = scratch(); await grown(s, 16); // video 1 is now outside the 15-item feed
  yt.pictures[vid(1)] = B;
  let r = await sync(s);
  assert.equal(r.checkedThumbnails, 15); assert.equal(r.changed, false); assert.ok(fileOf(s, 1).equals(A));
  r = await sync(s, ['--all']);
  assert.equal(r.checkedThumbnails, 16); assert.deepEqual(r.thumbnailsChanged, [vid(1)]); assert.ok(fileOf(s, 1).equals(B));
  done(s);
});

test('sync 8 · a deleted video is taken off the site after two separate confirmations, and its pictures go with it', async () => {
  const s = scratch(); channel([1, 2, 3, 4, 5], { 3: { short: true } }); await sync(s);
  set(3, { state: 'deleted' });
  let r = await sync(s);
  assert.equal(r.removed.length, 0, 'one report is not enough'); assert.match(r.unavailable[0], /first report/);
  assert.ok(onSite(s).includes(vid(3)), 'still shown after the first report'); assert.equal(r.changed, true, 'the report is recorded');
  r = await sync(s);
  assert.deepEqual(r.removed, [`${vid(3)} (deleted or not found)`]);
  assert.ok(!onSite(s).includes(vid(3)), 'no longer shown'); assert.equal(rec(s, 3).status, 'removed'); assert.ok(rec(s, 3).removedAt);
  assert.ok(!existsSync(join(s.thumbs, `${vid(3)}.jpg`)) && !existsSync(join(s.thumbs, `${vid(3)}-portrait.jpg`)), 'its pictures are deleted');
  assert.equal(rec(s, 3).thumb, undefined);
  r = await sync(s); assert.equal(r.changed, false, 'and it stays that way without further commits');
  // Two reports seconds apart (a manual re-run) do not count as two confirmations.
  set(4, { state: 'deleted' }); await sync(s); s.clock -= 29 * 60 * 1000; r = await sync(s);
  assert.equal(r.removed.length, 0, 'too soon to confirm'); r = await sync(s); assert.equal(r.removed.length, 1);
  done(s);
});

test('sync 9 · a video made private is removed the same way, and comes back by itself if made public again', async () => {
  const s = scratch(); channel([1, 2, 3, 4]); await sync(s);
  set(2, { state: 'private' }); await sync(s); let r = await sync(s);
  assert.deepEqual(r.removed, [`${vid(2)} (private)`]); assert.ok(!onSite(s).includes(vid(2)));
  set(2, { state: 'public' }); r = await sync(s);
  assert.deepEqual(r.restored, [vid(2)]); assert.ok(onSite(s).includes(vid(2))); assert.equal(rec(s, 2).status, 'public');
  assert.ok(existsSync(join(s.thumbs, `${vid(2)}.jpg`)), 'its thumbnail is fetched again');
  // A video reported once and then fine again is simply cleared.
  set(3, { state: 'private' }); await sync(s); set(3, { state: 'public' }); r = await sync(s);
  assert.equal(rec(s, 3).unavailable, undefined); assert.equal(r.removed.length, 0);
  done(s);
});

test('sync 10 · temporary failures never remove a valid video', async () => {
  const s = scratch(); await grown(s, 20); await sync(s); const beforeRun = readFileSync(s.archive, 'utf8');
  // All three feeds down, repeatedly.
  yt.down.add('feeds');
  for (let i = 0; i < 4; i++) { const r = await sync(s); assert.equal(r.outcome, 'failed'); assert.equal(r.changed, false); assert.deepEqual(r.removed, []); assert.equal(readFileSync(s.archive, 'utf8'), beforeRun); }
  // Feeds answer with something that is not a feed.
  yt.down.clear(); yt.down.add('garbage'); let r = await sync(s);
  assert.equal(r.outcome, 'failed'); assert.equal(readFileSync(s.archive, 'utf8'), beforeRun, 'garbage is not mistaken for an empty channel');
  yt.down.clear(); yt.down.add('truncated'); r = await sync(s);
  assert.equal(r.outcome, 'failed'); assert.equal(readFileSync(s.archive, 'utf8'), beforeRun, 'truncated feeds never count as empty listings');
  yt.down.clear(); yt.down.add('broken-entry'); r = await sync(s);
  assert.equal(r.outcome, 'failed'); assert.equal(readFileSync(s.archive, 'utf8'), beforeRun, 'incomplete entries do not change metadata');
  // The status check fails (5xx, rate limit) for videos outside the feeds, run after run: nothing is reported or removed.
  yt.down.clear(); yt.down.add('oembed');
  for (const code of [500, 503, 429, 502]) { yt.oembedCode = code; r = await sync(s); assert.deepEqual(r.removed, []); assert.deepEqual(r.unavailable, []); assert.equal(r.public, 20); assert.equal(r.changed, false); }
  assert.ok(r.notes.some((n) => /could not check/.test(n)));
  // One feed missing: the others are used, nothing is removed, and the run says it was degraded.
  yt.down.clear(); yt.down.add('long'); r = await sync(s);
  assert.equal(r.outcome, 'degraded'); assert.deepEqual(r.removed, []); assert.equal(r.public, 20);
  // An unreachable host behaves the same as a failing one.
  const { stdout } = await run('node', [SCRIPT, '--youtube', 'http://127.0.0.1:1', '--thumb-host', 'http://127.0.0.1:1', '--archive', s.archive, '--thumbs', s.thumbs, '--timeout', '800', '--feed-retry-ms', '0'], { env: { ...process.env, YOUTUBE_API_KEY: '', GITHUB_OUTPUT: '' } });
  assert.match(stdout, /"outcome":"failed"/); assert.equal(readFileSync(s.archive, 'utf8'), beforeRun);
  done(s);
});

test('sync 11 · if a large share of the archive looks gone at once, nothing is removed and the run asks for a look', async () => {
  const s = scratch(); await grown(s, 30);
  // YouTube starts answering "not found" for every older video and shows its bot check on their pages
  // (a block that looks like deletion). Nothing confirms they are gone, so no removal even starts.
  for (const n of range(1, 15)) yt.oembed[vid(n)] = 404; yt.watch = 'bot';
  await sync(s); let r = await sync(s);
  assert.equal(r.outcome, 'attention'); assert.deepEqual(r.removed, []); assert.deepEqual(r.unavailable, []); assert.equal(r.unsure.length, 15); assert.equal(r.public, 30);
  yt.oembed = {}; yt.watch = 'ok'; r = await sync(s); assert.equal(r.outcome, 'ok'); assert.equal(r.public, 30); assert.ok(archiveOf(s).every((v) => !v.unavailable && !v.unsure));
  // The stronger case: the videos' own pages say "unavailable" too, for half the archive at once
  // (an outage on YouTube's side that reads exactly like deletion). The mass-removal guard holds.
  for (const n of range(1, 15)) yt.oembed[vid(n)] = 404; yt.watch = 'gone';
  await sync(s); r = await sync(s);
  assert.equal(r.outcome, 'attention'); assert.deepEqual(r.removed, []); assert.equal(r.public, 30); assert.match(r.notes.join(' '), /Nothing was removed/);
  r = await sync(s); assert.deepEqual(r.removed, [], 'it keeps holding'); assert.equal(r.outcome, 'attention');
  yt.oembed = {}; yt.watch = 'ok'; r = await sync(s); assert.equal(r.outcome, 'ok'); assert.equal(r.public, 30); assert.ok(archiveOf(s).every((v) => !v.unavailable));
  // A real clean-out can be confirmed on purpose.
  for (const n of range(1, 15)) set(n, { state: 'deleted' });
  await sync(s); await sync(s); r = await sync(s, ['--allow-mass-removal']);
  assert.equal(r.removed.length, 15); assert.equal(r.public, 15);
  done(s);
});

test('sync 12 · duplicate records are impossible: one record per video id, whatever the sources say', async () => {
  const s = scratch(); channel([1, 2, 3], { 2: { short: true } });
  await sync(s); await sync(s); // every video is in the channel feed and in a playlist feed
  let ids = archiveOf(s).map((v) => v.videoId); assert.equal(new Set(ids).size, ids.length); assert.equal(ids.length, 3);
  // An archive that already contains a duplicate (a bad merge, a hand edit) is repaired.
  const a = archiveOf(s); writeFileSync(s.archive, JSON.stringify([...a, { ...a[0], title: 'duplicate' }, { videoId: 'not-an-id', title: 'junk' }]));
  const r = await sync(s);
  assert.equal(r.duplicatesDropped, 2); ids = archiveOf(s).map((v) => v.videoId); assert.deepEqual(ids.sort(), [vid(1), vid(2), vid(3)]); assert.equal(r.changed, true);
  assert.ok(!archiveOf(s).some((v) => v.title === 'duplicate'));
  done(s);
});

test('sync 13 · with a YouTube API key: the whole channel is listed, privacy is exact, and an API outage falls back safely', async () => {
  const s = scratch(); channel(range(1, 70), Object.fromEntries(range(1, 70).filter((n) => n % 5 === 0).map((n) => [n, { short: true }])));
  const key = { YOUTUBE_API_KEY: 'test-key' };
  let r = await sync(s, [], key);
  assert.equal(r.outcome, 'ok'); assert.match(r.sources.api, /ok \(56 full-length, 14 Shorts\)/); assert.equal(r.total, 70, 'all 70 videos, not just the latest 15');
  assert.ok(!yt.hits.some((h) => h.startsWith('/feeds/')), 'the feeds are not needed when the API answers');
  assert.equal(archiveOf(s).filter((v) => v.kind === 'short').length, 14);
  // An old video's title changes: the API reports it (the feeds would not).
  set(3, { title: 'Old video, new title' }); r = await sync(s, [], key); assert.deepEqual(r.updated, [`${vid(3)} (title)`]);
  // Unlisted and private are both "not public": removed after two confirmations. (Without a key, unlisted cannot be detected.)
  set(7, { state: 'unlisted' }); set(8, { state: 'private' }); set(9, { state: 'deleted' });
  await sync(s, [], key); r = await sync(s, [], key);
  assert.deepEqual(r.removed.sort(), [`${vid(7)} (unlisted on YouTube)`, `${vid(8)} (private on YouTube)`, `${vid(9)} (deleted or not found)`]); assert.equal(r.public, 67);
  // The API fails: the keyless feeds are used for this run, the run is marked degraded, and nothing is removed.
  yt.down.add('api'); r = await sync(s, [], key);
  assert.equal(r.outcome, 'degraded'); assert.match(r.sources.api, /unavailable/); assert.deepEqual(r.removed, []); assert.equal(r.public, 67);
  // A wrong key behaves the same way.
  yt.down.clear(); r = await sync(s, [], { YOUTUBE_API_KEY: 'wrong' }); assert.equal(r.outcome, 'degraded'); assert.equal(r.public, 67);
  done(s);
});

test('sync 14 · --dry-run reports and writes nothing; GitHub Actions gets the outputs the workflow uses', async () => {
  const s = scratch(); channel([1, 2]);
  let r = await sync(s, ['--dry-run']);
  assert.equal(r.dryRun, true); assert.equal(r.changed, true); assert.ok(!existsSync(s.archive)); assert.deepEqual(readdirSync(s.thumbs), []);
  const out = join(s.dir, 'out.txt'), sum = join(s.dir, 'summary.md'); writeFileSync(out, ''); writeFileSync(sum, '');
  r = await sync(s, [], { GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: sum });
  assert.match(readFileSync(out, 'utf8'), /changed=true\noutcome=ok\nwhat=2 new, thumbnails\nproblem=\n/);
  assert.match(readFileSync(sum, 'utf8'), /### Video sync: ok/);
  yt.down.add('feeds'); writeFileSync(out, ''); r = await sync(s, [], { GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: sum });
  assert.match(readFileSync(out, 'utf8'), /changed=false\noutcome=failed\n/); assert.match(readFileSync(out, 'utf8'), /problem=channel: unavailable/);
  // A corrupt archive stops the run (exit 2) without overwriting the file.
  writeFileSync(s.archive, '{not json'); await assert.rejects(sync(s), (e) => e.code === 2); assert.equal(readFileSync(s.archive, 'utf8'), '{not json');
  done(s);
});

test('sync 15 · small rules: the summary line, feed parsing', () => {
  assert.equal(summaryOf('Short line\nhttps://example.com/a-long-link-that-is-not-a-sentence\nThis is the first real sentence of the description.\nMore'), 'This is the first real sentence of the description.');
  assert.equal(summaryOf(''), '');
  assert.throws(() => parseFeed('<html>no</html>'));
  // The exclusion list accepts an id or any usual YouTube address, as a string or as { video, note }.
  for (const e of ['VID00000007', 'https://www.youtube.com/watch?v=VID00000007', 'https://youtu.be/VID00000007?t=3', 'https://www.youtube.com/shorts/VID00000007', 'https://youtube.com/watch?feature=share&v=VID00000007', { video: ' VID00000007 ', note: 'why' }]) assert.equal(videoIdOf(e), 'VID00000007');
  for (const e of ['', 'VID7', 'https://example.com/watch?v=VID00000007', 'https://www.youtube.com/@KenAshe', null, {}, 42]) assert.equal(videoIdOf(e), null);
  // The video page: only a clear statement counts.
  const pg = (o) => `x"playabilityStatus":${JSON.stringify(o)}`;
  assert.equal(readWatchPage(pg({ status: 'OK' })).state, 'public');
  assert.equal(readWatchPage(pg({ status: 'LOGIN_REQUIRED', messages: ['This is a private video.'] })).state, 'gone');
  assert.equal(readWatchPage(pg({ status: 'ERROR', reason: 'This video is unavailable' })).state, 'gone');
  assert.equal(readWatchPage(pg({ status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you’re not a bot' })).state, 'unknown');
  assert.equal(readWatchPage(pg({ status: 'UNPLAYABLE', reason: 'Not available in your country' })).state, 'unknown');
  assert.equal(readWatchPage('<html>consent</html>').state, 'unknown');
  assert.deepEqual(parseFeed('<feed xmlns="x"></feed>'), []);
});

test('sync 16 · a public video with embedding switched off is never removed; an unclear answer keeps the video and asks for a look', async () => {
  const s = scratch(); await grown(s, 20);
  // Video 3 is older than the feeds reach. Its owner switches embedding off: oEmbed now refuses it.
  set(3, { embed: false });
  let r;
  for (let i = 0; i < 4; i++) { r = await sync(s); assert.deepEqual(r.removed, []); assert.deepEqual(r.unavailable, []); assert.equal(r.outcome, 'ok'); assert.equal(r.public, 20); }
  assert.ok(r.notes.some((n) => /embedding switched off; kept/.test(n))); assert.equal(rec(s, 3).status, 'public'); assert.equal(r.changed, false, 'and it causes no commits');
  // YouTube answers the video page with its bot check: now nothing says whether it is private or just not embeddable.
  yt.watch = 'bot';
  for (let i = 0; i < 5; i++) { r = await sync(s); assert.deepEqual(r.removed, []); assert.deepEqual(r.unsure, [vid(3)]); assert.equal(r.outcome, 'attention'); assert.ok(onSite(s).includes(vid(3))); }
  assert.match(r.notes.join(' '), /left on the site/); assert.match(r.notes.join(' '), /video-exclusions\.json/); assert.equal(r.changed, false, 'recorded once, not on every run');
  assert.ok(existsSync(join(s.thumbs, `${vid(3)}.jpg`)), 'its picture is kept');
  // The same unclear answer for a video that really is private: still kept. Conservative on purpose.
  set(4, { state: 'private' }); for (let i = 0; i < 3; i++) r = await sync(s);
  assert.deepEqual(r.removed, []); assert.deepEqual(r.unsure.sort(), [vid(3), vid(4)]); assert.equal(r.public, 20);
  // The video page is unreachable altogether: same result.
  yt.watch = 'down'; r = await sync(s); assert.deepEqual(r.removed, []); assert.equal(r.unsure.length, 2);
  // Once YouTube answers clearly, each is settled: 3 is public, 4 is private and goes after two confirmations.
  yt.watch = 'ok'; r = await sync(s);
  assert.equal(rec(s, 3).unsure, undefined); assert.deepEqual(r.unsure, []); assert.match(r.unavailable[0], /private; first report/);
  r = await sync(s); assert.deepEqual(r.removed, [`${vid(4)} (private)`]); assert.equal(r.public, 19); assert.ok(onSite(s).includes(vid(3)));
  r = await sync(s); assert.equal(r.outcome, 'ok');
  // An unclear answer in the middle of a removal cancels it rather than completing it.
  set(5, { state: 'private' }); await sync(s); yt.watch = 'bot'; r = await sync(s); assert.deepEqual(r.removed, []); assert.equal(rec(s, 5).unavailable, undefined);
  done(s);
});

test('sync 17 · the exclusion list keeps a public video off the site, and no later sync restores it', async () => {
  const s = scratch(); channel([1, 2, 3, 4, 5, 6], { 3: { short: true } });
  const list = (l) => writeFileSync(s.exclusions, typeof l === 'string' ? l : JSON.stringify(l));
  // Excluded before the sync ever saw them: never added, no pictures downloaded.
  list(['https://www.youtube.com/watch?v=' + vid(2), { video: vid(4), note: 'not for the site' }]);
  let r = await sync(s);
  assert.equal(r.outcome, 'ok'); assert.deepEqual(onSite(s).sort(), [vid(1), vid(3), vid(5), vid(6)]); assert.equal(rec(s, 2), undefined);
  assert.ok(!existsSync(join(s.thumbs, `${vid(2)}.jpg`)) && !existsSync(join(s.thumbs, `${vid(4)}.jpg`)));
  // Excluded after it was already on the site (a Short, with both pictures): taken off, pictures deleted.
  list([vid(2), vid(4), `https://www.youtube.com/shorts/${vid(3)}`]);
  r = await sync(s);
  assert.deepEqual(r.excluded, [vid(3)]); assert.equal(rec(s, 3).status, 'excluded'); assert.ok(!onSite(s).includes(vid(3))); assert.equal(r.public, 3);
  assert.ok(!existsSync(join(s.thumbs, `${vid(3)}.jpg`)) && !existsSync(join(s.thumbs, `${vid(3)}-portrait.jpg`)));
  // It stays off: ordinary runs, --all, a title change on YouTube, new uploads, the API path. Nothing restores it.
  set(3, { title: 'Retitled on YouTube' }); yt.videos.push(make(7));
  for (const [extra, env] of [[[], {}], [['--all'], {}], [[], { YOUTUBE_API_KEY: 'test-key' }], [[], {}]]) {
    r = await sync(s, extra, env);
    assert.deepEqual(r.restored, []); assert.equal(rec(s, 3).status, 'excluded'); assert.equal(rec(s, 2), undefined); assert.ok(!existsSync(join(s.thumbs, `${vid(3)}.jpg`)));
  }
  assert.deepEqual(onSite(s).sort(), [vid(1), vid(5), vid(6), vid(7)], 'new uploads still arrive'); r = await sync(s); assert.equal(r.changed, false, 'and it causes no further commits');
  // An exclusion file that cannot be read lets nothing back in, and says so.
  list('[ "' + vid(2) + '", ');
  r = await sync(s); assert.equal(r.outcome, 'attention'); assert.match(r.notes.join(' '), /cannot be read/); assert.equal(rec(s, 3).status, 'excluded'); assert.deepEqual(r.included, []);
  // An entry that is not a video is reported instead of silently ignored.
  list([vid(2), vid(3), vid(4), 'the one about domains']);
  r = await sync(s); assert.equal(r.outcome, 'attention'); assert.match(r.notes.join(' '), /no effect: "the one about domains"/); assert.equal(rec(s, 3).status, 'excluded');
  // Taken off the list: it comes back by itself, with its current title and fresh pictures.
  list([vid(2), vid(4)]);
  r = await sync(s); assert.equal(r.outcome, 'ok'); assert.deepEqual(r.included, [vid(3)]); assert.equal(rec(s, 3).status, 'public'); assert.equal(rec(s, 3).title, 'Retitled on YouTube');
  assert.ok(existsSync(join(s.thumbs, `${vid(3)}.jpg`)) && existsSync(join(s.thumbs, `${vid(3)}-portrait.jpg`)));
  // No list at all is the same as an empty one.
  rmSync(s.exclusions); r = await sync(s); assert.equal(r.outcome, 'ok'); assert.equal(r.public, 7);
  done(s);
});

test('sync 18 · “no such video” (HTTP 404 or 400) followed by a bot check or an unreadable page never removes a video', async () => {
  for (const code of [404, 400]) {
    const s = scratch(); await grown(s, 20);
    // Video 3 is older than the feeds reach and perfectly public. YouTube's lookup wrongly answers
    // "no such video" for it, and the video's own page shows the bot check instead of the video.
    yt.oembed[vid(3)] = code; yt.watch = 'bot';
    let r;
    for (let i = 0; i < 6; i++) {
      r = await sync(s);
      assert.deepEqual(r.removed, [], `HTTP ${code} + bot check: nothing removed (run ${i + 1})`); assert.deepEqual(r.unavailable, [], 'and no removal is started');
      assert.deepEqual(r.unsure, [vid(3)]); assert.equal(r.outcome, 'attention', 'the run asks for a look'); assert.ok(onSite(s).includes(vid(3))); assert.equal(r.public, 20);
    }
    assert.equal(rec(s, 3).status, 'public'); assert.equal(rec(s, 3).unavailable, undefined); assert.ok(rec(s, 3).unsure.reason.includes(`HTTP ${code}`));
    assert.ok(existsSync(join(s.thumbs, `${vid(3)}.jpg`)), 'its picture is kept'); assert.equal(r.changed, false, 'recorded once, not on every run');
    // The same when the page cannot be read at all: an error status, a page with no player data, and a sign-in wall that gives no reason.
    yt.watch = 'down'; r = await sync(s); assert.deepEqual(r.removed, []); assert.deepEqual(r.unsure, [vid(3)]);
    yt.watch = 'blank'; r = await sync(s); assert.deepEqual(r.removed, []); assert.deepEqual(r.unsure, [vid(3)]);
    yt.watch = 'wall'; r = await sync(s); assert.deepEqual(r.removed, []); assert.deepEqual(r.unsure, [vid(3)]); assert.deepEqual(r.unavailable, []);
    // A video that really was deleted, seen through the bot check: also kept and flagged. Conservative on purpose.
    yt.watch = 'bot'; set(4, { state: 'deleted' }); for (let i = 0; i < 3; i++) r = await sync(s);
    assert.deepEqual(r.removed, []); assert.deepEqual(r.unsure.sort(), [vid(3), vid(4)]); assert.equal(r.public, 20);
    // A removal already in progress is cancelled by an unclear answer, not completed by it.
    yt.watch = 'ok'; set(5, { state: 'deleted' }); r = await sync(s); assert.ok(r.unavailable.some((u) => u.startsWith(vid(5)) && /first report/.test(u)));
    yt.watch = 'bot'; r = await sync(s); assert.deepEqual(r.removed, []); assert.equal(rec(s, 5).unavailable, undefined); assert.ok(onSite(s).includes(vid(5)));
    // Once the video's page answers clearly, each is settled: 3 is public again without anyone touching it; 4 and 5 go after two confirmations.
    yt.watch = 'ok'; delete yt.oembed[vid(3)]; r = await sync(s);
    assert.equal(rec(s, 3).unsure, undefined); assert.deepEqual(r.unsure, []); assert.equal(r.removed.length, 0);
    r = await sync(s); assert.deepEqual(r.removed.sort(), [`${vid(4)} (deleted or not found)`, `${vid(5)} (deleted or not found)`]); assert.ok(onSite(s).includes(vid(3))); assert.equal(r.public, 18);
    // History is kept: the removed videos still have their records.
    assert.equal(rec(s, 4).status, 'removed'); assert.equal(archiveOf(s).length, 20);
    done(s);
  }
});


test('feed retries · transient 503 and timeouts recover, bounded without touching the archive', async () => {
  const waits = []; let calls = 0;
  const r = await retryFeed(async () => { calls++; if (calls === 1) return { status: 503 }; if (calls === 2) { const e = new Error('timeout'); e.name = 'TimeoutError'; throw e; } return { status: 200, body: '<feed></feed>' }; }, { baseMs: 1000, random: () => 0.5, sleep: async (ms) => waits.push(ms) });
  assert.equal(r.attempts, 3); assert.equal(calls, 3); assert.deepEqual(waits, [1000, 2000]);
});

test('feed retries · exhausted 503, non-retryable 403 and Retry-After are handled conservatively', async () => {
  let calls = 0; const waits = [];
  await assert.rejects(retryFeed(async () => { calls++; return { status: 503 }; }, { baseMs: 1, sleep: async () => {}, random: () => 0.5 }), /HTTP 503 after 3 attempts/); assert.equal(calls, 3);
  calls = 0; await assert.rejects(retryFeed(async () => { calls++; return { status: 403 }; }, { sleep: async () => {} }), /HTTP 403 after 1 attempt/); assert.equal(calls, 1);
  calls = 0; await retryFeed(async () => ++calls === 1 ? { status: 429, retryAfter: '4' } : { status: 200 }, { baseMs: 1, sleep: async (ms) => waits.push(ms) }); assert.deepEqual(waits, [4000]);
  calls = 0; await assert.rejects(retryFeed(async () => { calls++; return { status: 429, retryAfter: '120' }; }, { sleep: async () => {} }), /Retry-After exceeds retry budget/); assert.equal(calls, 1);
});


test('sync feed retry · a temporary Short feed outage still imports and classifies the new Short', async () => {
  const s = scratch(); channel([1], { 1: { short: true } }); yt.feedFailures.shorts = 2;
  const r = await sync(s);
  assert.equal(r.outcome, 'ok'); assert.match(r.sources.shorts, /3 attempts/);
  assert.deepEqual(r.added, [vid(1)]); assert.equal(rec(s, 1).kind, 'short');
  assert.ok(existsSync(join(s.thumbs, `${vid(1)}-portrait.jpg`)));
  assert.equal(yt.hits.filter((h) => h.includes('playlist_id=UUSH')).length, 3);
  done(s);
});


test('feed retries · Retry-After HTTP dates and cumulative wait budget are respected', async () => {
  const waits = []; let calls = 0;
  const now = Date.parse('2026-12-18T00:00:00Z');
  await retryFeed(async () => ++calls === 1 ? { status: 503, retryAfter: 'Fri, 18 Dec 2026 00:00:04 GMT' } : { status: 200 }, { now: () => now, sleep: async ms => waits.push(ms), baseMs: 1 });
  assert.deepEqual(waits, [4000]);
  calls = 0; await assert.rejects(retryFeed(async () => { calls++; return { status: 503, retryAfter: '30' }; }, { sleep: async () => {} }), /Retry-After exceeds retry budget/); assert.equal(calls, 2);
  calls = 0; await assert.rejects(retryFeed(async () => { calls++; return { status: 429, retryAfter: '9'.repeat(400) }; }, { sleep: async () => {} }), /Retry-After exceeds retry budget/); assert.equal(calls, 1);
});


test('feed parser accepts entry attributes rather than silently dropping an upload', () => {
  const xml = feedXml([make(1)]).replace('<entry>', '<entry xml:lang="en">');
  assert.equal(parseFeed(xml)[0].videoId, vid(1));
});
