# Adding an article published elsewhere

When a publication (Forbes, HackerNoon, a trade site) publishes something you wrote, add **one
record** to `externalArticles` in `src/data/writing.ts` and commit. Nothing else needs editing.

```ts
{
  title: 'The title exactly as published',
  url: 'https://www.example.com/the-article/',   // the original article
  publication: 'Example Magazine',                // shown as the publisher
  site: 'Example.com',                            // for "Read on Example.com"
  published: '2027-01-15',                        // the day it was first published
  dek: 'One or two sentences, in your own words, on what the article says.',
},
```

Where it then appears, by itself:

| Place | What shows |
|---|---|
| Homepage, "Recent Writing" | The article, if it is one of your three most recently published pieces |
| Writing (`/writing/`) | A row in date order: "January 15, 2027 · Published in Example Magazine ↗", opening the original |
| Newsroom → Bylines | Date, publication, title, your description, "Read on Example.com ↗" |
| Newsroom structured data | An `Article` with you as `author` and the publication as `publisher` |
| Newsroom → Media Kit → Published work | Named as the most recent byline, while it is the newest |

Rules worth knowing:

- **Order comes from `published`**, the original publication date. Where the record sits in the
  file does not matter, and correcting a record later never makes an old article look new.
- **`dek` is your own short description.** Do not paste the article's text.
- **`via`** (optional) names the program it was published through, for example
  `via: 'Forbes Business Council'`. It is shown beside the publication so the relationship is clear.
- **`versionOf`** (optional): if the article is a republished version of an essay on this site, set
  it to that essay's slug. It is then listed in the Newsroom only, so the Writing page does not list
  the same piece twice.
- **`newsroomOnly: true`** (optional) keeps an article out of the homepage and the Writing page
  while leaving it under Bylines in the Newsroom.
- **Not a byline?** A quoted contribution inside someone else's article (a Forbes Expert Panel)
  goes in `councilContributions` at the top of `src/pages/newsroom/index.astro`. Coverage that
  someone else wrote about you goes in that page's Coverage section.
- A record with a malformed date or address is reported in the build log and by `npm test`.

Essays published on this site are unchanged: a record in `essays` in the same file, plus the page.
