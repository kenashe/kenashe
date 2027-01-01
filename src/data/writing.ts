// THE WRITING RECORDS. Two lists, read by every page that shows writing (src/lib/site-model.ts):
//   essays            essays published on this site, each with its own page under /writing/
//   externalArticles  articles Ken wrote that another publication published (further down)
// The homepage, the Writing page and the Newsroom all read these records and order them by
// `published`, the original publication date. The order of the records in this file does not
// matter, and there is no separate homepage list.
//
// Each essay page reads its own entry, so title/date/authorship live in one place.
//
// `authorship` is the on-page label for how a piece was produced. It is optional: essays
// without one fall back to DEFAULT_AUTHORSHIP. Set it per essay; never special-case a slug
// in a template.
export const DEFAULT_AUTHORSHIP = 'Written by hand';

// The essay's cover image: the file in src/assets/writing/, its alt text, and an optional
// caption. The page displays it through <EssayFigure essay={essay} /> (hero or inline, the
// page decides where); /writing/ derives the thumbnail and BaseLayout gets the social image
// from the same entry, so changing the file here changes all three. The build fails if the
// declared file is missing or the page never renders it (src/data/writing-images.ts).
export interface EssayImage {
  file: string;
  alt: string;
  caption?: string;
  // Optional 16:9 composition in src/assets/writing/ used only for the /writing/ thumbnail,
  // for covers whose shape would otherwise be cropped badly by the listing's 16:9 frame
  // (e.g. a tall illustration). The social image and the page still use `file`.
  thumbnail?: string;
  thumbnailAlt?: string; // Use when the listing composition differs from the article image.
}

export interface Essay {
  slug: string;
  title: string;
  date: string; // as displayed on the index
  published: string; // ISO date of ORIGINAL publication. Lists sort by it; structured data uses it. A later update never changes it
  dek: string;
  authorship?: string;
  image?: EssayImage; // omit only when the essay genuinely has no suitable image (listed text-only)
  // The YouTube id of the video this essay goes with, when there is one. The video's card then
  // links to the essay ("Read the write-up").
  video?: string;
}

