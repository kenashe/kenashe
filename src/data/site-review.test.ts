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
  // The listing is drawn by EssayEntry, which takes each picture and its reviewed alt text from
  // coverOf() through pictureOf(); the alt is never retyped in a template.
  const images = read('src/lib/images.ts');
  assert.ok(images.includes("{ kind: 'asset', image: cover.image, alt: cover.alt }"));
  const entry = read('src/components/EssayEntry.astro');
  assert.ok(entry.includes('pictureOf(w)') && entry.includes('alt={picture.alt}'));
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


test('homepage headshot is the first content image, eager and sized, with no duplicate below', () => {
  const home = read('src/pages/index.astro');
  const hero = home.slice(home.indexOf('<header class="hero">'), home.indexOf('</header>'));
  const image = hero.slice(hero.indexOf('<img'), hero.indexOf('/>', hero.indexOf('<img')));
  for (const part of ['src={HOME_IMAGE.url}', 'width={HOME_IMAGE.width}', 'height={HOME_IMAGE.height}', 'alt="Professional headshot of Ken Ashe"', 'loading="eager"', 'fetchpriority="high"']) assert.ok(image.includes(part), part);
  assert.ok(home.indexOf('<img') < home.indexOf('<Player'));
  assert.ok(!home.includes('bring-portrait'));
  assert.match(home, /@media \(max-width: 360px\)[\s\S]*?\.hero-lead \{ grid-column: 1 \/ -1; grid-row: 4;/, 'narrow phones stack the lead below the portrait');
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
  assert.ok(read('src/components/Footer.astro').includes("{ label: 'Work with me', href: '/work/' }"));
  const work = read('src/pages/work.astro');
  assert.ok(work.includes('Payment covers the agreed work, not a positive review.'));
  assert.ok(work.replace(/\s+/g, ' ').includes('not a placement in the automated Digest'));
  assert.ok(work.includes('budget'));
  assert.ok(work.includes('mailto:hello@kenashe.ai'));
});
