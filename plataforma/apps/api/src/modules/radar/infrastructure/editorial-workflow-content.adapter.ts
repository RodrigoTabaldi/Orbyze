import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { EditorialWorkflowUseCases } from '../../editorial/application/editorial-workflow.use-cases.js';
import type {
  RadarEditorialContentActor,
  RadarEditorialContentPort,
  RadarLinkedContentState,
} from '../application/radar-editorial-review.port.js';
import type { RadarPitchEvidence } from '../domain/radar-editorial-review.entity.js';

@Injectable()
export class EditorialWorkflowContentAdapter implements RadarEditorialContentPort {
  constructor(
    @Inject(EditorialWorkflowUseCases)
    private readonly editorialWorkflow: EditorialWorkflowUseCases,
  ) {}

  async getContentState(contentId: string): Promise<RadarLinkedContentState | null> {
    try {
      const detail = await this.editorialWorkflow.getContentDetail(contentId);
      return {
        contentId: detail.id,
        slug: detail.slug,
        status: detail.publicStatus,
        currentVersion: detail.currentVersion,
        draftRevisionId: detail.workingRevision.id,
        publishedRevisionId: detail.publicRevision?.id ?? null,
        workingState: detail.workingRevision.editorialState,
      };
    } catch {
      return null;
    }
  }

  async upsertArticleDraft(input: {
    readonly existingContentId: string | null;
    readonly slug: string;
    readonly title: string;
    readonly summary: string | null;
    readonly topicSlug: string | null;
    readonly bodyMarkdown: string;
    readonly sources: readonly RadarPitchEvidence[];
    readonly imageUrl?: string | null;
    readonly imageAlt?: string | null;
    readonly imageAuthorized?: boolean;
    readonly actor: RadarEditorialContentActor;
    readonly comment: string | null;
  }): Promise<RadarLinkedContentState> {
    const payload = {
      kind: 'ARTICLE',
      slug: input.slug,
      title: input.title,
      summary: input.summary,
      topic: input.topicSlug,
      bodyMarkdown: input.bodyMarkdown,
      comment: input.comment,
      article: {
        articleType: 'news',
        authorName: input.actor.displayName || 'Redação Orbyze',
        sourceDate: input.sources[0]?.accessedAt ?? new Date().toISOString(),
        imageUrl: input.imageUrl ?? null,
        imageAlt: input.imageAlt ?? input.title,
        imageAuthorized: Boolean(input.imageUrl && input.imageAuthorized),
        sources: input.sources.map((s) => ({
          label: s.label,
          url: s.url,
          accessedAt: s.accessedAt,
        })),
      },
    };

    if (!input.existingContentId) {
      let created;
      try {
        created = await this.editorialWorkflow.createContent(payload, {
          id: input.actor.id,
          displayName: input.actor.displayName,
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message.toLowerCase() : '';
        if (payload.topic && msg.includes('tema')) {
          created = await this.editorialWorkflow.createContent(
            { ...payload, topic: null },
            { id: input.actor.id, displayName: input.actor.displayName },
          );
        } else if (msg.includes('slug')) {
          const uniqueSlug = `${payload.slug.slice(0, 88)}-${crypto.randomBytes(3).toString('hex')}`;
          created = await this.editorialWorkflow.createContent(
            { ...payload, topic: null, slug: uniqueSlug },
            { id: input.actor.id, displayName: input.actor.displayName },
          );
        } else {
          throw error;
        }
      }
      return {
        contentId: created.id,
        slug: created.slug,
        status: created.publicStatus,
        currentVersion: created.currentVersion,
        draftRevisionId: created.workingRevision.id,
        publishedRevisionId: created.publicRevision?.id ?? null,
        workingState: created.workingRevision.editorialState,
      };
    }

    const current = await this.editorialWorkflow.getContentDetail(input.existingContentId);
    if (current.workingRevision.editorialState === 'IN_REVIEW') {
      await this.editorialWorkflow.returnRevisionToDraft(
        current.id,
        {
          revisionId: current.workingRevision.id,
          comment: 'Retornado para rascunho durante edição no Radar.',
        },
        { id: input.actor.id, displayName: input.actor.displayName },
      );
    }

    const saved = await this.editorialWorkflow.saveNewRevision(
      current.id,
      {
        ...payload,
        baseVersion: current.currentVersion,
      },
      { id: input.actor.id, displayName: input.actor.displayName },
    );

    return {
      contentId: saved.id,
      slug: saved.slug,
      status: saved.publicStatus,
      currentVersion: saved.currentVersion,
      draftRevisionId: saved.workingRevision.id,
      publishedRevisionId: saved.publicRevision?.id ?? null,
      workingState: saved.workingRevision.editorialState,
    };
  }

  async publishArticle(input: {
    readonly existingContentId: string | null;
    readonly slug: string;
    readonly title: string;
    readonly summary: string | null;
    readonly topicSlug: string | null;
    readonly bodyMarkdown: string;
    readonly sources: readonly RadarPitchEvidence[];
    readonly imageUrl?: string | null;
    readonly imageAlt?: string | null;
    readonly imageAuthorized?: boolean;
    readonly actor: RadarEditorialContentActor;
    readonly comment: string | null;
  }): Promise<{ contentId: string; slug: string; version: number; eventId: string }> {
    const actor = { id: input.actor.id, displayName: input.actor.displayName };
    const draftState = await this.upsertArticleDraft(input);
    const detail = await this.editorialWorkflow.getContentDetail(draftState.contentId);

    if (detail.workingRevision.editorialState === 'DRAFT') {
      await this.editorialWorkflow.submitRevision(
        detail.id,
        { revisionId: detail.workingRevision.id, comment: input.comment },
        actor,
      );
    }

    const published = await this.editorialWorkflow.publishRevision(
      detail.id,
      {
        revisionId: detail.workingRevision.id,
        version: detail.workingRevision.number,
        comment: input.comment,
      },
      actor,
    );

    await this.editorialWorkflow
      .processPendingEvents({ eventId: published.eventId, limit: 1 })
      .catch(() => {});

    return {
      contentId: published.detail.id,
      slug: published.detail.slug,
      version: published.detail.currentVersion,
      eventId: published.eventId,
    };
  }

  async archiveArticle(input: {
    readonly contentId: string;
    readonly reason: string;
    readonly actor: RadarEditorialContentActor;
  }): Promise<{ contentId: string; slug: string; eventId: string }> {
    const archived = await this.editorialWorkflow.archiveContent(
      input.contentId,
      { reason: input.reason },
      { id: input.actor.id, displayName: input.actor.displayName },
    );

    await this.editorialWorkflow
      .processPendingEvents({ eventId: archived.eventId, limit: 1 })
      .catch(() => {});

    return {
      contentId: archived.detail.id,
      slug: archived.detail.slug,
      eventId: archived.eventId,
    };
  }
}
