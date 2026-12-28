import {
  computeAvailableTransitions,
  EDITORIAL_TRANSITION_TABLE,
  evaluateEditorialTransition,
} from '../src/modules/editorial/domain/editorial-state-machine.js';
import {
  validateForEditorialSubmission,
  validateLessonDestinationRetention,
} from '../src/modules/editorial/domain/editorial-validation.js';
import {
  sanitizeEditorialUrl,
  sanitizeEmbedUrl,
  validateAndSanitizeTiptapDocument,
} from '../src/modules/editorial/domain/tiptap-document.js';

describe('Domínio editorial: máquina de estados, Tiptap e validação por tipo', () => {
  it('mantém tabela de transições consistente e explica razão de transições inválidas', () => {
    expect(EDITORIAL_TRANSITION_TABLE.length).toBeGreaterThanOrEqual(8);

    // Conteúdo publicado com nova revisão em DRAFT não pode publicar direto sem passar por IN_REVIEW
    const publishFromDraft = evaluateEditorialTransition({
      action: 'PUBLISH',
      publicStatus: 'PUBLISHED',
      workingRevisionState: 'DRAFT',
    });
    expect(publishFromDraft.allowed).toBe(false);
    expect(publishFromDraft.reason).toContain('IN_REVIEW');

    // Conteúdo em IN_REVIEW não pode salvar nova edição antes de devolver para rascunho
    const saveWhileInReview = evaluateEditorialTransition({
      action: 'SAVE_REVISION',
      publicStatus: 'DRAFT',
      workingRevisionState: 'IN_REVIEW',
    });
    expect(saveWhileInReview.allowed).toBe(false);
    expect(saveWhileInReview.reason).toContain('Devolva-a para rascunho');

    // Conteúdo arquivado só permite RESTORE_DRAFT
    const availableArchived = computeAvailableTransitions('ARCHIVED', 'ARCHIVED');
    const restore = availableArchived.find((t) => t.action === 'RESTORE_DRAFT');
    const publish = availableArchived.find((t) => t.action === 'PUBLISH');
    expect(restore?.allowed).toBe(true);
    expect(publish?.allowed).toBe(false);
  });

  it('valida documento Tiptap com lista restrita e bloqueia links/embeds inseguros', () => {
    expect(sanitizeEditorialUrl('javascript:alert(1)', { allowRelative: true })).toBeNull();
    expect(sanitizeEditorialUrl('//evil.example/x', { allowRelative: true })).toBeNull();
    expect(sanitizeEditorialUrl('/atlas/contexto', { allowRelative: true })).toBe(
      '/atlas/contexto',
    );
    expect(sanitizeEmbedUrl('https://evil.example/video')).toBeNull();
    expect(sanitizeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')?.provider).toBe(
      'youtube',
    );

    const valid = validateAndSanitizeTiptapDocument({
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Conferência de ata' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Leia a fonte oficial',
              marks: [{ type: 'link', attrs: { href: 'https://orbyze.local/fonte' } }],
            },
          ],
        },
      ],
    });

    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.wordCount).toBe(7);
      expect(valid.readingMinutes).toBe(1);
    }

    const forbiddenElement = validateAndSanitizeTiptapDocument({
      type: 'doc',
      content: [{ type: 'rawHtmlScript', content: [] }],
    });
    expect(forbiddenElement.ok).toBe(false);

    const unsafeLink = validateAndSanitizeTiptapDocument({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Clique',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
      ],
    });
    expect(unsafeLink.ok).toBe(false);
  });

  it('exige campos obrigatórios específicos ao enviar artigo ou exercício para revisão', () => {
    const validDoc = {
      type: 'doc' as const,
      content: [
        {
          type: 'paragraph' as const,
          content: [{ type: 'text' as const, text: 'Texto completo com mais de cinco palavras.' }],
        },
      ],
    };

    const articleIssues = validateForEditorialSubmission('ARTICLE', {
      title: 'Artigo sem fonte',
      slug: 'artigo-sem-fonte',
      topicSlug: 'trabalho',
      summary: 'Resumo autoral suficientemente completo.',
      document: validDoc,
      article: {
        sources: [],
        authorName: 'Editora',
        sourceDate: null,
        relatedConceptId: null,
        relatedGuideId: null,
      },
    });

    expect(articleIssues.map((i) => i.field)).toContain('article.sources');
    expect(articleIssues.map((i) => i.field)).toContain('article.sourceDate');

    const exerciseIssues = validateForEditorialSubmission('EXERCISE', {
      title: 'Exercício incompleto',
      slug: 'exercicio-incompleto',
      topicSlug: 'trabalho',
      summary: null,
      document: validDoc,
      exercise: {
        promptMarkdown: 'Analise a ata e responda.',
        sourceExcerpt: null,
        options: [
          { id: 'a', label: 'Sim' },
          { id: 'b', label: 'Não' },
        ],
        correctOptionId: 'inexistente',
        hintText: '',
        explanationMarkdown: '',
        difficulty: 'basico',
      },
    });

    const exFields = exerciseIssues.map((i) => i.field);
    expect(exFields).toContain('exercise.correctOptionId');
    expect(exFields).toContain('exercise.hintText');
    expect(exFields).toContain('exercise.explanationMarkdown');
  });

  it('bloqueia a remoção do único destino de uma aula sem substituição', () => {
    const previous = [
      {
        id: 'les_1',
        position: 1,
        kind: 'EXPLANATION' as const,
        title: 'Aula 1',
        bodyMarkdown: 'Conteúdo da aula 1',
        destinationContentId: 'exe_1',
      },
    ];

    const removedWithoutReplacement = [
      {
        id: 'les_1',
        position: 1,
        kind: 'EXPLANATION' as const,
        title: 'Aula 1',
        bodyMarkdown: 'Conteúdo da aula 1',
        destinationContentId: null,
      },
    ];

    const issues = validateLessonDestinationRetention(previous, removedWithoutReplacement);
    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toContain('único destino');

    const replaced = [
      {
        id: 'les_1',
        position: 1,
        kind: 'EXPLANATION' as const,
        title: 'Aula 1',
        bodyMarkdown: 'Conteúdo da aula 1',
        destinationContentId: 'exe_2',
      },
    ];
    expect(validateLessonDestinationRetention(previous, replaced)).toHaveLength(0);
  });
});