export const essays: Essay[] = [
  {
    slug: '4-tips-for-making-ai-videos-that-feel-like-films',
    video: '3MOFBulJd_s',
    title: '4 Tips for Making AI Videos That Feel Like Films',
    date: 'November 20, 2026',
    published: '2026-11-20',
    dek: 'A mug that broke in the wrong place, a reach that changed the story, and a piano performance that worked where sound effects didn’t. Four lessons from making Returning Your Things.',
    authorship: 'Human-directed, AI-assisted',
    image: {
      file: '4-tips-for-making-ai-videos-that-feel-like-films.jpg',
      alt: 'Two film details: a cream mug with a blue flower beside the handle, and a hand holding the broken handle and flower in the snow.',
      caption: 'I moved the flower on the intact mug. Now the handle and flower can break off together.',
    },
  },
  {
    slug: 'bambu-lab-burr-puzzle-solution',
    video: 'Sft8JZ_afb4',
    title: 'How to Solve the Bambu Lab Burr Puzzle (Step-by-Step Assembly Guide)',
    date: 'November 6, 2026',
    published: '2026-11-06',
    dek: 'My 2:44 video walkthrough for assembling the six-piece Bambu Lab Burr Puzzle, filmed overhead and solved twice, with links that jump straight to each part of the solution.',
    authorship: 'Human-directed, AI-assisted',
    image: {
      file: 'bambu-lab-burr-puzzle-solution.jpg',
      alt: 'Overhead view of two sets of six 3D-printed burr puzzle pieces on a wood table, a red set in the top row and a teal set in the bottom row.',
      caption: 'Both sets laid out before assembly, red on top and teal below (0:25 in the video).',
      // The video's own YouTube thumbnail, used for the /writing/ listing and the social image.
      thumbnail: 'bambu-lab-burr-puzzle-solution-thumb.jpg',
      thumbnailAlt: 'Six red burr puzzle pieces and an assembled blue puzzle on a wooden table, with the title Bambu Lab Burr Puzzle Solution.',
    },
  },
  {
    slug: 'ashe-family-coat-of-arms',
    video: 'NlbBuqLaofQ',
    title: 'The Ashe Family Coat of Arms: A Cockatrice and a Guinness Connection',
    date: 'April 6, 2016 · Updated October 13, 2026',
    published: '2016-04-06', // first published on kennethashe.com; refreshed and republished here
    dek: 'A search for the Ashe family coat of arms led to a mythical cockatrice, a Latin motto, Shakespeare, and an unexpected Guinness connection.',
    authorship: 'Human-written original, AI-assisted refresh',
    image: {
      file: 'ashe-family-coat-of-arms.jpg',
      alt: 'Historical Ashe coat of arms featuring two black chevronels, a cockatrice crest, and the motto Non nobis sed omnibus.',
      thumbnail: 'ashe-family-coat-of-arms-thumb.jpg',
      thumbnailAlt: 'The Ashe coat of arms beside a historical Guinness Extra Stout label; both feature a cockatrice.',
    },
  },
  {
    slug: 'iphone-18-pro-att-activation-failure',
    title: 'My iPhone 18 Pro Upgrade Failed. Then My Old Phone Lost Service Too.',
    date: 'October 10, 2026',
    published: '2026-10-10',
    dek: 'I walked into an AT&T store with a working phone. After hours of troubleshooting, I left with no cellular service, a reported 48-hour account lock, and no explanation for how to get connected again.',
    authorship: 'Firsthand account',
    image: {
      file: 'iphone-18-pro-att-activation-failure.jpg',
      alt: 'Two iPhones side by side on a table, with one displaying SOS and the other connected to AT&T.',
      caption: 'My two iPhones on October 10, 2026. One displays SOS while the other shows AT&T service.',
    },
  },
  {
    slug: 'ai-editor-trusted-least',
    video: 'iEjd1OvHLS0',
    title: 'I Used AI to Make My First Video. The AI Editor Was the Part I Trusted Least.',
    date: 'September 25, 2026',
    published: '2026-09-25',
    dek: 'My first talking-head video was made with an iPhone, a script, and more AI tools than I needed. AI was excellent at scripting, captions, and audio cleanup, and least trustworthy when it made editorial decisions for me.',
    image: {
      file: 'ai-editor-trusted-least.jpg',
      alt: 'Illustration contrasting AI-assisted audio and captions with human judgment in video editing.',
    },
  },
  {
    slug: 'my-automated-blog-got-cited',
    title: 'My automated blog got cited. Am I helping kill the internet?',
    date: 'September 15, 2026',
    published: '2026-09-15',
    dek: 'An AI-assisted news site cited my now-retired automated Digest. What that citation proves, what it does not, and why a backlink does not need to become an endorsement.',
    authorship: 'Human-directed, AI-assisted',
    image: {
      file: 'my-automated-blog-got-cited.jpg',
      alt: 'Illustration in three steps. A robot with a code symbol on its face types at a keyboard. An arrow leads to a machine dispensing a page labeled Citation. Another arrow leads to a QuantixNews newspaper marked AI-assisted drafting, human editorial review, headlined Nvidia’s reported performance. Along the bottom: Validate. Corroborate. Disclose.',
    },
  },
  {
    slug: 'you-can-use-ai-to-learn-almost-anything-even-ai',
    title: 'You Can Use AI to Learn Almost Anything. Even AI.',
    date: 'September 14, 2026',
    published: '2026-09-14',
    dek: 'How I turned ChatGPT into a tutor with exercises, quizzes, and feedback, and a starting prompt you can use for almost any subject.',
    authorship: 'Human-directed, AI-assisted',
    image: {
      file: 'you-can-use-ai-to-learn-almost-anything-even-ai.jpg',
      alt: 'Pixel illustration of a person at a computer under a sign showing a loop: practice, feedback, mastery. A stone path leads away from the desk toward a wooden signpost that reads new goals.',
      caption: 'I kept the tutor. I did not finish the plan.',
    },
  },
  {
    slug: 'ai-agents-reasoning-from-events-that-never-happened',
    title: 'AI agents can sound strategic while reasoning from events that never happened',
    date: 'September 4, 2026',
    published: '2026-09-04',
    dek: 'What happened when AI agents were required to explain social decisions without enough grounded evidence, and why the useful fix was an environment that could contradict them.',
    authorship: 'Human-directed, AI-assisted',
    image: {
      file: 'ai-agents-reasoning-from-events-that-never-happened.jpg',
      alt: 'Illustration for the essay: AI agents debating inside a cloud of hypothetical events labeled counterfactual debate, simulated deception, and events that never happened, floating above a timeline of what actually happened: agent A spoke, agent B voted.',
    },
  },
  {
    slug: 'the-digest-is-the-system',
    title: 'The digest is the system. Building is the work.',
    date: 'August 28, 2026',
    published: '2026-08-28',
    dek: 'Why I stopped leading with my autonomous blog while it was still running, and what I chose to put first instead. The experiment has since been retired.',
    image: {
      file: 'the-digest-is-the-system.jpg',
      alt: 'Illustration in two panels. Left, labeled The Digest: the system, robotic arms in a glass case assemble a stack of posts from a chip fed by source icons, marked 600+ posts. Right, labeled Building: the record, a typewriter on a workbench holds a page reading My real name, Building, Work, beside a notebook and pen.',
    },
  },
];

