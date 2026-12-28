import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MODERATION_ACTION_VALUES,
  REPORT_REASON_VALUES,
  type ModerationActionValue,
  type ModerationReportStatus,
  type PublicCommentStatus,
  type ReportReasonValue,
} from '../domain/discussion.entity.js';

export class PublicCommentAuthorDto {
  @ApiProperty({ type: String, example: 'usr_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'Ana Membro' })
  displayName!: string;
}

export class PublicCommentDto {
  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'cnt_art_01J0000000000000000000003' })
  articleId!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  parentId!: string | null;

  @ApiProperty({
    type: String,
    enum: ['VISIBLE', 'HIDDEN', 'REMOVED'],
    example: 'VISIBLE',
  })
  status!: PublicCommentStatus;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Onde está o prazo mencionado na ata?',
    description: 'Sempre null quando status != VISIBLE.',
  })
  body!: string | null;

  @ApiProperty({ type: Number, example: 1 })
  version!: number;

  @ApiProperty({
    type: PublicCommentAuthorDto,
    nullable: true,
    description: 'Apenas apelido público. Sempre null quando status != VISIBLE.',
  })
  author!: PublicCommentAuthorDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: null })
  editedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T18:00:00.000Z' })
  createdAt!: string;
}

export class PublicCommentThreadDto extends PublicCommentDto {
  @ApiProperty({ type: () => [PublicCommentDto] })
  repliesPreview!: PublicCommentDto[];

  @ApiProperty({ type: Number, example: 4 })
  replyCount!: number;

  @ApiProperty({ type: Boolean, example: true })
  hasMoreReplies!: boolean;

  @ApiProperty({ type: String, nullable: true, example: null })
  nextRepliesCursor!: string | null;
}

export class ArticleCommentsResponseDto {
  @ApiProperty({ type: String, example: 'cnt_art_01J0000000000000000000003' })
  articleId!: string;

  @ApiProperty({ type: String, example: 'como-conferir-uma-ata-com-ia' })
  articleSlug!: string;

  @ApiProperty({ type: Number, example: 5 })
  visibleCount!: number;

  @ApiProperty({ type: () => [PublicCommentThreadDto] })
  threads!: PublicCommentThreadDto[];

  @ApiProperty({ type: String, nullable: true, example: null })
  nextCursor!: string | null;
}

export class CommentRepliesResponseDto {
  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  parentCommentId!: string;

  @ApiProperty({ type: String, example: 'cnt_art_01J0000000000000000000003' })
  articleId!: string;

  @ApiProperty({ type: () => [PublicCommentDto] })
  items!: PublicCommentDto[];

  @ApiProperty({ type: String, nullable: true, example: null })
  nextCursor!: string | null;
}

export class CommentThreadResponseDto {
  @ApiProperty({ type: PublicCommentDto })
  comment!: PublicCommentDto;

  @ApiProperty({ type: PublicCommentThreadDto })
  thread!: PublicCommentThreadDto;
}

export class HubLatestCommentPreviewDto {
  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'Onde está o prazo mencionado na ata?' })
  bodyPreview!: string;

  @ApiProperty({ type: String, example: 'Ana Membro' })
  authorDisplayName!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T18:00:00.000Z' })
  createdAt!: string;
}

export class HubDiscussionSummaryDto {
  @ApiProperty({ type: String, example: 'cnt_art_01J0000000000000000000003' })
  articleId!: string;

  @ApiProperty({ type: String, example: 'como-conferir-uma-ata-com-ia' })
  articleSlug!: string;

  @ApiProperty({
    type: String,
    example: 'Como conferir uma ata resumida por IA sem inventar prazos',
  })
  articleTitle!: string;

  @ApiProperty({ type: String, nullable: true, example: 'trabalho' })
  topic!: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-01-12T12:00:00.000Z' })
  publishedAt!: string;

  @ApiProperty({ type: Number, example: 5 })
  visibleCommentCount!: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T18:00:00.000Z' })
  lastActivityAt!: string;

