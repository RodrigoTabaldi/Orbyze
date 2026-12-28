import { ApiDomainError } from '../src/common/api-error.js';
import type { ExerciseRepository } from '../src/modules/learning/application/exercise-repository.port.js';
import {
  computeAttemptRequestHash,
  SubmitExerciseAttempt,
} from '../src/modules/learning/application/submit-exercise-attempt.use-case.js';
import { computeGuideProgressPercent } from '../src/modules/learning/domain/exercise.entity.js';
import {
  signVisitorToken,
  verifySignedVisitorToken,
} from '../src/modules/learning/infrastructure/visitor-cookie.service.js';

describe('Orbyze Labs — casos de uso e cookie visitante assinado (domínio/aplicação)', () => {
  const actor = {
    actorId: 'act_vis_test_1',
    kind: 'VISITOR' as const,
    userId: null,
  };

  it('rejeita Idempotency-Key ausente ou malformada com 400 antes de chamar o repositório', async () => {
    let called = false;
    const repo: ExerciseRepository = {
      listPublishedExercises: async () => [],
      findPublishedExerciseByIdOrSlug: async () => null,
      recordExerciseStart: async () => {
        throw new Error('unexpected');
      },
      submitAttempt: async () => {
        called = true;
        throw new Error('unexpected');
      },
    };

    const useCase = new SubmitExerciseAttempt(repo);

    await expect(
      useCase.execute({
        actor,
        idOrSlug: 'trabalho-prazo-inventado-ata',
        revisionId: 'rev_1',
        optionId: 'opt_nao',
        idempotencyKey: undefined,
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'INVALID_IDEMPOTENCY_KEY',
    });

    await expect(
      useCase.execute({
        actor,
        idOrSlug: 'trabalho-prazo-inventado-ata',
        revisionId: 'rev_1',
        optionId: 'opt_nao',
        idempotencyKey: 'curta',
      }),
    ).rejects.toThrow(ApiDomainError);

    expect(called).toBe(false);
  });

  it('calcula requestHash determinístico e encaminha entrada válida ao repositório', async () => {
    let capturedHash = '';
    const repo: ExerciseRepository = {
      listPublishedExercises: async () => [],
      findPublishedExerciseByIdOrSlug: async () => null,
      recordExerciseStart: async () => {
        throw new Error('unexpected');
      },
      submitAttempt: async (input) => {
        capturedHash = input.requestHash;
        return {
          idempotentReplay: false,
          attemptId: 'att_1',
          exerciseId: 'cnt_exe_1',
          exerciseSlug: 'trabalho-prazo-inventado-ata',
          revisionId: input.revisionId,
          correct: true,
          firstAttempt: true,
          attemptOrder: 1,
          feedback: 'Ok',
          explanation: 'Ok',
          hint: null,
          progress: 50,
          completed: true,
          nextAction: { label: 'Próximo', href: '/labs', kind: 'back_to_labs' },
        };
      },
    };

    const useCase = new SubmitExerciseAttempt(repo);
    const res = await useCase.execute({
      actor,
      idOrSlug: 'trabalho-prazo-inventado-ata',
      revisionId: 'rev_exe_1',
      optionId: 'opt_nao',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
    });

    expect(res.attemptId).toBe('att_1');
    expect(capturedHash).toBe(
      computeAttemptRequestHash({
        exerciseKey: 'trabalho-prazo-inventado-ata',
        revisionId: 'rev_exe_1',
        optionId: 'opt_nao',
      }),
    );
  });

  it('valida assinatura HMAC-SHA256 do cookie visitante e rejeita adulteração', () => {
    const secret = 'test_secret_with_at_least_32_characters_for_hmac';
    const rawToken = '0123456789abcdef0123456789abcdef';
    const signed = signVisitorToken(rawToken, secret);

    expect(verifySignedVisitorToken(signed, secret)).toBe(rawToken);
    expect(verifySignedVisitorToken(`${signed}x`, secret)).toBeNull();
    expect(verifySignedVisitorToken(signed, 'other_secret_with_at_least_32_characters')).toBeNull();
    expect(verifySignedVisitorToken('v1.not_hex.sig', secret)).toBeNull();
    expect(verifySignedVisitorToken(undefined, secret)).toBeNull();
  });

  it('calcula percentual de progresso da trilha corretamente', () => {
    expect(computeGuideProgressPercent(0, 2)).toBe(0);
    expect(computeGuideProgressPercent(1, 2)).toBe(50);
    expect(computeGuideProgressPercent(2, 2)).toBe(100);
    expect(computeGuideProgressPercent(0, 0)).toBe(0);
  });
});
