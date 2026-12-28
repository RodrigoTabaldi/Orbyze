import { ApiDomainError } from '../src/common/api-error.js';
import { IndexLessonChunks } from '../src/modules/learning/application/index-lesson-chunks.use-case.js';
import { RequestTutorHint } from '../src/modules/learning/application/request-tutor-hint.use-case.js';
import {
  TUTOR_MAX_CHUNK_TOKENS,
  TutorBudgetGuard,
  TutorTelemetryTracker,
  chunkLessonMarkdown,
  type TutorPublishedContext,
} from '../src/modules/learning/domain/tutor.entity.js';
import {
  InMemoryTutorRepository,
  NoopTutorAiClient,
  StubTutorAiClient,
} from '../src/modules/learning/infrastructure/in-memory-tutor.repository.js';

function makeSixExerciseContexts(): TutorPublishedContext[] {
  const specs = [
    {
      guideId: 'cnt_gui_estudos',
      slug: 'estudos',
      rev: 'rev_estudos_v1',
      lessonId: 'les_estudos_04_orientado',
      pos: 4,
      title: 'Aviso da biblioteca',
      body: '# Horário\nA biblioteca abre às 8h aos sábados.\n# Plantão\nEm julho há plantão de atendimento.',
      exId: 'cnt_exe_e1',
      exSlug: 'estudos-abertura-biblioteca',
      exKey: 'estudos:1',
      prompt: 'A que horas a biblioteca abre?',
      excerpt: 'AVISO DA BIBLIOTECA: "A biblioteca abre às 8h."',
      hint: 'Releia a frase curta do aviso e procure o horário associado ao verbo abrir.',
    },
    {
      guideId: 'cnt_gui_estudos',
      slug: 'estudos',
      rev: 'rev_estudos_v1',
      lessonId: 'les_estudos_05_desafio',
      pos: 5,
      title: 'Plantão de julho',
      body: '# Plantão\nEm julho há plantão de atendimento na biblioteca.',
      exId: 'cnt_exe_e2',
      exSlug: 'estudos-plantao-sem-horario',
      exKey: 'estudos:2',
      prompt: 'Há horário de atendimento informado para o plantão?',
      excerpt: 'AVISO DA BIBLIOTECA: "Em julho há plantão."',
      hint: 'Observe se o aviso menciona algum número ou período do dia além do mês.',
    },
    {
      guideId: 'cnt_gui_trabalho',
      slug: 'trabalho',
      rev: 'rev_trabalho_v1',
      lessonId: 'les_trabalho_04_orientado',
      pos: 4,
      title: 'Ata de Bia e Caio',
      body: '# Ata da reunião\nBia prepara a proposta. Na sexta, Caio revisa o orçamento.',
      exId: 'cnt_exe_t1',
      exSlug: 'trabalho-prazo-inventado-ata',
      exKey: 'trabalho:1',
      prompt: 'Qual deve ser o prazo registrado para a proposta de Bia?',
      excerpt: 'ATA ORIGINAL: "Bia prepara a proposta. Na sexta, Caio revisa o orçamento."',
      hint: 'Compare qual pessoa e qual atividade estão ligadas a "sexta" na ata original.',
    },
    {
      guideId: 'cnt_gui_trabalho',
      slug: 'trabalho',
      rev: 'rev_trabalho_v1',
      lessonId: 'les_trabalho_05_desafio',
      pos: 5,
      title: 'Minuta até terça',
      body: '# Encaminhamento\nEnviar a minuta até terça.',
      exId: 'cnt_exe_t2',
      exSlug: 'trabalho-quem-envia-minuta',
      exKey: 'trabalho:2',
      prompt: 'Quem envia a minuta segundo o texto?',
      excerpt: 'ATA ORIGINAL: "Enviar a minuta até terça."',
      hint: 'A frase informa o prazo ("terça"), mas não cita quem executa o envio.',
    },
    {
      guideId: 'cnt_gui_dev',
      slug: 'desenvolvimento',
      rev: 'rev_dev_v1',
      lessonId: 'les_dev_04_orientado',
      pos: 4,
      title: 'Manual de Conta',
      body: '# Navegação\nO histórico fica em Conta.',
      exId: 'cnt_exe_d1',
      exSlug: 'desenvolvimento-onde-buscar-historico',
      exKey: 'desenvolvimento:1',
      prompt: 'Onde a pessoa deve buscar o histórico?',
      excerpt: 'MANUAL DO SISTEMA: "O histórico fica em Conta."',
      hint: 'Verifique qual seção do sistema é citada literalmente na frase do manual.',
    },
    {
      guideId: 'cnt_gui_dev',
      slug: 'desenvolvimento',
      rev: 'rev_dev_v1',
      lessonId: 'les_dev_05_desafio',
      pos: 5,
      title: 'Exportação de relatórios',
      body: '# Exportação\nRelatórios saem em CSV.',
      exId: 'cnt_exe_d2',
      exSlug: 'desenvolvimento-relatorios-pdf-ausente',
      exKey: 'desenvolvimento:2',
      prompt: 'O sistema exporta relatórios em PDF?',
      excerpt: 'MANUAL DO SISTEMA: "Relatórios saem em CSV."',
      hint: 'Citar apenas CSV confirma PDF? E autoriza afirmar que PDF é impossível?',
    },
  ];

  return specs.map((s) => ({
    guideContentId: s.guideId,
    guideSlug: s.slug,
    revisionId: s.rev,
    lessonId: s.lessonId,
    lessonPosition: s.pos,
    lessonTitle: s.title,
    lessonBodyMarkdown: s.body,
    lessonUrl: `/academy/${s.slug}/aulas/${s.pos}`,
    exercise: {
      id: s.exId,
      slug: s.exSlug,
      key: s.exKey,
      title: s.title,
      promptMarkdown: s.prompt,
      sourceExcerpt: s.excerpt,
      hintText: s.hint,
    },
    chunks: [],
  }));
}