  @ApiProperty({ type: HubLatestCommentPreviewDto, nullable: true })
  latestComment!: HubLatestCommentPreviewDto | null;
}

export class HubDiscussionsResponseDto {
  @ApiProperty({ type: () => [HubDiscussionSummaryDto] })
  items!: HubDiscussionSummaryDto[];

  @ApiProperty({ type: String, nullable: true, example: null })
  nextCursor!: string | null;
}

export class CreateCommentBodyDto {
  @ApiProperty({
    type: String,
    example: 'Onde está o prazo de Bia na ata original?',
    description: 'Texto simples entre 2 e 1500 caracteres.',
  })
  body!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'cmt_01J00000000000000001',
    description: 'Opcional: ID do comentário raiz do mesmo artigo para resposta de 1 nível.',
  })
  parentId?: string | null;
}

export class EditCommentBodyDto {
  @ApiProperty({
    type: String,
    example: 'Texto revisado com a referência da linha 2.',
  })
  body!: string;
}

export class ReportCommentBodyDto {
  @ApiProperty({
    type: String,
    enum: REPORT_REASON_VALUES,
    example: 'spam',
  })
  reason!: ReportReasonValue;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Divulgação repetida de link comercial fora do assunto.',
  })
  details?: string | null;
}

export class ReportCreatedResponseDto {
  @ApiProperty({ type: String, example: 'rep_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  commentId!: string;

  @ApiProperty({ type: String, enum: REPORT_REASON_VALUES, example: 'spam' })
  reason!: ReportReasonValue;

  @ApiProperty({
    type: String,
    enum: ['OPEN', 'REVIEWED', 'DISMISSED', 'ACTIONED'],
    example: 'OPEN',
  })
  status!: ModerationReportStatus;

  @ApiProperty({ type: Number, example: 1 })
  commentVersion!: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T18:00:00.000Z' })
  createdAt!: string;
}

export class LastModerationDecisionSummaryDto {
  @ApiProperty({ type: String, example: 'mod_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, enum: MODERATION_ACTION_VALUES, example: 'hide' })
  action!: ModerationActionValue;

  @ApiProperty({ type: String, example: 'Publicidade repetida sem relação com o tema.' })
  reason!: string;

  @ApiProperty({ type: String, example: 'Clara Moderação' })
  moderatorDisplayName!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T18:05:00.000Z' })
  createdAt!: string;
}

export class ModerationQueueItemDto {
  @ApiProperty({ type: String, example: 'rep_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  commentId!: string;

  @ApiProperty({ type: String, example: 'spam' })
  reason!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  details?: string | null;

  @ApiProperty({
    type: String,
    enum: ['OPEN', 'REVIEWED', 'DISMISSED', 'ACTIONED'],
    example: 'OPEN',
  })
  status!: ModerationReportStatus;

  @ApiPropertyOptional({ type: Number, example: 1 })
  commentVersion?: number;

  @ApiPropertyOptional({ type: Number, example: 1 })
  currentCommentVersion?: number;

  @ApiPropertyOptional({
    type: String,
    enum: ['VISIBLE', 'HIDDEN', 'REMOVED'],
    example: 'VISIBLE',
  })
  commentStatus?: PublicCommentStatus;

  @ApiPropertyOptional({ type: String, example: 'Confira esta oferta...' })
  commentBodyExcerpt?: string;

  @ApiPropertyOptional({ type: String, example: 'Autor Exemplo' })
  commentAuthorDisplayName?: string;

  @ApiPropertyOptional({ type: String, example: 'cnt_art_01J0000000000000000000003' })
  articleId?: string;

  @ApiPropertyOptional({ type: String, example: 'como-conferir-uma-ata-com-ia' })
  articleSlug?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Como conferir uma ata resumida por IA sem inventar prazos',
  })
  articleTitle?: string;

  @ApiPropertyOptional({ type: Number, example: 2 })
  openReportCount?: number;

  @ApiPropertyOptional({
    type: String,
    example: 'usr_reporter_01',
    description: 'Visível apenas à moderação autenticada.',
  })
  reporterUserId?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Denunciante',
    description: 'Visível apenas à moderação autenticada.',
  })
  reporterDisplayName?: string;

  @ApiPropertyOptional({ type: LastModerationDecisionSummaryDto, nullable: true })
  lastModerationAction?: LastModerationDecisionSummaryDto | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T17:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: null })
  resolvedAt!: string | null;
}

