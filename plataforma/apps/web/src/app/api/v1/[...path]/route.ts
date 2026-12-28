import { proxyRequestToApi } from '@/lib/proxy-to-api';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function handle(request: Request, context: RouteContext): Promise<Response> {
  const { path } = await context.params;
  const subPath = path.map((segment) => encodeURIComponent(segment)).join('/');
  return proxyRequestToApi(request, `/api/v1/${subPath}`);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
