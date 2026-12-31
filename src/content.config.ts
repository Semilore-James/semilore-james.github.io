import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const colour = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Use a six-figure colour such as #2E4538');

/** How the book looks on the shelf. Sizes are in centimetres. */
const book = z.object({
  /** A drawing from src/shelf/covers.ts. Leave it as "plain" for a new book. */
  cover: z.string().default('plain'),
  /** cloth has a weave, leather a grain, printed is smooth board. */
  binding: z.enum(['cloth', 'leather', 'printed']).default('cloth'),
  cloth: colour,
  foil: colour,
  paper: colour.default('#F2EDE1'),
  endpaper: colour.default('#D8CBAE'),
  height: z.number().min(18).max(27.5).default(24),
  depth: z.number().min(13).max(18).default(16),
  thickness: z.number().min(4.5).max(9).default(6.5),
  spine: z.array(z.string()).min(1).max(2),
});

const works = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/works' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    kind: z.enum(['Done at work', 'My own product', 'Practice project']),
    years: z.string(),
    summary: z.string().max(260),
    role: z.string(),
    tools: z.array(z.string()),
    topics: z.array(z.enum(['Operations', 'Systems', 'Data', 'Technology'])),
    order: z.number(),
    draft: z.boolean().default(false),
    links: z.array(z.object({ text: z.string(), href: z.string() })).default([]),
    /** Short answers for the open book. About 25 words each. */
    panel: z.object({ problem: z.string(), role: z.string(), approach: z.string(), implementation: z.string(), result: z.string(), lesson: z.string() }).optional(),
    plate: z.object({ src: image(), alt: z.string(), caption: z.string() }).optional(),
    gallery: z.enum(['logistics']).optional(),
    /** Leave this out to list the work in the Library without a book on the shelf. */
    book: book.optional(),
  }),
});

const writing = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.enum(['Operations', 'Data', 'Technology', 'Case files', 'Personal']),
    intro: z.string().max(300),
    order: z.number(),
    draft: z.boolean().default(false),
    simulated: z.boolean().default(false),
    /** Set this when the piece lives somewhere other than /writing/<id>/. */
    href: z.string().optional(),
    linkText: z.string().optional(),
    panel: z.array(z.object({ heading: z.string(), text: z.string() })).default([]),
    book: book.optional(),
  }),
});

export const collections = { works, writing };
