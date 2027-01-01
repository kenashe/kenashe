// The one small file for homepage choices. Everything here is optional: leave it alone and the
// homepage keeps itself current from the project, writing and video records.
//
// Use an item's id:  building:<slug>   writing:<slug>   video:<YouTube id>
// (the slug is the last part of the page address, e.g. building:zerohuman).
//
// A choice that cannot be honoured (a mistyped id, an item that is also hidden) is skipped with a
// plain message in the build log, and the automatic choice is used instead. It never breaks a page.
export interface HomeSettings {
  /** Feature this item at the top of the homepage, labelled "Featured". Leave null and the newest
   *  full-length video is featured automatically, labelled "Latest video". */
  featured: string | null;
  /** Up to three project ids for the homepage, in the order you want. Leave empty for the automatic
   *  choice: the newest projects with a write-up. A project does not need a picture to appear. */
  homeProjects: string[];
  /** Ids listed here never appear on the homepage or in the featured area. Their own pages and their
   *  entries on Projects, Videos and Writing stay exactly as they are. */
  hide: string[];
  /** Only for videos, whose details come from YouTube. Reword a title or description for the site.
   *  Projects and writing are corrected in their own record (builds.ts, writing.ts). */
  corrections: Record<string, { title?: string; summary?: string }>;
}

export const home: HomeSettings = {
  featured: null,
  homeProjects: [],
  hide: [],
  corrections: {
    'video:DcXaGn-NsgY': {
      summary: 'A look back at my autonomous AI publishing experiment, the roughly 1,400 articles it published, and what happened to search visibility. I later retired the experiment and removed its archive.',
    },
  },
};
