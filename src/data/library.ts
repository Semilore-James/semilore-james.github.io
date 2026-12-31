import { getCollection, type CollectionEntry } from 'astro:content';
import type { Book } from '../shelf/types.ts';

export type Work = CollectionEntry<'works'>;
export type Piece = CollectionEntry<'writing'>;
const sorted = <T extends { data: { order: number; draft: boolean } }>(l: T[]) => l.filter((e) => !e.data.draft).sort((a, b) => a.data.order - b.data.order);

export const getWorks = async () => sorted(await getCollection('works'));
export const getWriting = async () => sorted(await getCollection('writing'));
/** A work without a write-up links straight to where it lives. */
export const workHref = (w: Work) => (w.data.panel ? `/library/${w.id}/` : w.data.links[0].href);
export const pieceHref = (p: Piece) => p.data.href ?? `/writing/${p.id}/`;
export const minutes = (body = '') => Math.max(1, Math.round(body.replace(/<[^>]+>|[#>*`|-]/g, ' ').split(/\s+/).filter(Boolean).length / 220));
export const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The books that stand on the shelf, in order. */
export async function getBooks(): Promise<Book[]> {
  const works = (await getWorks()).filter((w) => w.data.book).map((w): Book => ({ id: w.id, tier: 'works', title: w.data.title, label: w.data.kind, href: workHref(w), design: w.data.book! }));
  const writing = (await getWriting()).filter((p) => p.data.book).map((p): Book => ({ id: p.id, tier: 'writing', title: p.data.title, label: p.data.simulated ? 'Practice project' : p.data.category === 'Personal' ? 'Story' : 'Essay', href: pieceHref(p), design: p.data.book! }));
  return [...works, ...writing];
}
/** Changes whenever the shelf would look different, so an out-of-date picture is never shown. */
export function shelfStamp(books: Book[]) {
  const s = JSON.stringify(books.map(({ id, tier, title, design }) => [id, tier, title, design]));
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
