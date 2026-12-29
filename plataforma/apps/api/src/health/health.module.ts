import { type DynamicModule, Global, Module } from '@nestjs/common';
import type { ApiEnv } from '../config/env.js';
import {
  API_ENV_TOKEN,
  HEALTH_PROBES_TOKEN,
  RuntimeDependenciesService,
  type HealthProbes,
} from './dependencies.service.js';
import { HealthController } from './health.controller.js';
import { JobsController } from '../jobs/jobs.controller.js';

export interface HealthModuleOptions {
  env: ApiEnv;
  probes?: HealthProbes;
}

@Global()
@Module({})
export class HealthModule {
  static register(options: HealthModuleOptions): DynamicModule {
    const probesProvider = options.probes
      ? {
          provide: HEALTH_PROBES_TOKEN,
          useValue: options.probes,
        }
      : {
          provide: HEALTH_PROBES_TOKEN,
          useClass: RuntimeDependenciesService,
        };

    return {
      module: HealthModule,
      controllers: [HealthController, JobsController],
      providers: [
        {
          provide: API_ENV_TOKEN,
          useValue: options.env,
        },
        probesProvider,
      ],
      exports: [API_ENV_TOKEN, HEALTH_PROBES_TOKEN],
    };
  }
}
