import { Controller, Get, Header, Inject, UseGuards } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { PrismaMetricsService } from '../infrastructure/prisma-metrics.service.js';

class PublicTopicDto {
  @ApiProperty({ type: String }) name!: string;
  @ApiProperty({ type: Number }) people!: number;
}
class PublicInsightsDto {
  @ApiProperty({ type: String }) periodStart!: string;
  @ApiProperty({ type: String }) periodEnd!: string;
  @ApiProperty({ type: String }) updatedAt!: string;
  @ApiProperty({ type: String }) timeZone!: string;
  @ApiProperty({ type: String }) source!: string;
  @ApiProperty({ type: [PublicTopicDto] }) topics!: PublicTopicDto[];
}
class FractionDto {
  @ApiProperty({ type: Number }) numerator!: number;
  @ApiProperty({ type: Number }) denominator!: number;
  @ApiProperty({ type: Number, nullable: true }) rate!: number | null;
}
class WeekDto {
  @ApiProperty({ type: String }) start!: string;
  @ApiProperty({ type: String }) end!: string;
  @ApiProperty({ type: Number }) people!: number;
}
class RatesDto {
  @ApiProperty({ type: FractionDto }) completion!: FractionDto;
  @ApiProperty({ type: FractionDto }) secondCase!: FractionDto;
  @ApiProperty({ type: FractionDto }) return!: FractionDto;
}
class PrivateInsightsDto {
  @ApiProperty({ type: String }) periodStart!: string;
  @ApiProperty({ type: String }) periodEnd!: string;
  @ApiProperty({ type: String }) updatedAt!: string;
  @ApiProperty({ type: String }) timeZone!: string;
  @ApiProperty({ type: [WeekDto] }) weekly!: WeekDto[];
  @ApiProperty({ type: RatesDto }) rates!: RatesDto;
}
@ApiTags('Insights')
@Controller('api/v1')
export class MetricsController {
  constructor(@Inject(PrismaMetricsService) private readonly metrics: PrismaMetricsService) {}
  @Get('insights')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getPublicInsights',
    summary: 'Temas com pelo menos dez participantes distintos nos últimos 30 dias',
  })
  @ApiOkResponse({ type: PublicInsightsDto })
  publicReport(): Promise<PublicInsightsDto> {
    return this.metrics.publicReport();
  }

  @Get('admin/insights')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('metrics:read_private')
  @ApiOperation({
    operationId: 'getPrivateInsights',
    summary: 'Indicadores privados do piloto para administradores',
  })
  @ApiOkResponse({ type: PrivateInsightsDto })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  privateReport(): Promise<PrivateInsightsDto> {
    return this.metrics.privateReport();
  }
}
