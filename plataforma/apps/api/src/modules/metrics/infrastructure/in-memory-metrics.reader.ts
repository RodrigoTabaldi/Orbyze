import type { MetricsReader } from '../application/metrics-reader.port.js';

export const METRICS_READER_TOKEN = Symbol('METRICS_READER_TOKEN');

export class InMemoryMetricsReader implements MetricsReader {
  async listEligiblePublicTopics(): Promise<readonly []> {
    return [];
  }
}
