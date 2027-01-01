# Autonomous AI Blog

**Status**: RETIRED<br>
**Date**: June 2026  
**Stack**: GitHub Actions, TypeScript, Claude Opus 4.8, GPT-5.5, GPT-Image-2.6 Sunburst, Postgres, pgvector, Vercel, Telegram

This experiment concluded on December 18, 2026. The automated publishing system has been retired, and its articles and public archive have been removed from KenAshe.ai. This page remains as a record of what I built, how it worked and what I learned.

A retired experiment in autonomous AI publishing. The system published 1,399 articles; this write-up records how it worked, what went wrong, and what I learned.

**August 2026:** I labeled the then-public feed as the machine-published Digest and stopped making it the front door of the site. The system itself became the exhibit.

### The Goal

I wanted a blog that could publish daily analysis of AI news under my real name, without me writing every post and without the output reading like AI slop.

The hard part was never generating text. The hard part was everything around the text: finding the right stories, avoiding rumors, not repeating the same topic on day 30, citing real sources, and knowing when a draft was not good enough to publish.

The test I set was simple: could the site run for months, with no human approval loop, and still remain something I would put my name on?

### What I Built

Version 1 was an n8n workflow: one curated YouTube transcript in, one blog post out. Gemini and GPT-5.5 handled the writing, and a 40-point QA rubric checked the finished draft.

It worked, but it exposed the real problem. The system could only see one source at a time, and it kept a history of covered topics that it never actually consulted. By week three, it was repeating itself.

Version 2 was a ground-up rebuild in TypeScript.

The rebuilt pipeline ran every day on GitHub Actions at 13:00 UTC. It ingested roughly 36 sources, including official lab blogs, arXiv, GitHub releases, Hacker News, Reddit, YouTube transcripts, and trade press for the niches I care about.

Every item was embedded, clustered into distinct stories, and checked against a vector memory of everything already published. Only genuinely new stories moved forward.

The strongest stories became long-form pieces written by Claude Opus 4.8. The rest became shorter notes written by GPT-5.5. GPT-5.5 then graded every draft against an editorial rubric in a separate review pass, and only passing drafts were published. Failed pieces were saved as drafts instead of being deleted or shipped.

Each published post also received generated artwork in one of five rotating art directions, structured data for search engines and AI assistants, and semantically related-post links computed from the same embeddings. A Telegram digest told me what happened each day. Most days, that digest was the only part I read.

### How It Works

The daily loop was:

**ingest → embed → cluster → dedup against memory → rank → select → synthesize → gate → images → publish → digest**

A few pieces did most of the work.

The dedup memory was Postgres with pgvector. Every published post was stored there as an embedding, and a new story only survived if it was far enough from what came before.

Selection was not purely merit-based. A few beats I care about got one reserved slot per day, because a tier-two trade story would not outrank an arXiv paper on raw signal. A reserved slot did not guarantee publication. The editorial gate could reject it.

Once a week, the pipeline attempted a deep dive: a 2,000-plus-word pillar piece that had to rely on primary sources, link to its most relevant existing posts, and clear a higher bar than daily notes. If the week’s material was too thin, the pipeline skipped it rather than shipping filler.

A repository variable, PIPELINE_ENABLED, let me pause scheduled publishing during the experiment without reverting code. The publishing workflow was removed at retirement.

### Editorial Review

Every draft was graded in a separate pass by a reviewer that saw only the title and the draft. The reviewer was GPT-5.5. Flagship pieces and weekly deep dives were written by Claude Opus 4.8, so for those the reviewer was a different model from the writer. Daily notes were written by GPT-5.5, so for those the reviewer was the same model as the writer, running as a separate pass with its own instructions.

The reviewer scored four things from 1 to 10: originality, voice match, factual defensibility, and reader value. A daily note needed 27 out of 40 to publish, a flagship needed 30, and a weekly deep dive needed 31.

The score was only half of the decision. The reviewer also listed critical fails, and a single one sent the piece to drafts regardless of its score. Examples: hiding the primary source, a thin summary of one source dressed up as analysis, fabricated statistics or claims, a title the body contradicts, or price predictions and investment advice in posts about crypto and digital assets.

No person approved a post before it was published. That was the experiment, and it was also its main limit.

### Transparency

The Digest was labeled as machine-published everywhere it appeared.

Every post opened with a note saying an autonomous system I built had written it and that I was its publisher and accountable for it. The byline read “KenAshe Digest (automated) · Ken Ashe, publisher.” The structured data identified the automated system as the author and me as the publisher.

Posts named the sources they were based on. From July 2026 onward, those sources were also recorded with each post and published in its structured data. The [disclosure page](/disclosure/) covers the distinction between original writing and the retired experiment, and explains how corrections work.

### Results

