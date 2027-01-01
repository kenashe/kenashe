import { SITE_URL } from '../consts';

// Curated, LLM-friendly map of the first-party site; not a crawler permission rule.
export function GET() {
  const base = SITE_URL.replace(/\/$/, '');
  const lines = [
    '# Ken Ashe — AI application builder',
    '',
    '> Ken Ashe is an AI application builder (CPA, PMP) shipping agents, automations, and AI-assisted websites in public.',
    '',
    '## Key pages',
    `- [Building](${base}/building/): Systems and agents Ken Ashe shipped, with stacks and honest failure notes.`,
    `- [Writing](${base}/writing/): Essays Ken Ashe directs, edits, and stands behind; AI assistance is disclosed on each piece.`,
    `- [Videos](${base}/videos/): Practical AI videos and explainers.`,
    `- [About](${base}/about/): Background, credentials, and speaking.`,
    `- [Topics](${base}/topics/): Four topic hubs.`,
    `- [Disclosure](${base}/disclosure/): How content is made and who is accountable.`,
    `- [Newsroom](${base}/newsroom/): Announcements and press.`,
    `- [Writing RSS](${base}/writing/rss.xml): Feed of first-party essays.`,
    '',
    '## Historical experiment',
    `- [Autonomous AI Blog](${base}/building/autonomous-ai-blog/): Project documentation for an experiment that ended December 18, 2026. The generated articles and public archive were removed; the write-up and original essays remain.`,
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
