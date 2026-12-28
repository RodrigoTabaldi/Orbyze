import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EditorialRevisionSummaryDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: Number })
  number!: number;

  @ApiProperty({ type: String, enum: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] })
  editorialState!: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED';

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;

  @ApiProperty({ type: String, nullable: true })
  authorId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  authorName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reviewedById!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reviewedByName!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  reviewedAt!: string | null;

  @ApiProperty({ type: Number })
  wordCount!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}

export class EditorialRevisionFullDto extends EditorialRevisionSummaryDto {
  @ApiProperty({ type: Object, description: 'Documento estruturado no formato Tiptap.' })
  document!: Record<string, unknown>;

  @ApiProperty({ type: Object, description: 'Carga completa validada por tipo.' })
  payload!: Record<string, unknown>;
}

export class AvailableTransitionDto {
  @ApiProperty({
    type: String,
    enum: [
      'SAVE_REVISION',
      'SUBMIT_REVIEW',
      'RETURN_TO_DRAFT',
      'PUBLISH',
      'ARCHIVE',
      'RESTORE_DRAFT',
    ],
  })
  action!:
    'SAVE_REVISION' | 'SUBMIT_REVIEW' | 'RETURN_TO_DRAFT' | 'PUBLISH' | 'ARCHIVE' | 'RESTORE_DRAFT';

  @ApiProperty({ type: String })
  label!: string;

  @ApiProperty({ type: Boolean })
  allowed!: boolean;

  @ApiProperty({ type: String, nullable: true })
  disabledReason!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    enum: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'],
  })
  nextRevisionState!: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED' | null;
}

export class EditorialTransitionRecordDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  contentId!: string;

  @ApiProperty({ type: String })
  revisionId!: string;

  @ApiProperty({ type: Number })
  revisionNumber!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    enum: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'],
  })
  fromState!: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED' | null;

  @ApiProperty({ type: String, enum: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] })
  toState!: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED';

  @ApiProperty({ type: String })
  action!: string;

  @ApiProperty({ type: String })
  actorUserId!: string;

  @ApiProperty({ type: String })
  actorName!: string;

  @ApiProperty({ type: String, nullable: true })
  comment!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}

export class AdminContentListItemDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String, enum: ['ARTICLE', 'CONCEPT', 'GUIDE', 'EXERCISE', 'TOOL'] })
  kind!: 'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'EXERCISE' | 'TOOL';

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  publicStatus!: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

  @ApiProperty({ type: Number })
  currentVersion!: number;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  publishedAt!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  archivedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  archiveReason!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: () => EditorialRevisionSummaryDto, nullable: true })
  publicRevision!: EditorialRevisionSummaryDto | null;

  @ApiProperty({ type: () => EditorialRevisionSummaryDto })
  workingRevision!: EditorialRevisionSummaryDto;
}

export class ListAdminContentsResponseDto {
  @ApiProperty({ type: () => [AdminContentListItemDto] })
  items!: AdminContentListItemDto[];
}

export class AdminContentDetailDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String, enum: ['ARTICLE', 'CONCEPT', 'GUIDE', 'EXERCISE', 'TOOL'] })
  kind!: 'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'EXERCISE' | 'TOOL';

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  publicStatus!: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

  @ApiProperty({ type: Number })
  currentVersion!: number;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  publishedAt!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  archivedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  archiveReason!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: () => EditorialRevisionFullDto, nullable: true })
  publicRevision!: EditorialRevisionFullDto | null;

  @ApiProperty({ type: () => EditorialRevisionFullDto })
  workingRevision!: EditorialRevisionFullDto;

  @ApiProperty({ type: () => [AvailableTransitionDto] })
  availableTransitions!: AvailableTransitionDto[];

  @ApiProperty({ type: () => [EditorialTransitionRecordDto] })
  transitions!: EditorialTransitionRecordDto[];
}

export class EditorialFieldDiffDto {
  @ApiProperty({ type: String })
  field!: string;

  @ApiProperty({ type: String })
  label!: string;

  @ApiProperty({ type: String })
  before!: string;

  @ApiProperty({ type: String })
  after!: string;

  @ApiProperty({ type: Boolean })
  changed!: boolean;
}

export class AdminContentPreviewDto {
  @ApiProperty({ type: String })
  contentId!: string;

  @ApiProperty({ type: String, enum: ['ARTICLE', 'CONCEPT', 'GUIDE', 'EXERCISE', 'TOOL'] })
  kind!: 'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'EXERCISE' | 'TOOL';

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  publicStatus!: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

  @ApiProperty({ type: Number })
  currentVersion!: number;

  @ApiProperty({ type: () => EditorialRevisionFullDto })
  previewRevision!: EditorialRevisionFullDto;

  @ApiProperty({ type: () => EditorialRevisionFullDto, nullable: true })
  publicRevision!: EditorialRevisionFullDto | null;

  @ApiProperty({ type: () => [EditorialFieldDiffDto] })
  diffsAgainstPublic!: EditorialFieldDiffDto[];
}

export class CreateAdminContentRequestDto {
  @ApiProperty({ type: String, enum: ['ARTICLE', 'CONCEPT', 'GUIDE', 'EXERCISE', 'TOOL'] })
  kind!: 'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'EXERCISE' | 'TOOL';

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String })
  slug!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  topic?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  summary?: string | null;

  @ApiPropertyOptional({ type: Object })
  document?: Record<string, unknown>;
}

