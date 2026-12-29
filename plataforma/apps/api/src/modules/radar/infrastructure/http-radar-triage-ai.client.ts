import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv } from '../../../config/env.js';
import type {
  RadarTriageAiClient,
  RadarTriageAiDraftRequest,
  RadarTriageAiDraftResult,
} from '../application/radar-triage.port.js';

export const RADAR_AI_ENV_TOKEN = Symbol('RADAR_AI_ENV');

@Injectable()
export class HttpRadarTriageAiClient implements RadarTriageAiClient {
  constructor(
    @Inject(RADAR_AI_ENV_TOKEN)
    private readonly env: Pick<
      ApiEnv,
      'AI_SERVICE_URL' | 'AI_INTERNAL_SECRET' | 'AI_PROVIDER_ENABLED'
    >,
  ) {}

  async generateDraft(input: RadarTriageAiDraftRequest): Promise<RadarTriageAiDraftResult> {
    if (!this.env.AI_PROVIDER_ENABLED) {
      return {
        status: 'fallback',
        reason: 'provider_disabled',
        draft: null,
        modelVersion: null,
        promptVersion: 'radar-triage-ptbr-v1',
        estimatedCostCents: 0,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), input.timeoutMs);

    try {
      const baseUrl = this.env.AI_SERVICE_URL.replace(/\/+$/, '');
      const response = await fetch(`${baseUrl}/internal/v1/radar/triage-draft`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-orbyze-internal-secret': this.env.AI_INTERNAL_SECRET,
        },
        body: JSON.stringify({
          itemId: input.itemId,
          title: input.title,
          excerpt: input.excerpt,
          sourceName: input.sourceName,
          canonicalUrl: input.canonicalUrl,
          allowedSourceUrls: input.allowedSourceUrls,
          classifiedTopic: input.classifiedTopic,
          metadataSufficiency: input.metadataSufficiency,
          maxCostCents: input.maxCostCents,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          status: 'fallback',
          reason: 'provider_error',
          draft: null,
          modelVersion: null,
          promptVersion: 'radar-triage-ptbr-v1',
          estimatedCostCents: 0,
        };
      }

      const data = (await response.json()) as Partial<RadarTriageAiDraftResult>;
      return {
        status: data.status === 'generated' ? 'generated' : 'fallback',
        reason: data.reason ?? null,
        draft: data.draft ?? null,
        modelVersion: data.modelVersion ?? null,
        promptVersion: data.promptVersion ?? null,
        estimatedCostCents:
          typeof data.estimatedCostCents === 'number' ? data.estimatedCostCents : 0,
      };
    } catch {
      return {
        status: 'fallback',
        reason: 'provider_error',
        draft: null,
        modelVersion: null,
        promptVersion: 'radar-triage-ptbr-v1',
        estimatedCostCents: 0,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
