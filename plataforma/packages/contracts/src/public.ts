import { z } from 'zod';
import type { components, operations, paths } from './generated/api-schema';

export const CONTRACTS_VERSION = '0.5.0';

export type OpenApiPaths = paths;
export type OpenApiComponents = components;
export type OpenApiOperations = operations;

export type PublishedArticleItem = components['schemas']['PublishedArticleItemDto'];
export type PublishedArticleDetail = components['schemas']['PublishedArticleDetailDto'];
export type ArticleSource = components['schemas']['ArticleSourceDto'];
export type ArticleSections = components['schemas']['ArticleSectionsDto'];
export type ArticleRelatedLink = components['schemas']['ArticleRelatedLinkDto'];
export type ArticlePrimaryAction = components['schemas']['ArticlePrimaryActionDto'];
export type ListPublishedArticlesResponse =
  components['schemas']['ListPublishedArticlesResponseDto'];
export type ApiFieldError = components['schemas']['ApiFieldErrorDto'];
export type ApiErrorResponse = components['schemas']['ApiErrorResponseDto'];
export type ListPublishedArticlesQuery = NonNullable<
  operations['listPublishedArticles']['parameters']['query']
>;
export type PublicNewsSelectionItem = components['schemas']['PublicNewsSelectionItemDto'];
export type PublicNewsSelectionResponse = components['schemas']['PublicNewsSelectionResponseDto'];
export type PublicHomeNewsResponse = components['schemas']['PublicHomeNewsResponseDto'];
export type GetPublicNewsSelectionQuery = NonNullable<
  operations['getPublicNewsSelection']['parameters']['query']
>;

export const ARTICLE_TYPE_VALUES = ['news', 'analysis', 'editorial_guide'] as const;
export type ArticleType = (typeof ARTICLE_TYPE_VALUES)[number];
export type CurrentUserProfile = components['schemas']['CurrentUserProfileDto'];
export type UpdateDisplayNameRequest = components['schemas']['UpdateDisplayNameRequestDto'];
export type PublicAuthConfig = components['schemas']['PublicAuthConfigDto'];
export type ReplaceUserRolesRequest = components['schemas']['ReplaceUserRolesRequestDto'];
export type ReplaceUserRolesResponse = components['schemas']['ReplaceUserRolesResponseDto'];
export type CreateArticleDraftRequest = components['schemas']['CreateArticleDraftRequestDto'];
export type CreatedArticleDraftResponse = components['schemas']['CreatedArticleDraftResponseDto'];
export type ListModerationReportsResponse =
  components['schemas']['ListModerationReportsResponseDto'];
export type ModerationQueueItem = components['schemas']['ModerationQueueItemDto'];
export type ModerationActionAudit = components['schemas']['ModerationActionAuditDto'];
export type ListModerationActionsResponse =
  components['schemas']['ListModerationActionsResponseDto'];
export type ResolveModerationRequest = components['schemas']['ResolveModerationBodyDto'];
export type ResolveReportResponse = components['schemas']['ResolveReportResponseDto'];
export type ModerateCommentResponse = components['schemas']['ModerateCommentResponseDto'];
export type PublicComment = components['schemas']['PublicCommentDto'];
export type PublicCommentAuthor = components['schemas']['PublicCommentAuthorDto'];
export type PublicCommentThread = components['schemas']['PublicCommentThreadDto'];
export type ArticleCommentsResponse = components['schemas']['ArticleCommentsResponseDto'];
export type CommentRepliesResponse = components['schemas']['CommentRepliesResponseDto'];
export type CommentThreadResponse = components['schemas']['CommentThreadResponseDto'];
export type HubDiscussionSummary = components['schemas']['HubDiscussionSummaryDto'];
export type HubLatestCommentPreview = components['schemas']['HubLatestCommentPreviewDto'];
export type HubDiscussionsResponse = components['schemas']['HubDiscussionsResponseDto'];
export type CreateCommentRequest = components['schemas']['CreateCommentBodyDto'];
export type EditCommentRequest = components['schemas']['EditCommentBodyDto'];
export type ReportCommentRequest = components['schemas']['ReportCommentBodyDto'];
export type ReportCreatedResponse = components['schemas']['ReportCreatedResponseDto'];
export const REPORT_REASON_VALUES = [
  'spam',
  'offensive',
  'off_topic',
  'misinformation',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASON_VALUES)[number];
export const MODERATION_ACTION_VALUES = ['keep', 'hide', 'restore'] as const;
export type ModerationAction = (typeof MODERATION_ACTION_VALUES)[number];
export type AdminContentListItem = components['schemas']['AdminContentListItemDto'];
export type ListAdminContentsResponse = components['schemas']['ListAdminContentsResponseDto'];
export type AdminContentDetail = components['schemas']['AdminContentDetailDto'];
export type AdminContentPreview = components['schemas']['AdminContentPreviewDto'];
export type EditorialTransitionRecord = components['schemas']['EditorialTransitionRecordDto'];
export type AvailableEditorialTransition = components['schemas']['AvailableTransitionDto'];
export type EditorialFieldDiff = components['schemas']['EditorialFieldDiffDto'];
export type PublishContentResponse = components['schemas']['PublishContentResponseDto'];
export type EditorialPendenciesResponse = components['schemas']['EditorialPendenciesResponseDto'];
export type ProcessEditorialEventsResponse =
  components['schemas']['ProcessEditorialEventsResponseDto'];
export type EditorialReferencesResponse = components['schemas']['EditorialReferencesResponseDto'];
export type RadarEditorialPitch = components['schemas']['RadarEditorialPitchDto'];
export type RadarPitchDetailResponse = components['schemas']['RadarPitchDetailResponseDto'];
export type ListRadarPitchesResponse = components['schemas']['ListRadarPitchesResponseDto'];
export type RadarPitchEvidence = components['schemas']['RadarPitchEvidenceDto'];
export type RadarPitchAuditEvent = components['schemas']['RadarPitchAuditEventDto'];
export type SaveRadarPitchDraftRequest = components['schemas']['SaveRadarPitchDraftRequestDto'];
export type PublishRadarPitchRequest = components['schemas']['PublishRadarPitchRequestDto'];
export type CorrectRadarPitchRequest = components['schemas']['CorrectRadarPitchRequestDto'];
export type RadarPitchReasonRequest = components['schemas']['RadarPitchReasonRequestDto'];
export type ConceptGraphNode = components['schemas']['ConceptGraphNodeDto'];
export type ConceptGraphEdge = components['schemas']['ConceptGraphEdgeDto'];
export type ConceptGraphResponse = components['schemas']['ConceptGraphResponseDto'];
export type ConceptDetailResponse = components['schemas']['ConceptDetailResponseDto'];
export type ConceptContextInspector = components['schemas']['ConceptContextInspectorDto'];
export type ConceptRagStep = components['schemas']['ConceptRagStepDto'];
export type ConceptRelatedLink = components['schemas']['RelatedConceptLinkDto'];
export type AddConceptEdgeRequest = components['schemas']['AddConceptEdgeRequestDto'];
export type AddedConceptEdgeResponse = components['schemas']['AddedConceptEdgeResponseDto'];
export type ConceptGraphQuery = NonNullable<operations['getConceptGraph']['parameters']['query']>;
export type PublicExerciseSummary = components['schemas']['PublicExerciseSummaryDto'];
export type ListPublishedExercisesResponse =
  components['schemas']['ListPublishedExercisesResponseDto'];
