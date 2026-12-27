import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BetterAuthService } from '../infrastructure/better-auth.service.js';
import { PublicAuthConfigDto } from './identity.dto.js';

@ApiTags('Identity')
@Controller('api/v1/auth')
export class AuthConfigController {
  constructor(
    @Inject(BetterAuthService)
    private readonly betterAuthService: BetterAuthService,
  ) {}

  @Get('config')
  @ApiOperation({
    operationId: 'getPublicAuthConfig',
    summary: 'Informa provedores habilitados e parâmetros públicos do fluxo de autenticação',
  })
  @ApiOkResponse({
    description: 'Configuração pública de autenticação.',
    type: PublicAuthConfigDto,
  })
  getConfig(): PublicAuthConfigDto {
    return this.betterAuthService.getPublicAuthConfig();
  }
}
