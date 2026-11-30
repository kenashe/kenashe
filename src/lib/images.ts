// Pictures for cards, resolved at build time through astro:assets (sized, optimized, with explicit
// dimensions). Only authentic pictures are used: a video's own thumbnail, the image explicitly
// assigned to a project in its record, an essay's declared cover. An item with none gets no picture;
// its card and page are laid out as text.
import type { ImageMetadata } from 'astro';
import type { Item, Video } from './site-model';
import { coverOf } from '../data/writing-images';
import type { Essay as EssayRecord } from '../data/writing';

const videoFiles = import.meta.glob<ImageMetadata>('../assets/videos/*.jpg', { eager: true, import: 'default' });
const buildFiles = import.meta.glob<ImageMetadata>('../assets/building/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });

export type Picture =
  | { kind: 'asset'; image: ImageMetadata; alt: string }
  | { kind: 'inline'; src: string; alt: string; width?: number; height?: number };

export const videoThumb = (v: Video): ImageMetadata | null => (v.thumb ? videoFiles[`../assets/videos/${v.thumb}`] ?? null : null);
export const videoPortrait = (v: Video): ImageMetadata | null => (v.portrait ? videoFiles[`../assets/videos/${v.portrait}`] ?? null : null);

export function pictureOf(item: Item): Picture | null {
  if (item.type === 'video') {
    const image = videoThumb(item);
    return image ? { kind: 'asset', image, alt: '' } : null;
  }
  if (item.type === 'project') {
    const own = item.record.image;
    if (own) {
      const image = buildFiles[`../assets/building/${own.file}`];
      if (!image) throw new Error(`[projects] "${item.title}" declares image "${own.file}" but src/assets/building/${own.file} does not exist`);
      return { kind: 'asset', image, alt: own.alt };
    }
    return null; // no assigned image: the card is the text card. A related video never lends its thumbnail
  }
  if (!item.record) return null; // an article published elsewhere has no picture here
  const cover = coverOf(item.record as EssayRecord);
  if (!cover) return null;
  return cover.kind === 'asset' ? { kind: 'asset', image: cover.image, alt: cover.alt } : cover;
}
