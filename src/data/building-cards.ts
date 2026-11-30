import { projects, type Project } from './builds';

// The autonomous blog, shown as a normal card (it was previously the flagship
// case study; the simplified Building page has one category, no case studies).
const autonomousBlog: Project = {
  title: 'Autonomous AI blog',
  status: 'SHIPPED',
  dek: "Scanned the day's AI sources, clustered them into distinct stories, and published only the drafts that cleared an editorial quality gate, without manual approval. Publishing is currently paused.",
  summary: "An experiment in automated publishing: a system that read the day’s AI news, wrote articles and published only the ones that passed a quality check. It published about 1,400 articles. Publishing is currently paused.",
  stack: ['GitHub Actions', 'n8n', 'Claude Opus 4.8', 'GPT-5.5', 'Gemini 3.1 Pro', 'pgvector'],
  shippedAt: 'Jun 2026',
  metric: 'publishing paused',
  link: '/building/autonomous-ai-blog/',
  video: 'DcXaGn-NsgY',
};

// Every project in builds.ts is a card unless it is marked `unlisted`. Adding a record there is the
// only step needed to list a new project.
// Order by build date, newest first. A build's date is its ship date (LIVE) or
// the leading footer date (SHIPPED), parsed to a year*12+month ordinal so
// "Jun 2026" and "June 2026" compare equal.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const ordinal = (p: Project): number => {
  const s = (p.shippedAt ?? p.footer?.[0] ?? '').toLowerCase();
  const month = MONTHS.findIndex((m) => s.includes(m));
  const year = s.match(/\d{4}/)?.[0];
  return month < 0 || !year ? 0 : Number(year) * 12 + month;
};

// All Building cards: the autonomous blog plus the curated set, one category,
// newest first. Shared by /building/ (full list) and the homepage (latest 3).
export const buildingCards: Project[] = [
  autonomousBlog,
  ...projects.filter((p) => !p.unlisted),
].sort((a, b) => ordinal(b) - ordinal(a));

// --- Homepage continuation helpers -------------------------------------------------
// The homepage shows the first FEATURED_COUNT cards and then points at the rest. Every
// number a visitor sees ("3 of N", "View all N builds", "and N more") is derived from
// `buildingCards` here, so adding a project to builds.ts updates the copy on the next
// build with no edit, and the homepage count can never disagree with /building/.
const FEATURED_COUNT = 3;

export const featuredBuilds: Project[] = buildingCards.slice(0, FEATURED_COUNT);
export const remainingBuilds: Project[] = buildingCards.slice(FEATURED_COUNT);
export const totalBuilds: number = buildingCards.length;

// Guard against a runaway title in the one-line teaser; current titles are short, this
// only trims something extreme, at a word boundary, and never invents a name.
const shortTitle = (s: string, max = 60): string =>
  s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, '')}...`;

// "Next on the log: A, B, C, and 4 more." / "A, B, and C." / "A and B." / "A." / null.
export function nextOnTheLog(): string | null {
  const titles = remainingBuilds.map((p) => shortTitle(p.title));
  if (titles.length === 0) return null;
  const shown = titles.slice(0, 3);
  const extra = titles.length - shown.length;
  let list: string;
  if (shown.length === 1) list = shown[0];
  else if (shown.length === 2 && extra === 0) list = `${shown[0]} and ${shown[1]}`;
  else if (extra === 0) list = `${shown.slice(0, -1).join(', ')}, and ${shown[shown.length - 1]}`;
  else list = `${shown.join(', ')}, and ${extra} more`;
  return `Next on the log: ${list}.`;
}