// ---------------------------------------------------------------------------------------------
// ARTICLES PUBLISHED ELSEWHERE. Pieces Ken wrote that another publication published (Forbes,
// HackerNoon, ...). One record here is all it takes: the article then appears, by its date,
//   - in the homepage's recent writing (the three most recent pieces of writing, on-site or not),
//   - on the Writing page, labelled with the publication and linking straight to it,
//   - in the Newsroom under Bylines, and in that page's structured data,
//   - in the Media Kit's "Published work" note when it is the most recent one.
// Nothing else needs editing. To add one, copy a record to the top of the list and fill it in:
//
//   {
//     title: 'The title exactly as published',
//     url: 'https://www.example.com/the-article/',      // the original article
//     publication: 'Example Magazine',                    // shown as the publisher
//     site: 'Example.com',                                // for "Read on Example.com"
//     published: '2027-01-15',                            // the day it was first published
//     dek: 'One or two sentences in your own words about what the article says.',
//   },
//
// `published` is the original publication date and never changes; the lists sort by it, so
// correcting a record later cannot make an old article look new.
// `dek` is a short original description. Never paste the article's own text.
// `via` (optional) names the program it was published through, e.g. 'Forbes Business Council'.
// `versionOf` (optional) is the slug of an essay on this site that the article is a republished
// version of. Those are listed in the Newsroom only, so the same piece is not listed twice on
// the Writing page.
// `newsroomOnly: true` (optional) keeps an article out of the homepage and the Writing page while
// leaving it in the Newsroom's Bylines, for a byline that does not belong beside the essays.
// Quoted contributions to someone else's article are not bylines: they live in the Newsroom's
// "Forbes Business Council Contributions" list.
export interface ExternalArticle {
  title: string;
  url: string;
  publication: string;
  site: string;
  published: string; // ISO date (YYYY-MM-DD) of original publication
  dek: string;
  via?: string;
  versionOf?: string;
  newsroomOnly?: boolean;
}

