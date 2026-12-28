import {
  hashPreviewToken,
  reconcileChronologicalAttempts,
  signImportPreviewToken,
  verifyImportPreviewToken,
} from '../src/modules/learning/domain/meu-espaco.entity.js';
import {
  ExecuteVisitorImport,
  SetGuideFavorite,
} from '../src/modules/learning/application/meu-espaco.use-cases.js';
import { InMemoryMeuEspacoRepository } from '../src/modules/learning/infrastructure/in-memory-meu-espaco.repository.js';

describe('MeuEspaco domain & use-cases (unit)', () => {
  const secret = 'test-secret-for-meu-espaco-unit-12345';

  it('assina, verifica e rejeita token expirado ou adulterado', () => {
    const now = 1_700_000_000_000;
    const token = signImportPreviewToken(
      {
        v: 1,
        uid: 'usr_1',
        sid: 'act_vis_1',
        dv: 'ver_abc',
        exp: now + 60_000,
      },
      secret,
    );

    const valid = verifyImportPreviewToken(token, secret, now + 10_000);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.payload.uid).toBe('usr_1');
      expect(valid.payload.sid).toBe('act_vis_1');
      expect(valid.payload.dv).toBe('ver_abc');
    }

    const expired = verifyImportPreviewToken(token, secret, now + 61_000);
    expect(expired).toEqual({ ok: false, reason: 'EXPIRED' });

    const tampered = verifyImportPreviewToken(`${token}x`, secret, now + 10_000);
    expect(tampered).toEqual({ ok: false, reason: 'INVALID' });

    expect(hashPreviewToken(token)).toHaveLength(64);
  });

  it('reconcilia tentativas cronologicamente por (createdAt ASC, id ASC)', () => {
    const t1 = new Date('2026-12-27T10:00:00.000Z');
    const t2 = new Date('2026-12-27T10:05:00.000Z');
    const t3 = new Date('2026-12-27T10:10:00.000Z');

    const map = reconcileChronologicalAttempts([
      {
        id: 'att_b',
        exerciseContentId: 'ex_1',
        exerciseRevisionId: 'rev_1',
        isCorrect: true,
        createdAt: t2,
      },
      {
        id: 'att_a',
        exerciseContentId: 'ex_1',
        exerciseRevisionId: 'rev_1',
        isCorrect: false,
        createdAt: t1,
      },
      {
        id: 'att_c',
        exerciseContentId: 'ex_1',
        exerciseRevisionId: 'rev_1',
        isCorrect: true,
        createdAt: t3,
      },
      {
        id: 'att_d',
        exerciseContentId: 'ex_2',
        exerciseRevisionId: 'rev_2',
        isCorrect: true,
        createdAt: t2,
      },
    ]);

    const ex1 = map.get('ex_1');
    expect(ex1).toBeDefined();
    expect(ex1?.firstAttemptId).toBe('att_a');
    expect(ex1?.firstAttemptCorrect).toBe(false);
    expect(ex1?.orderedAttemptIds).toEqual(['att_a', 'att_b', 'att_c']);

    const ex2 = map.get('ex_2');
    expect(ex2?.firstAttemptId).toBe('att_d');
    expect(ex2?.firstAttemptCorrect).toBe(true);
  });

  it('valida entradas de ExecuteVisitorImport e SetGuideFavorite', async () => {
    const repo = new InMemoryMeuEspacoRepository();
    const importUseCase = new ExecuteVisitorImport(repo);
    const favoriteUseCase = new SetGuideFavorite(repo);

    expect(() =>
      importUseCase.execute({
        userId: 'usr_1',
        sourceVisitorActorId: 'act_vis_1',
        confirm: 'yes',
        previewToken: null,
      }),
    ).toThrow();

    expect(() =>
      importUseCase.execute({
        userId: 'usr_1',
        sourceVisitorActorId: 'act_vis_1',
        confirm: true,
        previewToken: '',
      }),
    ).toThrow();

    await expect(
      importUseCase.execute({
        userId: 'usr_1',
        sourceVisitorActorId: 'act_vis_1',
        confirm: false,
        previewToken: null,
      }),
    ).resolves.toMatchObject({ imported: false });

    expect(() => favoriteUseCase.execute('usr_1', 'invalid slug!', true)).toThrow();
    await expect(favoriteUseCase.execute('usr_1', 'trabalho', true)).resolves.toBeUndefined();
  });
});