As of November 25, 2026, the repository held 1,610 Digest posts dated from May 14, 2026. Of those, 1,399 had been published and 211 were held back as drafts.

I tracked whether the site showed up in search as the experiment ran. Once a month, 12 fixed, unbranded search queries were run against a retrieval engine, and the run recorded whether kenashe.ai appeared in the top 25 results. It appeared for 1 of 12 queries in August, 1 in September, 2 in October, and 1 in November 2026. I kept the wording fixed so changes in results would not come from changes in the queries.

An AI-assisted news site cited the Digest as a source. I wrote about what that does and does not prove in [My automated blog got cited](/writing/my-automated-blog-got-cited/).

**Update, November 25, 2026: search visibility fell sharply.** Google Search Console recorded 4,460 impressions and 52 clicks for kenashe.ai from November 13 to 16. From November 20 to 23 it recorded 112 impressions and 3 clicks. That is about 97.5% fewer impressions and about 94.2% fewer clicks. The decline began on November 20, while Google’s November 2026 core update was rolling out.

**What is confirmed.** Several automated articles that had been indexed, and one original tutorial, were later found to be no longer indexed. A technical investigation found no obvious technical fault that explains the decline. The technical audit counted 2,086 of the 2,124 sitemap URLs, about 98%, as Digest posts or tag pages.

**What is not confirmed.** Google has not said why. My working hypothesis is that its systems reassessed the site as a whole, and that the volume of automated pages next to a small amount of original work was a factor. That is a hypothesis. I am not claiming that Google penalized the site for publishing AI-generated content, and I have no evidence that it did.

**November 25, 2026:** I initially excluded the Digest and its archives from search indexing. That was a response to the drop, not evidence that exclusion improves rankings.

**November 26, 2026: discovery across platforms.** Published Digest articles, the blog landing page, tag directory and topic hubs were made eligible for indexing again. Individual tag listings with fewer than three published articles were excluded. Search traffic and AI citations were separate outcomes; eligibility guaranteed neither. The archive remained public without restarting publishing until December 18.

### Limitations

**Most posts responded to a single source.** Of the 1,143 published posts that recorded their sources, 1,043 cited exactly one. The gate rejected thin summaries, but a commentary on one paper or one announcement is still a commentary on one source.

**The reviewer was a model.** It caught a lot, but it was not a person reading the piece, and I did not read posts before publication.

**Volume outweighed everything else on the site.** About ten posts a day added up to 1,399 machine-written posts next to nine essays I directed myself. That is why I chose to present the Digest as an experiment rather than a search-driven publication.

### What Broke & What I Learned

Plenty broke. The recurring theme was that the model was almost never the problem. The plumbing was.

**Feed text is hostile input.** Titles from academic feeds carry LaTeX and characters that can break the formats they are written into. One post took the production site down at build time. I made the pipeline sanitize everything it ingested as untrusted input and added regression tests for the exact failures.

**Silent failure is the dangerous kind.** At one point the pipeline was committing posts successfully and the site simply never updated, because the hosting platform quietly skipped deploys from commit authors it did not recognize. Another time, a selection path skipped every week without explaining why. The fix both times was the same: log the inputs to every silent decision, and make the daily digest say what did not happen, not just what did.

**Verify access, not existence.** I once swapped in a newly released model whose ID was real and documented. My account did not have access yet. The next run published zero posts. After that, I ran risky changes in shadow mode, which ran the full pipeline without publishing anything.

**Quality is a selection problem before it is a writing problem.** Early deep dives kept failing the editorial gate for building confidently on rumors. No amount of prompt engineering fixed it, because the problem was upstream: the pipeline was choosing commentary-heavy stories to go deep on. Requiring a primary source before a pillar could even be attempted fixed in one change what three prompt revisions could not.

**The gate has to be independent.** The reviewer ran as a separate pass and read only the draft. For flagship pieces it was also a different model than the writer. For daily notes it was the same model, which was a weaker check. When posts kept failing for vague sourcing, the durable fix was to tell the writer the standard it would be judged against. The pass rate nearly doubled, and later posts named their primary sources.

### Outcome

The Autonomous AI Blog launched in June 2026. On December 18, 2026, I retired the system and removed the generated articles and public archive. The project write-up and underlying pipeline code are preserved.

During its daily run, the system typically published roughly ten posts, each sourced, illustrated, deduplicated and reviewed automatically. On most days, my involvement was limited to reviewing the Telegram digest. Pieces that did not pass were saved as drafts.

The system survived model outages, feed rate limits, a GitHub Actions outage, and its own bugs while keeping the daily cadence intact.

The repository contains the architecture and decision log as a record of the experiment.

Related: [The digest is the system. Building is the work.](https://kenashe.ai/writing/the-digest-is-the-system/)