export const externalArticles: ExternalArticle[] = [
  {
    title: 'How To Know When Your Side Business Is Ready To Become Full Time',
    url: 'https://www.forbes.com/councils/forbesbusinesscouncil/2026/12/22/how-to-know-when-your-side-business-is-ready-to-become-full-time/',
    publication: 'Forbes',
    site: 'Forbes.com',
    via: 'Forbes Business Council',
    published: '2026-12-22',
    dek: 'A three-month income benchmark made one founder’s leap from a 20-year corporate career measurable: what rolling averages, cash flow and motivation taught him about deciding when a side business can replace a paycheck.',
  },
  {
    title: 'Why Your Business Still Needs A Domain It Controls',
    url: 'https://www.forbes.com/councils/forbesbusinesscouncil/2026/11/30/why-your-business-still-needs-a-domain-it-controls/',
    publication: 'Forbes',
    site: 'Forbes.com',
    via: 'Forbes Business Council',
    published: '2026-11-30',
    dek: 'Social platforms are good for being found, but an account can be suspended or throttled overnight. Why a business still needs a web address it controls and can move, why owning a domain does not earn trust by itself, and what to settle before AI agents start acting for the business.',
  },
  {
    title: 'After 20 Years in Corporate America, I Redefined What Success Meant',
    url: 'https://notablemen.com/blog/after-20-years-in-corporate-america-i-redefined-what-success-meant',
    publication: 'Notable Men',
    site: 'NotableMen.com',
    published: '2026-10-26',
    dek: 'A first-person essay on leaving a two-decade corporate career to run Lucky Domains full time.',
  },
  {
    title: 'My Automated Blog Got Cited. Is That a Good Thing?',
    url: 'https://hackernoon.com/my-automated-blog-got-cited-is-that-a-good-thing',
    publication: 'HackerNoon',
    site: 'HackerNoon.com',
    published: '2026-09-16',
    dek: 'An AI-assisted news site cited an article from the now-retired automated Digest. What that citation proves, what it does not, and why a backlink does not need to become an endorsement.',
    versionOf: 'my-automated-blog-got-cited',
  },
  {
    title: 'AI Agents Sounded Smart Until the Game Proved Them Wrong',
    url: 'https://hackernoon.com/ai-agents-sounded-smart-until-the-game-proved-them-wrong',
    publication: 'HackerNoon',
    site: 'HackerNoon.com',
    published: '2026-09-10',
    dek: 'Four AI agents playing Werewolf produced confident social reasoning from evidence that did not exist, and the fix was an environment with a shared public record that could contradict them.',
    versionOf: 'ai-agents-reasoning-from-events-that-never-happened',
  },
  {
    title: '7 Reasons To Invest In Bank Of America Heading In 2017',
    url: 'https://www.investing.com/analysis/seven-reasons-to-invest-in-bank-of-america-heading-in-2017-200171060',
    publication: 'Investing.com',
    site: 'Investing.com',
    published: '2016-12-29',
    dek: 'Seven reasons Bank of America looked like a buy for 2017: sub-book valuation, buybacks, a raised dividend, rising rates, cost cuts, deregulation, and lower corporate taxes.',
  },
  {
    title: "It's The Big Banks Time To Shine",
    url: "https://www.investing.com/analysis/it's-the-big-banks-time-to-shine-200170694",
    publication: 'Investing.com',
    site: 'Investing.com',
    published: '2016-12-23',
    dek: 'Why a Dodd-Frank rollback, rising interest rates, and lower corporate taxes pointed to further gains for Bank of America, Goldman Sachs, and JPMorgan after the 2016 election.',
  },
  {
    title: 'Project Budgets and ROI',
    url: 'https://www.projecttimes.com/articles/project-budgets-and-roi/',
    publication: 'Project Times',
    site: 'ProjectTimes.com',
    published: '2016-08-17',
    dek: 'Applying budget ranges, ROI, and net present value to project estimating.',
  },
  {
    title: 'Personal Branding: An Important Step',
    url: 'https://www.projectmanagement.com/articles/318225/Personal-Branding--An-Important-Step',
    publication: 'ProjectManagement.com (PMI)',
    site: 'ProjectManagement.com',
    published: '2016-02-11',
    dek: "Written for PMI's ProjectManagement.com. Free registration required to read in full.",
  },
];

// Every byline, newest first by original publication date (the Newsroom's list).
export const bylines = (): ExternalArticle[] =>
  [...externalArticles].sort((a, b) => b.published.localeCompare(a.published));

export const hrefFor = (e: Essay): string => `/writing/${e.slug}/`;

export function essayBySlug(slug: string): Essay {
  const e = essays.find((x) => x.slug === slug);
  if (!e) throw new Error(`No essay metadata for slug "${slug}" in src/data/writing.ts`);
  return e;
}

export const authorshipOf = (e: Essay): string => e.authorship ?? DEFAULT_AUTHORSHIP;
