export type CommunityCursorScope = 'roots' | 'replies' | 'hub';

export interface DecodedTimeIdCursor {
  readonly scope: CommunityCursorScope;
  readonly timestamp: Date;
  readonly id: string;
}

export class InvalidCommunityCursorError extends Error {
  constructor(message = 'Cursor de paginação do Hub inválido.') {
    super(message);
    this.name = 'InvalidCommunityCursorError';
  }
}

export function encodeCommunityCursor(input: {
  readonly scope: CommunityCursorScope;
  readonly timestamp: Date;
  readonly id: string;
}): string {
  return Buffer.from(
    JSON.stringify({
      v: 1,
      s: input.scope,
      t: input.timestamp.toISOString(),
      i: input.id,
    }),
    'utf8',
  ).toString('base64url');
}

export function decodeCommunityCursor(
  raw: string,
  expectedScope: CommunityCursorScope,
): DecodedTimeIdCursor {
  try {
    const json = Buffer.from(raw, 'base64url').toString('utf8');
    const parsed = JSON.parse(json) as { v?: unknown; s?: unknown; t?: unknown; i?: unknown };
    if (
      parsed.v !== 1 ||
      parsed.s !== expectedScope ||
      typeof parsed.t !== 'string' ||
      typeof parsed.i !== 'string' ||
      parsed.i.trim().length === 0
    ) {
      throw new InvalidCommunityCursorError();
    }
    const timestamp = new Date(parsed.t);
    if (Number.isNaN(timestamp.getTime())) {
      throw new InvalidCommunityCursorError();
    }
    return {
      scope: expectedScope,
      timestamp,
      id: parsed.i,
    };
  } catch (error) {
    if (error instanceof InvalidCommunityCursorError) {
      throw error;
    }
    throw new InvalidCommunityCursorError();
  }
}
