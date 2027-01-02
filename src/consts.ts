export const SITE_URL = 'https://kenashe.ai';
export const BRAND_QUESTION = 'How much can one person accomplish with AI?';
export const PROFESSIONAL_ROLE = 'AI Application Builder & Entrepreneur';
export const SITE_TITLE = `Ken Ashe | ${PROFESSIONAL_ROLE}`;
export const SITE_DESCRIPTION = `${BRAND_QUESTION} Ken Ashe shares what he builds, what fails, what it costs and what he learns running a one-person business.`;
export const BRAND_SOCIAL_IMAGE = '/images/ken-ashe-one-person-ai.jpg';
export const AUTHOR = 'Ken Ashe';

// 1200x630 social card. JPEG/PNG render across all OG + Twitter consumers;
// SVG does not (notably Facebook/LinkedIn), so the card ships as a raster.
export const DEFAULT_OG_IMAGE = '/og-default.png';

// Primary navigation. The address /building/ is unchanged; only its label reads "Projects".
// Newsroom and Topics are reached from the footer (src/components/Footer.astro).
export const NAV: { label: string; href: string }[] = [
  { label: 'Projects', href: '/building/' },
  { label: 'Videos', href: '/videos/' },
  { label: 'Writing', href: '/writing/' },
  { label: 'About', href: '/about/' },
];

// Every public profile, defined once. Each address also appears in personKenAshe.sameAs
// (src/data/schema.ts), which is the verified list.
export const SOCIAL: { label: string; href: string }[] = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/kenashe' },
  { label: 'X', href: 'https://x.com/kenashe' },
  { label: 'GitHub', href: 'https://github.com/kenashe' },
  { label: 'YouTube', href: 'https://www.youtube.com/@KenAshe' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@ken.ashe' },
  { label: 'Instagram', href: 'https://www.instagram.com/ken.ashe/' },
  { label: 'Facebook', href: 'https://www.facebook.com/kenasheai/' },
  // Verified Google Search profile (profile.google.com/@kenashe), per Google's
  // "Add a Search profile badge to your website" guidance (2027-01-01).
  { label: 'Google Search', href: 'https://profile.google.com/@kenashe' },
  { label: 'Email', href: 'mailto:hello@kenashe.ai' },
];

// The "follow" row (homepage, About, footer): the seven places Ken posts, in this order.
const FOLLOW_ORDER = ['YouTube', 'X', 'LinkedIn', 'Instagram', 'TikTok', 'Facebook', 'Google Search'];
export const FOLLOW: { label: string; href: string }[] = FOLLOW_ORDER.map(
  (label) => SOCIAL.find((s) => s.label === label)!,
);
