import { headers } from 'next/headers';
import {
  createOrbyzePublicClient,
  type PublicExerciseDetail,
  type PublicExerciseSummary,
} from '@orbyze/contracts';
import { loadWebEnv } from '../config/env';

async function buildForwardHeaders(): Promise<Record<string, string>> {
  const incomingHeaders = await headers();
  const result: Record<string, string> = {};
  const cookieHeader = incomingHeaders.get('cookie');
  if (cookieHeader) {
    result.cookie = cookieHeader;
  }
  const requestId = incomingHeaders.get('x-request-id');
  if (requestId) {
    result['x-request-id'] = requestId;
  }
  return result;
}

export async function getServerExercises(): Promise<{
  items: PublicExerciseSummary[];
  error: string | null;
}> {
  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 3000,
  });

  const forwarded = await buildForwardHeaders();
  const result = await client.listPublishedExercises({ headers: forwarded });
  if (!result.ok) {
    return {
      items: [],
      error: result.errorMessage,
    };
  }
  return {
    items: result.data.items,
    error: null,
  };
}

export async function getServerExerciseDetail(slug: string): Promise<{
  exercise: PublicExerciseDetail | null;
  notFound: boolean;
  error: string | null;
}> {
  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 3000,
  });

  const forwarded = await buildForwardHeaders();
  const result = await client.getPublishedExercise(slug, { headers: forwarded });
  if (!result.ok) {
    if (result.httpStatus === 404) {
      return { exercise: null, notFound: true, error: null };
    }
    return { exercise: null, notFound: false, error: result.errorMessage };
  }

  return {
    exercise: result.data,
    notFound: false,
    error: null,
  };
}