export type PublicExerciseDetail = components['schemas']['PublicExerciseDetailDto'];
export type ExerciseStartResponse = components['schemas']['ExerciseStartResponseDto'];
export type SubmitExerciseAttemptRequest = components['schemas']['SubmitExerciseAttemptRequestDto'];
export type SubmitExerciseAttemptResponse =
  components['schemas']['SubmitExerciseAttemptResponseDto'];
export type GuideSummary = components['schemas']['GuideSummaryDto'];
export type ListPublishedGuidesResponse = components['schemas']['ListPublishedGuidesResponseDto'];
export type GuideDetailResponse = components['schemas']['GuideDetailResponseDto'];
export type GuideLesson = components['schemas']['GuideLessonDto'];
export type GuideExercisePublicRef = components['schemas']['GuideExercisePublicRefDto'];
export type GuideProgressItem = components['schemas']['GuideProgressItemDto'];
export type MeLearningProgressResponse = components['schemas']['MeLearningProgressResponseDto'];
export type RequestTutorHint = components['schemas']['RequestTutorHintDto'];
export type TutorHintResponse = components['schemas']['TutorHintResponseDto'];
export type TutorTelemetryResponse = components['schemas']['TutorTelemetryResponseDto'];
export type ToolSummary = components['schemas']['ToolSummaryDto'];
export type ToolDetail = components['schemas']['ToolDetailDto'];
export type ListPublishedToolsResponse = components['schemas']['ListPublishedToolsResponseDto'];
export type ToolComparisonCriterion = components['schemas']['ToolComparisonCriterionDto'];
export type CompareToolsResponse = components['schemas']['CompareToolsResponseDto'];
export type EstimateToolCostRequest = components['schemas']['EstimateToolCostRequestDto'];
export type EstimateToolCostResponse = components['schemas']['EstimateToolCostResponseDto'];
export type UnifiedSearchItem = components['schemas']['UnifiedSearchItemDto'];
export type UnifiedSearchResponse = components['schemas']['UnifiedSearchResponseDto'];
export type UnifiedSearchQuery = NonNullable<
  operations['searchPublishedContent']['parameters']['query']
>;

export const unifiedSearchItemSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['article', 'concept', 'guide', 'tool']),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
  url: z.string().min(1),
  publishedAt: z.string().nullable(),
  topicSlug: z.string().nullable(),
  exactMatch: z.boolean(),
});

export const unifiedSearchResponseSchema = z.object({
  items: z.array(unifiedSearchItemSchema),
  nextCursor: z.string().nullable(),
});

export const guideConceptLinkSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
});

export const guideRelatedLinkSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
});

export const guideWorkedExampleSchema = z.object({
  scenario: z.string(),
  sourceText: z.string(),
  aiDraft: z.string(),
  verifiedOutput: z.string(),
  whyItWorks: z.string(),
});

export const guideLessonSchema = z.object({
  id: z.string().min(1),
  position: z.number().int().min(1),
  kind: z.enum(['CONCEPT_LINK', 'WORKED_EXAMPLE', 'EXPLANATION', 'CHECKLIST']),
  title: z.string().min(1),
  bodyMarkdown: z.string(),
  workedExample: guideWorkedExampleSchema.nullable(),
  destinationExerciseSlug: z.string().nullable(),
});

export const guideExerciseOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

export const guideExercisePublicRefSchema = z.object({
  id: z.string().min(1),
  revisionId: z.string().min(1),
  slug: z.string().min(1),
  position: z.number().int().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
  promptMarkdown: z.string(),
  sourceExcerpt: z.string().nullable(),
  options: z.array(guideExerciseOptionSchema),
  hintText: z.string().nullable(),
  difficulty: z.string(),
});

export const guideSummarySchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
  topic: z.string().nullable(),
  objective: z.string(),
  audience: z.string(),
  prerequisite: z.string(),
  level: z.string(),
  deliverable: z.string(),
  estimatedMinutes: z.number().int().min(1),
  revisionId: z.string().min(1),
  revisionNumber: z.number().int().min(1),
  publishedAt: z.string(),
  reviewedAt: z.string().nullable(),
  lessonCount: z.number().int().min(0),
  exerciseCount: z.number().int().min(0),
  concepts: z.array(guideConceptLinkSchema),
  relatedGuide: guideRelatedLinkSchema.nullable(),
});

export const listPublishedGuidesResponseSchema = z.object({
  items: z.array(guideSummarySchema),
});

export const guideDetailResponseSchema = guideSummarySchema.extend({
  lessons: z.array(guideLessonSchema),
  exercises: z.array(guideExercisePublicRefSchema),
});

export const guideProgressItemSchema = z.object({
  guideId: z.string().min(1),
  guideSlug: z.string().min(1),
  guideTitle: z.string().min(1),
  completedCount: z.number().int().min(0),
  totalCount: z.number().int().min(0),
  percent: z.number().int().min(0).max(100),
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
  ctaLabel: z.enum(['Começar', 'Continuar', 'Revisar']),
  nextExercise: z
    .object({
      id: z.string().min(1),
      slug: z.string().min(1),
      title: z.string().min(1),
      position: z.number().int().min(1),
      href: z.string().min(1),
    })
    .nullable(),
  relatedGuide: guideRelatedLinkSchema.nullable(),
  completedExplanations: z.array(
    z.object({
      exerciseId: z.string().min(1),
      exerciseSlug: z.string().min(1),
      exerciseTitle: z.string().min(1),
      position: z.number().int().min(1),
      explanationMarkdown: z.string(),
      isCorrect: z.boolean(),
    }),
  ),
});

export const meuEspacoTotalsSchema = z.object({
  totalGuides: z.number().int().min(0),
  completedGuides: z.number().int().min(0),
  inProgressGuides: z.number().int().min(0),
  favoriteGuides: z.number().int().min(0),
  completedExercises: z.number().int().min(0),
  totalExercises: z.number().int().min(0),
});

export const meuEspacoNextActivitySchema = z.object({
  guideSlug: z.string().min(1),
  guideTitle: z.string().min(1),
  exerciseSlug: z.string().nullable(),
  exerciseTitle: z.string().nullable(),
  label: z.string().min(1),
  href: z.string().min(1),
});

export const importPreviewGuideItemSchema = z.object({
  guideId: z.string().min(1),
  guideSlug: z.string().min(1),
  guideTitle: z.string().min(1),
  uniqueExercises: z.number().int().min(0),
  attemptCount: z.number().int().min(0),
});

export const importPreviewResponseSchema = z.object({
  eligible: z.boolean(),
  uniqueExercises: z.number().int().min(0),
  totalAttempts: z.number().int().min(0),
  guides: z.array(importPreviewGuideItemSchema),
  targetAccountMasked: z.string(),
  retentionDays: z.number().int().min(1),
  expiresAt: z.string().nullable(),
  previewToken: z.string().nullable(),
});

