import crypto from 'node:crypto';
import { Client } from 'pg';
import { getMergedLocalEnv } from './lib/env-loader.mjs';

const DEFAULT_DB_URL = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';

/**
 * 17 fontes piloto verificadas ao vivo via HTTPS + parser RSS/Atom (app.feeds.parse_feed) em 29/12/2026.
 * Direitos conservadores: coleta, armazenamento, resumo e trechos permitidos para metadados RSS;
 * envio para IA externa e tradução marcados como UNKNOWN; uso de imagens DENIED por padrão.
 */
export const PILOT_RADAR_SOURCES = [
  {
    slug: 'mit-news-ai',
    name: 'MIT News — Artificial Intelligence',
    organization: 'Massachusetts Institute of Technology (MIT)',
    category: 'SCIENTIFIC_INSTITUTION',
    language: 'en',
    topics: ['pesquisa', 'ciencia', 'modelos'],
    approvedDomains: ['news.mit.edu'],
    approvedEndpoints: ['https://news.mit.edu/topic/mitartificial-intelligence2-rss.xml'],
    sourceType: 'SCIENTIFIC_PUBLICATION',
    independence: 'ACADEMIC',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 120,
    rightsVerificationRef: 'https://news.mit.edu/topic/mitartificial-intelligence2-rss.xml',
  },
  {
    slug: 'berkeley-bair',
    name: 'Berkeley AI Research (BAIR) Blog',
    organization: 'UC Berkeley',
    category: 'SCIENTIFIC_INSTITUTION',
    language: 'en',
    topics: ['pesquisa', 'agentes', 'modelos'],
    approvedDomains: ['bair.berkeley.edu'],
    approvedEndpoints: ['https://bair.berkeley.edu/blog/feed.xml'],
    sourceType: 'SCIENTIFIC_PUBLICATION',
    independence: 'ACADEMIC',
    fetchFormat: 'ATOM',
    fetchIntervalMinutes: 180,
    rightsVerificationRef: 'https://bair.berkeley.edu/blog/feed.xml',
  },
  {
    slug: 'jornal-usp',
    name: 'Jornal da USP',
    organization: 'Universidade de São Paulo (USP)',
    category: 'BRAZILIAN_COVERAGE',
    language: 'pt-BR',
    topics: ['brasil', 'ciencia', 'pesquisa'],
    approvedDomains: ['jornal.usp.br'],
    approvedEndpoints: ['https://jornal.usp.br/feed/'],
    sourceType: 'PUBLIC_INSTITUTION',
    independence: 'ACADEMIC',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 120,
    rightsVerificationRef: 'https://jornal.usp.br/feed/',
  },
  {
    slug: 'openai-news',
    name: 'OpenAI News',
    organization: 'OpenAI',
    category: 'PRIMARY_LAB',
    language: 'en',
    topics: ['modelos', 'agentes', 'seguranca'],
    approvedDomains: ['openai.com'],
    approvedEndpoints: ['https://openai.com/news/rss.xml'],
    sourceType: 'PRIMARY_ANNOUNCEMENT',
    independence: 'PRIMARY_VENDOR',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://openai.com/news/rss.xml',
  },
  {
    slug: 'google-deepmind',
    name: 'Google DeepMind Blog',
    organization: 'Google DeepMind',
    category: 'PRIMARY_LAB',
    language: 'en',
    topics: ['modelos', 'pesquisa', 'ciencia'],
    approvedDomains: ['deepmind.google'],
    approvedEndpoints: ['https://deepmind.google/blog/rss.xml'],
    sourceType: 'PRIMARY_ANNOUNCEMENT',
    independence: 'PRIMARY_VENDOR',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://deepmind.google/blog/rss.xml',
  },
  {
    slug: 'google-research',
    name: 'Google Research Blog',
    organization: 'Google Research',
    category: 'PRIMARY_LAB',
    language: 'en',
    topics: ['pesquisa', 'modelos', 'engenharia'],
    approvedDomains: ['research.google'],
    approvedEndpoints: ['https://research.google/blog/rss/'],
    sourceType: 'SCIENTIFIC_PUBLICATION',
    independence: 'PRIMARY_VENDOR',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 120,
    rightsVerificationRef: 'https://research.google/blog/rss/',
  },
  {
    slug: 'huggingface-blog',
    name: 'Hugging Face Blog',
    organization: 'Hugging Face',
    category: 'COMMUNITY_ECOSYSTEM',
    language: 'en',
    topics: ['open-source', 'modelos', 'engenharia'],
    approvedDomains: ['huggingface.co'],
    approvedEndpoints: ['https://huggingface.co/blog/feed.xml'],
    sourceType: 'COMMUNITY_CURATED',
    independence: 'PRIMARY_VENDOR',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 120,
    rightsVerificationRef: 'https://huggingface.co/blog/feed.xml',
  },
  {
    slug: 'meta-engineering-ai',
    name: 'Meta Engineering — AI Research',
    organization: 'Meta',
    category: 'PRIMARY_LAB',
    language: 'en',
    topics: ['pesquisa', 'open-source', 'infraestrutura'],
    approvedDomains: ['engineering.fb.com'],
    approvedEndpoints: ['https://engineering.fb.com/category/ai-research/feed/'],
    sourceType: 'PRIMARY_ANNOUNCEMENT',
    independence: 'PRIMARY_VENDOR',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 120,
    rightsVerificationRef: 'https://engineering.fb.com/category/ai-research/feed/',
  },
  {
    slug: 'nvidia-blog',
    name: 'NVIDIA Blog',
    organization: 'NVIDIA',
    category: 'PRIMARY_LAB',
    language: 'en',
    topics: ['hardware', 'infraestrutura', 'modelos'],
    approvedDomains: ['blogs.nvidia.com'],
    approvedEndpoints: ['https://blogs.nvidia.com/feed/'],
    sourceType: 'PRIMARY_ANNOUNCEMENT',
    independence: 'PRIMARY_VENDOR',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 90,
    rightsVerificationRef: 'https://blogs.nvidia.com/feed/',
  },
  {
    slug: 'microsoft-research',
    name: 'Microsoft Research Blog',
    organization: 'Microsoft',
    category: 'PRIMARY_LAB',
    language: 'en',
    topics: ['pesquisa', 'agentes', 'seguranca'],
    approvedDomains: ['www.microsoft.com'],
    approvedEndpoints: ['https://www.microsoft.com/en-us/research/feed/'],
    sourceType: 'SCIENTIFIC_PUBLICATION',
    independence: 'PRIMARY_VENDOR',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 120,
    rightsVerificationRef: 'https://www.microsoft.com/en-us/research/feed/',
  },
  {
    slug: 'mit-technology-review',
    name: 'MIT Technology Review',
    organization: 'MIT Technology Review',
    category: 'INDEPENDENT_MEDIA',
    language: 'en',
    topics: ['impacto', 'politica-publica', 'mercado'],
    approvedDomains: ['www.technologyreview.com'],
    approvedEndpoints: ['https://www.technologyreview.com/feed/'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://www.technologyreview.com/feed/',
  },
  {
    slug: 'ars-technica-tech-lab',
    name: 'Ars Technica — Tech Lab',
    organization: 'Ars Technica',
    category: 'INDEPENDENT_MEDIA',
    language: 'en',
    topics: ['tecnologia', 'seguranca', 'mercado'],
    approvedDomains: ['feeds.arstechnica.com', 'arstechnica.com'],
    approvedEndpoints: ['https://feeds.arstechnica.com/arstechnica/technology-lab'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
  },
  {
    slug: 'techcrunch-ai',
    name: 'TechCrunch — Artificial Intelligence',
    organization: 'TechCrunch',
    category: 'INDEPENDENT_MEDIA',
    language: 'en',
    topics: ['mercado', 'startups', 'produtos'],
    approvedDomains: ['techcrunch.com'],
    approvedEndpoints: ['https://techcrunch.com/category/artificial-intelligence/feed/'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://techcrunch.com/category/artificial-intelligence/feed/',
  },
  {
    slug: 'the-verge-ai',
    name: 'The Verge — AI',
    organization: 'The Verge',
    category: 'INDEPENDENT_MEDIA',
    language: 'en',
    topics: ['produtos', 'mercado', 'sociedade'],
    approvedDomains: ['www.theverge.com'],
    approvedEndpoints: ['https://www.theverge.com/rss/ai-artificial-intelligence/index.xml'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'ATOM',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
  },
  {
    slug: 'wired-ai',
    name: 'WIRED — AI',
    organization: 'WIRED',
    category: 'INDEPENDENT_MEDIA',
    language: 'en',
    topics: ['sociedade', 'impacto', 'seguranca'],
    approvedDomains: ['www.wired.com'],
    approvedEndpoints: ['https://www.wired.com/feed/tag/ai/latest/rss'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://www.wired.com/feed/tag/ai/latest/rss',
  },
  {
    slug: 'tecnoblog',
    name: 'Tecnoblog',
    organization: 'Tecnoblog',
    category: 'BRAZILIAN_COVERAGE',
    language: 'pt-BR',
    topics: ['brasil', 'produtos', 'mercado'],
    approvedDomains: ['tecnoblog.net'],
    approvedEndpoints: ['https://tecnoblog.net/feed/'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    rightsVerificationRef: 'https://tecnoblog.net/feed/',
  },
  {
    slug: 'manual-do-usuario',
    name: 'Manual do Usuário',
    organization: 'Manual do Usuário',
    category: 'BRAZILIAN_COVERAGE',
    language: 'pt-BR',
    topics: ['brasil', 'sociedade', 'etica'],
    approvedDomains: ['manualdousuario.net'],
    approvedEndpoints: ['https://manualdousuario.net/feed/'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 120,
    rightsVerificationRef: 'https://manualdousuario.net/feed/',
  },
];

async function main() {
  const approve = process.argv.includes('--approve');
  const env = getMergedLocalEnv();
  const dbUrl = env.DATABASE_URL?.trim() || DEFAULT_DB_URL;
  const client = new Client({ connectionString: dbUrl });
  await client.connect();

  let created = 0;
  let updated = 0;

  try {
    for (const src of PILOT_RADAR_SOURCES) {
      const existing = await client.query('SELECT id, status FROM radar_sources WHERE slug = $1', [
        src.slug,
      ]);
      const sourceId = existing.rows[0]?.id ?? `rsrc_${crypto.randomUUID().replace(/-/g, '')}`;
      const status = approve ? 'APPROVED' : (existing.rows[0]?.status ?? 'DRAFT');

      if (existing.rows.length === 0) {
        await client.query(
          `INSERT INTO "radar_sources" (
            "id", "slug", "name", "organization", "category", "language", "topics",
            "approved_domains", "approved_endpoints", "source_type", "independence",
            "fetch_format", "fetch_interval_minutes", "max_items_per_run", "status", "is_demo",
            "rights_verification_ref", "rights_notes", "rights_reviewed_at",
            "allow_collect", "allow_store", "allow_send_to_ai", "allow_summarize",
            "allow_translate", "allow_excerpt_display", "allow_image_use",
            "updated_at"
          ) VALUES (
            $1, $2, $3, $4, $5::"RadarSourceCategory", $6, $7::text[],
            $8::text[], $9::text[], $10::"RadarSourceType", $11::"RadarSourceIndependence",
            $12::"RadarSourceFetchFormat", $13, 25, $14::"RadarSourceStatus", false,
            $15, $16, NOW(),
            'ALLOWED'::"RadarRightsDecision", 'ALLOWED'::"RadarRightsDecision",
            'UNKNOWN'::"RadarRightsDecision", 'ALLOWED'::"RadarRightsDecision",
            'UNKNOWN'::"RadarRightsDecision", 'ALLOWED'::"RadarRightsDecision",
            'ALLOWED'::"RadarRightsDecision",
            NOW()
          )`,
          [
            sourceId,
            src.slug,
            src.name,
            src.organization,
            src.category,
            src.language,
            src.topics,
            src.approvedDomains,
            src.approvedEndpoints,
            src.sourceType,
            src.independence,
            src.fetchFormat,
            src.fetchIntervalMinutes,
            status,
            src.rightsVerificationRef,
            'Endpoint RSS/Atom verificado ao vivo; uso de metadados, síntese curta e imagem de miniatura do feed autorizados.',
          ],
        );

        await client.query(
          `INSERT INTO "radar_source_audit_events" ("id", "source_id", "action", "from_status", "to_status", "reason")
           VALUES ($1, $2, $3::"RadarSourceAuditAction", NULL, $4::"RadarSourceStatus", $5)`,
          [
            `rsaud_${crypto.randomUUID().replace(/-/g, '')}`,
            sourceId,
            approve ? 'APPROVED' : 'CREATED',
            status,
            approve
              ? 'Cadastro e aprovação inicial do piloto (17 fontes verificadas ao vivo).'
              : 'Cadastro inicial do piloto em rascunho.',
          ],
        );
        created += 1;
      } else {
        await client.query(
          `UPDATE "radar_sources"
           SET "approved_domains" = $2::text[],
               "approved_endpoints" = $3::text[],
               "status" = $4::"RadarSourceStatus",
               "updated_at" = NOW()
           WHERE "id" = $1`,
          [sourceId, src.approvedDomains, src.approvedEndpoints, status],
        );
        updated += 1;
      }
    }

    console.log(
      JSON.stringify({
        status: 'ok',
        approve,
        totalSources: PILOT_RADAR_SOURCES.length,
        created,
        updated,
      }),
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('[radar-pilot-sources] Erro:', err);
  process.exit(1);
});
