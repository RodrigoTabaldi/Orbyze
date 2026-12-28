/**
 * Remove marcações de editor (HTML/Tiptap e Markdown) preservando apenas o texto visível
 * para cálculo fiel de tempo de leitura.
 */
export function extractVisibleText(rawMarkup: string): string {
  if (!rawMarkup) {
    return '';
  }

  return (
    rawMarkup
      // Remove comentários HTML e blocos <script>/<style>
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      // Preserva texto alternativo de imagens Markdown: ![alt](url) -> alt
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
      // Preserva rótulo visível de links Markdown: [label](url) -> label
      .replace(/\[([^\]]+)\]\([^)]*\)/g, ' $1 ')
      // Remove cercas de blocos de código ```lang e ```
      .replace(/```[^\n]*\n?/g, ' ')
      // Remove tags HTML/Tiptap
      .replace(/<[^>]+>/g, ' ')
      // Remove prefixos e símbolos puramente estruturais de Markdown
      .replace(/^\s{0,3}(?:#{1,6}|>+|\*|-|\+|\d+\.)\s+/gm, ' ')
      .replace(/[*_~`|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

const VISIBLE_WORD_REGEX = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

export function countVisibleWords(rawMarkup: string): number {
  const visible = extractVisibleText(rawMarkup);
  if (!visible) {
    return 0;
  }
  const matches = visible.match(VISIBLE_WORD_REGEX);
  return matches ? matches.length : 0;
}

/**
 * Calcula tempo estimado de leitura: palavras visíveis / 200,
 * arredondado para cima com mínimo de 1 minuto (200 -> 1 min, 201 -> 2 min).
 */
export function calculateReadingMinutes(rawMarkup: string): number {
  const words = countVisibleWords(rawMarkup);
  if (words <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Exibe a data de revisão somente quando ela existir e for posterior à data de publicação.
 */
export function resolveApplicableReviewedAt(
  publishedAt: Date | null,
  reviewedAt: Date | null,
): string | null {
  if (!publishedAt || !reviewedAt) {
    return null;
  }
  const pubMs = publishedAt.getTime();
  const revMs = reviewedAt.getTime();
  if (Number.isNaN(pubMs) || Number.isNaN(revMs)) {
    return null;
  }
  return revMs > pubMs ? reviewedAt.toISOString() : null;
}
