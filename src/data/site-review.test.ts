import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { essays } from './writing.ts';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('every writing thumbnail has reviewed alt, including alternate compositions', () => {
  assert.equal(essays.length, 9);
  for (const essay of essays) {
    assert.ok(essay.image?.alt.trim(), essay.slug);
    if (essay.image?.thumbnail) assert.ok(essay.image.thumbnailAlt?.trim(), essay.slug);
  }
  // Since the 2026-11 redesign the listing is drawn by WritingRow, which takes each picture and its
  // reviewed alt text from coverOf() through pictureOf(); the alt is never retyped in a template.
  const images = read('src/lib/images.ts');
  assert.ok(images.includes("{ kind: 'asset', image: cover.image, alt: cover.alt }"));
  assert.ok(read('src/components/site/WritingRow.astro').includes('pictureOf(w)'));
  assert.ok(read('src/components/site/Pic.astro').includes('alt={picture.alt}'));
  assert.ok(read('src/data/writing-images.ts').includes('essay.image.thumbnailAlt ?? essay.image.alt'));
});

test('all existing build write-ups use the shared Article layout', () => {
  const pages = readdirSync(new URL('../pages/building/', import.meta.url)).filter(p => p.endsWith('.astro'));
  assert.equal(pages.length, 12);
  for (const page of pages) {
    const source = read(`src/pages/building/${page}`);
    assert.ok(source.includes("from '../../layouts/BuildLayout.astro'"), page);
    assert.ok(source.includes('<BuildLayout'), page);
    assert.ok(source.includes('description='), page);
  }
  const layout = read('src/layouts/BuildLayout.astro');
  assert.ok(layout.includes("'@type': 'Article'"));
  assert.ok(layout.includes('websiteKenAshe,\n    personKenAshe,'));
  assert.ok(!layout.includes('datePublished:'));
});

test('sitemap alias has exactly one permanent destination', () => {
  const rules = JSON.parse(read('vercel.json')).redirects.filter((r: { source: string }) => r.source === '/sitemap.xml');
  assert.deepEqual(rules, [{ source: '/sitemap.xml', destination: '/sitemap-index.xml', permanent: true }]);
});

test('page title suffix is short while homepage title is preserved', () => {
  assert.ok(read('src/components/BaseHead.astro').includes('title ? `${title} – ${AUTHOR}` : SITE_TITLE'));
});

test('stale Substack link is removed and social prompt is present', () => {
  assert.ok(!read('src/pages/llms.txt.ts').includes('newsletter.kenashe.ai'));
  const prompt = read('src/components/FollowNote.astro');
  assert.ok(prompt.includes('https://x.com/kenashe'));
  assert.ok(prompt.includes('https://www.youtube.com/@KenAshe'));
  assert.ok(read('src/layouts/BaseLayout.astro').includes('{showFollow && <FollowNote '));
});


test('homepage portrait: the approved photo, sized, loaded first; the second portrait is lazy', () => {
  // Replaces the pre-redesign check that the portrait stayed below a text-only hero. In the approved
  // design the portrait is part of the introduction.
  const home = read('src/pages/index.astro');
  const hero = home.slice(home.indexOf('class="k-hero-photo"'), home.indexOf('class="k-hero-text"'));
  assert.ok(home.includes("import portrait from '../../public/images/ken-ashe-2026.jpeg';"));
  assert.ok(hero.includes('src={portrait}') && hero.includes('loading="eager"') && hero.includes('fetchpriority="high"'));
  assert.ok(hero.includes('alt="Ken Ashe, smiling, in a black polo shirt"'));
  assert.ok(!/office/.test(home), 'no office portraits');
  const about = home.slice(home.indexOf('k-about-in'));
  assert.ok(about.includes('src={hoodie}') && about.includes('loading="lazy"'));
});

test('only the Digest hero loads eagerly; layout order stays unchanged', () => {
  const post = read('src/layouts/BlogPost.astro');
  assert.ok(post.includes('loading="eager"'));
  assert.ok(post.includes('fetchpriority="high"'));
  assert.ok(post.indexOf('<aside class="auto-note"') < post.indexOf('<figure class="hero-image"'));
  assert.ok(post.indexOf('<figure class="hero-image"') < post.indexOf('<header class="post-header"'));
});

test('sponsored offer is linked and makes no promise of a positive review', () => {
  // The offer is linked from the footer of every page (it was a line on the old homepage).
  assert.ok(read('src/components/Footer.astro').includes('href="/work/"'));
  const work = read('src/pages/work.astro');
  assert.ok(work.includes('Payment covers the agreed work, not a positive review.'));
  assert.ok(work.replace(/\s+/g, ' ').includes('not a placement in the automated Digest'));
  assert.ok(work.includes('budget'));
  assert.ok(work.includes('mailto:hello@kenashe.ai'));
});