export class ListModerationReportsResponseDto {
  @ApiProperty({ type: () => [ModerationQueueItemDto] })
  items!: ModerationQueueItemDto[];
}

export class ResolveModerationBodyDto {
  @ApiProperty({
    type: String,
    enum: MODERATION_ACTION_VALUES,
    example: 'hide',
  })
  action!: ModerationActionValue;

  @ApiProperty({
    type: String,
    example: 'Publicidade repetida sem relação com o artigo.',
  })
  reason!: string;

  @ApiProperty({
    type: Number,
    example: 1,
  })
  version!: number;
}

export class ModerationActionAuditDto {
  @ApiProperty({ type: String, example: 'mod_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  commentId!: string;

  @ApiProperty({ type: String, nullable: true, example: 'rep_01J00000000000000001' })
  reportId!: string | null;

  @ApiProperty({ type: String, example: 'usr_mod_01' })
  moderatorUserId!: string;

  @ApiProperty({ type: String, example: 'Clara Moderação' })
  moderatorDisplayName!: string;

  @ApiProperty({ type: String, enum: MODERATION_ACTION_VALUES, example: 'hide' })
  action!: ModerationActionValue;

  @ApiProperty({ type: String, example: 'Publicidade repetida.' })
  reason!: string;

  @ApiProperty({ type: String, enum: ['VISIBLE', 'HIDDEN', 'REMOVED'], example: 'VISIBLE' })
  previousStatus!: PublicCommentStatus;

  @ApiProperty({ type: String, enum: ['VISIBLE', 'HIDDEN', 'REMOVED'], example: 'HIDDEN' })
  newStatus!: PublicCommentStatus;

  @ApiProperty({ type: Number, example: 1 })
  targetVersion!: number;

  @ApiProperty({ type: Number, example: 2 })
  newVersion!: number;

  @ApiProperty({ type: String, nullable: true, example: 'req_01' })
  requestId!: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T18:05:00.000Z' })
  createdAt!: string;
}

export class ResolveReportResponseDto {
  @ApiProperty({ type: String, example: 'rep_01J00000000000000001' })
  reportId!: string;

  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  commentId!: string;

  @ApiProperty({
    type: String,
    enum: ['OPEN', 'REVIEWED', 'DISMISSED', 'ACTIONED'],
    example: 'ACTIONED',
  })
  status!: ModerationReportStatus;

  @ApiProperty({ type: String, enum: ['VISIBLE', 'HIDDEN', 'REMOVED'], example: 'HIDDEN' })
  commentStatus!: PublicCommentStatus;

  @ApiProperty({ type: Number, example: 2 })
  commentVersion!: number;

  @ApiProperty({ type: Number, example: 1 })
  closedReportCount!: number;

  @ApiProperty({ type: ModerationActionAuditDto })
  moderationAction!: ModerationActionAuditDto;
}

export class ModerateCommentResponseDto {
  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  commentId!: string;

  @ApiProperty({ type: String, enum: ['VISIBLE', 'HIDDEN', 'REMOVED'], example: 'VISIBLE' })
  commentStatus!: PublicCommentStatus;

  @ApiProperty({ type: Number, example: 3 })
  commentVersion!: number;

  @ApiProperty({ type: Number, example: 0 })
  closedReportCount!: number;

  @ApiProperty({ type: ModerationActionAuditDto })
  moderationAction!: ModerationActionAuditDto;
}

export class ListModerationActionsResponseDto {
  @ApiProperty({ type: () => [ModerationActionAuditDto] })
  items!: ModerationActionAuditDto[];
}
