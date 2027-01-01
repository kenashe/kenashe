// Canonical schema.org nodes shared across KenAshe.ai pages.
//
// `personKenAshe` is the load-bearing entity for cross-domain triangulation
// (KenAshe.ai <-> Lucky Domains). It MUST stay byte-identical everywhere it
// appears - on KenAshe.ai (homepage, about, news/site-launch) and, as an
// identical copy, on Lucky Domains (index.html, news/website-relaunch/index.html,
// founder/ken-ashe/index.html). Define it once here and import it; never
// inline a second, hand-written copy that could drift.
//
// Source of truth: entity-schema-linking-spec-final.md
// ("Shared node - Ken Ashe Person"), revised 2026-09-04 for the "AI application
// builder" identity (jobTitle, description, mainEntityOfPage -> /about/, credentials,
// contact, sameAs incl. PMI; Substack dropped); 2026-09-10 sameAs gains the Lucky
// Domains founder profile page; 2026-09-11 sameAs gains HackerNoon, DEV, Hashnode,
// Medium, YouTube and Crunchbase author/profile pages; 2026-09-20 sameAs gains the Wikidata
// item (removed 2026-10-16 after the Wikidata item was deleted); 2026-09-23 sameAs gains the personal Instagram and TikTok
// profiles; 2026-09-23 image becomes the dark-polo portrait (ken-ashe-2026.jpeg); 2026-10-02 image
// becomes the 4:3 JPEG (1200x900; also the homepage og:image and primaryImageOfPage) plus 1:1 and
// 16:9 WebP crops of that portrait, alumniOf (Case Western Reserve University,
// per P69 on the since-deleted Wikidata item) and the about.me and Linktree profiles are added; 2026-10-08 about.me and Linktree are
// removed again and knowsAbout is re-centered on six durable topics; 2026-10-23 sameAs gains the Notable Men profile; 2026-10-24 the Forbes Business Council profile; 2026-10-25 image narrowed to the square headshot only (the 16:9 crop cut off Ken's face in Google results); 2026-11-30 sameAs gains the Forbes.com author page (forbes.com/councils/forbesbusinesscouncil/people/kenashe/, verified: it names Ken Ashe, founder of Lucky Domains, and links to luckydomains.io, his LinkedIn and the council profile already listed); 2027-01-01 sameAs gains the verified Google Search profile (profile.google.com/@kenashe), added at the end per Google's Search profile guidance. Nothing else changed. Any change here must be mirrored in the Lucky Domains
// repo's three copies in the same pass (DECISIONS.md D9).

export const personKenAshe = {
  '@type': 'Person',
  '@id': 'https://kenashe.ai/#ken-ashe',
  name: 'Ken Ashe',
  alternateName: 'Kenneth Ashe',
  url: 'https://kenashe.ai/',
  mainEntityOfPage: 'https://kenashe.ai/about/',
  // The canonical portrait in the three aspect ratios Google asks for, all cropped from the
  // same dark-polo source (public/images/ken-ashe-2026.jpeg); stable, unhashed URLs.
  image: ['https://kenashe.ai/images/ken-ashe-headshot-1x1.webp'],
  jobTitle: 'AI application builder',
  description:
    'Ken Ashe is a CPA, PMP, and AI application builder who documents what he ships, what breaks, and what the evidence supports.',
  email: 'hello@kenashe.ai',
  address: {
    '@type': 'PostalAddress',
    addressRegion: 'NJ',
    addressCountry: 'US',
  },
  alumniOf: {
    '@type': 'CollegeOrUniversity',
    name: 'Case Western Reserve University',
    sameAs: 'https://www.wikidata.org/wiki/Q1047060',
  },
  hasCredential: [
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'Certified Public Accountant (CPA)',
      credentialCategory: 'license',
      recognizedBy: { '@type': 'Organization', name: 'State of New Jersey' },
    },
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'Chartered Global Management Accountant (CGMA)',
      credentialCategory: 'designation',
      recognizedBy: { '@type': 'Organization', name: 'AICPA' },
    },
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'Project Management Professional (PMP)',
      credentialCategory: 'certification',
      recognizedBy: { '@type': 'Organization', name: 'Project Management Institute' },
    },
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'PMI Agile Certified Practitioner (PMI-ACP)',
      credentialCategory: 'certification',
      recognizedBy: { '@type': 'Organization', name: 'Project Management Institute' },
    },
  ],
  sameAs: [
    'https://github.com/kenashe',
    'https://www.linkedin.com/in/kenashe',
    'https://x.com/kenashe',
    'https://community.pmi.org/profile/kenashe',
    'https://www.investing.com/members/contributors/201067762',
    'https://sessionize.com/ken-ashe',
    'https://www.projecttimes.com/author/kenneth-ashe/',
    'https://hackernoon.com/u/kenashe',
    'https://dev.to/kenashe',
    'https://hashnode.com/@KenAshe',
    'https://medium.com/@kenashe',
    'https://www.youtube.com/@KenAshe',
    'https://www.crunchbase.com/person/ken-ashe-42ad',
    'https://luckydomains.io/founder/ken-ashe/',
    'https://www.instagram.com/ken.ashe/',
    'https://www.facebook.com/kenasheai/',
    'https://www.tiktok.com/@ken.ashe',
    'https://notablemen.com/connect/ken-ashe',
    'https://councils.forbes.com/profile/Ken-Ashe-Founder-Lucky-Domains/f9cc3b77-a7e7-4319-8314-a706bcaf85e8',
    'https://www.forbes.com/councils/forbesbusinesscouncil/people/kenashe/',
    'https://profile.google.com/@kenashe',
  ],
  affiliation: {
    '@type': 'Organization',
    '@id': 'https://luckydomains.io/#organization',
    name: 'Lucky Domains',
    url: 'https://luckydomains.io/',
  },
  knowsAbout: [
    'AI agents',
    'AI workflows and automation',
    'AI-assisted development',
    'Bitcoin',
    'Digital identity',
    'Domain names',
  ],
};

// `websiteKenAshe` is the canonical WebSite node. Same rule as the Person above:
// define it once here and import it; never inline a second, hand-written copy.
// Every page that REFERENCES https://kenashe.ai/#website (blog posts, topic hubs,
// the homepage) should also emit this node, so a consumer reading ONE page in
// isolation - which is how most LLM scrapers read the site - resolves the entity
// instead of a dangling @id. Key order matches the homepage's previous inline copy
// so the rendered output is unchanged.
export const websiteKenAshe = {
  '@type': 'WebSite',
  '@id': 'https://kenashe.ai/#website',
  name: 'Ken Ashe',
  alternateName: 'KenAshe.ai',
  url: 'https://kenashe.ai/',
  sameAs: ['https://www.linkedin.com/company/kenashe-ai'],
  description: 'Personal publication and public AI build log from Ken Ashe.',
  creator: { '@id': 'https://kenashe.ai/#ken-ashe' },
  publisher: { '@id': 'https://kenashe.ai/#ken-ashe' },
  mainEntity: { '@id': 'https://kenashe.ai/#ken-ashe' },
  inLanguage: 'en-US',
};
