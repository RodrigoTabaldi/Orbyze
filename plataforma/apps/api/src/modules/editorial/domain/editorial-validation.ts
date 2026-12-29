import type { EditorialContentKind } from './editorial-state-machine.js';
import {
  countWordsInPlainText,
  extractPlainTextFromDocument,
  sanitizeEditorialUrl,
  type TiptapDocument,
} from './tiptap-document.js';

export interface EditorialFieldIssue {
  readonly field: string;
  readonly message: string;
}

export interface ArticleSourceInput {
  readonly label: string;
  readonly url: string;
  readonly accessedAt?: string | null;
}

export interface GuideLessonInput {
  readonly id?: string;
  readonly position: number;
  readonly kind: 'CONCEPT_LINK' | 'WORKED_EXAMPLE' | 'EXPLANATION' | 'CHECKLIST';
  readonly title: string;
  readonly bodyMarkdown: string;
  readonly document?: TiptapDocument | null;
  readonly destinationContentId?: string | null;
}

export interface GuideExerciseInput {
  readonly position: number;
  readonly exerciseContentId: string;
}

export interface ExerciseOptionInput {
  readonly id: string;
  readonly label: string;
}

export interface ConceptEdgeInput {
  readonly toConceptId: string;
  readonly kind: 'PREREQUISITE' | 'RELATED' | 'PART_OF' | 'APPLIED_IN';
  readonly label?: string | null;
}

export interface EditorialRevisionPayload {
  readonly title: string;
  readonly slug: string;
  readonly topicSlug: string | null;
  readonly summary: string | null;
  readonly document: TiptapDocument;
  readonly article?: {
    readonly sources: readonly ArticleSourceInput[];
    readonly authorName: string;
    readonly sourceDate: string | null;
    readonly relatedConceptId: string | null;
    readonly relatedGuideId: string | null;
    readonly articleType?: 'news' | 'analysis' | 'editorial_guide' | null;
    readonly imageUrl?: string | null;
    readonly imageAlt?: string | null;
    readonly imageAuthorized?: boolean;
  };
  readonly concept?: {
    readonly definitionBeginner: string;
    readonly definitionPro: string;
    readonly definitionDev: string;
    readonly exampleMarkdown: string;
    readonly nextGuideId: string | null;
    readonly edges: readonly ConceptEdgeInput[];
  };
  readonly guide?: {
    readonly objective: string;
    readonly level: string;
    readonly deliverable: string;
    readonly estimatedMinutes: number;
    readonly lessons: readonly GuideLessonInput[];
    readonly exercises: readonly GuideExerciseInput[];
  };
  readonly exercise?: {
    readonly promptMarkdown: string;
    readonly sourceExcerpt: string | null;
    readonly options: readonly ExerciseOptionInput[];
    readonly correctOptionId: string;
    readonly hintText: string | null;
    readonly explanationMarkdown: string;
    readonly difficulty: string;
  };
  readonly tool?: {
    readonly vendor: string;
    readonly websiteUrl: string;
    readonly pricingModel: string;
    readonly supportsPortuguese: boolean;
    readonly availableInBrazil: boolean;
    readonly openSource: boolean;
    readonly localExecution: boolean;
    readonly hasApi: boolean;
    readonly tasks: readonly string[];
    readonly limitsSummary: string;
    readonly lastVerifiedAt: string | null;
  };
}

