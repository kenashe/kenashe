// The site's content model: one record per project, essay and video, and the rules that decide what
// the homepage shows. Pure functions with no Astro or file-system imports, so the rules are tested
// directly (src/lib/site.test.ts). src/lib/site.ts feeds it the real records.
//
// Sources (each item is edited in exactly one place):
//   projects  src/data/builds.ts (+ the autonomous blog card in building-cards.ts)
//   writing   src/data/writing.ts
//   videos    src/data/videos.json, maintained by scripts/sync-videos.mjs. Never edited by hand.
//   choices   src/data/home.ts

export interface ProjectRecord {
  title: string;
  dek: string;
  summary?: string;
  shippedAt?: string;
  footer?: string[];
  link?: string;
  video?: string;
  image?: { file: string; alt: string };
}
export interface EssayRecord {
  slug: string;
  title: string;
  date: string;
  published: string;
  dek: string;
  authorship?: string;
  image?: { alt: string };
  video?: string;
}
export interface VideoRecord {
  videoId: string;
  title: string;
  summary?: string;
  published?: string | null;
  kind: 'video' | 'short';
  status?: 'public' | 'removed' | 'excluded';
  thumb?: string;
  portrait?: string;
}
export interface Settings {
  featured: string | null;
  homeProjects: string[];
  hide: string[];
  corrections: Record<string, { title?: string; summary?: string }>;
}

interface Base {
  id: string;
  title: string;
  summary: string;
  dateLabel: string | null;
  /** The page this item opens. Null for a project without a write-up: it is shown without a link. */
  route: string | null;
  /** Identifies the picture, so the same picture is never shown twice on the homepage. Null: no picture. */
  imageKey: string | null;
  related: Item[];
}
export interface Project extends Base {
  type: 'project';
  slug: string;
  record: ProjectRecord;
  video: Video | null;
}
export interface Essay extends Base {
  type: 'writing';
  slug: string;
  record: EssayRecord;
  authorship: string;
  video: Video | null;
}
export interface Video extends Base {
  type: 'video';
  videoId: string;
  kind: 'video' | 'short';
  date: string;
  watch: string;
  thumb: string | null;
  portrait: string | null;
}
export type Item = Project | Essay | Video;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = (iso: string): string => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
};
// A record's link may point at a section of its page (…/#demo). Cards open the page itself.
export const routeOf = (p: ProjectRecord): string | null => p.link?.split('#')[0] || null;
export const slugOf = (p: ProjectRecord): string =>
  routeOf(p)?.match(/^\/building\/([^/]+)\/?$/)?.[1] ??
  p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// YouTube titles and descriptions are plain text. Emphasis typed there as *asterisks* or _underscores_