export const executeImportResponseSchema = z.object({
  imported: z.boolean(),
  idempotentReplay: z.boolean(),
  importedAttempts: z.number().int().min(0),
  totalTargetAttempts: z.number().int().min(0),
  newCompletions: z.number().int().min(0),
  totalDistinctCompletions: z.number().int().min(0),
  guideProgress: z.number().int().min(0).max(100),
  primaryGuideSlug: z.string().nullable(),
});

export const meuEspacoGuideCardSchema = z.object({
  guideId: z.string().min(1),
  guideSlug: z.string().min(1),
  guideTitle: z.string().min(1),
  guideStatus: z.enum(['PUBLISHED', 'ARCHIVED']),
  isFavorite: z.boolean(),
  completedCount: z.number().int().min(0),
  totalCount: z.number().int().min(0),
  percent: z.number().int().min(0).max(100),
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
  lastActivityAt: z.string().nullable(),
  nextExerciseSlug: z.string().nullable(),
  nextExerciseTitle: z.string().nullable(),
  actionLabel: z.enum(['Começar', 'Continuar', 'Revisar']),
  actionHref: z.string().min(1),
  archivedNotice: z.string().nullable(),
});

export const meuEspacoDashboardResponseSchema = z.object({
  actorKind: z.enum(['account', 'visitor', 'anonymous']),
  retentionDays: z.number().int().min(1),
  lastActivityAt: z.string().nullable(),
  totals: meuEspacoTotalsSchema,
  nextActivity: meuEspacoNextActivitySchema.nullable(),
  importPreview: importPreviewResponseSchema.nullable(),
  continueGuides: z.array(meuEspacoGuideCardSchema),
  favoriteGuides: z.array(meuEspacoGuideCardSchema),
  completedGuides: z.array(meuEspacoGuideCardSchema),
  allGuides: z.array(meuEspacoGuideCardSchema),
});

export type MeuEspacoTotals = z.infer<typeof meuEspacoTotalsSchema>;
export type MeuEspacoNextActivity = z.infer<typeof meuEspacoNextActivitySchema>;
export type ImportPreviewGuideItem = z.infer<typeof importPreviewGuideItemSchema>;
export type ImportPreviewResponse = z.infer<typeof importPreviewResponseSchema>;
export type ExecuteImportRequest = { confirm: boolean; previewToken?: string | null };
export type ExecuteImportResponse = z.infer<typeof executeImportResponseSchema>;
export type MeuEspacoGuideCard = z.infer<typeof meuEspacoGuideCardSchema>;
export type MeuEspacoDashboardResponse = z.infer<typeof meuEspacoDashboardResponseSchema>;

export const meLearningProgressResponseSchema = z.object({
  actorKind: z.enum(['account', 'visitor', 'anonymous']),
  guides: z.array(guideProgressItemSchema),
  totals: meuEspacoTotalsSchema.optional(),
  nextActivity: meuEspacoNextActivitySchema.nullable().optional(),
});

export const tutorSourceLinkSchema = z.object({
  lessonId: z.string().min(1),
  revision: z.string().min(1),
  anchor: z.string().min(1),
  url: z.string().min(1),
  excerpt: z.string(),
});

export const tutorHintResponseSchema = z.object({
  mode: z.enum(['local', 'grounded']),
  reason: z.string().nullable(),
  hint: z.string(),
  sources: z.array(tutorSourceLinkSchema),
  level: z.union([z.literal(1), z.literal(2)]),
  latencyMs: z.number(),
});

export const tutorTelemetryResponseSchema = z.object({
  totalRequests: z.number().int().min(0),
  localCount: z.number().int().min(0),
  groundedCount: z.number().int().min(0),
  insufficientEvidenceCount: z.number().int().min(0),
  budgetRejectedCount: z.number().int().min(0),
  citationValidationFailedCount: z.number().int().min(0),
  providerErrorCount: z.number().int().min(0),
  avgLatencyMs: z.number().min(0),
  totalEstimatedCostCents: z.number().int().min(0),
  providerEnabled: z.boolean(),
  dailyBudgetCents: z.number().int().min(0),
  remainingBudgetCents: z.number().int().min(0),
});

export const USER_ROLE_VALUES = ['member', 'editor', 'moderator', 'admin'] as const;
export type UserRole = (typeof USER_ROLE_VALUES)[number];

export const healthLiveResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string().min(1),
});

export type HealthLiveResponse = z.infer<typeof healthLiveResponseSchema>;

export const healthReadyOkSchema = z.object({
  status: z.literal('ok'),
  database: z.literal('up'),
  queue: z.literal('up'),
});

export const healthReadyDegradedSchema = z.object({
  status: z.literal('degraded'),
  database: z.literal('up'),
  queue: z.literal('down'),
});

export const healthReadyUnavailableSchema = z.object({
  status: z.literal('unavailable'),
  database: z.literal('down'),
});

export const healthReadyResponseSchema = z.union([
  healthReadyOkSchema,
  healthReadyDegradedSchema,
  healthReadyUnavailableSchema,
]);

export type HealthReadyResponse = z.infer<typeof healthReadyResponseSchema>;

export const queueUnavailableErrorSchema = z.object({
  code: z.literal('QUEUE_UNAVAILABLE'),
  retryable: z.literal(true),
});

export type QueueUnavailableError = z.infer<typeof queueUnavailableErrorSchema>;

export const conceptNodePositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const conceptGraphNodeSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  topic: z.string().nullable(),
  aliases: z.array(z.string()),
  normalizedAliases: z.array(z.string()),
  position: conceptNodePositionSchema,
  prerequisiteCount: z.number().int().min(0),
  nextGuideSlug: z.string().nullable(),
  hasPublishedGuide: z.boolean(),
});

export const conceptGraphEdgeSchema = z.object({
  id: z.string().min(1),
  fromId: z.string().min(1),
  toId: z.string().min(1),
  fromSlug: z.string().min(1),
  toSlug: z.string().min(1),
  kind: z.enum(['PREREQUISITE', 'RELATED']),
  label: z.string().nullable(),
});

export const conceptGraphResponseSchema = z.object({
  graphVersion: z.string().min(1),
  connected: z.boolean(),
  totalNodes: z.number().int().min(0),
  matchedSlugs: z.array(z.string()),
  nodes: z.array(conceptGraphNodeSchema),
  edges: z.array(conceptGraphEdgeSchema),
});

export const relatedConceptLinkSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  label: z.string().nullable(),
});

