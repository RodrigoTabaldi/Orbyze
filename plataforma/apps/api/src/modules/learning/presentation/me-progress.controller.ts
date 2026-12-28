import { Controller, Get, Header, Inject, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { IncomingMessage } from 'node:http';
import { GetMyLearningProgress } from '../application/get-my-learning-progress.use-case.js';
import { LearningActorService } from '../infrastructure/visitor-cookie.service.js';
import { MeLearningProgressResponseDto } from './learning.dto.js';

@ApiTags('Academy')
@Controller('api/v1/me/progress')
export class MeProgressController {
  constructor(
    @Inject(GetMyLearningProgress)
    private readonly getMyLearningProgressUseCase: GetMyLearningProgress,
    @Inject(LearningActorService)
    private readonly actorService: LearningActorService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getMyLearningProgress',
    summary: 'Obtém o progresso pessoal nos guias da Orbyze Academy',
    description:
      'Aceita sessão autenticada ou identidade visitante assinada pelo Labs. Na ausência de ambos, retorna progresso vazio (0 de 2) e permite leitura livre.',
  })
  @ApiOkResponse({
    description: 'Progresso pessoal por guia retornado com sucesso.',
    type: MeLearningProgressResponseDto,
  })
  async getProgress(@Req() req: IncomingMessage): Promise<MeLearningProgressResponseDto> {
    const resolved = await this.actorService.resolveActor({
      headers: req.headers,
      createIfMissing: false,
    });

    const progress = await this.getMyLearningProgressUseCase.execute({
      actor: resolved
        ? {
            actorId: resolved.actorId,
            actorKind: resolved.kind === 'ACCOUNT' ? 'account' : 'visitor',
          }
        : null,
    });

    const totalExercises = progress.guides.reduce((sum, g) => sum + g.totalCount, 0);
    const completedExercises = progress.guides.reduce((sum, g) => sum + g.completedCount, 0);
    const completedGuides = progress.guides.filter((g) => g.status === 'COMPLETED').length;
    const inProgressGuides = progress.guides.filter((g) => g.status === 'IN_PROGRESS').length;
    const nextGuide =
      progress.guides.find((g) => g.status === 'IN_PROGRESS') ??
      progress.guides.find((g) => g.status !== 'COMPLETED') ??
      null;

    return {
      actorKind: progress.actorKind,
      guides: progress.guides.map((g) => ({
        ...g,
        completedExplanations: [...g.completedExplanations],
      })),
      totals: {
        totalGuides: progress.guides.length,
        completedGuides,
        inProgressGuides,
        favoriteGuides: 0,
        completedExercises,
        totalExercises,
      },
      nextActivity: nextGuide
        ? {
            guideSlug: nextGuide.guideSlug,
            guideTitle: nextGuide.guideTitle,
            exerciseSlug: nextGuide.nextExercise?.slug ?? null,
            exerciseTitle: nextGuide.nextExercise?.title ?? null,
            label: `${nextGuide.ctaLabel} ${nextGuide.guideTitle}`,
            href: nextGuide.nextExercise
              ? `/academy/${nextGuide.guideSlug}#exercicio-${nextGuide.nextExercise.slug}`
              : `/academy/${nextGuide.guideSlug}`,
          }
        : null,
    };
  }
}
