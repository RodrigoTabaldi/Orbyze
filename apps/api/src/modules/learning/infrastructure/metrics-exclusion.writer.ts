import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';

/** Mark identifiable automated traffic; known test accounts are managed operationally. */
@Injectable()
export class MetricsExclusionWriter {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async markKnownBot(actorId: string, userAgent: string | string[] | undefined): Promise<void> {
    const value = Array.isArray(userAgent) ? userAgent.join(' ') : (userAgent ?? '');
    if (!/bot\b|crawler|spider|slurp|headlesschrome|playwright/i.test(value)) return;
    await this.prisma.$executeRaw`
      INSERT INTO metrics_actor_exclusions (actor_id, reason) VALUES (${actorId}, 'bot')
      ON CONFLICT (actor_id) DO NOTHING
    `;
  }
}
