import type { MetadataRoute } from 'next';
import { fetchConceptGraph, fetchPublishedArticles, fetchPublishedGuides } from '@/lib/api-client';
import { loadWebEnv } from '@/config/env';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = loadWebEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/buscar`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/radar`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/atlas`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/academy`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/labs`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
  ];

  const dynamicEntries: MetadataRoute.Sitemap = [];

  try {
    const [articlesRes, conceptsRes, guidesRes] = await Promise.allSettled([
      fetchPublishedArticles({ limit: 50 }),
      fetchConceptGraph({ view: 'graph' }),
      fetchPublishedGuides(),
    ]);

    if (articlesRes.status === 'fulfilled' && articlesRes.value.result.ok) {
      for (const item of articlesRes.value.result.data.items) {
        dynamicEntries.push({
          url: `${baseUrl}/radar/${item.slug}`,
          lastModified: item.publishedAt ? new Date(item.publishedAt) : now,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    }

    if (conceptsRes.status === 'fulfilled' && conceptsRes.value.result.ok) {
      for (const node of conceptsRes.value.result.data.nodes) {
        dynamicEntries.push({
          url: `${baseUrl}/atlas/${node.slug}`,
          lastModified: now,
          changeFrequency: 'monthly',
          priority: 0.7,
        });
      }
    }

    if (guidesRes.status === 'fulfilled' && guidesRes.value.result.ok) {
      for (const guide of guidesRes.value.result.data.items) {
        dynamicEntries.push({
          url: `${baseUrl}/academy/${guide.slug}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.8,
        });
      }
    }
  } catch {
    // Fallback to static routes if backend is unreachable during build
  }

  return [...staticRoutes, ...dynamicEntries];
}
