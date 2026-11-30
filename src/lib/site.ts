// The site's content, assembled once per build from the records. Pages import `site` from here.
// The rules live in site-model.ts; this file only hands it the real data.
import { buildingCards } from '../data/building-cards';
import { essays, externalArticles, DEFAULT_AUTHORSHIP } from '../data/writing';
import { home } from '../data/home';
import archive from '../data/videos.json';
import excludedVideos from '../data/video-exclusions.json';
import { model, type VideoRecord } from './site-model';

export const site = model({
  projects: buildingCards,
  essays,
  externalArticles,
  videos: archive as VideoRecord[],
  settings: home,
  excludedVideos: excludedVideos as unknown[],
  defaultAuthorship: DEFAULT_AUTHORSHIP,
});

// Settings that could not be honoured are reported in the build log, once, and skipped.
const g = globalThis as { __siteWarned?: boolean };
if (site.warnings.length && !g.__siteWarned) {
  g.__siteWarned = true;
  for (const w of site.warnings) console.warn(`[site] ${w.startsWith('video-exclusions') ? 'videos' : w.startsWith('writing:') ? 'records' : 'homepage settings'} · ${w}`);
}

// The picture transition: an item's picture (or its mint mark) carries one name on every page it
// appears on, so the browser can carry it from a card into its page.
export const vtName = (i: { type: string; slug?: string }): string | undefined =>
  i.slug ? `vt-${i.type[0]}-${i.slug}` : undefined;
