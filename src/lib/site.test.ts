// Tests for the 2026-11 creator-site redesign: the content model's rules, the approved wording, and
// the things this migration promised not to touch.   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { model, plain, slugOf, type Settings, type VideoRecord, videoIdOf } from './site-model.ts';
import { buildingCards } from '../data/building-cards.ts';
import { projects as allProjects } from '../data/builds.ts';
import { essays, DEFAULT_AUTHORSHIP } from '../data/writing.ts';
import { home } from '../data/home.ts';
import { NAV, SOCIAL, FOLLOW, SITE_TITLE, SITE_DESCRIPTION } from '../consts.ts';
import { personKenAshe, websiteKenAshe } from '../data/schema.ts';
import { credentialTiers } from '../data/credentials.ts';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const archive = JSON.parse(read('src/data/videos.json')) as VideoRecord[];
const none: Settings = { featured: null, homeProjects: [], hide: [], corrections: {} };
const site = (settings: Partial<Settings> = {}, videos = archive, projects = buildingCards) =>
  model({ projects, essays, videos, settings: { ...none, ...settings }, defaultAuthorship: DEFAULT_AUTHORSHIP });
const flat = (s: string) => s.replace(/\s+/g, ' ');

test('approved wording is used exactly on the homepage, with the aside inside the headline', () => {
  const page = flat(read('src/pages/index.astro'));
  assert.ok(page.includes('<p class="k-eyebrow">AI creator and builder</p> <h1>Ken Ashe</h1>'));
  assert.ok(page.includes('<p class="k-headline"> <span>Making sense of AI.</span> <span>Making things with it.</span> <span class="k-headline-aside">Occasionally getting carried away.</span> </p>'));
  assert.equal(page.split('Occasionally getting carried away.').length - 1, 1, 'the aside appears once');
  assert.ok(page.includes('I explain AI in plain English and put it to work on real projects, from apps and videos to new business ideas. Follow along to learn something useful and see what I try next.'));
  assert.ok(page.includes('<a class="k-btn k-solid" href="/videos/">Watch my videos'));
  assert.ok(page.includes('<a class="k-btn k-line" href="/building/">Explore my projects'));
  assert.ok(page.indexOf('Explore my projects') < page.indexOf('<FollowRow icons />'), 'the social row sits beneath the two buttons');
  assert.ok(page.includes('I also run <a href="https://luckydomains.io/" rel="noopener">Lucky Domains</a>, a digital presence studio for the AI era.'));
  assert.ok(!/filmmak/i.test(page));
});

