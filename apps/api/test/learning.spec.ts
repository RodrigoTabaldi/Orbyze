import { ApiDomainError } from '../src/common/api-error.js';
import { GetMyLearningProgress } from '../src/modules/learning/application/get-my-learning-progress.use-case.js';
import { GetPublishedGuideBySlug } from '../src/modules/learning/application/get-published-guide-by-slug.use-case.js';
import { ListPublishedGuides } from '../src/modules/learning/application/list-published-guides.use-case.js';
import type { GuideDetail } from '../src/modules/learning/domain/guide.entity.js';
import {
  InMemoryGuideReader,
  InMemoryLearningProgressReader,
} from '../src/modules/learning/infrastructure/in-memory-guide.reader.js';

function makeFixtureGuides(): GuideDetail[] {
  return [
    {
      id: 'cnt_gui_trabalho',
      slug: 'trabalho',
      title: 'IA no trabalho',
      summary: 'Transforme atas em tarefas.',
      topic: 'trabalho',
      objective: 'Estruturar reuniões sem inventar prazos.',
      audience: 'Profissionais',
      prerequisite: 'Contexto no Atlas',
      level: 'Iniciante',
      deliverable: 'Plano de ação revisado',
      estimatedMinutes: 15,
      revisionId: 'rev_gui_trabalho_v1',
      revisionNumber: 1,
      publishedAt: '2026-01-10T10:00:00.000Z',
      reviewedAt: null,
      lessonCount: 2,
      exerciseCount: 2,
      concepts: [{ slug: 'contexto', title: 'Contexto', summary: 'Tudo que o modelo vê.' }],
      relatedGuide: {
        slug: 'desenvolvimento',
        title: 'Desenvolvimento com IA',
        summary: 'Consulte manuais.',
      },
      lessons: [
        {
          id: 'les_1',
          position: 1,
          kind: 'WORKED_EXAMPLE',
          title: 'Exemplo',
          bodyMarkdown: 'Texto',
          workedExample: null,
          destinationExerciseSlug: null,
        },
      ],
      exercises: [
        {
          id: 'exe_t1',
          revisionId: 'rev_exe_t1_v1',
          slug: 'trabalho-prazo-inventado-ata',
          position: 1,
          title: 'Caso 1: Bia e Caio',
          summary: 'Prazo da proposta',
          promptMarkdown: 'Qual é o prazo?',
          sourceExcerpt: 'Bia prepara. Na sexta, Caio revisa.',
          options: [
            { id: 'opt_sim', label: 'Sexta' },
            { id: 'opt_nao', label: 'A definir' },
          ],
          hintText: 'Veja quem revisa na sexta.',
          difficulty: 'iniciante',
        },
        {
          id: 'exe_t2',
          revisionId: 'rev_exe_t2_v1',
          slug: 'trabalho-quem-envia-minuta',
          position: 2,
          title: 'Caso 2: Quem envia a minuta?',
          summary: 'Responsável ausente',
          promptMarkdown: 'Quem envia?',
          sourceExcerpt: 'Enviar a minuta até terça.',
          options: [
            { id: 'opt_redator', label: 'Redator' },
            { id: 'opt_a_definir', label: 'Responsável a definir' },
          ],
          hintText: 'Há algum nome na frase?',
          difficulty: 'iniciante',
        },
      ],
    },
  ];
}

