import { proxyRequestToApi } from '@/lib/proxy-to-api';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ all: string[] }>;
};

async function handle(request: Request, context: RouteContext): Promise<Response> {
  const { all } = await context.params;
  const subPath = all.map((segment) => encodeURIComponent(segment)).join('/');
  return proxyRequestToApi(request, `/api/auth/${subPath}`);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
