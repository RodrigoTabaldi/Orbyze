import {
  pilotRates,
  publicTopics,
  type PilotInput,
} from '../src/modules/metrics/domain/pilot-calculations.js';

const now = new Date('2026-12-20T00:00:00Z');
const at = (hours: number) => new Date(now.getTime() + hours * 3600000);
const blank = (): PilotInput => ({ starts: [], attempts: [], imports: {} });
const attempt = (actorId: string, exerciseId: string, hours: number, correct = true) => ({
  id: `${actorId}-${exerciseId}-${hours}`,
  actorId,
  guideId: 'g',
  exerciseId,
  position: exerciseId === 'e2' ? 2 : 1,
  topicId: 't',
  correct,
  at: at(hours),
});

test('suprime 9 pessoas apesar de repetição e resolve importação antes de agregar', () => {
  const attempts = Array.from({ length: 10 }, (_, i) => attempt(`p${i}`, 'e1', -100));
  expect(
    publicTopics(
      { ...blank(), attempts: [...attempts.slice(0, 9), attempt('p0', 'e1', -90)] },
      now,
    ),
  ).toEqual([]);
  expect(publicTopics({ ...blank(), attempts }, now)).toEqual([{ topicId: 't', people: 10 }]);
  expect(publicTopics({ ...blank(), attempts, imports: { p9: 'p0' } }, now)).toEqual([]);
});
test('limites do retorno, repetição e coorte com observação completa', () => {
  const attempts = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((id) => [attempt(id, 'e1', -200)]);
  attempts.push(
    attempt('a', 'e2', -200 + 23 + 59 / 60),
    attempt('b', 'e2', -176),
    attempt('c', 'e2', -32),
    attempt('d', 'e2', -31 - 59 / 60),
    attempt('e', 'e1', -152),
  );
  attempts.push(attempt('young', 'e1', -100), attempt('young', 'e2', -76));
  const rates = pilotRates({ ...blank(), attempts }, now, at(-300), now);
  expect(rates.return).toEqual({ numerator: 2, denominator: 6, rate: 2 / 6 });
  expect(rates.completion.rate).toBeNull();
});
test('primeira tentativa incorreta não vira acerto após repetição', () => {
  const starts = [{ id: 's', actorId: 'p', guideId: 'g', exerciseId: 'e1', at: at(-220) }];
  const attempts = [
    attempt('p', 'e1', -210),
    attempt('p', 'e2', -200, false),
    attempt('p', 'e2', -190, true),
  ];
  const result = pilotRates({ ...blank(), starts, attempts }, now, at(-300), now);
  expect(result.completion).toEqual({ numerator: 1, denominator: 1, rate: 1 });
  expect(result.secondCase).toEqual({ numerator: 0, denominator: 1, rate: 0 });
});
test('início da janela de 30 dias é incluso e o fim é excluído', () => {
  const attempts = Array.from({ length: 10 }, (_, i) => attempt(`p${i}`, 'e1', -720));
  expect(publicTopics({ ...blank(), attempts }, now)[0]?.people).toBe(10);
  expect(
    publicTopics(
      { ...blank(), attempts: attempts.map((a) => ({ ...a, at: at(-720 - 1 / 3600) })) },
      now,
    ),
  ).toEqual([]);
  expect(
    publicTopics({ ...blank(), attempts: attempts.map((a) => ({ ...a, at: now })) }, now),
  ).toEqual([]);
});
test('reconcilia coorte de referência com relógio fixo', () => {
  const starts = Array.from({ length: 100 }, (_, i) => ({
    id: `s${i}`,
    actorId: `p${i}`,
    guideId: 'g',
    exerciseId: 'e1',
    at: at(-400),
  }));
  const attempts = Array.from({ length: 60 }, (_, i) =>
    attempt(`p${i}`, 'e1', i < 48 ? -300 : -100),
  );
  for (let i = 0; i < 40; i++) attempts.push(attempt(`p${i}`, 'e2', i < 12 ? -260 : -290, i < 28));
  const result = pilotRates({ ...blank(), starts, attempts }, now, at(-500), now);
  expect(result.completion).toEqual({ numerator: 60, denominator: 100, rate: 0.6 });
  expect(result.secondCase).toEqual({ numerator: 28, denominator: 40, rate: 0.7 });
  expect(result.return).toEqual({ numerator: 12, denominator: 48, rate: 0.25 });
});

test('semanas usam segunda-feira em Cuiabá e excluem conclusão repetida', async () => {
  const { pilotWeeks } =
    await import('../src/modules/metrics/infrastructure/prisma-metrics.service.js');
  const { weeklyPeople } = await import('../src/modules/metrics/domain/pilot-calculations.js');
  const weeks = pilotWeeks(new Date('2026-12-21T05:00:00Z'), 'America/Cuiaba');
  expect(weeks[3]!.start.toISOString()).toBe('2026-12-21T04:00:00.000Z');
  const attempts = [attempt('p', 'e1', -500), attempt('p', 'e1', -2)];
  expect(weeklyPeople({ ...blank(), attempts }, now, at(-24), now)).toBe(0);
});
test('fuso do piloto é configurável e validado', async () => {
  const { loadApiEnv } = await import('../src/config/env.js');
  const base = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://u:p@localhost/test',
    REDIS_URL: 'redis://localhost:6379',
    AUTH_SECRET: 'test_secret_at_least_32_characters_long',
  };
  expect(
    loadApiEnv({ ...base, METRICS_TIME_ZONE: 'UTC' }, { loadDotEnv: false }).METRICS_TIME_ZONE,
  ).toBe('UTC');
  expect(() =>
    loadApiEnv({ ...base, METRICS_TIME_ZONE: 'Fuso/Invalido' }, { loadDotEnv: false }),
  ).toThrow();
});