// is shown as plain words, and trailing #hashtags are dropped from titles.
// Only whole emphasised phrases are unwrapped: marks inside a word (snake_case, a_handle) are left alone.
export const plain = (t = ''): string => t.replace(/(?<![\w*_])(\*{1,2}|_{1,2})(?=\S)([^*_\n]+?)(?<=\S)\1(?![\w*_])/g, '$2');
// The exclusion list (src/data/video-exclusions.json): one entry per public YouTube video to keep
// off the site, as a YouTube address or a bare id, a string or { video, note }. The same rule is in
// scripts/sync-videos.mjs (videoIdOf); a test keeps the two in step.
export function videoIdOf(entry: unknown): string | null {
  const o = entry as { video?: unknown; videoId?: unknown; url?: unknown } | null;
  const raw = String((o && typeof o === 'object' ? o.video ?? o.videoId ?? o.url : entry) ?? '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  const m = raw.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
  return m ? m[1] : null;
}

const cleanTitle = (t: string): string => plain(t.replace(/(\s+#[\w-]+)+\s*$/, '').trim());

export function model(input: {
  projects: ProjectRecord[];
  essays: EssayRecord[];
  videos: VideoRecord[];
  settings: Settings;
  defaultAuthorship?: string;
  /** src/data/video-exclusions.json. Enforced here as well as in the sync, so an exclusion takes
   *  effect on the next build even if the sync is switched off or has not run yet. */
  excludedVideos?: unknown[];
}) {
  const { settings } = input;
  const hidden = new Set(settings.hide ?? []);
  const fix = settings.corrections ?? {};

  // Videos: public ones only, never one on the exclusion list, one record per id (the archive is
  // already unique; this is a second guard).
  const excluded = new Set<string>();
  const badExclusions: string[] = [];
  for (const e of input.excludedVideos ?? []) { const id = videoIdOf(e); if (id) excluded.add(id); else badExclusions.push(JSON.stringify(e)); }
  const seen = new Set<string>();
  const videos: Video[] = input.videos
    .filter((v) => (v.status ?? 'public') === 'public' && !excluded.has(v.videoId) && !seen.has(v.videoId) && Boolean(seen.add(v.videoId)))
    .map((v): Video => {
      const c = fix[`video:${v.videoId}`] ?? {};
      const date = (v.published ?? '').slice(0, 10);
      return {
        id: `video:${v.videoId}`, type: 'video', videoId: v.videoId, kind: v.kind, date,
        dateLabel: date ? day(date) : null,
        title: c.title || cleanTitle(v.title), summary: c.summary ?? plain(v.summary ?? ''),
        route: `/videos/#v-${v.videoId}`, watch: `https://www.youtube.com/watch?v=${v.videoId}`,
        thumb: v.thumb ?? null, portrait: v.portrait ?? null,
        imageKey: v.thumb ? `video:${v.videoId}` : null, related: [],
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const videoById = new Map(videos.map((v) => [v.videoId, v]));

  const projects: Project[] = input.projects.map((p): Project => {
    const video = p.video ? videoById.get(p.video) ?? null : null;
    const slug = slugOf(p);
    return {
      id: `building:${slug}`, type: 'project', slug, record: p, title: p.title, summary: p.summary || p.dek,
      dateLabel: p.shippedAt || p.footer?.[0] || null, route: routeOf(p), video,
      // A project's picture: its own authentic image, otherwise the thumbnail of the video about it. Otherwise none.
      imageKey: p.image ? `building:${slug}` : video?.imageKey ?? null, related: [],
    };
  });
  const writing: Essay[] = input.essays.map((w): Essay => ({
    id: `writing:${w.slug}`, type: 'writing', slug: w.slug, record: w, title: w.title, summary: w.dek,
    dateLabel: w.date, route: `/writing/${w.slug}/`, authorship: w.authorship ?? input.defaultAuthorship ?? '',
    video: w.video ? videoById.get(w.video) ?? null : null,
    imageKey: w.image ? `writing:${w.slug}` : null, related: [],
  }));

  const all = new Map<string, Item>([...projects, ...writing, ...videos].map((i) => [i.id, i]));
  for (const i of [...projects, ...writing]) {
    if (i.video) { i.related.push(i.video); i.video.related.push(i); }
  }

  // ---- homepage choices (src/data/home.ts). Every choice is checked; none can produce a broken link.
  const warnings: string[] = [];
  for (const b of badExclusions) warnings.push(`video-exclusions.json: ${b} is not a YouTube address or video id, so it has no effect.`);
  const ok = (i: Item | undefined | null): i is Item => Boolean(i) && !hidden.has(i!.id);
  const choose = (id: string, setting: string, type?: Item['type']): Item | null => {
    const i = all.get(id);
    if (!i) { warnings.push(`${setting}: "${id}" does not match any project, essay or video, so it was ignored.`); return null; }
    if (type && i.type !== type) { warnings.push(`${setting}: "${id}" is not a ${type}, so it was ignored.`); return null; }
    if (hidden.has(id)) { warnings.push(`${setting}: "${id}" is also listed under hide, so it was left out. Remove it from hide to show it.`); return null; }
    return i;
  };
  for (const id of hidden) if (!all.has(id)) warnings.push(`hide: "${id}" does not match any item, so it has no effect.`);
  for (const id of Object.keys(fix)) if (!all.has(id)) warnings.push(`corrections: "${id}" does not match any video, so it has no effect.`);

  const long = videos.filter((v) => v.kind === 'video');
  const shorts = videos.filter((v) => v.kind === 'short');
  // Featured: the one chosen in the settings; otherwise the newest full-length video; otherwise the
  // newest project with a write-up; otherwise the newest project.
  const pinned = settings.featured ? choose(settings.featured, 'featured') : null;
  const featured: Item | null = pinned ?? long.find(ok) ?? projects.find((p) => ok(p) && p.route) ?? projects.find(ok) ?? null;
  const featuredMode: 'chosen' | 'automatic' = pinned ? 'chosen' : 'automatic';
  // "Latest video" is only ever the automatic choice. A piece chosen in the settings is "Featured".
  const word = { project: 'project', writing: 'essay', video: 'video' } as const;
  const featuredLabel = !featured ? '' : featuredMode === 'automatic' && featured.type === 'video' ? 'Latest video' : `Featured ${word[featured.type]}`;

  // Nothing appears twice on the homepage, and neither does the same subject: an item is skipped when
  // it, its picture, or the same subject in another form (a project and its video) is already shown.
  const used = new Set<string>(featured ? [featured.id] : []);
  const usedImages = new Set<string>(featured?.imageKey ? [featured.imageKey] : []);
  const take = <T extends Item>(list: T[], n: number, strict = true): T[] => {
    const out: T[] = [];
    for (const i of list) {
      if (out.length >= n) break;
      if (!ok(i) || used.has(i.id) || (i.imageKey && usedImages.has(i.imageKey))) continue;
      if (strict && i.related.some((r) => r.type !== i.type && used.has(r.id))) continue;
      out.push(i); used.add(i.id); if (i.imageKey) usedImages.add(i.imageKey);
    }
    return out;
  };
  const fill = <T extends Item>(list: T[], n: number): T[] => {
    const a = take(list, n);
    return a.length < n ? [...a, ...take(list, n - a.length, false)] : a;
  };
  // Homepage projects, in this order: 1. the ones chosen in the settings, 2. projects with a write-up,
  // newest first, 3. projects without one. A picture is not required.
  const chosen = [...new Set(settings.homeProjects ?? [])].map((id) => choose(id, 'homeProjects', 'project')).filter(Boolean) as Project[];
  const first = take(chosen, 3, false);
  const homeProjects = [...first, ...fill([...projects.filter((p) => p.route), ...projects.filter((p) => !p.route)], 3 - first.length)];
  const homeVideos = fill(long, 3);
  const homeShorts = fill(shorts, 4);
  const homeWriting = fill(writing, 3);

  return { projects, writing, videos, long, shorts, all, featured, featuredMode, featuredLabel, homeProjects, homeVideos, homeShorts, homeWriting, warnings };
}
export type Site = ReturnType<typeof model>;
