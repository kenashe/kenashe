// Tests for the 2026-11 creator-site redesign: the content model's rules, the approved wording, and
// the things this migration promised not to touch.   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { model, plain, slugOf, type Settings, type VideoRecord, videoIdOf } from './site-model.ts';
import { buildingCards } from '../data/building-cards.ts';
import { projects as allProjects } from '../data/builds.ts';
import { essays, externalArticles, bylines, DEFAULT_AUTHORSHIP, type Essay as EssayRecord, type ExternalArticle } from '../data/writing.ts';
import { workingOn } from '../data/working-on.ts';
import { home } from '../data/home.ts';
import { NAV, SOCIAL, FOLLOW, BRAND_QUESTION, PROFESSIONAL_ROLE, SITE_TITLE, SITE_DESCRIPTION } from '../consts.ts';
import { personKenAshe, websiteKenAshe } from '../data/schema.ts';
import { credentialTiers } from '../data/credentials.ts';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const archive = JSON.parse(read('src/data/videos.json')) as VideoRecord[];
const none: Settings = { featured: null, homeProjects: [], hide: [], corrections: {} };
const site = (settings: Partial<Settings> = {}, videos = archive, projects = buildingCards) =>
  model({ projects, essays, externalArticles, videos, settings: { ...none, ...settings }, defaultAuthorship: DEFAULT_AUTHORSHIP });
const flat = (s: string) => s.replace(/\s+/g, ' ');

test('the homepage leads with the question, the real headshot, and clear routes to follow the work', () => {
  const page = flat(read('src/pages/index.astro'));
  assert.equal(BRAND_QUESTION, 'How much can one person accomplish with AI?');
  assert.match(page, /<h1 class="hero-headline">\{BRAND_QUESTION\}<\/h1>/);
  assert.match(page, /hero-portrait/);
  assert.match(page, /I have no employees, and I’d like to keep it that way/);
  assert.match(page, /occasionally get carried away/);
  assert.match(page, /href="\/videos\/">Watch my videos/);
  assert.match(page, /href="\/building\/">Explore my projects/);
  assert.match(page, /Subscribe on YouTube/);
  assert.match(page, /Follow on X/);
  const order = ['featured', 'working', 'building', 'videos', 'writing', 'about'].map((id) => page.indexOf(`aria-labelledby="${id}-heading"`));
  assert.ok(order.every((n, i) => n > (order[i - 1] ?? -1)));
});

test('working notes have meaningful copy and link only to real project pages', () => {
  assert.equal(new Set(workingOn.map((note) => note.title)).size, workingOn.length);
  for (const note of workingOn) {
    assert.ok(note.title.trim() && note.summary.trim());
    if (note.related) {
      const route = note.related.href.slice(0, -1);
      assert.ok(existsSync(new URL(`../../src/pages${route}.astro`, import.meta.url)), note.related.href);
    }
  }
});

test('a pinned trailer does not repeat in the recent video row', () => {
  const automatic = site();
  const id = automatic.long.find((v) => v.id !== automatic.featured?.id)!.id;
  const pinned = site({ featured: id });
  assert.equal(pinned.featured?.id, id);
  assert.ok(pinned.homeVideos.every((v) => v.id !== id));
  assert.equal(site({ featured: 'video:not-yet-published' }).featured?.id, automatic.featured?.id);
});

