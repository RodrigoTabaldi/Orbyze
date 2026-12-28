import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import { AddConceptEdge } from '../application/add-concept-edge.use-case.js';
import { AddConceptEdgeRequestDto, AddedConceptEdgeResponseDto } from './concepts.dto.js';

@ApiTags('Admin Editorial')
@Controller('api/v1/admin/concepts/edges')
export class AdminConceptsController {
  constructor(
    @Inject(AddConceptEdge)
    private readonly addConceptEdgeUseCase: AddConceptEdge,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('article:create_draft')
  @ApiOperation({
    operationId: 'addConceptEdge',
    summary: 'Adicionar relação tipada entre dois conceitos com detecção serializada de ciclo',
    description:
      'Requer papel editor com e-mail confirmado. Detecta ciclos apenas em relações PREREQUISITE e devolve 409 com o caminho completo sem alterar a versão pública.',
  })
  @ApiBody({ type: AddConceptEdgeRequestDto })
  @ApiCreatedResponse({
    description: 'Relação registrada no grafo de conceitos.',
    type: AddedConceptEdgeResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Entrada inválida ou tentativa de auto-laço.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Sessão ausente.',
    type: ApiErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Requer papel editor com e-mail confirmado.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Conceito de origem ou destino inexistente.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Ciclo de pré-requisitos detectado (inclui cyclePath) ou aresta duplicada.',
    type: ApiErrorResponseDto,
  })
  async addEdge(
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<AddedConceptEdgeResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return this.addConceptEdgeUseCase.execute({
      fromSlug: body.fromSlug,
      toSlug: body.toSlug,
      kind: body.kind,
      label: body.label,
    });
  }
}
