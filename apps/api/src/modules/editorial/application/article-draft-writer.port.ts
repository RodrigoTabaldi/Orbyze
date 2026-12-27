export const ARTICLE_DRAFT_WRITER_TOKEN = Symbol('ARTICLE_DRAFT_WRITER_TOKEN');

export interface CreateArticleDraftRecordInput {
  readonly title: string;
  readonly slug: string;
  readonly summary: string | null;
  readonly topicSlug: string | null;
  readonly authorId: string;
  readonly authorName: string;
}

export interface CreatedArticleDraft {
  readonly id: string;
  readonly revisionId: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
  readonly topic: string | null;
  readonly status: 'DRAFT';
  readonly createdAt: string;
}

export interface ArticleDraftWriter {
  createDraft(input: CreateArticleDraftRecordInput): Promise<CreatedArticleDraft>;
}