test('navigation is Projects, Videos, Writing, About; Newsroom is in the footer and retired Digest links are absent', () => {
  assert.deepEqual(NAV, [
    { label: 'Projects', href: '/building/' }, { label: 'Videos', href: '/videos/' },
    { label: 'Writing', href: '/writing/' }, { label: 'About', href: '/about/' },
  ]);
  const footer = read('src/components/Footer.astro');
  // The restored footer keeps its links in small lists (href: '/newsroom/') as well as in markup.
  for (const href of ['/building/', '/videos/', '/writing/', '/newsroom/', '/newsroom/#media-kit', '/topics/', '/work/', '/privacy/', '/terms/', '/disclosure/', '/writing/rss.xml'])
    assert.ok(footer.includes(`href="${href}"`) || footer.includes(`href: '${href}'`), `footer links ${href}`);
  assert.doesNotMatch(footer, /['"]\/(?:blog(?:\/|['"])|rss\.xml)/);
  const header = read('src/components/Header.astro');
  assert.ok(!/newsroom|\/blog\//i.test(header));
  const homepage = read('src/pages/index.astro');
  assert.ok(!/\/blog\/|getCollection/.test(homepage), 'the homepage does not list Digest articles');
});

test('the social row uses the seven verified profile addresses, in the requested order', () => {
  assert.deepEqual(FOLLOW.map((f) => f.label), ['YouTube', 'X', 'LinkedIn', 'Instagram', 'TikTok', 'Facebook', 'Google Search']);
  assert.deepEqual(FOLLOW.map((f) => f.href), [
    'https://www.youtube.com/@KenAshe', 'https://x.com/kenashe', 'https://www.linkedin.com/in/kenashe',
    'https://www.instagram.com/ken.ashe/', 'https://www.tiktok.com/@ken.ashe', 'https://www.facebook.com/kenasheai/',
    'https://profile.google.com/@kenashe',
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
  for (const x of [site(), s]) for (const i of [x.featured!, ...x.homeProjects, ...x.homeVideos, ...x.homeWriting]) assert.ok(i.route === null || /^\/[a-z]/.test(i.route) || (i.type === 'writing' && i.external && /^https:\/\//.test(i.route)), `${i.id} → ${i.route}`);
  const card = read('src/components/BuildCard.astro');
  assert.ok(card.includes('p.link && ('), 'a project without a page has no link, so nothing leads nowhere');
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
  // A project has a picture only when one is assigned in its record. A related video never lends its thumbnail.
  for (const p of s.projects) assert.equal(Boolean(p.imageKey), Boolean(p.record.image), p.title);
  for (const p of allProjects) if (p.image) assert.ok(existsSync(new URL(`../assets/building/${p.image.file}`, import.meta.url)), p.image.file);
  const images = read('src/lib/images.ts'); assert.ok(!/placeholder|gradient|generate/i.test(images));
  assert.ok(!/<img|<Image|pictureOf/.test(read('src/components/BuildCard.astro')), 'a card is never given a cover');
});

test('nothing is shown twice on the homepage, and a project is not repeated as its video', () => {
  const s = site();
  const shown = [s.featured!, ...s.homeProjects, ...s.homeVideos, ...s.homeWriting];
  assert.equal(new Set(shown.map((i) => i.id)).size, shown.length);
  const pictures = shown.map((i) => i.imageKey).filter(Boolean); assert.equal(new Set(pictures).size, pictures.length, 'no picture twice');
  // When the featured video is about the autonomous blog, that project is not also one of the
  // three project cards. (The featured video is the newest upload and changes; the guard only
  // applies while a blog video is the featured item.)
  const blogFeatured = s.featured!.related.some((r) => r.id === 'building:autonomous-ai-blog');
  assert.ok(!blogFeatured || !s.homeProjects.some((p) => p.id === 'building:autonomous-ai-blog'));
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
  assert.equal(blog.summary, 'A look back at my autonomous AI publishing experiment, the roughly 1,400 articles it published, and what happened to search visibility. I later retired the experiment and removed its archive.');
  assert.deepEqual(s.warnings, [], 'the real settings file has nothing to warn about');
  for (const v of s.videos) { assert.ok(!/#\w+\s*$/.test(v.title), v.title); assert.ok(!/\*\S[^*\n]*\S\*/.test(v.title + ' ' + v.summary), v.title); }
  const t = site({ corrections: { [`video:${archive[2].videoId}`]: { title: 'A corrected title' } } });
  assert.equal(t.all.get(`video:${archive[2].videoId}`)!.title, 'A corrected title');
});

test('each editable field has one source', () => {
  const s = site();
  for (const p of s.projects) { assert.ok(p.record.summary, `${p.title} has a plain summary in its record`); assert.equal(p.summary, p.record.summary); assert.equal(p.title, p.record.title); }
  for (const w of s.writing.filter((x) => !x.external)) { const r = essays.find((e) => e.slug === w.slug)!; assert.equal(w.title, r.title); assert.equal(w.summary, r.dek); assert.equal(w.authorship, r.authorship ?? DEFAULT_AUTHORSHIP); }
  assert.deepEqual([...new Set(s.writing.filter((w) => !w.external).map((w) => w.authorship))].sort(), ['Firsthand account', 'Human-directed, AI-assisted', 'Human-written original, AI-assisted refresh', 'Written by hand']);
  assert.equal(slugOf({ title: 'Six-agent email response team', dek: '', status: 'SHIPPED', stack: [] }), 'six-agent-email-response-team');
  // A project's link to its video lives in the project's record and nowhere else.
  for (const p of s.projects) if (p.record.video) assert.equal(p.video?.videoId, p.record.video, `${p.title}: its video is in the archive`);
  for (const w of s.writing) if (w.record?.video) assert.equal(w.video?.videoId, w.record.video, w.title);
  assert.ok(!/All written by me/i.test(read('src/pages/writing/index.astro')));
  assert.ok(read('src/pages/writing/index.astro').includes('Notes from building with AI, running a one-person business'));
});

test('the retired Digest still has its project write-up and cannot publish through GitHub Actions', () => {
  const card = buildingCards.find((p) => p.link === '/building/autonomous-ai-blog/')!;
  assert.equal(card.status, 'RETIRED');
  const projects = site().projects;
  assert.ok(projects.some((p) => p.record === card), 'retired project remains in the Historical/Projects total');
  assert.ok(!projects.filter((p) => p.record.status === 'LIVE').some((p) => p.route === card.link));
  assert.match(read('src/pages/building/autonomous-ai-blog.astro'), /<p class="update-note">This experiment concluded on December 18, 2026/);
  assert.ok(!existsSync(new URL('../../.github/workflows/pipeline.yml', import.meta.url)));
});

test('About: the chronology is corrected and the canonical bio and credentials are intact', () => {
  const about = flat(read('src/pages/about.astro'));
  assert.ok(about.includes('S&amp;P Global, EY and Prudential Financial, where I was Director of Project and Product Management, and then at Noom.'));
  assert.ok(about.includes('In February 2026 I went full-time on <a href="https://luckydomains.io/" rel="noopener">Lucky Domains</a>'));
  assert.ok(!/ultimately served|finished as Director/.test(about), 'Prudential is no longer presented as the last corporate role');
  assert.ok(about.indexOf('Prudential Financial') < about.indexOf('then at Noom') && about.indexOf('then at Noom') < about.indexOf('In February 2026'));
  assert.match(about, /<h2 id="bio-h">Short bio<\/h2> <p class="canonical-bio">Ken Ashe is an AI application builder, entrepreneur, CPA and PMP/);
  assert.match(about, /I don’t know what caused the decline/);
  assert.deepEqual(credentialTiers.flatMap((t) => t.items.map((c) => c.name.match(/\(([^)]+)\)/)![1])), ['CPA', 'CGMA', 'PMP', 'PMI-ACP']);
  assert.ok(!/opinions I.m willing to defend/i.test(about)); assert.ok(about.includes('id="speaking-judging"'), 'the existing anchor still works');
});

test('identity remains stable while the WebSite name reflects the approved preference', () => {
  const sha = (o: unknown) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
  // The Person record is production's (8b35b45) plus exactly two things: the verified Forbes.com
  // author page at the end of sameAs (Ken's request, 2026-11-30) and the verified Google Search
  // profile after it (Ken's request, 2027-01-01). Take those two lines away and it is byte-identical.
  const FORBES = 'https://www.forbes.com/councils/forbesbusinesscouncil/people/kenashe/';
  const GOOGLE = 'https://profile.google.com/@kenashe';
  assert.equal(personKenAshe.sameAs.at(-1), GOOGLE); assert.equal(personKenAshe.sameAs.filter((u) => u === GOOGLE).length, 1);
  assert.equal(personKenAshe.sameAs.at(-2), FORBES); assert.equal(personKenAshe.sameAs.filter((u) => u === FORBES).length, 1);
  assert.equal(sha({ ...personKenAshe, sameAs: personKenAshe.sameAs.slice(0, -2) }), '78109a5c1fd7e0b31982674150568c2c14c2b404b642321e8394bde36934d2ab', 'apart from those two lines, personKenAshe is byte-identical to production at 8b35b45');
  assert.equal(sha(personKenAshe), '0ad620a825b0ec9849a490ea50571d7fe1379d35b8a781af68e6a258bbe71e3a', 'the record to mirror on luckydomains.io (D9)');
  const { name, alternateName, ...websiteRest } = websiteKenAshe;
  assert.equal(name, 'Ken Ashe');
  assert.equal(alternateName, 'KenAshe.ai');
  assert.equal(sha({ '@type': websiteRest['@type'], '@id': websiteRest['@id'], name: 'KenAshe.ai', url: websiteRest.url, sameAs: websiteRest.sameAs, description: websiteRest.description, creator: websiteRest.creator, publisher: websiteRest.publisher, mainEntity: websiteRest.mainEntity, inLanguage: websiteRest.inLanguage }), '628cfa49732f99b3bfbd8d623318457454a73df3a763ad4ef42557bd3febddfb', 'all other website properties remain unchanged');
  assert.equal(websiteKenAshe['@id'], 'https://kenashe.ai/#website');
  assert.deepEqual(websiteKenAshe.mainEntity, { '@id': 'https://kenashe.ai/#ken-ashe' });
  assert.equal(SITE_TITLE, `Ken Ashe | ${PROFESSIONAL_ROLE}`);
  assert.ok(SITE_DESCRIPTION.startsWith(BRAND_QUESTION));
  const homepage = read('src/pages/index.astro');
  assert.ok(homepage.includes("'@type': 'ProfilePage'") && homepage.includes('personKenAshe,'), 'the homepage still publishes the same structured data');
});

test('kept core pages remain eligible for indexing after Digest retirement', () => {
  assert.doesNotMatch(read('src/pages/videos.astro'), /noindex|page-robots/);
  for (const f of ['src/pages/index.astro', 'src/pages/building.astro', 'src/pages/writing/index.astro', 'src/pages/about.astro', 'src/components/Header.astro', 'src/components/Footer.astro', 'src/layouts/BuildLayout.astro'])
    assert.doesNotMatch(read(f), /noindex|nofollow/, f);
  assert.match(read('astro.config.mjs'), /integrations: \[mdx\(\), sitemap\(\)\]/);
});

test('project and essay pages: the address, the heading and the body stay with the page; only the frame changed', () => {
  const pages = readdirSync(new URL('../pages/building/', import.meta.url)).filter((p) => p.endsWith('.astro'));
  assert.equal(pages.length, 12);
  for (const page of pages) {
    const src = read(`src/pages/building/${page}`);
    // Returning Your Things has its own "// short film" label and no section headings, as before the redesign.
    if (page !== 'returning-your-things.astro') {
      assert.ok(src.includes('<p class="page-mark" aria-hidden="true">// build</p>'), `${page} opens with the original // build mark`);
      assert.ok(src.includes("content: '// ';"), `${page}: section headings keep the amber // prefix`);
    }
    assert.ok(/<a href="\/building\/">.*Projects<\/a>/s.test(src), `${page}: the way back is labelled Projects`);
    assert.ok(src.includes("{ name: 'Projects', path: '/building/' }"), page);
  }
  const s = site();
  for (const p of s.projects.filter((x) => x.route)) assert.ok(existsSync(new URL(`../pages${p.route!.replace(/\/$/, '')}.astro`, import.meta.url)), `${p.route} exists`);
  for (const w of s.writing.filter((x) => !x.external)) assert.ok(existsSync(new URL(`../pages/writing/${w.slug}/index.astro`, import.meta.url)), w.slug);
  assert.equal(s.projects.length, 19); assert.equal(s.projects.filter((p) => p.route).length, 12); assert.equal(s.writing.filter((w) => !w.external).length, 9);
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

test('the LLM map links only to retained sections and preserves identity wording', () => {
  const llms = read('src/pages/llms.txt.ts');
  assert.ok(llms.includes('# Ken Ashe — AI application builder'));
  assert.ok(llms.includes('/writing/rss.xml'));
  for (const path of ['/blog/', '/llms-full.txt', 'getCollection']) assert.ok(!llms.includes(path));
});

// ---- Post-review refinements (November 30, 2026)
const withWriting = (e: EssayRecord[], x: ExternalArticle[], settings: Partial<Settings> = {}) =>
  model({ projects: buildingCards, essays: e, externalArticles: x, videos: archive, settings: { ...none, ...settings }, defaultAuthorship: DEFAULT_AUTHORSHIP });

test('recent writing: the three most recently published pieces, by original date, from the shared records', () => {
  const s = site();
  // One list, newest first by ORIGINAL publication date, whatever order the records are written in.
  const dates = s.writing.map((w) => w.published); assert.deepEqual(dates, [...dates].sort().reverse());
  assert.deepEqual(s.homeWriting.map((w) => w.id), s.writing.slice(0, 3).map((w) => w.id), 'the homepage shows the first three of the same list the Writing page shows');
  assert.deepEqual(s.homeWriting.map((w) => w.title), ['How To Know When Your Side Business Is Ready To Become Full Time', 'Why Your Business Still Needs A Domain It Controls', '4 Tips for Making AI Videos That Feel Like Films']);
  const shuffled = withWriting([...essays].reverse(), [...externalArticles].reverse());
  assert.deepEqual(shuffled.writing.map((w) => w.id), s.writing.map((w) => w.id), 'record order does not matter');
  // The cause of the wrong list: essays that go with a video shown higher up were being skipped. They no longer are.
  const fourTips = s.writing.find((w) => w.slug === '4-tips-for-making-ai-videos-that-feel-like-films')!;
  assert.ok(fourTips.video && s.homeVideos.some((v) => v.id === fourTips.video!.id), 'its video is on the homepage too');
  assert.ok(s.homeWriting.includes(fourTips), 'and the essay is still listed as recent writing');
  // A later update does not make an old piece look new: the 2016 essay refreshed in October 2026 stays in 2016.
  const arms = s.writing.find((w) => w.slug === 'ashe-family-coat-of-arms')!;
  assert.match(arms.dateLabel!, /Updated October 13, 2026/); assert.equal(arms.published, '2016-04-06');
  assert.ok(s.writing.indexOf(arms) > s.writing.findIndex((w) => w.published < '2026-01-01') - 1 && !s.homeWriting.includes(arms));
  const edited = withWriting(essays.map((e) => (e.slug === 'ashe-family-coat-of-arms' ? { ...e, date: 'April 6, 2016 · Updated December 25, 2026', dek: e.dek + ' Edited.' } : e)), externalArticles);
  assert.deepEqual(edited.writing.map((w) => w.id), s.writing.map((w) => w.id), 'editing an old essay moves nothing');
  // Only writing records are read: nothing from the Digest collection can appear.
  assert.ok(s.writing.every((w) => (w.external ? /^https:\/\//.test(w.route!) : /^\/writing\//.test(w.route!))));
  assert.ok(!read('src/lib/site.ts').includes('astro:content'), 'the site model never reads the Digest collection');
  // No separate homepage list exists.
  assert.ok(!('homeWriting' in home) && !/writing/i.test(Object.keys(home).join(' ')));
  assert.match(read('src/pages/index.astro'), /site\.homeWriting\.map\(\(w\) => <EssayEntry essay=\{w\} \/>\)/);
  assert.match(read('src/pages/writing/index.astro'), /site\.writing\.map\(\(w\) => <EssayEntry essay=\{w\} thumb \/>\)/);
  // hide still works, and the next most recent piece takes the place.
  const hidden = site({ hide: [s.homeWriting[0].id] });
  assert.deepEqual(hidden.homeWriting.map((w) => w.id), s.writing.slice(1, 4).map((w) => w.id)); assert.equal(hidden.writing.length, s.writing.length);
});

test('recent writing: adding one record updates the homepage, the Writing page and the Newsroom list', () => {
  const s = site();
  // 1. a new article published elsewhere
  const ext: ExternalArticle = { title: 'A New Article Somewhere Else', url: 'https://www.example.com/a-new-article/', publication: 'Example Magazine', site: 'Example.com', published: '2026-12-23', dek: 'What it says.' };
  let t = withWriting(essays, [...externalArticles, ext]); // added at the END of the list on purpose
  assert.equal(t.homeWriting[0].title, ext.title); assert.equal(t.writing[0].title, ext.title);
  assert.deepEqual(t.homeWriting.slice(1).map((w) => w.id), s.homeWriting.slice(0, 2).map((w) => w.id), 'the previous first two move down; the third drops off');
  assert.deepEqual(t.homeWriting[0].external, { publication: 'Example Magazine', site: 'Example.com', via: null }); assert.equal(t.homeWriting[0].route, ext.url); assert.equal(t.homeWriting[0].dateLabel, 'December 23, 2026');
  // 2. a new essay on this site
  const essay: EssayRecord = { slug: 'a-new-essay', title: 'A New Essay Here', date: 'December 24, 2026', published: '2026-12-24', dek: 'About something.' };
  t = withWriting([...essays, essay], [...externalArticles, ext]);
  assert.deepEqual(t.homeWriting.map((w) => w.title), ['A New Essay Here', 'A New Article Somewhere Else', 'How To Know When Your Side Business Is Ready To Become Full Time']);
  assert.equal(t.homeWriting[0].route, '/writing/a-new-essay/'); assert.equal(t.homeWriting[0].external, null);
  // 3. an older article added later lands in its own place and leaves the homepage alone
  t = withWriting(essays, [...externalArticles, { ...ext, published: '2019-03-01' }]);
  assert.deepEqual(t.homeWriting.map((w) => w.id), s.homeWriting.map((w) => w.id)); assert.equal(t.writing.length, s.writing.length + 1);
  // 4. a republished version of an essay here is a byline in the Newsroom, not a second row on the Writing page
  for (const x of externalArticles.filter((a) => a.versionOf)) { assert.ok(essays.some((e) => e.slug === x.versionOf), x.title); assert.ok(!s.writing.some((w) => w.route === x.url)); assert.ok(bylines().includes(x)); }
  assert.equal(s.writing.filter((w) => w.external).length, externalArticles.filter((a) => !a.versionOf).length);
  t = withWriting(essays, [...externalArticles, { ...ext, newsroomOnly: true }]); assert.ok(!t.writing.some((w) => w.route === ext.url), 'newsroomOnly keeps it off the homepage and the Writing page');
  // 5. a record that cannot work is reported, not shown broken
  assert.match(withWriting(essays, [{ ...ext, published: 'Dec 5' }]).warnings.join(' '), /needs published as YYYY-MM-DD/);
  assert.match(withWriting(essays, [{ ...ext, versionOf: 'no-such-essay' }]).warnings.join(' '), /not an essay on this site/);
  assert.deepEqual(s.warnings, []);
  // The Newsroom reads the same records, newest first, for both the visible list and its structured data.
  const newsroom = read('src/pages/newsroom/index.astro');
  assert.match(newsroom, /const bylineList = bylines\(\);/); assert.match(newsroom, /bylineList\.map\(\(b\) => \(/); assert.match(newsroom, /const bylineSchema = bylineList\.map/);
  assert.ok(!newsroom.includes('notablemen.com/blog/'), 'no hand-written byline entries remain on the page');
  const b = bylines(); assert.deepEqual(b.map((x) => x.published), [...b.map((x) => x.published)].sort().reverse()); assert.equal(b.length, 9);
});

test('Forbes: the article and the profile are recorded once, labelled accurately, and appear where they should', () => {
  const article = externalArticles.find((x) => x.published === '2026-11-30')!;
  assert.deepEqual({ ...article, dek: '' }, { title: 'Why Your Business Still Needs A Domain It Controls', url: 'https://www.forbes.com/councils/forbesbusinesscouncil/2026/11/30/why-your-business-still-needs-a-domain-it-controls/', publication: 'Forbes', site: 'Forbes.com', via: 'Forbes Business Council', published: '2026-11-30', dek: '' });
  assert.ok(article.dek.length > 60 && article.dek.length < 320, 'a short description');
  for (const sentence of ['I’ve spent years building websites', 'Build on an address you control', 'Use other platforms to grow, but keep an address']) assert.ok(!article.dek.includes(sentence), 'in our own words, not the article’s');
  const latest = externalArticles.find((x) => x.published === '2026-12-22')!;
  assert.deepEqual({ ...latest, dek: '' }, { title: 'How To Know When Your Side Business Is Ready To Become Full Time', url: 'https://www.forbes.com/councils/forbesbusinesscouncil/2026/12/22/how-to-know-when-your-side-business-is-ready-to-become-full-time/', publication: 'Forbes', site: 'Forbes.com', via: 'Forbes Business Council', published: '2026-12-22', dek: '' });
  assert.ok(latest.dek.length > 60 && latest.dek.length < 320, 'a short description for the newest byline too');
  const s = site(); const row = s.homeWriting[0];
  assert.equal(row.route, latest.url); assert.deepEqual(row.external, { publication: 'Forbes', site: 'Forbes.com', via: 'Forbes Business Council' }); assert.equal(s.writing[0], row); assert.equal(bylines()[0], latest); assert.ok(bylines().includes(article));
  const rowSrc = read('src/components/EssayEntry.astro');
  assert.match(rowSrc, /Published in \{x\.publication\}\{x\.via && ` \(\$\{x\.via\}\)`\}/); assert.match(rowSrc, /target: '_blank', rel: 'noopener'/);
  // The profile: Person sameAs, About, Media Kit. The relationship is membership and contribution, never coverage.
  const PROFILE = 'https://www.forbes.com/councils/forbesbusinesscouncil/people/kenashe/';
  assert.ok(personKenAshe.sameAs.includes(PROFILE));
  const about = read('src/pages/about.astro'), newsroom = read('src/pages/newsroom/index.astro');
  assert.ok(about.includes(`href="${PROFILE}"`)); assert.match(about, /Forbes Business Council<\/a><\/span>\s*<span class="cred-issuer">Member and contributor \(2026–Present\)<\/span>/);
  assert.ok(newsroom.includes(`const FORBES_PROFILE = '${PROFILE}'`)); assert.match(flat(newsroom), /Ken Ashe is a Forbes Business Council member and contributor/); assert.match(flat(newsroom), /not as Forbes coverage of him/);
  for (const src of [about, newsroom, read('src/data/writing.ts'), read('src/pages/index.astro')]) assert.ok(!/featured in Forbes|Forbes contributor\b(?! )|as seen in Forbes|Forbes columnist|Forbes writer/i.test(src));
  // Quoted expert-panel contributions stay a separate list: they are not bylines.
  assert.match(newsroom, /const councilContributions = \[/); assert.ok(!externalArticles.some((x) => /16-ways-to-reduce|year-end-burnout/.test(x.url)));
});

test('projects: every card is text-only; a project has a picture only when one is assigned; the video relationship is kept', () => {
  const s = site();
  const withPicture = s.projects.filter((p) => p.imageKey).map((p) => p.slug).sort();
  assert.deepEqual(withPicture, allProjects.filter((p) => p.image && !p.unlisted).map((p) => slugOf(p)).sort());
  assert.deepEqual(withPicture, ['ai-explainer-producer', 'returning-your-things']);
  const linked = s.projects.filter((p) => p.video);
  assert.equal(linked.length, 5, 'five projects still have their video'); 
  for (const p of linked) { assert.ok(p.related.includes(p.video!)); assert.ok(p.video!.related.includes(p), 'and the video still links back to the project'); }
  for (const slug of ['ai-agent-economy', 'autonomous-seo-agent', 'autonomous-ai-blog']) { const p = s.projects.find((x) => x.slug === slug)!; assert.ok(p.video, slug); assert.equal(p.imageKey, null, `${slug} is a text card`); }
  const images = read('src/lib/images.ts');
  assert.ok(!/item\.video/.test(images) && !/Still from the video/.test(images), 'no fallback to a video thumbnail');
  // Every project card is a text card, whatever the record has. Pictures stay on the project's own page.
  // The card is the original "receipt": status, description, stack, date, link. It cannot draw a picture.
  const card = read('src/components/BuildCard.astro');
  assert.ok(!/pictureOf|<Pic|<img|<Image|images'|image/.test(card.split('<style>')[0]), 'the card component cannot draw a picture');
  for (const t of ['badge-${p.status.toLowerCase()}', 'receipt-stack', 'p.stack.map', 'receipt-meta-key">Shipped']) assert.ok(card.includes(t), t);
  assert.ok(!existsSync(new URL('../components/site/ProjectCard.astro', import.meta.url)), 'one project card only');
  assert.ok(allProjects.filter((p) => p.image).length >= 2, 'the assigned images stay in the records for the project pages');
  assert.match(read('src/pages/index.astro'), /site\.homeProjects\.map\(\(p\) => <BuildCard project=\{p\.record\} \/>\)/);
  assert.match(read('src/pages/building.astro'), /site\.projects\.map\(\(p\) => <BuildCard project=\{p\.record\} \/>\)/);
  // The "next build" link at the foot of a project page is text-only as well.
  assert.ok(!/Pic|pictureOf|<img/.test(read('src/layouts/BuildLayout.astro')));
});

test('project pages: a compact related-video link, except where the video is the project or its output', () => {
  const page = (slug: string) => read(`src/pages/building/${slug}.astro`);
  for (const slug of ['ai-agent-economy', 'autonomous-seo-agent', 'autonomous-ai-blog']) {
    const src = page(slug);
    assert.match(src, /<RelatedVideo /, slug); assert.ok(!/<iframe/.test(src), `${slug}: no embedded player`); assert.ok(!/VideoObject/.test(src), `${slug}: no VideoObject for a video the page does not show`);
  }
  assert.match(page('ai-agent-economy'), /<RelatedVideo id="demo"/); assert.match(page('autonomous-seo-agent'), /<RelatedVideo id="demo"/);
  assert.ok(allProjects.some((p) => p.link === '/building/autonomous-seo-agent/#demo'), 'the #demo address still lands on something');
  // Kept: the film is the project; the explainer videos are what the explainer agent produced.
  const film = page('returning-your-things'); assert.match(film, /<iframe/); assert.match(film, /'@type': 'VideoObject'/);
  assert.match(page('ai-explainer-producer'), /<iframe/);
  assert.ok(!existsSync(new URL('../components/site/ProjectVideo.astro', import.meta.url)));
  const rv = read('src/components/site/RelatedVideo.astro'); assert.ok(!/Player|iframe|<img|Pic\b/.test(rv.split('---')[2]), 'a text link only');
});

test('editorial design retains the original palette, type, project cards and homepage headshot', () => {
  const css = read('src/styles/global.css');
  for (const t of ['--bg: #16130e;', '--surface: #201b13;', '--border: #322a1e;', '--fg: #f3eee3;', '--muted: #a89f8c;', '--accent: #ffb300;', '--accent-2: #c8ff4d;'])
    assert.ok(css.includes(t), `original token ${t}`);
  for (const f of ['bricolage-grotesque/wght.css', 'hanken-grotesk/wght.css', 'jetbrains-mono/wght.css']) assert.ok(css.includes(f), f);
  assert.ok(!/--mint|--ink|k-hero|k-on-ink/.test(css), 'no redesign palette or hero rules remain');
  assert.ok(read('src/components/BuildCard.astro').includes('{p.summary || p.dek}'), 'receipts describe a project in plain English');
  const header = read('src/components/Header.astro');
  assert.ok(header.includes("<span class=\"name\">Ken Ashe</span>") && header.includes('NAV.map'), 'the Ken Ashe wordmark, with the navigation from consts.ts');
  const home = read('src/pages/index.astro');
  const intro = home.slice(home.indexOf('<header class="hero">'), home.indexOf('</header>'));
  assert.ok(intro.includes('<img') && intro.includes('class="hero-portrait"'), 'the introduction includes the headshot');
  assert.ok(!home.includes('class="bring-portrait"'), 'no duplicate portrait lower down');
  for (const f of ['src/pages/building.astro', 'src/pages/writing/index.astro', 'src/pages/videos.astro', 'src/pages/about.astro'])
    assert.doesNotMatch(read(f), /<p class="page-mark" aria-hidden="true">\/\/ [a-z]+<\/p>/, f);
  for (const t of ['From the digest', 'getCollection', 'What I bring', 'Founders and operators']) assert.ok(!home.includes(t), `not restored: ${t}`);
});
