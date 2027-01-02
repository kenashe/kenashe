// Homepage notebook. Order here is display order. Published work belongs in builds.ts;
// move an entry out of this list when it is no longer something readers can follow in progress.
type WorkingNote = {
  title: string;
  status: 'In progress' | 'Experimenting' | 'On hold';
  summary: string;
  related?: { href: `/building/${string}/`; label: string };
};

export const workingOn: WorkingNote[] = [
  {
    title: 'Writing my first book',
    status: 'In progress',
    summary: 'I’m using AI to help write a book about what I’ve tried with AI. I’m also finding out what it takes to write a book in the first place.',
  },
  {
    title: 'Building a daily video workflow',
    status: 'Experimenting',
    summary: 'I’m finding out what I can automate in video production without handing over my voice, editorial judgment or the occasional intentional pause.',
  },
  {
    title: 'Running a one-person business with AI',
    status: 'Experimenting',
    summary: 'I test agents and automation on my own operations at Lucky Domains to see what I can delegate and what still needs me.',
  },
  {
    title: 'Exploring the AI agent economy',
    status: 'Experimenting',
    summary: 'What happens when AI agents can find services and pay for them? I’m testing what works beyond the demo.',
    related: { href: '/building/zerohuman/', label: 'See the ZeroHuman experiment' },
  },
];