describe('Orbyze Academy — casos de uso e progresso (Etapa 10)', () => {
  it('lista guias publicados, retorna detalhe por slug e rejeita slug inválido/rascunho com 404', async () => {
    const guideReader = new InMemoryGuideReader(makeFixtureGuides());
    const listUseCase = new ListPublishedGuides(guideReader);
    const getBySlugUseCase = new GetPublishedGuideBySlug(guideReader);

    const list = await listUseCase.execute();
    expect(list).toHaveLength(1);
    expect(list[0]?.slug).toBe('trabalho');

    const detail = await getBySlugUseCase.execute('trabalho');
    expect(detail.exercises).toHaveLength(2);
    expect(JSON.stringify(detail)).not.toContain('correctOptionId');

    await expect(getBySlugUseCase.execute('rascunho-inexistente')).rejects.toBeInstanceOf(
      ApiDomainError,
    );
  });

  it('T1 e T2: progresso inicial 0 de 2; concluir caso 2 primeiro mantém Continuar -> caso 1 (50%); duplicar questão mantém 1; concluir outra -> 2 de 2 + guia relacionado', async () => {
    const guideReader = new InMemoryGuideReader(makeFixtureGuides());
    const progressReader = new InMemoryLearningProgressReader();
    const getProgress = new GetMyLearningProgress(guideReader, progressReader);

    // Visitante sem tentativas -> 0 de 2, nextExercise = caso 1
    const empty = await getProgress.execute({});
    expect(empty.actorKind).toBe('anonymous');
    expect(empty.guides[0]?.completedCount).toBe(0);
    expect(empty.guides[0]?.totalCount).toBe(2);
    expect(empty.guides[0]?.percent).toBe(0);
    expect(empty.guides[0]?.ctaLabel).toBe('Começar');
    expect(empty.guides[0]?.nextExercise?.position).toBe(1);
    expect(empty.guides[0]?.completedExplanations).toEqual([]);

    // Visitante conclui caso 2 primeiro -> 1 de 2 (50%), Continuar aponta para caso 1
    progressReader.seedActor({
      actorId: 'act_v1',
      actorKind: 'visitor',
      visitorTokenHash: 'hash_v1',
    });
    progressReader.seedAttempt('act_v1', {
      exerciseContentId: 'exe_t2',
      isCorrect: true,
      feedbackSnapshot: 'Explicação privada T2',
      createdAt: '2026-01-10T10:00:00.000Z',
    });

    const afterSecond = await getProgress.execute({ visitorTokenHash: 'hash_v1' });
    expect(afterSecond.actorKind).toBe('visitor');
    expect(afterSecond.guides[0]?.completedCount).toBe(1);
    expect(afterSecond.guides[0]?.percent).toBe(50);
    expect(afterSecond.guides[0]?.ctaLabel).toBe('Continuar');
    expect(afterSecond.guides[0]?.nextExercise?.position).toBe(1);
    expect(afterSecond.guides[0]?.nextExercise?.slug).toBe('trabalho-prazo-inventado-ata');

    // T2: segunda resposta à mesma questão (caso 2) -> total continua 1
    progressReader.seedAttempt('act_v1', {
      exerciseContentId: 'exe_t2',
      isCorrect: true,
      feedbackSnapshot: 'Explicação privada T2',
      createdAt: '2026-01-10T10:01:00.000Z',
    });
    const afterDuplicate = await getProgress.execute({ visitorTokenHash: 'hash_v1' });
    expect(afterDuplicate.guides[0]?.completedCount).toBe(1);

    // Conclui caso 1 -> 2 de 2 (100%), revisão das explicações e sugestão de guia relacionado
    progressReader.seedAttempt('act_v1', {
      exerciseContentId: 'exe_t1',
      isCorrect: true,
      feedbackSnapshot: 'Explicação privada T1',
      createdAt: '2026-01-10T10:02:00.000Z',
    });
    const completed = await getProgress.execute({ visitorTokenHash: 'hash_v1' });
    expect(completed.guides[0]?.completedCount).toBe(2);
    expect(completed.guides[0]?.percent).toBe(100);
    expect(completed.guides[0]?.ctaLabel).toBe('Revisar');
    expect(completed.guides[0]?.nextExercise).toBeNull();
    expect(completed.guides[0]?.completedExplanations).toHaveLength(2);
    expect(completed.guides[0]?.relatedGuide?.slug).toBe('desenvolvimento');
  });
});
