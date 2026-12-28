/** Pure pilot calculations. Input records must already exclude ineligible activity. */
export interface PracticeStart {
  id: string;
  actorId: string;
  guideId: string;
  exerciseId: string;
  at: Date;
}
export interface PracticeAttempt {
  id: string;
  actorId: string;
  guideId: string;
  exerciseId: string;
  position: number;
  topicId: string | null;
  correct: boolean;
  at: Date;
}
export interface PilotInput {
  starts: readonly PracticeStart[];
  attempts: readonly PracticeAttempt[];
  imports: Readonly<Record<string, string>>;
}
export interface Fraction {
  numerator: number;
  denominator: number;
  rate: number | null;
}
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function canonical(id: string, imports: Readonly<Record<string, string>>): string {
  const seen = new Set<string>();
  let current = id;
  while (imports[current]) {
    if (seen.has(current)) throw new Error('Ciclo de importação de atores');
    seen.add(current);
    current = imports[current]!;
  }
  return current;
}
function ordered<T extends { at: Date; id: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id));
}
function fraction(numerator: number, denominator: number): Fraction {
  return { numerator, denominator, rate: denominator ? numerator / denominator : null };
}
function normalized(input: PilotInput, now: Date) {
  const starts = ordered(input.starts.filter((row) => row.at < now)).map((row) => ({
    ...row,
    actorId: canonical(row.actorId, input.imports),
  }));
  const attempts = ordered(input.attempts.filter((row) => row.at < now)).map((row) => ({
    ...row,
    actorId: canonical(row.actorId, input.imports),
  }));
  // A valid persisted attempt is a completion; retain only the first per person/exercise.
  const seen = new Set<string>();
  const completions = attempts.filter((row) => {
    const key = JSON.stringify([row.actorId, row.exerciseId]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { starts, attempts, completions };
}

export function publicTopics(input: PilotInput, now: Date): { topicId: string; people: number }[] {
  const { completions } = normalized(input, now);
  const topics = new Map<string, Set<string>>();
  // Each exercise's first completion may predate the window; later valid attempts are
  // not new completions, so only first completions are eligible.
  for (const row of completions) {
    if (!row.topicId || row.at.getTime() < now.getTime() - 30 * DAY) continue;
    const people = topics.get(row.topicId) ?? new Set<string>();
    people.add(row.actorId);
    topics.set(row.topicId, people);
  }
  return [...topics]
    .filter(([, people]) => people.size >= 10)
    .map(([topicId, people]) => ({ topicId, people: people.size }))
    .sort((a, b) => b.people - a.people || a.topicId.localeCompare(b.topicId));
}

export function pilotRates(input: PilotInput, now: Date, cohortStart: Date, cohortEnd: Date) {
  const { starts, attempts, completions } = normalized(input, now);
  const firstStart = new Map<string, PracticeStart>();
  for (const row of starts) if (!firstStart.has(row.actorId)) firstStart.set(row.actorId, row);
  let starters = 0,
    finished = 0,
    secondTried = 0,
    secondCorrect = 0;
  for (const start of firstStart.values()) {
    if (start.at < cohortStart || start.at >= cohortEnd) continue;
    starters++;
    if (
      completions.some(
        (row) =>
          row.actorId === start.actorId &&
          row.exerciseId === start.exerciseId &&
          row.at >= start.at,
      )
    )
      finished++;
    const second = attempts.find(
      (row) => row.actorId === start.actorId && row.guideId === start.guideId && row.position === 2,
    );
    if (second) {
      secondTried++;
      if (second.correct) secondCorrect++;
    }
  }
  const firstCompletion = new Map<string, PracticeAttempt>();
  for (const row of completions)
    if (!firstCompletion.has(row.actorId)) firstCompletion.set(row.actorId, row);
  let observed = 0,
    returned = 0;
  for (const first of firstCompletion.values()) {
    if (
      first.at < cohortStart ||
      first.at >= cohortEnd ||
      now.getTime() - first.at.getTime() < 168 * HOUR
    )
      continue;
    observed++;
    if (
      completions.some(
        (row) =>
          row.actorId === first.actorId &&
          row.exerciseId !== first.exerciseId &&
          row.at.getTime() - first.at.getTime() >= 24 * HOUR &&
          row.at.getTime() - first.at.getTime() <= 168 * HOUR,
      )
    )
      returned++;
  }
  return {
    completion: fraction(finished, starters),
    secondCase: fraction(secondCorrect, secondTried),
    return: fraction(returned, observed),
  };
}

export function weeklyPeople(input: PilotInput, now: Date, start: Date, end: Date): number {
  return new Set(
    normalized(input, now)
      .completions.filter((row) => row.at >= start && row.at < end)
      .map((row) => row.actorId),
  ).size;
}
