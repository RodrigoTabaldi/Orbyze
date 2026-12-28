import { ApiProperty } from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';

export { ApiErrorResponseDto };

export interface UnifiedSearchQueryDto {
  q?: string;
  type?: 'all' | 'article' | 'concept' | 'guide' | 'tool';
  limit?: string;
  cursor?: string;
}

export class UnifiedSearchItemDto {
  @ApiProperty({ type: String, example: 'cnt_01' })
  id!: string;

  @ApiProperty({
    type: String,
    enum: ['article', 'concept', 'guide', 'tool'],
    example: 'concept',
  })
  kind!: 'article' | 'concept' | 'guide' | 'tool';

  @ApiProperty({ type: String, example: 'rag' })
  slug!: string;

  @ApiProperty({ type: String, example: 'RAG (Busca por Fontes)' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;

  @ApiProperty({ type: String, example: '/atlas/rag' })
  url!: string;

  @ApiProperty({ type: String, nullable: true, example: '2026-12-27T10:00:00.000Z' })
  publishedAt!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'fundamentos' })
  topicSlug!: string | null;

  @ApiProperty({ type: Boolean, example: true })
  exactMatch!: boolean;
}

export class UnifiedSearchResponseDto {
  @ApiProperty({ type: () => [UnifiedSearchItemDto] })
  items!: UnifiedSearchItemDto[];

  @ApiProperty({ type: String, nullable: true, example: null })
  nextCursor!: string | null;
}
