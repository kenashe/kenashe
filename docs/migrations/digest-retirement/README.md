# Automated Digest retirement

The automated Digest, its public archive and its publishing workflow were retired on December 18, 2026. Preserve the historical content on `backup/pre-blog-cleanup-2026-12-18` and the pipeline source in `pipeline/`; neither is a production publishing mechanism.

`blog-cleanup-sitemap.xml` is the preserved 1,399-URL removal inventory from PR #184. It is now kept outside `public/`, not published, not advertised to clients, and not an indexable-content sitemap. The live sitemap lists retained content only. Keep `/blog` and its descendants, `/rss.xml` and `/llms-full.txt` returning 410, reachable by crawlers; keep `/writing/rss.xml` live. See the project write-up and historical essays for the public record.