test('navigation is Projects, Videos, Writing, About; Newsroom and the Digest are in the footer only', () => {
  assert.deepEqual(NAV, [
    { label: 'Projects', href: '/building/' }, { label: 'Videos', href: '/videos/' },
    { label: 'Writing', href: '/writing/' }, { label: 'About', href: '/about/' },
  ]);
  const footer = read('src/components/Footer.astro');
  for (const href of ['/newsroom/', '/newsroom/#media-kit', '/blog/', '/topics/', '/work/', '/privacy/', '/terms/', '/disclosure/', '/writing/rss.xml', '/rss.xml'])
    assert.ok(footer.includes(`href="${href}"`), `footer links ${href}`);
  assert.ok(footer.includes('Digital presence studio.'));
  assert.ok(read('src/utils/digest-status.ts').includes('Automated articles. Publishing is paused.'));
  const header = read('src/components/Header.astro');
  assert.ok(!/newsroom|\/blog\//i.test(header));
  const homepage = read('src/pages/index.astro');
  assert.ok(!/\/blog\/|getCollection/.test(homepage), 'the homepage does not list Digest articles');
});

test('the social row uses the six verified profile addresses, in the requested order', () => {
  assert.deepEqual(FOLLOW.map((f) => f.label), ['YouTube', 'X', 'LinkedIn', 'Instagram', 'TikTok', 'Facebook']);
  assert.deepEqual(FOLLOW.map((f) => f.href), [
    'https://www.youtube.com/@KenAshe', 'https://x.com/kenashe', 'https://www.linkedin.com/in/kenashe',
    'https://www.instagram.com/ken.ashe/', 'https://www.tiktok.com/@ken.ashe', 'https://www.facebook.com/kenasheai/',
  ]);
  for (const f of FOLLOW) assert.ok(personKenAshe.sameAs.includes(f.href), `${f.label} is one of the profiles declared in the Person record`);
  assert.equal(new Set(SOCIAL.map((s) => s.href)).size, SOCIAL.length);
  const row = read('src/components/site/FollowRow.astro');
  assert.ok(row.includes('aria-label={`Ken Ashe on ${f.label}`}'), 'icon links are named for screen readers');
});

test('with no choice made, the newest full-length video is featured and labelled “Latest video”', () => {
  const s = site();
  assert.equal(s.featured!.type, 'video'); assert.equal(s.featuredMode, 'automatic'); assert.equal(s.featuredLabel, 'Latest video');
  assert.equal(s.featured!.id, s.long[0].id); assert.notEqual((s.featured as { kind: string }).kind, 'short', 'a Short is never the latest video');
  assert.equal(s.featured!.dateLabel, s.long[0].dateLabel);
  // The real settings file makes no choice today.
  assert.equal(home.featured, null); assert.deepEqual(home.homeProjects, []); assert.deepEqual(home.hide, []);
});

test('a chosen piece is “Featured”, with its own date; “Latest video” is never used for a manual pick', () => {
  const older = site().long[3];
  let s = site({ featured: older.id });
  assert.equal(s.featuredLabel, 'Featured video'); assert.equal(s.featured!.id, older.id); assert.equal(s.featured!.dateLabel, older.dateLabel);
  s = site({ featured: site().long[0].id }); assert.equal(s.featuredLabel, 'Featured video', 'even when the pick happens to be the newest');
  s = site({ featured: 'building:zerohuman' }); assert.equal(s.featuredLabel, 'Featured project'); assert.equal(s.featured!.dateLabel, 'Nov 2026');
  s = site({ featured: `writing:${essays[0].slug}` }); assert.equal(s.featuredLabel, 'Featured essay'); assert.equal(s.featured!.dateLabel, essays[0].date);
});

test('homepage settings can never produce a broken link: with a page, without a write-up, mistyped, hidden', () => {
  // 1. a project with a page
  let s = site({ featured: 'building:zerohuman', homeProjects: ['building:vetstack'] });
  assert.equal(s.featured!.route, '/building/zerohuman/'); assert.equal(s.homeProjects[0].route, '/building/vetstack/'); assert.deepEqual(s.warnings, []);
  // 2. a project without a write-up: shown, deliberately without a link
  const noPage = site().projects.find((p) => !p.route)!;
  s = site({ featured: noPage.id, homeProjects: [noPage.id] });
  assert.equal(s.featured!.id, noPage.id); assert.equal(s.featured!.route, null); assert.deepEqual(s.warnings, []);
  // 3. a mistyped id: ignored with a message, automatic choice used
  s = site({ featured: 'building:zero-human', homeProjects: ['building:nope', 'video:zerohuman', 'writing:' + essays[0].slug] });
  assert.equal(s.featuredLabel, 'Latest video'); assert.equal(s.homeProjects.length, 3); assert.equal(s.warnings.length, 4);
  assert.match(s.warnings[0], /does not match any project, essay or video/); assert.match(s.warnings.join(' '), /is not a project/);
  // 4. a hidden item: left out, with a message; the automatic choice fills in
  s = site({ featured: 'building:zerohuman', homeProjects: ['building:zerohuman'], hide: ['building:zerohuman'] });
  assert.notEqual(s.featured!.id, 'building:zerohuman'); assert.ok(!s.homeProjects.some((p) => p.id === 'building:zerohuman')); assert.match(s.warnings.join(' '), /also listed under hide/);
  // In every case, every route is a real path or null, never the text "null" or "undefined".
  for (const x of [site(), s]) for (const i of [x.featured!, ...x.homeProjects, ...x.homeVideos, ...x.homeWriting]) assert.ok(i.route === null || /^\/[a-z]/.test(i.route), `${i.id} → ${i.route}`);
  const card = read('src/components/site/ProjectCard.astro');
  assert.ok(card.includes("const Tag = href ? 'a' : 'div';"), 'a project without a page is drawn as a plain block, not a link');
});

test('hiding an item removes it from the homepage only; its page and its list entries stay', () => {
  const base = site(); const id = base.homeProjects[0].id; const vidId = base.featured!.id; const essayId = base.homeWriting[0].id;
  const s = site({ hide: [id, vidId, essayId] });
  for (const x of [id, vidId, essayId]) {
    assert.ok(![s.featured!, ...s.homeProjects, ...s.homeVideos, ...s.homeWriting].some((i) => i.id === x), `${x} is off the homepage`);
    assert.ok(s.all.has(x), `${x} still exists`);
  }
  assert.equal(s.projects.length, base.projects.length); assert.equal(s.videos.length, base.videos.length); assert.equal(s.writing.length, base.writing.length);
  assert.ok(existsSync(new URL(`../pages${s.all.get(id)!.route!.replace(/\/$/, '')}.astro`, import.meta.url)), 'the project page file is untouched');
});

test('projects without a picture are full citizens: eligible for the homepage, never given a substitute cover', () => {
  const s = site();
  const withoutPicture = s.projects.filter((p) => !p.imageKey);
  assert.ok(withoutPicture.length >= 10, 'most projects have no picture today');
  assert.ok(s.homeProjects.some((p) => !p.imageKey), 'a project without a picture is on the homepage (ZeroHuman)');
  assert.equal(s.homeProjects.length, 3); assert.ok(s.homeProjects.every((p) => p.route), 'the automatic choice prefers projects with a write-up');
  // Pictures are only ever a project's own image or the thumbnail of its own video.
  for (const p of s.projects) if (p.imageKey) assert.ok(p.record.image || p.video, p.title);
  for (const p of allProjects) if (p.image) assert.ok(existsSync(new URL(`../assets/building/${p.image.file}`, import.meta.url)), p.image.file);
  const images = read('src/lib/images.ts'); assert.ok(!/placeholder|gradient|generate/i.test(images));
  const mark = read('src/components/site/Mark.astro'); assert.ok(mark.includes('!item.imageKey'), 'an image-free page opens with the mint mark, not a cover');
});

test('nothing is shown twice on the homepage, and a subject is not repeated in two forms', () => {
  const s = site();
  const shown = [s.featured!, ...s.homeProjects, ...s.homeVideos, ...s.homeWriting];
  assert.equal(new Set(shown.map((i) => i.id)).size, shown.length);
  const pictures = shown.map((i) => i.imageKey).filter(Boolean); assert.equal(new Set(pictures).size, pictures.length, 'no picture twice');
  // The featured video is about the autonomous blog, so that project is not also one of the three project cards.
  assert.equal(s.featured!.related[0]?.id, 'building:autonomous-ai-blog'); assert.ok(!s.homeProjects.some((p) => p.id === 'building:autonomous-ai-blog'));
  assert.ok(s.homeVideos.every((v) => v.kind === 'video'), 'the homepage video row is full-length videos');
});

test('videos: removed ones are not shown, duplicates collapse, Shorts and full-length are separate', () => {
  const s = site();
  assert.equal(s.long.length + s.shorts.length, s.videos.length); assert.ok(s.shorts.length >= 1 && s.long.length >= 1);
  assert.ok(s.shorts.every((v) => v.kind === 'short') && s.long.every((v) => v.kind === 'video'));
  assert.ok(s.shorts.every((v) => v.portrait), 'every Short has a portrait picture today');
  for (const v of archive) for (const f of [v.thumb, v.portrait]) if (f) assert.ok(existsSync(new URL(`../assets/videos/${f}`, import.meta.url)), `${f} is committed`);
  assert.equal(new Set(archive.map((v) => v.videoId)).size, archive.length, 'the archive has one record per video');
  const gone = archive[0].videoId;
  const t = site({}, [...archive.map((v) => (v.videoId === gone ? { ...v, status: 'removed' as const } : v)), { ...archive[1] }]);
  assert.ok(!t.videos.some((v) => v.videoId === gone), 'a removed video is not on the site'); assert.equal(t.videos.length, archive.length - 1, 'a repeated record is shown once');
  assert.notEqual(t.featured!.id, `video:${gone}`, 'and the homepage moves on to the next video');
  assert.deepEqual(s.videos.map((v) => v.date), [...s.videos.map((v) => v.date)].sort().reverse(), 'newest first');
  // With no videos at all (an empty archive) the homepage still has a featured piece.
  const empty = site({}, []); assert.equal(empty.featured!.type, 'project'); assert.equal(empty.featuredLabel, 'Featured project'); assert.equal(empty.videos.length, 0);
});

test('video wording: corrections apply everywhere, stray formatting marks and trailing hashtags are removed', () => {
  assert.equal(plain('I made a film called *Returning Your Things*. It is _short_.'), 'I made a film called Returning Your Things. It is short.');
  assert.equal(plain('2 * 3 * 4 and snake_case_name stay'), '2 * 3 * 4 and snake_case_name stay');
  const s = model({ projects: buildingCards, essays, videos: archive, settings: home, defaultAuthorship: DEFAULT_AUTHORSHIP });
  const blog = s.all.get('video:DcXaGn-NsgY')!;
  assert.equal(blog.summary, 'A look back at my autonomous AI blog and its results. Publishing is currently paused.');
  assert.deepEqual(s.warnings, [], 'the real settings file has nothing to warn about');
  for (const v of s.videos) { assert.ok(!/#\w+\s*$/.test(v.title), v.title); assert.ok(!/\*\S[^*\n]*\S\*/.test(v.title + ' ' + v.summary), v.title); }
  const t = site({ corrections: { [`video:${archive[2].videoId}`]: { title: 'A corrected title' } } });
  assert.equal(t.all.get(`video:${archive[2].videoId}`)!.title, 'A corrected title');
});

test('each editable field has one source', () => {
  const s = site();
  for (const p of s.projects) { assert.ok(p.record.summary, `${p.title} has a plain summary in its record`); assert.equal(p.summary, p.record.summary); assert.equal(p.title, p.record.title); }
  for (const w of s.writing) { const r = essays.find((e) => e.slug === w.slug)!; assert.equal(w.title, r.title); assert.equal(w.summary, r.dek); assert.equal(w.authorship, r.authorship ?? DEFAULT_AUTHORSHIP); }
  assert.deepEqual([...new Set(s.writing.map((w) => w.authorship))].sort(), ['Firsthand account', 'Human-directed, AI-assisted', 'Human-written original, AI-assisted refresh', 'Written by hand']);
  assert.equal(slugOf({ title: 'Six-agent email response team', dek: '' }), 'six-agent-email-response-team');
  // A project's link to its video lives in the project's record and nowhere else.
  for (const p of s.projects) if (p.record.video) assert.equal(p.video?.videoId, p.record.video, `${p.title}: its video is in the archive`);
  for (const w of s.writing) if (w.record.video) assert.equal(w.video?.videoId, w.record.video, w.title);
  assert.ok(!/All written by me/i.test(read('src/pages/writing/index.astro')));
  assert.ok(read('src/pages/writing/index.astro').includes('Essays, lessons from projects and personal stories.'));
});

test('the autonomous blog is described as paused, not as running daily', () => {
  const card = buildingCards.find((p) => p.link === '/building/autonomous-ai-blog/')!;
  assert.ok(!/runs daily/i.test(JSON.stringify(card))); assert.equal(card.metric, 'publishing paused');
  assert.match(card.summary!, /Publishing is currently paused\.$/);
  assert.match(read('src/pages/building/autonomous-ai-blog.astro'), /const summary = '[^']*Publishing is currently paused\.';/);
  // The Digest pipeline itself is untouched: still paused by its commented-out schedule.
  assert.match(read('.github/workflows/pipeline.yml'), /^ {2}# schedule:/m);
});

test('About: the chronology is corrected and the canonical bio and credentials are intact', () => {
  const about = flat(read('src/pages/about.astro'));
  assert.ok(about.includes('S&amp;P Global, EY and Prudential Financial, where I was Director of Project and Product Management, and then at Noom.'));
  assert.ok(about.includes('In February 2026 I went full-time on <a href="https://luckydomains.io/" rel="noopener">Lucky Domains</a>'));
  assert.ok(!/ultimately served|finished as Director/.test(about), 'Prudential is no longer presented as the last corporate role');
  assert.ok(about.indexOf('Prudential Financial') < about.indexOf('then at Noom') && about.indexOf('then at Noom') < about.indexOf('In February 2026'));
  assert.ok(about.includes('<p class="bio">Ken Ashe is a builder, entrepreneur, CPA and PMP who documents what he builds, tests, and learns at KenAshe.ai.'), 'the canonical third-person bio is kept word for word');
  assert.deepEqual(credentialTiers.flatMap((t) => t.items.map((c) => c.name.match(/\(([^)]+)\)/)![1])), ['CPA', 'CGMA', 'PMP', 'PMI-ACP']);
  assert.ok(!/opinions I.m willing to defend/i.test(about)); assert.ok(about.includes('id="speaking-judging"'), 'the existing anchor still works');
});

test('identity is not changed by this migration: Person and WebSite records, site title and description', () => {
  const sha = (o: unknown) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
  assert.equal(sha(personKenAshe), '78109a5c1fd7e0b31982674150568c2c14c2b404b642321e8394bde36934d2ab', 'personKenAshe is byte-identical to production at 8b35b45');
  assert.equal(sha(websiteKenAshe), '628cfa49732f99b3bfbd8d623318457454a73df3a763ad4ef42557bd3febddfb');
  assert.equal(SITE_TITLE, 'Ken Ashe | AI Application Builder');
  assert.equal(SITE_DESCRIPTION, 'AI application builder shipping agents, automations, and AI-assisted websites in public.');
  const homepage = read('src/pages/index.astro');
  assert.ok(homepage.includes("'@type': 'ProfilePage'") && homepage.includes('personKenAshe,'), 'the homepage still publishes the same structured data');
});

test('indexing rules are untouched, and /videos/ is an ordinary indexable page', () => {
  assert.doesNotMatch(read('src/pages/videos.astro'), /noindex|page-robots/);
  for (const f of ['src/pages/index.astro', 'src/pages/building.astro', 'src/pages/writing/index.astro', 'src/pages/about.astro', 'src/components/Header.astro', 'src/components/Footer.astro', 'src/layouts/BuildLayout.astro'])
    assert.doesNotMatch(read(f), /noindex|nofollow/, f);
  assert.ok(read('astro.config.mjs').includes("sitemap({ filter: (page) => !excluded.has(new URL(page).pathname) })"));
});

test('project and essay pages: the address, the heading and the body stay with the page; only the frame changed', () => {
  const pages = readdirSync(new URL('../pages/building/', import.meta.url)).filter((p) => p.endsWith('.astro'));
  assert.equal(pages.length, 12);
  for (const page of pages) {
    const src = read(`src/pages/building/${page}`);
    assert.ok(src.includes('<Mark />') || src.includes('data-hero'), `${page} opens with the mint mark or names its picture`);
    assert.ok(/<a href="\/building\/">.*Projects<\/a>/s.test(src), `${page}: the way back is labelled Projects`);
    assert.ok(src.includes("{ name: 'Projects', path: '/building/' }"), page);
  }
  const s = site();
  for (const p of s.projects.filter((x) => x.route)) assert.ok(existsSync(new URL(`../pages${p.route!.replace(/\/$/, '')}.astro`, import.meta.url)), `${p.route} exists`);
  for (const w of s.writing) assert.ok(existsSync(new URL(`../pages/writing/${w.slug}/index.astro`, import.meta.url)), w.slug);
  assert.equal(s.projects.length, 19); assert.equal(s.projects.filter((p) => p.route).length, 12); assert.equal(s.writing.length, 9);
});

test('the video player asks YouTube for nothing until someone presses play, and works as a plain link without scripts', () => {
  const layout = read('src/layouts/BaseLayout.astro');
  assert.ok(layout.includes('youtube-nocookie.com/embed/'), 'the player uses the privacy-enhanced address');
  assert.ok(!/<iframe/.test(read('src/pages/videos.astro') + read('src/pages/index.astro') + read('src/components/site/Player.astro')), 'no player is in the page until it is asked for');
  const player = read('src/components/site/Player.astro');
  assert.ok(player.includes('href={v.watch}'), 'without scripts the picture is an ordinary link to YouTube');
  assert.ok(layout.includes("dialog.opener?.focus()"), 'focus returns to the picture when the player is closed');
  assert.ok(layout.includes('Not playing? <a href="https://www.youtube.com/watch?v=${id}"'), 'a fallback link is always shown beside the player');
});

// ---- Final review items (November 30, 2026)
test('exclusion list: a listed video is nowhere on the site, whatever the archive says', async () => {
  const list = JSON.parse(read('src/data/video-exclusions.json')); assert.ok(Array.isArray(list), 'video-exclusions.json is a list');
  for (const e of list) assert.ok(videoIdOf(e), `${JSON.stringify(e)} is a YouTube address or video id`);
  const base = site(); const lead = base.featured!; assert.equal(lead.type, 'video');
  const withList = (excludedVideos: unknown[], videos = archive) => model({ projects: buildingCards, essays, videos, settings: none, defaultAuthorship: DEFAULT_AUTHORSHIP, excludedVideos });
  const id = (lead as { videoId: string }).videoId; const aShort = base.shorts[0].videoId;
  const t = withList([`https://www.youtube.com/watch?v=${id}`, { video: aShort, note: 'test' }]);
  assert.ok(!t.videos.some((v) => v.videoId === id || v.videoId === aShort)); assert.equal(t.videos.length, base.videos.length - 2);
  assert.notEqual(t.featured!.id, lead.id, 'the homepage moves on'); assert.ok(!t.homeShorts.some((v) => v.videoId === aShort));
  assert.ok([...t.projects, ...t.writing].every((i) => i.video?.videoId !== id), 'a project or essay about it simply has no video');
  assert.ok(![...t.all.values()].some((i) => i.related.some((r) => r.id === `video:${id}`)));
  // The site enforces the list by itself: the archive still calls the video public (the sync has not run).
  assert.equal(archive.find((v) => v.videoId === id)!.status ?? 'public', 'public');
  // A record the sync has already marked is hidden too, and an entry that is not a video is reported.
  assert.ok(!withList([], archive.map((v) => (v.videoId === id ? { ...v, status: 'excluded' as const } : v))).videos.some((v) => v.videoId === id));
  assert.match(withList(['the domains one']).warnings.join(' '), /video-exclusions\.json: "the domains one" is not a YouTube address/);
  // The sync script and the site read an entry the same way.
  const sync = await import('../../scripts/sync-videos.mjs');
  for (const e of [id, `https://youtu.be/${id}`, `https://www.youtube.com/shorts/${id}?feature=share`, { video: `https://m.youtube.com/watch?app=desktop&v=${id}` }, 'nonsense', '', null, { note: 'no video' }, `https://vimeo.com/${id}`])
    assert.equal(videoIdOf(e), sync.videoIdOf(e), JSON.stringify(e));
});

test('Shorts: every archived Short stays on /videos/ however large the library grows', () => {
  const many: VideoRecord[] = [
    ...Array.from({ length: 240 }, (_, i) => ({ videoId: `SHORT${String(i).padStart(6, '0')}`, title: `Short ${i}`, kind: 'short' as const, published: new Date(Date.UTC(2027, 0, 1) + i * 864e5).toISOString() })),
    ...Array.from({ length: 120 }, (_, i) => ({ videoId: `LONGV${String(i).padStart(6, '0')}`, title: `Video ${i}`, kind: 'video' as const, published: new Date(Date.UTC(2027, 0, 1) + i * 864e5).toISOString() })),
  ];
  const s = site({}, many);
  assert.equal(s.shorts.length, 240, 'the model holds every Short'); assert.equal(s.long.length, 120);
  assert.equal(new Set(s.shorts.map((v) => v.route)).size, 240, 'each with its own address on the page');
  // The page: a row of the newest, every other one under "More Shorts", and a link from the row down to them. No cap.
  const page = read('src/pages/videos.astro');
  assert.match(page, /const shortsRow = site\.shorts\.slice\(0, ROW\);\s*const shortsMore = site\.shorts\.slice\(ROW\);/);
  assert.match(page, /shortsMore\.map\(\(v\) => <div role="listitem"><ShortCard video=\{v\} \/><\/div>\)/);
  assert.match(page, /href="#more-shorts"/); assert.match(page, /id="more-shorts"/);
  assert.equal((page.match(/\.slice\(/g) ?? []).length, 2, 'no other limit on the page');
});

test('video sync workflow: off until switched on, least privilege, and the two copies match', () => {
  const wf = read('.github/workflows/sync-videos.yml');
  assert.equal(wf, read('pipeline/ci/sync-videos.yml'), 'pipeline/ci mirror is identical');
  assert.match(wf, /if: \$\{\{ github\.event_name == 'pull_request' \|\| vars\.VIDEO_SYNC_ENABLED == 'true' \|\| \(github\.event_name == 'workflow_dispatch' && inputs\.dry_run == true\) \}\}/);
  assert.ok(!wf.includes("VIDEO_SYNC_ENABLED != 'false'"), 'an unset variable must mean off');
  const perms = wf.match(/^permissions:\n((?: {2}.+\n)+)/m)![1].split('\n').filter(Boolean).map((l) => l.replace(/#.*/, '').trim());
  assert.deepEqual(perms, ['contents: write', 'issues: write'], 'only what the commit and the issue need');
  assert.equal((wf.match(/^\s*permissions:/gm) ?? []).length, 1, 'no job widens it'); assert.ok(!/write-all|pull-requests: write|actions: write/.test(wf));
  assert.match(wf, /git add src\/data\/videos\.json src\/assets\/videos\n/, 'commits only the archive and thumbnails');
});

test('Digest wording: no page says it still publishes daily while publishing is paused', () => {
  assert.match(read('.github/workflows/pipeline.yml'), /^ {2}# schedule:/m, 'the publishing schedule is commented out');
  const blog = read('src/pages/blog/index.astro'), disclosure = read('src/pages/disclosure.astro'), llms = read('src/pages/llms.txt.ts'), feed = read('src/pages/rss.xml.ts');
  assert.match(blog, /digestPaused\s*\? 'Machine-published brief on AI systems, papers, and operator news\. Built and owned by Ken Ashe\. Not personally edited before publish\. Publishing is currently paused\.'/);
  assert.equal((blog.match(/\{brief\}/g) ?? []).length, 2, 'the same line in the page and its meta description');
  assert.ok(!/daily/i.test(disclosure)); assert.match(disclosure, /Publishing is currently paused; everything already published stays online\./);
  for (const src of [llms, feed]) assert.ok(!/(?<!\? '' : ')daily(?! brief \(automated\)')/.test(src.replace(/digestPaused \? '' : 'daily '/g, '')), 'daily appears only on the not-paused side');
  assert.match(llms, /Publishing is currently paused; the archive remains online\./); assert.match(feed, /Publishing is currently paused\./);
  // Identity wording is deliberately untouched here.
  assert.match(llms, /'# Ken Ashe — AI application builder'/);
});
