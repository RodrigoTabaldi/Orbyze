import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { ApiDomainError } from '../../../common/api-error.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import { MetricsExclusionWriter } from '../infrastructure/metrics-exclusion.writer.js';
import {
  GetPublishedExercise,
  ListPublishedExercises,
  StartExercise,
} from '../application/exercise-queries.use-case.js';
import { SubmitExerciseAttempt } from '../application/submit-exercise-attempt.use-case.js';
import {
  LearningActorService,
  type ActorResolutionResponseLike,
} from '../infrastructure/visitor-cookie.service.js';
import {
  ExerciseStartResponseDto,
  ListPublishedExercisesResponseDto,
  PublicExerciseDetailDto,
  SubmitExerciseAttemptRequestDto,
  SubmitExerciseAttemptResponseDto,
} from './exercises.dto.js';

interface ExpressLikeReq {
  headers: Record<string, string | string[] | undefined>;
}

interface ExpressLikeRes extends ActorResolutionResponseLike {
  status(code: number): { json(body: unknown): void };
}

@ApiTags('Labs')
@Controller('api/v1/exercises')
export class ExercisesController {
  constructor(
    @Inject(ListPublishedExercises)
    private readonly listPublishedExercisesUseCase: ListPublishedExercises,
    @Inject(GetPublishedExercise)
    private readonly getPublishedExerciseUseCase: GetPublishedExercise,
    @Inject(StartExercise)
    private readonly startExerciseUseCase: StartExercise,
    @Inject(SubmitExerciseAttempt)
    private readonly submitExerciseAttemptUseCase: SubmitExerciseAttempt,
    @Inject(LearningActorService)
    private readonly actorService: LearningActorService,
    @Inject(MetricsExclusionWriter) private readonly metricsExclusions: MetricsExclusionWriter,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listPublishedExercises',
    summary: 'Lista os exercícios publicados do Orbyze Labs sem expor gabaritos privados',
  })
  @ApiOkResponse({
    description: 'Lista de exercícios publicados.',
    type: ListPublishedExercisesResponseDto,
  })
  async listExercises(@Req() req: ExpressLikeReq): Promise<ListPublishedExercisesResponseDto> {
    const actor = await this.actorService.resolveActor({
      headers: req.headers,
      createIfMissing: false,
    });
    const items = await this.listPublishedExercisesUseCase.execute(actor?.actorId ?? null);
    return {
      items: items.map((item) => ({
        id: item.id,
        slug: item.slug,
        revisionId: item.revisionId,
        title: item.title,
        summary: item.summary,
        difficulty: item.difficulty,
        topicSlug: item.topicSlug,
        guide: item.guide ? { ...item.guide } : null,
        completed: item.completed,
        firstAttemptCorrect: item.firstAttemptCorrect,
      })),
    };
  }

  @Get(':id')
  @ApiOperation({
    operationId: 'getPublishedExercise',
    summary: 'Retorna detalhes públicos de um exercício pelo slug ou ID (sem gabarito)',
  })
  @ApiParam({ name: 'id', type: String, description: 'ID estável ou slug do exercício.' })
  @ApiOkResponse({
    description: 'Detalhes públicos do exercício.',
    type: PublicExerciseDetailDto,
  })
  @ApiNotFoundResponse({
    description: 'Exercício não encontrado ou não publicado.',
    type: ApiErrorResponseDto,
  })
  async getExercise(
    @Param('id') idOrSlug: string,
    @Req() req: ExpressLikeReq,
  ): Promise<PublicExerciseDetailDto> {
    const actor = await this.actorService.resolveActor({
      headers: req.headers,
      createIfMissing: false,
    });
    const detail = await this.getPublishedExerciseUseCase.execute(idOrSlug, actor?.actorId ?? null);
    if (!detail) {
      throw new ApiDomainError({
        code: 'EXERCISE_NOT_FOUND',
        message: 'Exercício não encontrado.',
        statusCode: 404,
      });
    }

    return {
      id: detail.id,
      slug: detail.slug,
      revisionId: detail.revisionId,
      title: detail.title,
      summary: detail.summary,
      difficulty: detail.difficulty,
      topicSlug: detail.topicSlug,
      guide: detail.guide ? { ...detail.guide } : null,
      completed: detail.completed,
      firstAttemptCorrect: detail.firstAttemptCorrect,
      promptMarkdown: detail.promptMarkdown,
      sourceExcerpt: detail.sourceExcerpt,
      options: detail.options.map((opt) => ({ id: opt.id, label: opt.label })),
      nextExerciseSlug: detail.nextExerciseSlug,
      guideProgress: detail.guideProgress,
      attemptCount: detail.attemptCount,
    };
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard)
  @ApiOperation({
    operationId: 'startExercise',
    summary: 'Emite ou recupera sessão visitante assinada e registra início explícito do exercício',
  })
  @ApiParam({ name: 'id', type: String, description: 'ID estável ou slug do exercício.' })
  @ApiOkResponse({
    description: 'Início do exercício registrado com sucesso.',
    type: ExerciseStartResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Exercício não encontrado ou não publicado.',
    type: ApiErrorResponseDto,
  })
  async startExercise(
    @Param('id') idOrSlug: string,
    @Req() req: ExpressLikeReq,
    @Res({ passthrough: true }) res: ExpressLikeRes,
  ): Promise<ExerciseStartResponseDto> {
    const actor = await this.actorService.resolveActor({
      headers: req.headers,
      response: res,
      createIfMissing: true,
    });
    if (!actor) {
      throw new ApiDomainError({
        code: 'ACTOR_RESOLUTION_FAILED',
        message: 'Não foi possível identificar a sessão de prática.',
        statusCode: 500,
      });
    }

    await this.metricsExclusions.markKnownBot(actor.actorId, req.headers['user-agent']);
    return this.startExerciseUseCase.execute(actor, idOrSlug);
  }

  @Post(':id/attempts')
  @UseGuards(CsrfOriginGuard)
  @ApiOperation({
    operationId: 'submitExerciseAttempt',
    summary:
      'Corrige tentativa de exercício de forma determinística e idempotente (201 novo, 200 replay, 409 conflito/revisão expirada, 422 opção inválida)',
  })
  @ApiParam({ name: 'id', type: String, description: 'ID estável ou slug do exercício.' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Chave única por ação intencional (ex.: UUID v4).',
  })
  @ApiBody({ type: SubmitExerciseAttemptRequestDto })
  @ApiCreatedResponse({
    description: 'Nova tentativa corrigida e progresso atualizado em transação.',
    type: SubmitExerciseAttemptResponseDto,
  })
  @ApiOkResponse({
    description: 'Reenvio idempotente com a mesma chave e mesmo corpo.',
    type: SubmitExerciseAttemptResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Cabeçalho Idempotency-Key ou corpo inválido.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Exercício não encontrado.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'IDEMPOTENCY_CONFLICT ou REVISION_EXPIRED.',
    type: ApiErrorResponseDto,
  })
  @ApiUnprocessableEntityResponse({
    description: 'INVALID_OPTION ou INVALID_REVISION (sem criar tentativa).',
    type: ApiErrorResponseDto,
  })
  async submitAttempt(
    @Param('id') idOrSlug: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() rawBody: Record<string, unknown> | undefined,
    @Req() req: ExpressLikeReq,
    @Res() res: ExpressLikeRes,
  ): Promise<void> {
    const actor = await this.actorService.resolveActor({
      headers: req.headers,
      response: res,
      createIfMissing: true,
    });
    if (!actor) {
      throw new ApiDomainError({
        code: 'ACTOR_RESOLUTION_FAILED',
        message: 'Não foi possível identificar a sessão de prática.',
        statusCode: 500,
      });
    }

    await this.metricsExclusions.markKnownBot(actor.actorId, req.headers['user-agent']);
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    const result = await this.submitExerciseAttemptUseCase.execute({
      actor,
      idOrSlug,
      revisionId: body.revisionId,
      optionId: body.optionId,
      idempotencyKey,
    });

    const payload: SubmitExerciseAttemptResponseDto = {
      attemptId: result.attemptId,
      exerciseId: result.exerciseId,
      exerciseSlug: result.exerciseSlug,
      revisionId: result.revisionId,
      correct: result.correct,
      firstAttempt: result.firstAttempt,
      attemptOrder: result.attemptOrder,
      feedback: result.feedback,
      explanation: result.explanation,
      hint: result.hint,
      progress: result.progress,
      completed: result.completed,
      nextAction: {
        label: result.nextAction.label,
        href: result.nextAction.href,
        kind: result.nextAction.kind,
      },
    };

    res.status(result.idempotentReplay ? HttpStatus.OK : HttpStatus.CREATED).json(payload);
  }
}
