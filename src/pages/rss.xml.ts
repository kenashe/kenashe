import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { digestPaused } from '../utils/digest-status';

export async function GET(context: APIContext) {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());

  return rss({
    title: 'KenAshe Digest (automated)',
    description: `Machine-published ${digestPaused ? '' : 'daily '}brief on AI systems, papers, and operator news. Written and published by an autonomous system Ken Ashe built, owns, and is accountable for. Not personally edited before publish.${digestPaused ? ' Publishing is currently paused.' : ''}`,
    site: context.site!,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      description: post.data.description,
      link: `/blog/${post.id}/`,
      categories: post.data.tags,
    })),
  });
}
