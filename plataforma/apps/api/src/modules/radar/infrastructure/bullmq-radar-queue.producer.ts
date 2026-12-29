import { Inject, Injectable } from '@nestjs/common';
import { QUEUE_NAMES } from '@orbyze/contracts/queues';
import {
  HEALTH_PROBES_TOKEN,
  type HealthProbes,
} from '../../../health/dependencies.service.js';
import type { RadarQueueProducer } from '../application/radar-collection.port.js';

@Injectable()
export class BullmqRadarQueueProducer implements RadarQueueProducer {
  constructor(@Inject(HEALTH_PROBES_TOKEN) private readonly probes: HealthProbes) {}

  async enqueueCollectJob(payload: {
    readonly sourceId: string;
    readonly runId: string;
  }): Promise<string> {
    const result = await this.probes.enqueueJob(QUEUE_NAMES.RADAR_COLLECT, payload, 2000);
    return result.jobId;
  }
}