export const conceptDetailResponseSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  topic: z.string().nullable(),
  graphVersion: z.string().min(1),
  definition: z.string(),
  definitionsByLevel: z.object({
    beginner: z.string(),
    pro: z.string(),
    dev: z.string(),
  }),
  example: z.string(),
  limits: z.string(),
  aliases: z.array(z.string()),
  normalizedAliases: z.array(z.string()),
  prerequisites: z.array(relatedConceptLinkSchema),
  dependents: z.array(relatedConceptLinkSchema),
  related: z.array(relatedConceptLinkSchema),
  relatedArticles: z.array(
    z.object({
      slug: z.string().min(1),
      title: z.string().min(1),
      href: z.string().min(1),
    }),
  ),
  nextGuide: z
    .object({
      slug: z.string().min(1),
      title: z.string().min(1),
      href: z.string().min(1),
      published: z.boolean(),
    })
    .nullable(),
  contextInspector: z
    .object({
      heading: z.string().min(1),
      sourceTitle: z.string().min(1),
      sourceExcerpt: z.string().min(1),
      unanswerableQuestion: z.string().min(1),
      expectedBehavior: z.string().min(1),
    })
    .nullable(),
  ragPipeline: z.array(
    z.object({
      step: z.number().int(),
      title: z.string().min(1),
      question: z.string().min(1),
      description: z.string().min(1),
    }),
  ),
});

export const apiFieldErrorSchema = z.object({
  field: z.string().min(1),
  message: z.string().min(1),
});

export const apiErrorResponseSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  requestId: z.string().min(1),
  details: z.array(apiFieldErrorSchema).optional(),
  currentVersion: z.number().int().optional(),
  currentSnapshot: z.record(z.string(), z.unknown()).optional(),
  retryAfterSeconds: z.number().int().min(1).optional(),
});

export const articleTypeSchema = z.enum(ARTICLE_TYPE_VALUES);

export const publishedArticleItemSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  type: articleTypeSchema,
  featured: z.boolean(),
  title: z.string().min(1),
  summary: z.string().nullable(),
  topic: z.string().nullable(),
  readingMinutes: z.number().nullable(),
  eventDate: z.string().datetime({ offset: true }).nullable(),
  publishedAt: z.string().datetime({ offset: true }),
  reviewedAt: z.string().datetime({ offset: true }).nullable(),
});

export const articleSourceSchema = z.object({
  label: z.string().min(1),
  url: z.string().min(1),
  claim: z.string(),
  publishedAt: z.string().nullable(),
  accessedAt: z.string().nullable(),
  kind: z.enum(['primary', 'documentation', 'observation']),
});

export const articleSectionsSchema = z.object({
  context: z.string(),
  change: z.string(),
  practicalEffect: z.string(),
  limits: z.string(),
  suggestedTest: z.string(),
});

export const articleRelatedLinkSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
});

export const articlePrimaryActionSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
});

export const publishedArticleDetailSchema = publishedArticleItemSchema.extend({
  authorName: z.string().min(1),
  twoSentenceSynthesis: z.string(),
  bodyMarkdown: z.string(),
  sections: articleSectionsSchema,
  sources: z.array(articleSourceSchema),
  discussionPrompt: z.string(),
  primaryAction: articlePrimaryActionSchema,
  concept: articleRelatedLinkSchema.nullable(),
  guide: articleRelatedLinkSchema.nullable(),
  isFictional: z.boolean(),
});

export const listPublishedArticlesResponseSchema = z.object({
  items: z.array(publishedArticleItemSchema),
  nextCursor: z.string().nullable(),
});

export const publicNewsSelectionItemSchema = z.object({
  contentId: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
  topic: z.string().nullable(),
  readingMinutes: z.number().int().nullable(),
  publishedAt: z.string().datetime(),
  eventDate: z.string().datetime().nullable(),
  reviewedAt: z.string().datetime().nullable(),
  selectionRank: z.number().int().min(1).max(50),
  homeRank: z.number().int().min(1).max(6).nullable(),
  pinned: z.boolean(),
  scoreTotal: z.number(),
  sourceLabel: z.string().min(1),
  sourceUrl: z.string().nullable(),
  organization: z.string().min(1),
  imageUrl: z.string().nullable(),
  imageAlt: z.string().nullable(),
  imageAuthorized: z.boolean(),
  aiAssisted: z.boolean(),
  humanReviewed: z.boolean(),
});

export const publicNewsSelectionResponseSchema = z.object({
  version: z.number().int().min(0),
  ruleVersion: z.string().min(1),
  refreshIntervalMinutes: z.number().int().min(1),
  generatedAt: z.string().datetime(),
  totalSelected: z.number().int().min(0),
  items: z.array(publicNewsSelectionItemSchema),
  homeHighlights: z.array(publicNewsSelectionItemSchema),
  nextCursor: z.string().nullable(),
});

export const publicHomeNewsResponseSchema = z.object({
  version: z.number().int().min(0),
  generatedAt: z.string().datetime(),
  items: z.array(publicNewsSelectionItemSchema),
});

export const userRoleSchema = z.enum(USER_ROLE_VALUES);

export const currentUserProfileSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  roles: z.array(userRoleSchema),
  emailVerified: z.boolean(),
  emailMasked: z.string().min(1),
});

export const publicAuthConfigSchema = z.object({
  googleEnabled: z.boolean(),
  verificationResendCooldownSeconds: z.number().int().min(0),
});

export const exerciseGuideContextSchema = z.object({
  guideId: z.string().min(1),
  guideSlug: z.string().min(1),
  guideTitle: z.string().min(1),
  position: z.number().int().min(1),
  totalExercises: z.number().int().min(1),
});

export const publicExerciseSummarySchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  revisionId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
  difficulty: z.string().min(1),
  topicSlug: z.string().nullable(),
  guide: exerciseGuideContextSchema.nullable(),
  completed: z.boolean(),
  firstAttemptCorrect: z.boolean().nullable(),
});

export const listPublishedExercisesResponseSchema = z.object({
  items: z.array(publicExerciseSummarySchema),
});

export const exerciseOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

export const publicExerciseDetailSchema = publicExerciseSummarySchema.extend({
  promptMarkdown: z.string(),
  sourceExcerpt: z.string().nullable(),
  options: z.array(exerciseOptionSchema),
  nextExerciseSlug: z.string().nullable(),
  guideProgress: z.number().int().min(0).max(100),
  attemptCount: z.number().int().min(0),
});

export const exerciseStartResponseSchema = z.object({
  actorKind: z.enum(['VISITOR', 'ACCOUNT']),
  exerciseId: z.string().min(1),
  exerciseSlug: z.string().min(1),
  revisionId: z.string().min(1),
  startedAt: z.string().datetime({ offset: true }),
});

export const submitExerciseAttemptResponseSchema = z.object({
  attemptId: z.string().min(1),
  exerciseId: z.string().min(1),
  exerciseSlug: z.string().min(1),
  revisionId: z.string().min(1),
  correct: z.boolean(),
  firstAttempt: z.boolean(),
  attemptOrder: z.number().int().min(1),
  feedback: z.string(),
  explanation: z.string(),
  hint: z.string().nullable(),
  progress: z.number().int().min(0).max(100),
  completed: z.boolean(),
  nextAction: z.object({
    label: z.string().min(1),
    href: z.string().min(1),
    kind: z.enum(['next_exercise', 'back_to_guide', 'back_to_labs']),
  }),
});

export interface OrbyzePublicClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export type FetchCredentialsMode = 'omit' | 'same-origin' | 'include';

export interface RequestCallOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  credentials?: FetchCredentialsMode;
}

