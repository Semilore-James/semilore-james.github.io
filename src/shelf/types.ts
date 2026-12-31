/** Everything the shelf needs to know about one book. Comes from the content files. */
export interface BookDesign {
  /** Which cover drawing to use. See covers.ts. */
  cover: string;
  /** What it is bound in: woven cloth, grained leather, or smooth printed board. */
  binding: 'cloth' | 'leather' | 'printed';
  cloth: string;
  foil: string;
  paper: string;
  endpaper: string;
  /** Centimetres. */
  height: number;
  depth: number;
  thickness: number;
  /** Title as it should break on the spine. */
  spine: string[];
}
export interface Book {
  id: string;
  tier: 'works' | 'writing';
  title: string;
  label: string;
  href: string;
  design: BookDesign;
}
export type ShelfKind = 'wide' | 'narrow';
