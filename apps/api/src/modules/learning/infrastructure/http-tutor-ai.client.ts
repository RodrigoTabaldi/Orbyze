import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv } from '../../../config/env.js';
import type {
  AiTutorHintRequest,
  AiTutorHintResponse,
  TutorAiClient,
} from '../application/tutor.port.js';
import { LEARNING_ENV_TOKEN } from './visitor-cookie.service.js';

@Injectable()
export class HttpTutorAiClient implements TutorAiClient {
  constructor(
    @Inject(LEARNING_ENV_TOKEN)
    private readonly env: ApiEnv,
  ) {}

  async requestGroundedHint(input: AiTutorHintRequest): Promise<AiTutorHintResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), input.timeoutMs);

    try {
      const baseUrl = this.env.AI_SERVICE_URL.replace(/\/+$/, '');
      const response = await fetch(`${baseUrl}/internal/v1/tutor/hints`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-orbyze-internal-secret': this.env.AI_INTERNAL_SECRET,
        },
        body: JSON.stringify({
          question: input.question,
          exercisePrompt: input.exercisePrompt,
          level: input.level,
          chunks: input.chunks.map((c) => ({
            chunkId: c.chunkId,
            lessonId: c.lessonId,
            revisionId: c.revisionId,
            anchor: c.anchor,
            text: c.text,
          })),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          status: 'fallback',
          reason: 'provider_error',
          hint: null,
          citations: [],
          estimatedCostCents: 0,
        };
      }

      const data = (await response.json()) as Partial<AiTutorHintResponse>;
      return {
        status: data.status === 'grounded' ? 'grounded' : 'fallback',
        reason: data.reason ?? null,
        hint: data.hint ?? null,
        citations: Array.isArray(data.citations) ? data.citations : [],
        estimatedCostCents:
          typeof data.estimatedCostCents === 'number' ? data.estimatedCostCents : 0,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async requestEmbeddings(input: {
    texts: readonly string[];
    model: string;
    dimensions?: number;
  }): Promise<{ model: string; dimensions: number; vectors: number[][] } | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.env.TUTOR_TIMEOUT_MS);

    try {
      const baseUrl = this.env.AI_SERVICE_URL.replace(/\/+$/, '');
      const response = await fetch(`${baseUrl}/internal/v1/embeddings`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-orbyze-internal-secret': this.env.AI_INTERNAL_SECRET,
        },
        body: JSON.stringify({
          texts: input.texts,
          model: input.model,
          ...(input.dimensions ? { dimensions: input.dimensions } : {}),
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        return null;
      }
      const data = (await response.json()) as {
        model: string;
        dimensions: number;
        vectors: number[][];
      };
      return data;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