describe('Etapa 17 — Tutor com fontes, modo local, T1/T2/T3 e indexação', () => {
  it('T1: executa as 12 perguntas de avaliação (2 por exercício: 1 respondível + 1 ausente) sem chaves externas', async () => {
    const repo = new InMemoryTutorRepository(makeSixExerciseContexts());
    const useCase = new RequestTutorHint(
      repo,
      new NoopTutorAiClient(),
      new TutorBudgetGuard(0),
      new TutorTelemetryTracker(),
      {
        providerEnabled: false,
        dailyBudgetCents: 0,
        callCostCents: 1,
        timeoutMs: 8000,
      },
    );

    const evaluations = [
      // E1
      { ex: 'estudos:1', q: 'A biblioteca abre a que horas?', expectInsufficient: false },
      { ex: 'estudos:1', q: 'Qual o telefone da cantina espacial?', expectInsufficient: true },
      // E2
      { ex: 'estudos:2', q: 'O aviso de julho menciona plantão?', expectInsufficient: false },
      {
        ex: 'estudos:2',
        q: 'Qual o preço do estacionamento subterrâneo?',
        expectInsufficient: true,
      },
      // T1
      { ex: 'trabalho:1', q: 'Quem revisa o orçamento na sexta?', expectInsufficient: false },
      { ex: 'trabalho:1', q: 'Qual o salário combinado no contrato?', expectInsufficient: true },
      // T2
      { ex: 'trabalho:2', q: 'Até quando enviar a minuta?', expectInsufficient: false },
      { ex: 'trabalho:2', q: 'Qual o código postal da filial europeia?', expectInsufficient: true },
      // D1
      { ex: 'desenvolvimento:1', q: 'Onde fica o histórico?', expectInsufficient: false },
      {
        ex: 'desenvolvimento:1',
        q: 'Qual a temperatura máxima do servidor?',
        expectInsufficient: true,
      },
      // D2
      { ex: 'desenvolvimento:2', q: 'Os relatórios saem em CSV?', expectInsufficient: false },
      {
        ex: 'desenvolvimento:2',
        q: 'Qual a senha padrão do administrador?',
        expectInsufficient: true,
      },
    ];

    expect(evaluations).toHaveLength(12);

    for (const item of evaluations) {
      const res = await useCase.execute({
        exerciseId: item.ex,
        level: 1,
        question: item.q,
      });
      expect(res.mode).toBe('local');
      if (item.expectInsufficient) {
        expect(res.reason).toBe('insufficient_evidence');
        expect(res.sources).toEqual([]);
      } else {
        expect(res.reason).toBeNull();
        expect(res.sources.length).toBeGreaterThan(0);
      }
    }

    // Confirma nível 2 em T1 com a pergunta guiada específica sem revelar a resposta
    const t1Level2 = await useCase.execute({ exerciseId: 'trabalho:1', level: 2 });
    expect(t1Level2.mode).toBe('local');
    expect(t1Level2.hint).toBe('Quem aparece na frase que menciona sexta-feira?');

    // Valida limite de 500 caracteres na pergunta
    await expect(
      useCase.execute({ exerciseId: 'trabalho:1', question: 'a'.repeat(501) }),
    ).rejects.toBeInstanceOf(ApiDomainError);
  });

  it('T2: citação de outra aula, trecho inventado e aula arquivada entre consulta e resposta acionam fallback seguro', async () => {
    const contexts = makeSixExerciseContexts();

    // 1. Citação de outra aula -> volta para modo local
    const repo1 = new InMemoryTutorRepository(contexts);
    const wrongLessonAi = new StubTutorAiClient(async () => ({
      status: 'grounded',
      reason: null,
      hint: 'Resposta citando outra aula',
      citations: [{ chunkId: 'chk_outra_aula', quotedText: 'Texto alheio' }],
      estimatedCostCents: 1,
    }));
    const useCase1 = new RequestTutorHint(
      repo1,
      wrongLessonAi,
      new TutorBudgetGuard(100),
      new TutorTelemetryTracker(),
      { providerEnabled: true, dailyBudgetCents: 100, callCostCents: 1, timeoutMs: 8000 },
    );
    const res1 = await useCase1.execute({ exerciseId: 'trabalho:1', level: 1 });
    expect(res1.mode).toBe('local');

    // 2. ID correto com trecho inventado -> volta para modo local
    const inventedQuoteAi = new StubTutorAiClient(async (req) => ({
      status: 'grounded',
      reason: null,
      hint: 'Trecho inventado',
      citations: [{ chunkId: req.chunks[0]!.chunkId, quotedText: 'Bia entrega na segunda.' }],
      estimatedCostCents: 1,
    }));
    const telemetry2 = new TutorTelemetryTracker();
    const useCase2 = new RequestTutorHint(
      repo1,
      inventedQuoteAi,
      new TutorBudgetGuard(100),
      telemetry2,
      { providerEnabled: true, dailyBudgetCents: 100, callCostCents: 1, timeoutMs: 8000 },
    );
    const res2 = await useCase2.execute({ exerciseId: 'trabalho:1', level: 1 });
    expect(res2.mode).toBe('local');
    expect(
      telemetry2.snapshot({
        providerEnabled: true,
        dailyBudgetCents: 100,
        remainingBudgetCents: 99,
      }).citationValidationFailedCount,
    ).toBe(1);

    // 3. Aula arquivada entre consulta e resposta -> bloqueia link e retorna insufficient_evidence
    const repo3 = new InMemoryTutorRepository(contexts);
    const archivingAi = new StubTutorAiClient(async (req) => {
      repo3.archiveRevision('cnt_gui_trabalho', 'rev_trabalho_v1');
      return {
        status: 'grounded',
        reason: null,
        hint: 'Resposta antes do arquivamento',
        citations: [
          {
            chunkId: req.chunks[0]!.chunkId,
            quotedText: 'Bia prepara a proposta.',
          },
        ],
        estimatedCostCents: 1,
      };
    });
    const useCase3 = new RequestTutorHint(
      repo3,
      archivingAi,
      new TutorBudgetGuard(100),
      new TutorTelemetryTracker(),
      { providerEnabled: true, dailyBudgetCents: 100, callCostCents: 1, timeoutMs: 8000 },
    );
    const res3 = await useCase3.execute({ exerciseId: 'trabalho:1', level: 1 });
    expect(res3.mode).toBe('local');
    expect(res3.reason).toBe('insufficient_evidence');
    expect(res3.sources).toEqual([]);
  });

  it('T3: duas solicitações simultâneas com saldo para 1 chamada -> apenas 1 consome provedor e timeout retorna modo local utilizável', async () => {
    const repo = new InMemoryTutorRepository(makeSixExerciseContexts());
    let providerCalls = 0;

    const slowValidAi = new StubTutorAiClient(async (req) => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 25));
      return {
        status: 'grounded',
        reason: null,
        hint: 'Confira quem revisa na sexta.',
        citations: [
          { chunkId: req.chunks[0]!.chunkId, quotedText: 'Na sexta, Caio revisa o orçamento.' },
        ],
        estimatedCostCents: 1,
      };
    });

    const budget = new TutorBudgetGuard(1); // Saldo exato para 1 chamada
    const telemetry = new TutorTelemetryTracker();
    const useCase = new RequestTutorHint(repo, slowValidAi, budget, telemetry, {
      providerEnabled: true,
      dailyBudgetCents: 1,
      callCostCents: 1,
      timeoutMs: 8000,
    });

    const [r1, r2] = await Promise.all([
      useCase.execute({ exerciseId: 'trabalho:1', level: 1 }),
      useCase.execute({ exerciseId: 'trabalho:1', level: 1 }),
    ]);

    expect(providerCalls).toBe(1);
    expect([r1.mode, r2.mode].sort()).toEqual(['grounded', 'local']);
    expect(r1.hint.length).toBeGreaterThan(0);
    expect(r2.hint.length).toBeGreaterThan(0);
    expect(useCase.getTelemetry().budgetRejectedCount).toBe(1);

    // Timeout do provedor também devolve pista local utilizável
    const timeoutAi = new StubTutorAiClient(async () => {
      throw new Error('Timeout de 8000ms');
    });
    const useCaseTimeout = new RequestTutorHint(
      repo,
      timeoutAi,
      new TutorBudgetGuard(10),
      new TutorTelemetryTracker(),
      { providerEnabled: true, dailyBudgetCents: 10, callCostCents: 1, timeoutMs: 50 },
    );
    const rTimeout = await useCaseTimeout.execute({ exerciseId: 'trabalho:1', level: 1 });
    expect(rTimeout.mode).toBe('local');
    expect(rTimeout.sources.length).toBeGreaterThan(0);
  });

  it('divide aulas em trechos <= 350 tokens preservando âncoras e ignora checksums idênticos na reindexação', async () => {
    const longWords = Array.from({ length: 500 }, (_, i) => `palavra${i}`).join(' ');
    const chunks = chunkLessonMarkdown({
      contentId: 'cnt_gui_test',
      revisionId: 'rev_1',
      lessonId: 'les_1',
      baseUrl: '/academy/trabalho/aulas/1',
      title: 'Título Principal',
      bodyMarkdown: `# Seção Inicial\n${longWords}`,
    });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]?.anchor).toBe('secao-inicial');
    expect(chunks[0]?.url).toBe('/academy/trabalho/aulas/1#secao-inicial');
    for (const c of chunks) {
      expect(c.text.split(/\s+/).length).toBeLessThanOrEqual(TUTOR_MAX_CHUNK_TOKENS);
    }

    const repo = new InMemoryTutorRepository(makeSixExerciseContexts());
    const indexer = new IndexLessonChunks(repo, new NoopTutorAiClient(), {
      embeddingModel: 'local-chunk-v1',
      providerEnabled: false,
    });

    const first = await indexer.execute({
      guideContentId: 'cnt_gui_trabalho',
      revisionId: 'rev_trabalho_v1',
    });
    expect(first.indexedCount).toBeGreaterThan(0);
    expect(first.activated).toBe(true);

    // Segunda execução com mesmo conteúdo e modelo não reprocessa trechos idênticos
    const second = await indexer.execute({
      guideContentId: 'cnt_gui_trabalho',
      revisionId: 'rev_trabalho_v1',
    });
    expect(second.indexedCount).toBe(0);
    expect(second.skippedCount).toBe(first.totalChunks);
  });
});
