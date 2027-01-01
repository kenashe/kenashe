// /connect — the conference "digital business card". THIS IS THE ONLY FILE TO EDIT before an
// event. The page (src/pages/connect/index.astro) and the contact card
// (src/pages/connect/ken-ashe.vcf.ts) read everything from here, so changing text, buttons,
// order, visibility, icons or the emphasized button never touches a component, and the URL
// (https://kenashe.ai/connect) never changes. How-to: docs/connect.md.

/** Icons available to buttons and links (drawn in src/components/ConnectIcon.astro). */
export type ConnectIcon =
  | 'google'
  | 'x'
  | 'linkedin'
  | 'github'
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'building'
  | 'contact'
  | 'globe'
  | 'mail'
  | 'calendar'
  | 'link';

export interface ConnectButton {
  /** Short stable name. Used for the emphasized button and as the analytics label. */
  id: string;
  label: string;
  /** Full URL, a site path such as /building/, or CONTACT_CARD for the vCard download. */
  href: string;
  icon: ConnectIcon;
  /** false hides the button without deleting it. */
  show: boolean;
}

/** Path of the generated contact card. Use as a button href to make it a "save contact" button. */
export const CONTACT_CARD = '/connect/ken-ashe.vcf';

/**
 * Every profile URL and contact detail, defined once. Buttons, the small links and the
 * contact card all point here, so changing a URL in this block changes it everywhere.
 */
const PROFILE = {
  x: 'https://x.com/kenashe',
  linkedin: 'https://www.linkedin.com/in/kenashe',
  github: 'https://github.com/kenashe',
  youtube: 'https://www.youtube.com/@KenAshe',
  tiktok: 'https://www.tiktok.com/@ken.ashe',
};
const EMAIL = 'hello@kenashe.ai';
const WEBSITE = 'https://kenashe.ai/';

export const connect = {
  name: 'Ken Ashe',
  subtitle: 'AI Builder | Entrepreneur | CPA & PMP',
  intro: 'I build things, test new technology, and show what actually happens.',

  /** Optional event line shown above the name, e.g. 'Great meeting you at NFT.NYC'. Empty = hidden. */
  greeting: '',

  /** id of the button drawn with the accent color. Must match a visible button's id. */
  emphasized: 'x',

  /** Primary buttons, top to bottom in this order. */
  buttons: [
    { id: 'x', label: 'Follow on X', href: PROFILE.x, icon: 'x', show: true },
    { id: 'linkedin', label: 'Connect on LinkedIn', href: PROFILE.linkedin, icon: 'linkedin', show: true },
    { id: 'building', label: 'See What I’m Building', href: '/building/', icon: 'building', show: true },
    { id: 'contact', label: 'Save My Contact', href: CONTACT_CARD, icon: 'contact', show: true },
    // Spares, hidden until needed. Flip show to true and move them into position.
    { id: 'youtube', label: 'Watch on YouTube', href: PROFILE.youtube, icon: 'youtube', show: false },
    { id: 'tiktok', label: 'Follow on TikTok', href: PROFILE.tiktok, icon: 'tiktok', show: false },
    { id: 'email', label: 'Email Me', href: `mailto:${EMAIL}`, icon: 'mail', show: false },
  ] satisfies ConnectButton[],

  /** Small text links under the buttons. Same fields as buttons. */
  links: [
    { id: 'site', label: 'kenashe.ai', href: '/', icon: 'globe', show: true },
    { id: 'github', label: 'GitHub', href: PROFILE.github, icon: 'github', show: true },
    { id: 'youtube-link', label: 'YouTube', href: PROFILE.youtube, icon: 'youtube', show: true },
  ] satisfies ConnectButton[],

  /** What goes into the downloadable contact card. Public business details only. */
  contact: {
    firstName: 'Ken',
    lastName: 'Ashe',
    title: 'AI Builder, Entrepreneur, CPA & PMP',
    organization: 'Lucky Domains',
    email: EMAIL,
    website: WEBSITE,
    note: 'Met at a conference? I build things, test new technology, and show what actually happens at kenashe.ai.',
    profiles: [
      { label: 'X', url: PROFILE.x },
      { label: 'LinkedIn', url: PROFILE.linkedin },
      { label: 'GitHub', url: PROFILE.github },
      { label: 'YouTube', url: PROFILE.youtube },
    ],
  },
};