export interface EditorialFieldDiffItem {
  readonly field: string;
  readonly label: string;
  readonly before: string;
  readonly after: string;
  readonly changed: boolean;
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isValidIsoDateString(value: string | null | undefined): boolean {
  if (!value || value.trim().length === 0) {
    return false;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp);
}

/**
 * Valida se o editor tentou remover o único destino de uma aula sem indicar um substituto.
 * Regra explícita do Prompt 07: "bloqueie a remoção do único destino de uma aula sem substituição."
 */
export function validateLessonDestinationRetention(
  previousLessons: readonly GuideLessonInput[],
  nextLessons: readonly GuideLessonInput[],
): EditorialFieldIssue[] {
  const issues: EditorialFieldIssue[] = [];
  const previousWithDestination = previousLessons.filter((lesson) =>
    Boolean(lesson.destinationContentId && lesson.destinationContentId.trim().length > 0),
  );

  if (previousWithDestination.length === 0) {
    return issues;
  }

  for (const prev of previousWithDestination) {
    const matchedNext =
      (prev.id ? nextLessons.find((item) => item.id === prev.id) : undefined) ??
      nextLessons.find((item) => item.position === prev.position);

    // Se a aula tinha um destino e o destino foi esvaziado sem substituto
    if (
      matchedNext &&
      (!matchedNext.destinationContentId || matchedNext.destinationContentId.trim() === '')
    ) {
      issues.push({
        field: `guide.lessons[${matchedNext.position}].destinationContentId`,
        message: `A aula "${matchedNext.title || prev.title}" tinha um destino vinculado. Não é permitido remover o único destino de uma aula sem indicar um substituto.`,
      });
    }
  }

  // Se o guia tinha exatamente 1 destino total entre todas as aulas e o novo estado ficou sem nenhum destino
  if (previousWithDestination.length === 1) {
    const nextWithDestination = nextLessons.filter((lesson) =>
      Boolean(lesson.destinationContentId && lesson.destinationContentId.trim().length > 0),
    );
    if (nextWithDestination.length === 0 && issues.length === 0) {
      issues.push({
        field: 'guide.lessons',
        message:
          'Não é permitido remover o único destino configurado nas aulas deste guia sem indicar um substituto.',
      });
    }
  }

  return issues;
}

/**
 * Valida todos os campos obrigatórios por tipo antes de enviar para revisão (submit) ou publicar (publish).
 * Rascunhos podem ser salvos incompletos; a submissão aponta exatamente cada campo faltante.
 */
export function validateForEditorialSubmission(
  kind: EditorialContentKind,
  payload: EditorialRevisionPayload,
): EditorialFieldIssue[] {
  const issues: EditorialFieldIssue[] = [];

  const title = payload.title.trim();
  if (title.length < 3 || title.length > 160) {
    issues.push({
      field: 'title',
      message: 'Informe um título entre 3 e 160 caracteres.',
    });
  }

  const slug = payload.slug.trim().toLowerCase();
  if (slug.length < 2 || slug.length > 96 || !SLUG_PATTERN.test(slug)) {
    issues.push({
      field: 'slug',
      message: 'Informe um slug válido (letras minúsculas, números e hífens).',
    });
  }

  if (!payload.topicSlug || !SLUG_PATTERN.test(payload.topicSlug)) {
    issues.push({
      field: 'topic',
      message: 'Selecione um tema cadastrado antes de enviar para revisão.',
    });
  }

  const bodyWords = countWordsInPlainText(extractPlainTextFromDocument(payload.document));

  switch (kind) {
    case 'ARTICLE': {
      const summary = payload.summary?.trim() ?? '';
      if (summary.length < 10) {
        issues.push({
          field: 'summary',
          message: 'Artigos exigem um resumo autoral com pelo menos 10 caracteres.',
        });
      }

      if (bodyWords < 5) {
        issues.push({
          field: 'document',
          message: 'Escreva o corpo estruturado do artigo (mínimo de 5 palavras visíveis).',
        });
      }

      const article = payload.article;
      const sources = article?.sources ?? [];
      if (sources.length === 0) {
        issues.push({
          field: 'article.sources',
          message: 'Artigos precisam de ao menos uma fonte verificável com rótulo e URL válida.',
        });
      } else {
        sources.forEach((source, index) => {
          if (!source.label || source.label.trim().length < 2) {
            issues.push({
              field: `article.sources[${index}].label`,
              message: 'Informe um rótulo descritivo para a fonte.',
            });
          }
          if (!sanitizeEditorialUrl(source.url, { allowRelative: false })) {
            issues.push({
              field: `article.sources[${index}].url`,
              message: 'Informe uma URL externa válida iniciada por https:// ou http://.',
            });
          }
        });
      }

      if (!isValidIsoDateString(article?.sourceDate)) {
        issues.push({
          field: 'article.sourceDate',
          message: 'Artigos precisam informar a data do fato ou da referência principal.',
        });
      }

      if (!article?.authorName || article.authorName.trim().length < 2) {
        issues.push({
          field: 'article.authorName',
          message: 'Informe a autoria visível do artigo.',
        });
      }
      break;
    }

    case 'CONCEPT': {
      const summary = payload.summary?.trim() ?? '';
      if (summary.length < 10) {
        issues.push({
          field: 'summary',
          message: 'Conceitos exigem um resumo curto com pelo menos 10 caracteres.',
        });
      }
      const concept = payload.concept;
      if (!concept?.definitionBeginner || concept.definitionBeginner.trim().length < 10) {
        issues.push({
          field: 'concept.definitionBeginner',
          message: 'Informe a explicação para iniciantes.',
        });
      }
      if (!concept?.definitionPro || concept.definitionPro.trim().length < 10) {
        issues.push({
          field: 'concept.definitionPro',
          message: 'Informe a explicação para profissionais.',
        });
      }
      if (!concept?.definitionDev || concept.definitionDev.trim().length < 10) {
        issues.push({
          field: 'concept.definitionDev',
          message: 'Informe a explicação para desenvolvedores.',
        });
      }
      const exampleWords = countWordsInPlainText(concept?.exampleMarkdown ?? '');
      if (bodyWords < 3 && exampleWords < 3) {
        issues.push({
          field: 'document',
          message: 'Inclua um exemplo prático no corpo estruturado do conceito.',
        });
      }
      break;
    }

    case 'GUIDE': {
      const summary = payload.summary?.trim() ?? '';
      if (summary.length < 10) {
        issues.push({
          field: 'summary',
          message: 'Guias exigem um resumo claro com pelo menos 10 caracteres.',
        });
      }
      const guide = payload.guide;
      if (!guide?.objective || guide.objective.trim().length < 5) {
        issues.push({
          field: 'guide.objective',
          message: 'Informe o objetivo de aprendizagem do guia.',
        });
      }
      if (!guide?.level || guide.level.trim().length < 2) {
        issues.push({
          field: 'guide.level',
          message: 'Informe o nível recomendado do guia.',
        });
      }
      if (!guide?.deliverable || guide.deliverable.trim().length < 5) {
        issues.push({
          field: 'guide.deliverable',
          message: 'Informe a entrega prática esperada ao final do guia.',
        });
      }
      if (!guide || !Number.isInteger(guide.estimatedMinutes) || guide.estimatedMinutes <= 0) {
        issues.push({
          field: 'guide.estimatedMinutes',
          message: 'Informe a duração estimada em minutos (número inteiro positivo).',
        });
      }
      if (!guide?.lessons || guide.lessons.length === 0) {
        issues.push({
          field: 'guide.lessons',
          message: 'Um guia precisa ter ao menos uma aula cadastrada.',
        });
      } else {
        const seenPositions = new Set<number>();
        guide.lessons.forEach((lesson, idx) => {
          if (!Number.isInteger(lesson.position) || lesson.position <= 0) {
            issues.push({
              field: `guide.lessons[${idx}].position`,
              message: 'A posição da aula deve ser um inteiro positivo.',
            });
          } else if (seenPositions.has(lesson.position)) {
            issues.push({
              field: `guide.lessons[${idx}].position`,
              message: `Posição duplicada (${lesson.position}) na lista de aulas.`,
            });
          }
          seenPositions.add(lesson.position);

          if (!lesson.title || lesson.title.trim().length < 3) {
            issues.push({
              field: `guide.lessons[${idx}].title`,
              message: 'Informe o título da aula (mínimo 3 caracteres).',
            });
          }
          if (!lesson.bodyMarkdown || lesson.bodyMarkdown.trim().length < 5) {
            issues.push({
              field: `guide.lessons[${idx}].bodyMarkdown`,
              message: 'Preencha o conteúdo da aula.',
            });
          }
        });
      }

      if (guide?.exercises && guide.exercises.length > 0) {
        const seenExPos = new Set<number>();
        const seenExId = new Set<string>();
        guide.exercises.forEach((ex, idx) => {
          if (!Number.isInteger(ex.position) || ex.position <= 0) {
            issues.push({
              field: `guide.exercises[${idx}].position`,
              message: 'A posição do exercício deve ser positiva.',
            });
          } else if (seenExPos.has(ex.position)) {
            issues.push({
              field: `guide.exercises[${idx}].position`,
              message: `Posição duplicada (${ex.position}) nos exercícios do guia.`,
            });
          }
          seenExPos.add(ex.position);

          if (!ex.exerciseContentId || ex.exerciseContentId.trim() === '') {
            issues.push({
              field: `guide.exercises[${idx}].exerciseContentId`,
              message: 'Selecione um exercício válido.',
            });
          } else if (seenExId.has(ex.exerciseContentId)) {
            issues.push({
              field: `guide.exercises[${idx}].exerciseContentId`,
              message: 'O mesmo exercício não pode ser vinculado duas vezes ao mesmo guia.',
            });
          }
          seenExId.add(ex.exerciseContentId);
        });
      }
      break;
    }

    case 'EXERCISE': {
      const exercise = payload.exercise;
      const promptWords = countWordsInPlainText(exercise?.promptMarkdown ?? '');
      if (bodyWords < 3 && promptWords < 3) {
        issues.push({
          field: 'document',
          message: 'Informe o enunciado estruturado do exercício.',
        });
      }

      const options = exercise?.options ?? [];
      if (options.length < 2) {
        issues.push({
          field: 'exercise.options',
          message: 'Um exercício exige pelo menos duas alternativas.',
        });
      } else {
        const optionIds = new Set<string>();
        options.forEach((opt, idx) => {
          const cleanId = opt.id.trim();
          const cleanLabel = opt.label.trim();
          if (!cleanId) {
            issues.push({
              field: `exercise.options[${idx}].id`,
              message: 'Cada alternativa precisa de um identificador.',
            });
          } else if (optionIds.has(cleanId)) {
            issues.push({
              field: `exercise.options[${idx}].id`,
              message: `Identificador de alternativa duplicado ("${cleanId}").`,
            });
          }
          optionIds.add(cleanId);

          if (cleanLabel.length < 2) {
            issues.push({
              field: `exercise.options[${idx}].label`,
              message: 'Escreva o texto da alternativa.',
            });
          }
        });

        const correctId = exercise?.correctOptionId?.trim() ?? '';
        if (!correctId || !optionIds.has(correctId)) {
          issues.push({
            field: 'exercise.correctOptionId',
            message:
              'Selecione o gabarito privado correspondente a uma das alternativas cadastradas.',
          });
        }
      }

      if (!exercise?.hintText || exercise.hintText.trim().length < 5) {
        issues.push({
          field: 'exercise.hintText',
          message: 'Um exercício exige uma pista orientadora (mínimo 5 caracteres).',
        });
      }

      if (!exercise?.explanationMarkdown || exercise.explanationMarkdown.trim().length < 10) {
        issues.push({
          field: 'exercise.explanationMarkdown',
          message:
            'Um exercício exige a justificativa completa da correção (mínimo 10 caracteres).',
        });
      }

      if (!exercise?.difficulty || exercise.difficulty.trim().length < 2) {
        issues.push({
          field: 'exercise.difficulty',
          message: 'Informe o nível de dificuldade do exercício.',
        });
      }
      break;
    }

    case 'TOOL': {
      const summary = payload.summary?.trim() ?? '';
      if (summary.length < 10) {
        issues.push({
          field: 'summary',
          message: 'Fichas de ferramentas exigem um resumo com pelo menos 10 caracteres.',
        });
      }
      if (bodyWords < 3) {
        issues.push({
          field: 'document',
          message: 'Preencha a descrição editorial da ferramenta no corpo estruturado.',
        });
      }
      const tool = payload.tool;
      if (!tool?.vendor || tool.vendor.trim().length < 2) {
        issues.push({
          field: 'tool.vendor',
          message: 'Informe a empresa ou organização responsável pela ferramenta.',
        });
      }
      if (!sanitizeEditorialUrl(tool?.websiteUrl, { allowRelative: false })) {
        issues.push({
          field: 'tool.websiteUrl',
          message: 'Informe o site oficial válido (https:// ou http://).',
        });
      }
      if (!tool?.pricingModel || tool.pricingModel.trim().length < 2) {
        issues.push({
          field: 'tool.pricingModel',
          message: 'Informe o modelo de cobrança (ex.: gratuito, freemium, pago).',
        });
      }
      if (!tool?.tasks || tool.tasks.filter((t) => t.trim().length > 0).length === 0) {
        issues.push({
          field: 'tool.tasks',
          message: 'Informe ao menos uma tarefa atendida pela ferramenta.',
        });
      }
      if (!isValidIsoDateString(tool?.lastVerifiedAt)) {
        issues.push({
          field: 'tool.lastVerifiedAt',
          message: 'Informe a data da última conferência das informações da ficha.',
        });
      }
      break;
    }
  }

  return issues;
}

export interface ComparableRevisionSnapshot {
  readonly title: string;
  readonly slug: string;
  readonly topicSlug: string | null;
  readonly summary: string | null;
  readonly bodyText: string;
  readonly sourcesSummary?: string;
  readonly typeDetailsSummary?: string;
}

export function computeRevisionDiff(
  before: ComparableRevisionSnapshot | null,
  after: ComparableRevisionSnapshot,
): EditorialFieldDiffItem[] {
  const fields: Array<{
    field: keyof ComparableRevisionSnapshot;
    label: string;
  }> = [
    { field: 'title', label: 'Título' },
    { field: 'slug', label: 'Slug' },
    { field: 'topicSlug', label: 'Tema' },
    { field: 'summary', label: 'Resumo' },
    { field: 'bodyText', label: 'Corpo estruturado' },
    { field: 'sourcesSummary', label: 'Fontes' },
    { field: 'typeDetailsSummary', label: 'Campos específicos do tipo' },
  ];

  const diffs: EditorialFieldDiffItem[] = [];
  for (const item of fields) {
    const beforeVal = (before?.[item.field] ?? '').trim();
    const afterVal = (after[item.field] ?? '').trim();
    if (
      !beforeVal &&
      !afterVal &&
      (item.field === 'sourcesSummary' || item.field === 'typeDetailsSummary')
    ) {
      continue;
    }
    diffs.push({
      field: item.field,
      label: item.label,
      before: beforeVal || '(vazio)',
      after: afterVal || '(vazio)',
      changed: beforeVal !== afterVal,
    });
  }

  return diffs;
}