export interface HealthCheckResult<TData = HealthLiveResponse> {
  reachable: boolean;
  httpStatus: number | null;
  data: TData | null;
  error: string | null;
}

export type ApiCallResult<TData> =
  | {
      ok: true;
      httpStatus: number;
      requestId: string | null;
      data: TData;
      error: null;
      errorMessage: null;
    }
  | {
      ok: false;
      httpStatus: number | null;
      requestId: string | null;
      data: null;
      error: ApiErrorResponse | null;
      errorMessage: string;
    };

function normalizeRequestOptions(input?: AbortSignal | RequestCallOptions): RequestCallOptions {
  if (!input) {
    return {};
  }
  if (typeof AbortSignal !== 'undefined' && input instanceof AbortSignal) {
    return { signal: input };
  }
  return input as RequestCallOptions;
}

async function performJsonGet<TData>(
  url: string,
  schema: z.ZodType<TData>,
  fetchFn: typeof fetch,
  timeoutMs: number,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<HealthCheckResult<TData>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      return {
        reachable: false,
        httpStatus: null,
        data: null,
        error: 'Requisição cancelada antes do envio.',
      };
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        ...headers,
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      return {
        reachable: true,
        httpStatus: response.status,
        data: null,
        error: `Resposta HTTP sem corpo JSON (${response.status}).`,
      };
    }

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      return {
        reachable: true,
        httpStatus: response.status,
        data: null,
        error: `Contrato de saúde inválido na resposta (${response.status}).`,
      };
    }

    return {
      reachable: true,
      httpStatus: response.status,
      data: parsed.data,
      error: response.ok ? null : `Serviço reportou indisponibilidade (${response.status}).`,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? `Tempo limite excedido (${timeoutMs} ms).`
        : 'Serviço inacessível no endereço configurado.';

    return {
      reachable: false,
      httpStatus: null,
      data: null,
      error: message,
    };
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function performApiRequest<TData>(
  url: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  schema: z.ZodType<TData>,
  fetchFn: typeof fetch,
  timeoutMs: number,
  headers: Record<string, string>,
  options: {
    body?: unknown;
    signal?: AbortSignal;
    credentials?: FetchCredentialsMode;
  } = {},
): Promise<ApiCallResult<TData>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      return {
        ok: false,
        httpStatus: null,
        requestId: null,
        data: null,
        error: null,
        errorMessage: 'Requisição cancelada antes do envio.',
      };
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const requestHeaders: Record<string, string> = {
      accept: 'application/json',
      ...headers,
    };
    let serializedBody: string | undefined;
    if (options.body !== undefined) {
      requestHeaders['content-type'] = 'application/json';
      serializedBody = JSON.stringify(options.body);
    }

    const hasPrivateAuthHeader = Object.keys(requestHeaders).some((key) => {
      const lower = key.toLowerCase();
      return lower === 'cookie' || lower === 'authorization';
    });
    const isPrivateOrMutation =
      method !== 'GET' || options.credentials === 'include' || hasPrivateAuthHeader;

    const response = await fetchFn(url, {
      method,
      headers: requestHeaders,
      body: serializedBody,
      ...(isPrivateOrMutation ? { cache: 'no-store' as const } : {}),
      credentials: options.credentials,
      signal: controller.signal,
    });

    const headerRequestId = response.headers?.get?.('x-request-id') ?? null;
    const rawBody = await response.text();
    let parsedJson: unknown = null;
    let isJson = false;

    if (rawBody.trim().length > 0) {
      try {
        parsedJson = JSON.parse(rawBody);
        isJson = true;
      } catch {
        isJson = false;
      }
    }

    if (!response.ok) {
      if (isJson) {
        const parsedError = apiErrorResponseSchema.safeParse(parsedJson);
        if (parsedError.success) {
          return {
            ok: false,
            httpStatus: response.status,
            requestId: parsedError.data.requestId ?? headerRequestId,
            data: null,
            error: parsedError.data as unknown as ApiErrorResponse,
            errorMessage: parsedError.data.message,
          };
        }
      }

      return {
        ok: false,
        httpStatus: response.status,
        requestId: headerRequestId,
        data: null,
        error: null,
        errorMessage: `Resposta de erro HTTP ${response.status} sem corpo JSON estruturado.`,
      };
    }

    if (!isJson) {
      return {
        ok: false,
        httpStatus: response.status,
        requestId: headerRequestId,
        data: null,
        error: null,
        errorMessage: `Resposta HTTP ${response.status} sem corpo JSON válido.`,
      };
    }

    const parsedData = schema.safeParse(parsedJson);
    if (!parsedData.success) {
      return {
        ok: false,
        httpStatus: response.status,
        requestId: headerRequestId,
        data: null,
        error: null,
        errorMessage: `Resposta HTTP ${response.status} fora do contrato OpenAPI esperado.`,
      };
    }

    return {
      ok: true,
      httpStatus: response.status,
      requestId: headerRequestId,
      data: parsedData.data,
      error: null,
      errorMessage: null,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? options.signal?.aborted
          ? 'Requisição cancelada pelo chamador.'
          : `Tempo limite excedido (${timeoutMs} ms).`
        : 'Serviço inacessível no endereço configurado.';

    return {
      ok: false,
      httpStatus: null,
      requestId: null,
      data: null,
      error: null,
      errorMessage: message,
    };
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function createOrbyzePublicClient(options: OrbyzePublicClientOptions) {
  const normalizedBaseUrl = options.baseUrl.replace(/\/+$/, '');
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 2000;
  const defaultHeaders = options.headers ?? {};

  return {
    baseUrl: normalizedBaseUrl,

    getHealthLive(
      callOptions?: AbortSignal | RequestCallOptions,
    ): Promise<HealthCheckResult<HealthLiveResponse>> {
      const normalized = normalizeRequestOptions(callOptions);
      return performJsonGet(
        `${normalizedBaseUrl}/health/live`,
        healthLiveResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...normalized.headers },
        normalized.signal,
      );
    },

    getHealthReady(
      callOptions?: AbortSignal | RequestCallOptions,
    ): Promise<HealthCheckResult<HealthReadyResponse>> {
      const normalized = normalizeRequestOptions(callOptions);
      return performJsonGet(
        `${normalizedBaseUrl}/health/ready`,
        healthReadyResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...normalized.headers },
        normalized.signal,
      );
    },

    listPublishedArticles(
      query: ListPublishedArticlesQuery = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListPublishedArticlesResponse>> {
      const searchParams = new URLSearchParams();
      if (query.limit !== undefined) {
        searchParams.set('limit', String(query.limit));
      }
      if (query.topic !== undefined && query.topic !== '') {
        searchParams.set('topic', query.topic);
      }
      if (query.type !== undefined) {
        searchParams.set('type', query.type);
      }
      if (query.cursor !== undefined && query.cursor !== '') {
        searchParams.set('cursor', query.cursor);
      }
      const queryString = searchParams.toString();
      const url = queryString
        ? `${normalizedBaseUrl}/api/v1/articles?${queryString}`
        : `${normalizedBaseUrl}/api/v1/articles`;

      return performApiRequest<ListPublishedArticlesResponse>(
        url,
        'GET',
        listPublishedArticlesResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublicNewsSelection(
      query: GetPublicNewsSelectionQuery = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublicNewsSelectionResponse>> {
      const searchParams = new URLSearchParams();
      if (query.limit !== undefined) {
        searchParams.set('limit', String(query.limit));
      }
      if (query.topic !== undefined && query.topic !== '') {
        searchParams.set('topic', query.topic);
      }
      if (query.cursor !== undefined && query.cursor !== '') {
        searchParams.set('cursor', query.cursor);
      }
      const queryString = searchParams.toString();
      const url = queryString
        ? `${normalizedBaseUrl}/api/v1/news/selection?${queryString}`
        : `${normalizedBaseUrl}/api/v1/news/selection`;

      return performApiRequest<PublicNewsSelectionResponse>(
        url,
        'GET',
        publicNewsSelectionResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublicHomeNews(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublicHomeNewsResponse>> {
      return performApiRequest<PublicHomeNewsResponse>(
        `${normalizedBaseUrl}/api/v1/news/home`,
        'GET',
        publicHomeNewsResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublishedArticleBySlug(
      slug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublishedArticleDetail>> {
      return performApiRequest<PublishedArticleDetail>(
        `${normalizedBaseUrl}/api/v1/articles/${encodeURIComponent(slug)}`,
        'GET',
        publishedArticleDetailSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublicAuthConfig(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublicAuthConfig>> {
      return performApiRequest<PublicAuthConfig>(
        `${normalizedBaseUrl}/api/v1/auth/config`,
        'GET',
        publicAuthConfigSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getCurrentProfile(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<CurrentUserProfile>> {
      return performApiRequest<CurrentUserProfile>(
        `${normalizedBaseUrl}/api/v1/me`,
        'GET',
        currentUserProfileSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    updateCurrentDisplayName(
      payload: UpdateDisplayNameRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<CurrentUserProfile>> {
      return performApiRequest<CurrentUserProfile>(
        `${normalizedBaseUrl}/api/v1/me`,
        'PATCH',
        currentUserProfileSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        {
          body: payload,
          signal: callOptions?.signal,
          credentials: callOptions?.credentials,
        },
      );
    },

    listAdminContents(
      query: {
        kind?: string;
        authorId?: string;
        status?: string;
        workingState?: string;
        topic?: string;
        dateFrom?: string;
        dateTo?: string;
        q?: string;
      } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListAdminContentsResponse>> {
      const searchParams = new URLSearchParams();
      for (const [key, val] of Object.entries(query)) {
        if (val !== undefined && val !== '') {
          searchParams.set(key, val);
        }
      }
      const qs = searchParams.toString();
      const url = qs
        ? `${normalizedBaseUrl}/api/v1/admin/contents?${qs}`
        : `${normalizedBaseUrl}/api/v1/admin/contents`;

      return performApiRequest<ListAdminContentsResponse>(
        url,
        'GET',
        z.object({ items: z.array(z.any()) }) as unknown as z.ZodType<ListAdminContentsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getAdminContentDetail(
      id: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<AdminContentDetail>> {
      return performApiRequest<AdminContentDetail>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<AdminContentDetail>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getAdminContentPreview(
      id: string,
      revisionId?: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<AdminContentPreview>> {
      const qs = revisionId ? `?revisionId=${encodeURIComponent(revisionId)}` : '';
      return performApiRequest<AdminContentPreview>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}/preview${qs}`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<AdminContentPreview>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    createAdminContent(
      payload: Record<string, unknown>,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<AdminContentDetail>> {
      return performApiRequest<AdminContentDetail>(
        `${normalizedBaseUrl}/api/v1/admin/contents`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<AdminContentDetail>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    saveAdminContentRevision(
      id: string,
      payload: { baseVersion: number; changes: Record<string, unknown>; comment?: string },
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<AdminContentDetail>> {
      return performApiRequest<AdminContentDetail>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}`,
        'PATCH',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<AdminContentDetail>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    submitAdminContentRevision(
      id: string,
      payload: { revisionId: string; comment?: string },
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<AdminContentDetail>> {
      return performApiRequest<AdminContentDetail>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}/submit`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<AdminContentDetail>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    returnAdminContentToDraft(
      id: string,
      payload: { revisionId: string; comment?: string },
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<AdminContentDetail>> {
      return performApiRequest<AdminContentDetail>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}/return-draft`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<AdminContentDetail>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    publishAdminContentRevision(
      id: string,
      payload: { revisionId: string; version: number; comment?: string },
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublishContentResponse>> {
      return performApiRequest<PublishContentResponse>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}/publish`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<PublishContentResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    archiveAdminContent(
      id: string,
      payload: { reason: string; version?: number },
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublishContentResponse>> {
      return performApiRequest<PublishContentResponse>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}/archive`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<PublishContentResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    restoreAdminContentToDraft(
      id: string,
      payload: { comment?: string } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<AdminContentDetail>> {
      return performApiRequest<AdminContentDetail>(
        `${normalizedBaseUrl}/api/v1/admin/contents/${encodeURIComponent(id)}/restore-draft`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<AdminContentDetail>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getEditorialPendencies(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<EditorialPendenciesResponse>> {
      return performApiRequest<EditorialPendenciesResponse>(
        `${normalizedBaseUrl}/api/v1/admin/editorial/pendencies`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<EditorialPendenciesResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getEditorialReferences(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<EditorialReferencesResponse>> {
      return performApiRequest<EditorialReferencesResponse>(
        `${normalizedBaseUrl}/api/v1/admin/editorial/references`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<EditorialReferencesResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    processEditorialEvents(
      payload: { eventId?: string; includeFailed?: boolean; limit?: number } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ProcessEditorialEventsResponse>> {
      return performApiRequest<ProcessEditorialEventsResponse>(
        `${normalizedBaseUrl}/api/v1/admin/editorial/events/process`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ProcessEditorialEventsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getConceptGraph(
      query: ConceptGraphQuery = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ConceptGraphResponse>> {
      const searchParams = new URLSearchParams();
      searchParams.set('view', query.view ?? 'graph');
      if (query.focus) {
        searchParams.set('focus', query.focus);
      }
      if (query.depth !== undefined) {
        searchParams.set('depth', String(query.depth));
      }
      if (query.q) {
        searchParams.set('q', query.q);
      }
      return performApiRequest<ConceptGraphResponse>(
        `${normalizedBaseUrl}/api/v1/concepts?${searchParams.toString()}`,
        'GET',
        conceptGraphResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getConceptBySlug(
      slug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ConceptDetailResponse>> {
      return performApiRequest<ConceptDetailResponse>(
        `${normalizedBaseUrl}/api/v1/concepts/${encodeURIComponent(slug)}`,
        'GET',
        conceptDetailResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    listPublishedExercises(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListPublishedExercisesResponse>> {
      return performApiRequest<ListPublishedExercisesResponse>(
        `${normalizedBaseUrl}/api/v1/exercises`,
        'GET',
        listPublishedExercisesResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublishedExercise(
      idOrSlug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublicExerciseDetail>> {
      return performApiRequest<PublicExerciseDetail>(
        `${normalizedBaseUrl}/api/v1/exercises/${encodeURIComponent(idOrSlug)}`,
        'GET',
        publicExerciseDetailSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    startExercise(
      idOrSlug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ExerciseStartResponse>> {
      return performApiRequest<ExerciseStartResponse>(
        `${normalizedBaseUrl}/api/v1/exercises/${encodeURIComponent(idOrSlug)}/start`,
        'POST',
        exerciseStartResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: {}, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    submitExerciseAttempt(
      idOrSlug: string,
      payload: SubmitExerciseAttemptRequest,
      idempotencyKey: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<SubmitExerciseAttemptResponse>> {
      return performApiRequest<SubmitExerciseAttemptResponse>(
        `${normalizedBaseUrl}/api/v1/exercises/${encodeURIComponent(idOrSlug)}/attempts`,
        'POST',
        submitExerciseAttemptResponseSchema,
        fetchFn,
        timeoutMs,
        {
          ...defaultHeaders,
          ...callOptions?.headers,
          'Idempotency-Key': idempotencyKey,
        },
        {
          body: payload,
          signal: callOptions?.signal,
          credentials: callOptions?.credentials,
        },
      );
    },

    listPublishedGuides(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListPublishedGuidesResponse>> {
      return performApiRequest<ListPublishedGuidesResponse>(
        `${normalizedBaseUrl}/api/v1/guides`,
        'GET',
        listPublishedGuidesResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublishedGuideBySlug(
      slug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<GuideDetailResponse>> {
      return performApiRequest<GuideDetailResponse>(
        `${normalizedBaseUrl}/api/v1/guides/${encodeURIComponent(slug)}`,
        'GET',
        guideDetailResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getMyLearningProgress(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<MeLearningProgressResponse>> {
      return performApiRequest<MeLearningProgressResponse>(
        `${normalizedBaseUrl}/api/v1/me/progress`,
        'GET',
        meLearningProgressResponseSchema as unknown as z.ZodType<MeLearningProgressResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getMeuEspacoDashboard(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<MeuEspacoDashboardResponse>> {
      return performApiRequest<MeuEspacoDashboardResponse>(
        `${normalizedBaseUrl}/api/v1/me/space`,
        'GET',
        meuEspacoDashboardResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getVisitorImportPreview(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ImportPreviewResponse>> {
      return performApiRequest<ImportPreviewResponse>(
        `${normalizedBaseUrl}/api/v1/me/import-preview`,
        'GET',
        importPreviewResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    executeVisitorImport(
      payload: ExecuteImportRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ExecuteImportResponse>> {
      return performApiRequest<ExecuteImportResponse>(
        `${normalizedBaseUrl}/api/v1/me/imports`,
        'POST',
        executeImportResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    async setGuideFavorite(
      slug: string,
      favorite: boolean,
      callOptions?: RequestCallOptions,
    ): Promise<{ ok: true; status: number } | { ok: false; status: number; message: string }> {
      const response = await fetchFn(
        `${normalizedBaseUrl}/api/v1/me/favorites/guides/${encodeURIComponent(slug)}`,
        {
          method: favorite ? 'PUT' : 'DELETE',
          headers: { ...defaultHeaders, ...callOptions?.headers },
          signal: callOptions?.signal,
          credentials: callOptions?.credentials ?? 'include',
        },
      );
      if (response.ok) {
        return { ok: true, status: response.status };
      }
      return {
        ok: false,
        status: response.status,
        message: 'Não foi possível atualizar favorito.',
      };
    },

    listPublishedTools(
      query: {
        task?: string;
        inputLanguage?: string;
        interfaceLanguage?: string;
        free?: boolean;
        hasApi?: boolean;
        q?: string;
      } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListPublishedToolsResponse>> {
      const searchParams = new URLSearchParams();
      if (query.task) searchParams.set('task', query.task);
      if (query.inputLanguage) searchParams.set('inputLanguage', query.inputLanguage);
      if (query.interfaceLanguage) searchParams.set('interfaceLanguage', query.interfaceLanguage);
      if (query.free !== undefined) searchParams.set('free', String(query.free));
      if (query.hasApi !== undefined) searchParams.set('hasApi', String(query.hasApi));
      if (query.q) searchParams.set('q', query.q);
      const qs = searchParams.toString();
      const url = qs
        ? `${normalizedBaseUrl}/api/v1/tools?${qs}`
        : `${normalizedBaseUrl}/api/v1/tools`;

      return performApiRequest<ListPublishedToolsResponse>(
        url,
        'GET',
        z.object({ items: z.array(z.any()) }) as unknown as z.ZodType<ListPublishedToolsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublishedToolBySlug(
      slug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ToolDetail>> {
      return performApiRequest<ToolDetail>(
        `${normalizedBaseUrl}/api/v1/tools/${encodeURIComponent(slug)}`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ToolDetail>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    comparePublishedTools(
      slugs: string | readonly string[],
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<CompareToolsResponse>> {
      const joined = Array.isArray(slugs) ? slugs.join(',') : slugs;
      const qs = new URLSearchParams({ slugs: String(joined) }).toString();
      return performApiRequest<CompareToolsResponse>(
        `${normalizedBaseUrl}/api/v1/tools/compare?${qs}`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<CompareToolsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    estimateToolApiCost(
      payload: EstimateToolCostRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<EstimateToolCostResponse>> {
      return performApiRequest<EstimateToolCostResponse>(
        `${normalizedBaseUrl}/api/v1/tools/estimate`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<EstimateToolCostResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    searchPublishedContent(
      query: UnifiedSearchQuery = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<UnifiedSearchResponse>> {
      const searchParams = new URLSearchParams();
      if (query.q !== undefined && query.q !== '') searchParams.set('q', query.q);
      if (query.type) searchParams.set('type', query.type);
      if (query.limit !== undefined) searchParams.set('limit', String(query.limit));
      if (query.cursor) searchParams.set('cursor', query.cursor);
      const qs = searchParams.toString();
      const url = qs
        ? `${normalizedBaseUrl}/api/v1/search?${qs}`
        : `${normalizedBaseUrl}/api/v1/search`;

      return performApiRequest<UnifiedSearchResponse>(
        url,
        'GET',
        unifiedSearchResponseSchema as unknown as z.ZodType<UnifiedSearchResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    listHubDiscussions(
      query: { limit?: number; cursor?: string } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<HubDiscussionsResponse>> {
      const searchParams = new URLSearchParams();
      if (query.limit !== undefined) searchParams.set('limit', String(query.limit));
      if (query.cursor) searchParams.set('cursor', query.cursor);
      const qs = searchParams.toString();
      const url = qs
        ? `${normalizedBaseUrl}/api/v1/hub/discussions?${qs}`
        : `${normalizedBaseUrl}/api/v1/hub/discussions`;
      return performApiRequest<HubDiscussionsResponse>(
        url,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<HubDiscussionsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    listArticleComments(
      articleIdOrSlug: string,
      query: { limit?: number; cursor?: string } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ArticleCommentsResponse>> {
      const searchParams = new URLSearchParams();
      if (query.limit !== undefined) searchParams.set('limit', String(query.limit));
      if (query.cursor) searchParams.set('cursor', query.cursor);
      const qs = searchParams.toString();
      const basePath = `${normalizedBaseUrl}/api/v1/articles/${encodeURIComponent(articleIdOrSlug)}/comments`;
      return performApiRequest<ArticleCommentsResponse>(
        qs ? `${basePath}?${qs}` : basePath,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ArticleCommentsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getCommentById(
      commentId: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<CommentThreadResponse>> {
      return performApiRequest<CommentThreadResponse>(
        `${normalizedBaseUrl}/api/v1/comments/${encodeURIComponent(commentId)}`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<CommentThreadResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    listCommentReplies(
      commentId: string,
      query: { limit?: number; cursor?: string } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<CommentRepliesResponse>> {
      const searchParams = new URLSearchParams();
      if (query.limit !== undefined) searchParams.set('limit', String(query.limit));
      if (query.cursor) searchParams.set('cursor', query.cursor);
      const qs = searchParams.toString();
      const basePath = `${normalizedBaseUrl}/api/v1/comments/${encodeURIComponent(commentId)}/replies`;
      return performApiRequest<CommentRepliesResponse>(
        qs ? `${basePath}?${qs}` : basePath,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<CommentRepliesResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    createArticleComment(
      articleIdOrSlug: string,
      payload: CreateCommentRequest,
      options: { idempotencyKey?: string; callOptions?: RequestCallOptions } = {},
    ): Promise<ApiCallResult<PublicComment>> {
      return performApiRequest<PublicComment>(
        `${normalizedBaseUrl}/api/v1/articles/${encodeURIComponent(articleIdOrSlug)}/comments`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<PublicComment>,
        fetchFn,
        timeoutMs,
        {
          ...defaultHeaders,
          ...options.callOptions?.headers,
          ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
        },
        {
          body: payload,
          signal: options.callOptions?.signal,
          credentials: options.callOptions?.credentials,
        },
      );
    },

    editOwnComment(
      commentId: string,
      payload: EditCommentRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublicComment>> {
      return performApiRequest<PublicComment>(
        `${normalizedBaseUrl}/api/v1/comments/${encodeURIComponent(commentId)}`,
        'PATCH',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<PublicComment>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    reportComment(
      commentId: string,
      payload: ReportCommentRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ReportCreatedResponse>> {
      return performApiRequest<ReportCreatedResponse>(
        `${normalizedBaseUrl}/api/v1/comments/${encodeURIComponent(commentId)}/reports`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ReportCreatedResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    listModerationReports(
      query: { status?: 'OPEN' | 'ALL'; limit?: number } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListModerationReportsResponse>> {
      const searchParams = new URLSearchParams();
      if (query.status) searchParams.set('status', query.status);
      if (query.limit !== undefined) searchParams.set('limit', String(query.limit));
      const qs = searchParams.toString();
      const url = qs
        ? `${normalizedBaseUrl}/api/v1/admin/reports?${qs}`
        : `${normalizedBaseUrl}/api/v1/admin/reports`;
      return performApiRequest<ListModerationReportsResponse>(
        url,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ListModerationReportsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    resolveModerationReport(
      reportId: string,
      payload: ResolveModerationRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ResolveReportResponse>> {
      return performApiRequest<ResolveReportResponse>(
        `${normalizedBaseUrl}/api/v1/admin/reports/${encodeURIComponent(reportId)}/resolve`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ResolveReportResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    moderateCommentDirectly(
      commentId: string,
      payload: ResolveModerationRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ModerateCommentResponse>> {
      return performApiRequest<ModerateCommentResponse>(
        `${normalizedBaseUrl}/api/v1/admin/comments/${encodeURIComponent(commentId)}/moderate`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ModerateCommentResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    listModerationActions(
      query: { commentId?: string; limit?: number } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListModerationActionsResponse>> {
      const searchParams = new URLSearchParams();
      if (query.commentId) searchParams.set('commentId', query.commentId);
      if (query.limit !== undefined) searchParams.set('limit', String(query.limit));
      const qs = searchParams.toString();
      const url = qs
        ? `${normalizedBaseUrl}/api/v1/admin/moderation-actions?${qs}`
        : `${normalizedBaseUrl}/api/v1/admin/moderation-actions`;
      return performApiRequest<ListModerationActionsResponse>(
        url,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ListModerationActionsResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    requestTutorHint(
      payload: RequestTutorHint,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<TutorHintResponse>> {
      return performApiRequest<TutorHintResponse>(
        `${normalizedBaseUrl}/api/v1/tutor/hints`,
        'POST',
        tutorHintResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getTutorTelemetry(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<TutorTelemetryResponse>> {
      return performApiRequest<TutorTelemetryResponse>(
        `${normalizedBaseUrl}/api/v1/tutor/telemetry`,
        'GET',
        tutorTelemetryResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    listAdminRadarPitches(
      query: {
        status?: string;
        sourceId?: string;
        aiUsed?: boolean;
        q?: string;
        limit?: number;
      } = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListRadarPitchesResponse>> {
      const searchParams = new URLSearchParams();
      if (query.status) searchParams.set('status', query.status);
      if (query.sourceId) searchParams.set('sourceId', query.sourceId);
      if (query.aiUsed !== undefined) searchParams.set('aiUsed', String(query.aiUsed));
      if (query.q) searchParams.set('q', query.q);
      if (query.limit !== undefined) searchParams.set('limit', String(query.limit));
      const qs = searchParams.toString();
      const url = qs
        ? `${normalizedBaseUrl}/api/v1/admin/radar/pitches?${qs}`
        : `${normalizedBaseUrl}/api/v1/admin/radar/pitches`;
      return performApiRequest<ListRadarPitchesResponse>(
        url,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<ListRadarPitchesResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getAdminRadarPitchDetail(
      id: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}`,
        'GET',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    saveAdminRadarPitchDraft(
      id: string,
      payload: SaveRadarPitchDraftRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}`,
        'PATCH',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    requestAdminRadarPitchReporting(
      id: string,
      payload: RadarPitchReasonRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}/request-reporting`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    rejectAdminRadarPitch(
      id: string,
      payload: RadarPitchReasonRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}/reject`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    approveAdminRadarPitch(
      id: string,
      payload: SaveRadarPitchDraftRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}/approve`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    publishAdminRadarPitch(
      id: string,
      payload: PublishRadarPitchRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}/publish`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    correctAdminRadarPitch(
      id: string,
      payload: CorrectRadarPitchRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}/correct`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    withdrawAdminRadarPitch(
      id: string,
      payload: RadarPitchReasonRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<RadarPitchDetailResponse>> {
      return performApiRequest<RadarPitchDetailResponse>(
        `${normalizedBaseUrl}/api/v1/admin/radar/pitches/${encodeURIComponent(id)}/withdraw`,
        'POST',
        z.record(z.string(), z.unknown()) as unknown as z.ZodType<RadarPitchDetailResponse>,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { body: payload, signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },
  };
}
