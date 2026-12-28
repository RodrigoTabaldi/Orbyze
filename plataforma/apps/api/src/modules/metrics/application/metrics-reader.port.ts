import type { TopicPracticeCount } from '../domain/topic-metric.entity.js';

export interface MetricsReader {
  listEligiblePublicTopics(): Promise<readonly TopicPracticeCount[]>;
}
