import { z } from 'zod';

/**
 * Queue definitions shared strictly between apps/api and apps/worker.
 * Never import this entry point from apps/web.
 */
export const QUEUE_NAMES = {
  RADAR_COLLECT: 'radar.collect',
  CONTENT_INDEX: 'content.index',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const radarCollectJobSchema = z.object({
  sourceId: z.string().min(1),
  runId: z.string().min(1),
});

export type RadarCollectJobPayload = z.infer<typeof radarCollectJobSchema>;

export const contentIndexJobSchema = z.object({
  contentId: z.string().min(1),
  revisionId: z.string().min(1),
});

export type ContentIndexJobPayload = z.infer<typeof contentIndexJobSchema>;

export const ALL_QUEUE_DEFINITIONS = [
  {
    name: QUEUE_NAMES.RADAR_COLLECT,
    description: 'Coleta assíncrona de pautas RSS/Atom pelo serviço Python.',
  },
  {
    name: QUEUE_NAMES.CONTENT_INDEX,
    description: 'Atualização de projeções de busca e trechos publicados.',
  },
] as const;