export class PatchAdminContentRequestDto {
  @ApiProperty({
    type: Number,
    example: 3,
    description:
      'Versão observada pelo editor antes de salvar (controle otimista de concorrência).',
  })
  baseVersion!: number;

  @ApiProperty({ type: Object, description: 'Campos alterados da revisão.' })
  changes!: Record<string, unknown>;

  @ApiPropertyOptional({ type: String, nullable: true })
  comment?: string | null;
}

export class SubmitRevisionRequestDto {
  @ApiProperty({ type: String })
  revisionId!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  comment?: string | null;
}

export class PublishRevisionRequestDto {
  @ApiProperty({ type: String })
  revisionId!: string;

  @ApiProperty({ type: Number })
  version!: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  comment?: string | null;
}

export class ArchiveContentRequestDto {
  @ApiProperty({ type: String })
  reason!: string;

  @ApiPropertyOptional({ type: Number, nullable: true })
  version?: number | null;
}

export class PublishContentResponseDto {
  @ApiProperty({ type: () => AdminContentDetailDto })
  content!: AdminContentDetailDto;

  @ApiProperty({ type: String })
  eventId!: string;
}

export class EditorialEventDeliveryDto {
  @ApiProperty({ type: String })
  target!: string;

  @ApiProperty({ type: String, enum: ['PENDING', 'SUCCEEDED', 'FAILED'] })
  status!: 'PENDING' | 'SUCCEEDED' | 'FAILED';

  @ApiProperty({ type: Number })
  attempts!: number;

  @ApiProperty({ type: Number })
  executedCount!: number;

  @ApiProperty({ type: String, nullable: true })
  lastError!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  completedAt!: string | null;
}

export class EditorialEventRecordDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String, enum: ['ContentPublished', 'ContentArchived'] })
  eventType!: 'ContentPublished' | 'ContentArchived';

  @ApiProperty({ type: String })
  contentId!: string;

  @ApiProperty({ type: String, nullable: true })
  revisionId!: string | null;

  @ApiProperty({ type: Number })
  revisionNumber!: number;

  @ApiProperty({ type: String, enum: ['PENDING', 'PROCESSING', 'PROCESSED', 'FAILED'] })
  status!: 'PENDING' | 'PROCESSING' | 'PROCESSED' | 'FAILED';

  @ApiProperty({ type: Number })
  attempts!: number;

  @ApiProperty({ type: String, nullable: true })
  lastError!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  processedAt!: string | null;

  @ApiProperty({ type: () => [EditorialEventDeliveryDto] })
  deliveries!: EditorialEventDeliveryDto[];
}

export class EditorialPendenciesCountsDto {
  @ApiProperty({ type: Number })
  draftsInProgress!: number;

  @ApiProperty({ type: Number })
  awaitingReview!: number;

  @ApiProperty({ type: Number })
  publishedWithNewDraft!: number;

  @ApiProperty({ type: Number })
  archivedCount!: number;

  @ApiProperty({ type: Number })
  pendingEvents!: number;

  @ApiProperty({ type: Number })
  failedEvents!: number;
}

export class EditorialPendenciesResponseDto {
  @ApiProperty({ type: String, format: 'date-time' })
  generatedAt!: string;

  @ApiProperty({ type: () => EditorialPendenciesCountsDto })
  counts!: EditorialPendenciesCountsDto;

  @ApiProperty({ type: () => [AdminContentListItemDto] })
  awaitingReviewItems!: AdminContentListItemDto[];

  @ApiProperty({ type: () => [EditorialEventRecordDto] })
  pendingOrFailedEvents!: EditorialEventRecordDto[];
}

export class ProcessEditorialEventsResponseDto {
  @ApiProperty({ type: Number })
  scanned!: number;

  @ApiProperty({ type: Number })
  processedEvents!: number;

  @ApiProperty({ type: Number })
  failedEvents!: number;

  @ApiProperty({ type: Number })
  targetExecutions!: number;

  @ApiProperty({ type: Number })
  skippedAlreadyDelivered!: number;

  @ApiProperty({ type: () => [EditorialEventRecordDto] })
  events!: EditorialEventRecordDto[];
}

export class EditorialReferencesTopicDto {
  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String })
  name!: string;
}

export class EditorialReferencesAuthorDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;
}

export class EditorialReferencesContentDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  status!: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
}

export class EditorialReferencesResponseDto {
  @ApiProperty({ type: () => [EditorialReferencesTopicDto] })
  topics!: EditorialReferencesTopicDto[];

  @ApiProperty({ type: () => [EditorialReferencesAuthorDto] })
  authors!: EditorialReferencesAuthorDto[];

  @ApiProperty({ type: () => [EditorialReferencesContentDto] })
  concepts!: EditorialReferencesContentDto[];

  @ApiProperty({ type: () => [EditorialReferencesContentDto] })
  guides!: EditorialReferencesContentDto[];

  @ApiProperty({ type: () => [EditorialReferencesContentDto] })
  exercises!: EditorialReferencesContentDto[];
}
