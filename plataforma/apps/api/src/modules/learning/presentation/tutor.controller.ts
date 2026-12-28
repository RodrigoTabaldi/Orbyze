import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import { RequestTutorHint } from '../application/request-tutor-hint.use-case.js';
import {
  RequestTutorHintDto,
  TutorHintResponseDto,
  TutorTelemetryResponseDto,
} from './tutor.dto.js';

@ApiTags('Tutor')
@Controller('api/v1/tutor')
export class TutorController {
  constructor(
    @Inject(RequestTutorHint)
    private readonly requestTutorHintUseCase: RequestTutorHint,
  ) {}

  @Post('hints')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard)
  @ApiOperation({
    operationId: 'requestTutorHint',
    summary: 'Solicita uma pista com fontes ao tutor (modo local por padrão ou fundamentado)',
    description:
      'Localiza evidências no material publicado da aula sem enviar gabaritos, tentativas privadas, comentários ou dados de conta ao serviço de IA.',
  })
  @ApiBody({ type: RequestTutorHintDto })
  @ApiOkResponse({
    description: 'Orientação do tutor com modo e fontes verificadas.',
    type: TutorHintResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Pergunta acima de 500 caracteres ou ausência de lessonId/exerciseId.',
    type: ApiErrorResponseDto,
  })
  async requestHint(
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<TutorHintResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    const result = await this.requestTutorHintUseCase.execute({
      lessonId: body.lessonId,
      exerciseId: body.exerciseId,
      level: body.level,
      question: body.question,
    });

    return {
      mode: result.mode,
      reason: result.reason,
      hint: result.hint,
      sources: result.sources.map((s) => ({ ...s })),
      level: result.level,
      latencyMs: result.latencyMs,
    };
  }

  @Get('telemetry')
  @ApiOperation({
    operationId: 'getTutorTelemetry',
    summary: 'Retorna telemetria agregada de uso do tutor sem armazenar perguntas',
  })
  @ApiOkResponse({
    description: 'Contadores agregados de modo local, fundamentado, orçamento e latência média.',
    type: TutorTelemetryResponseDto,
  })
  getTelemetry(): TutorTelemetryResponseDto {
    return this.requestTutorHintUseCase.getTelemetry();
  }
}
