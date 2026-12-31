import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const httpsUrl = z
  .string()
  .url()
  .refine((u) => u.startsWith('https://'), {
    message: 'Only https:// allowed',
  });

const work = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/work' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(2),
      titleEn: z.string().optional(),
      summary: z.string().min(10),
      outcome: z.string().min(10),
      details: z.array(z.string()).min(2),
      status: z.enum(['live', 'upcoming', 'open-source']),
      statusLabel: z.string(),
      liveUrl: httpsUrl.optional(),
      repoUrl: httpsUrl.optional(),
      stack: z.array(z.string()).min(1),
      cover: image(),
      coverAlt: z.string().min(5),
      order: z.number().int().positive(),
      year: z.string(),
    }),
});

export const collections = { work };
