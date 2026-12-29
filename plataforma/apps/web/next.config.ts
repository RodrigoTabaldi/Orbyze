import type { NextConfig } from 'next';

const PUBLIC_PAGE_HEADERS = [
  {
    key: 'Cache-Control',
    value: 'public, max-age=15, s-maxage=60, stale-while-revalidate=300',
  },
  {
    key: 'Surrogate-Control',
    value: 'max-age=120, stale-while-revalidate=600, stale-if-error=3600',
  },
];

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@orbyze/contracts'],
  experimental: {
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
    optimizePackageImports: [
      '@radix-ui/react-dialog',
      '@xyflow/react',
      '@tiptap/react',
      '@tiptap/starter-kit',
    ],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/brand/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, s-maxage=604800, immutable' },
          { key: 'Surrogate-Control', value: 'max-age=604800, stale-if-error=86400' },
          { key: 'Surrogate-Key', value: 'orbyze-assets' },
        ],
      },
      {
        source: '/',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-home' },
        ],
      },
      {
        source: '/radar/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-radar' },
        ],
      },
      {
        source: '/atlas/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-atlas' },
        ],
      },
      {
        source: '/academy/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-academy' },
        ],
      },
      {
        source: '/tools/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-tools' },
        ],
      },
      {
        source: '/labs/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-labs' },
        ],
      },
      {
        source: '/hub/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-hub' },
        ],
      },
      {
        source: '/insights/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-insights' },
        ],
      },
      {
        source: '/buscar/:sub*',
        headers: [
          ...PUBLIC_PAGE_HEADERS,
          { key: 'Surrogate-Key', value: 'orbyze-public orbyze-search' },
        ],
      },
      {
        source:
          '/:path(meu-espaco|conta|admin|entrar|cadastro|recuperar-senha|redefinir-senha)/:sub*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
          { key: 'Surrogate-Control', value: 'no-store' },
        ],
      },
      {
        source: '/api/internal/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
          { key: 'Surrogate-Control', value: 'no-store' },
        ],
      },
    ];
  },
};

export default nextConfig;
