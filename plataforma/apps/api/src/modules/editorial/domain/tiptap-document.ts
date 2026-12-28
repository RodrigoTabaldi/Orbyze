export interface TiptapMark {
  readonly type: 'bold' | 'italic' | 'code' | 'link';
  readonly attrs?: Readonly<Record<string, unknown>>;
}

export interface TiptapNode {
  readonly type:
    | 'doc'
    | 'paragraph'
    | 'heading'
    | 'bulletList'
    | 'orderedList'
    | 'listItem'
    | 'blockquote'
    | 'codeBlock'
    | 'hardBreak'
    | 'horizontalRule'
    | 'embed'
    | 'text';
  readonly attrs?: Readonly<Record<string, unknown>>;
  readonly content?: readonly TiptapNode[];
  readonly marks?: readonly TiptapMark[];
  readonly text?: string;
}

export interface TiptapDocument extends TiptapNode {
  readonly type: 'doc';
  readonly content: readonly TiptapNode[];
}

export interface DocumentValidationIssue {
  readonly field: string;
  readonly message: string;
}

export type DocumentValidationResult =
  | {
      readonly ok: true;
      readonly document: TiptapDocument;
      readonly plainText: string;
      readonly wordCount: number;
      readonly readingMinutes: number;
    }
  | {
      readonly ok: false;
      readonly issues: readonly DocumentValidationIssue[];
    };

export const ALLOWED_TIPTAP_NODES = new Set<string>([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'codeBlock',
  'hardBreak',
  'horizontalRule',
  'embed',
  'text',
]);

export const ALLOWED_TIPTAP_MARKS = new Set<string>(['bold', 'italic', 'code', 'link']);

export const ALLOWED_EMBED_HOSTS = new Set<string>([
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
  'www.youtube.com',
  'youtube.com',
  'youtu.be',
  'player.vimeo.com',
  'vimeo.com',
]);

const MAX_DOCUMENT_DEPTH = 12;
const MAX_DOCUMENT_NODES = 2500;
const MAX_DOCUMENT_TEXT_CHARS = 120_000;
const SAFE_CODE_LANGUAGE = /^[a-z0-9_+#.-]{1,32}$/i;

/**
 * Sanitiza e valida URLs de links editoriais.
 * Permite apenas https://, http:// ou caminhos internos relativos começando com "/" (nunca "//").
 * Rejeita javascript:, data:, vbscript:, caracteres de controle e esquemas desconhecidos.
 */
export function sanitizeEditorialUrl(
  rawUrl: unknown,
  options: { allowRelative?: boolean } = {},
): string | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) {
    return null;
  }
  // Rejeita caracteres de controle ou quebras de linha
  // eslint-disable-next-line no-control-regex -- caracteres de controle são intencionalmente rejeitados.
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }

  if (options.allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    if (trimmed.includes('\\')) {
      return null;
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  return parsed.toString();
}

/**
 * Valida URL de conteúdo incorporado (embed) contra uma lista estrita de domínios HTTPS permitidos.
 * Nunca permite iframe arbitrário, HTML bruto ou esquemas inseguros.
 */
export function sanitizeEmbedUrl(rawUrl: unknown): { url: string; provider: string } | null {
  const safeUrl = sanitizeEditorialUrl(rawUrl, { allowRelative: false });
  if (!safeUrl) {
    return null;
  }

  const parsed = new URL(safeUrl);
  if (parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_EMBED_HOSTS.has(host)) {
    return null;
  }

  const provider = host.includes('vimeo') ? 'vimeo' : 'youtube';
  return { url: parsed.toString(), provider };
}

export function createEmptyTiptapDocument(): TiptapDocument {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [] }],
  };
}

export function validateAndSanitizeTiptapDocument(
  raw: unknown,
  fieldPrefix = 'document',
): DocumentValidationResult {
  const issues: DocumentValidationIssue[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      issues: [
        {
          field: fieldPrefix,
          message: 'O documento estruturado precisa ser um objeto JSON válido no formato Tiptap.',
        },
      ],
    };
  }

  const root = raw as Record<string, unknown>;
  if (root.type !== 'doc') {
    return {
      ok: false,
      issues: [
        {
          field: fieldPrefix,
          message: 'O nó raiz do documento estruturado deve ser do tipo "doc".',
        },
      ],
    };
  }

  let totalNodes = 0;
  let totalChars = 0;

  function sanitizeNode(nodeRaw: unknown, depth: number, path: string): TiptapNode | null {
    if (depth > MAX_DOCUMENT_DEPTH) {
      issues.push({
        field: path,
        message: `Profundidade máxima do documento (${MAX_DOCUMENT_DEPTH}) excedida.`,
      });
      return null;
    }

    totalNodes += 1;
    if (totalNodes > MAX_DOCUMENT_NODES) {
      issues.push({
        field: fieldPrefix,
        message: `Número máximo de blocos (${MAX_DOCUMENT_NODES}) excedido.`,
      });
      return null;
    }

    if (!nodeRaw || typeof nodeRaw !== 'object' || Array.isArray(nodeRaw)) {
      issues.push({
        field: path,
        message: 'Bloco inválido no documento estruturado.',
      });
      return null;
    }

    const obj = nodeRaw as Record<string, unknown>;
    const type = obj.type;
    if (typeof type !== 'string' || !ALLOWED_TIPTAP_NODES.has(type)) {
      issues.push({
        field: path,
        message: `Elemento "${String(type)}" não é permitido no editor estruturado da Orbyze.`,
      });
      return null;
    }

    if (type === 'text') {
      if (typeof obj.text !== 'string') {
        issues.push({
          field: path,
          message: 'Nó de texto precisa conter uma string válida.',
        });
        return null;
      }
      totalChars += obj.text.length;
      if (totalChars > MAX_DOCUMENT_TEXT_CHARS) {
        issues.push({
          field: fieldPrefix,
          message: `Limite máximo de ${MAX_DOCUMENT_TEXT_CHARS} caracteres excedido.`,
        });
        return null;
      }

      const sanitizedMarks: TiptapMark[] = [];
      if (obj.marks !== undefined) {
        if (!Array.isArray(obj.marks)) {
          issues.push({ field: path, message: 'Marcações de texto devem ser uma lista.' });
          return null;
        }
        for (let mIdx = 0; mIdx < obj.marks.length; mIdx += 1) {
          const markRaw = obj.marks[mIdx];
          if (!markRaw || typeof markRaw !== 'object' || Array.isArray(markRaw)) {
            issues.push({ field: `${path}.marks[${mIdx}]`, message: 'Marcação inválida.' });
            continue;
          }
          const markObj = markRaw as Record<string, unknown>;
          const markType = markObj.type;
          if (typeof markType !== 'string' || !ALLOWED_TIPTAP_MARKS.has(markType)) {
            issues.push({
              field: `${path}.marks[${mIdx}]`,
              message: `Formatação "${String(markType)}" não é permitida no editor editorial.`,
            });
            continue;
          }

          if (markType === 'link') {
            const rawAttrs =
              markObj.attrs && typeof markObj.attrs === 'object'
                ? (markObj.attrs as Record<string, unknown>)
                : {};
            const safeHref = sanitizeEditorialUrl(rawAttrs.href, { allowRelative: true });
            if (!safeHref) {
              issues.push({
                field: `${path}.marks[${mIdx}].href`,
                message:
                  'Link inválido ou inseguro. Use apenas URLs https://, http:// ou caminhos internos iniciados por "/".',
              });
              continue;
            }
            const isExternal = safeHref.startsWith('http://') || safeHref.startsWith('https://');
            sanitizedMarks.push({
              type: 'link',
              attrs: isExternal
                ? { href: safeHref, target: '_blank', rel: 'noopener noreferrer' }
                : { href: safeHref },
            });
          } else {
            sanitizedMarks.push({ type: markType as 'bold' | 'italic' | 'code' });
          }
        }
      }

      return sanitizedMarks.length > 0
        ? { type: 'text', text: obj.text, marks: sanitizedMarks }
        : { type: 'text', text: obj.text };
    }

    if (type === 'hardBreak' || type === 'horizontalRule') {
      return { type };
    }

    if (type === 'embed') {
      const rawAttrs =
        obj.attrs && typeof obj.attrs === 'object' ? (obj.attrs as Record<string, unknown>) : {};
      const safeEmbed = sanitizeEmbedUrl(rawAttrs.url);
      if (!safeEmbed) {
        issues.push({
          field: path,
          message:
            'Conteúdo incorporado bloqueado: apenas URLs HTTPS de provedores autorizados (YouTube ou Vimeo) são permitidas.',
        });
        return null;
      }
      const rawTitle = typeof rawAttrs.title === 'string' ? rawAttrs.title.trim() : '';
      return {
        type: 'embed',
        attrs: {
          url: safeEmbed.url,
          provider: safeEmbed.provider,
          title: rawTitle.slice(0, 160) || 'Mídia incorporada',
        },
      };
    }

    let sanitizedAttrs: Record<string, unknown> | undefined;
    if (type === 'heading') {
      const rawAttrs =
        obj.attrs && typeof obj.attrs === 'object' ? (obj.attrs as Record<string, unknown>) : {};
      const level = Number(rawAttrs.level);
      if (level !== 2 && level !== 3) {
        issues.push({
          field: path,
          message: 'Títulos internos do corpo devem usar nível 2 (H2) ou 3 (H3).',
        });
        return null;
      }
      sanitizedAttrs = { level };
    } else if (type === 'codeBlock') {
      const rawAttrs =
        obj.attrs && typeof obj.attrs === 'object' ? (obj.attrs as Record<string, unknown>) : {};
      const language = typeof rawAttrs.language === 'string' ? rawAttrs.language.trim() : '';
      if (language.length > 0 && SAFE_CODE_LANGUAGE.test(language)) {
        sanitizedAttrs = { language: language.toLowerCase() };
      } else {
        sanitizedAttrs = { language: null };
      }
    }

    const sanitizedChildren: TiptapNode[] = [];
    if (obj.content !== undefined) {
      if (!Array.isArray(obj.content)) {
        issues.push({ field: path, message: 'Conteúdo filho do bloco deve ser uma lista.' });
        return null;
      }
      for (let i = 0; i < obj.content.length; i += 1) {
        const child = sanitizeNode(obj.content[i], depth + 1, `${path}.content[${i}]`);
        if (child) {
          sanitizedChildren.push(child);
        }
      }
    }

    return {
      type: type as TiptapNode['type'],
      ...(sanitizedAttrs ? { attrs: sanitizedAttrs } : {}),
      ...(sanitizedChildren.length > 0 || type === 'doc' ? { content: sanitizedChildren } : {}),
    };
  }

  const sanitizedRoot = sanitizeNode(root, 0, fieldPrefix);
  if (issues.length > 0 || !sanitizedRoot || sanitizedRoot.type !== 'doc') {
    return {
      ok: false,
      issues:
        issues.length > 0
          ? issues
          : [{ field: fieldPrefix, message: 'Documento estruturado inválido.' }],
    };
  }

  const normalizedDoc: TiptapDocument = {
    type: 'doc',
    content: sanitizedRoot.content ?? [],
  };
  const plainText = extractPlainTextFromDocument(normalizedDoc);
  const wordCount = countWordsInPlainText(plainText);
  const readingMinutes = calculateReadingMinutes(wordCount);

  return {
    ok: true,
    document: normalizedDoc,
    plainText,
    wordCount,
    readingMinutes,
  };
}

export function extractPlainTextFromDocument(node: TiptapNode): string {
  if (node.type === 'text') {
    return node.text ?? '';
  }
  if (node.type === 'hardBreak') {
    return '\n';
  }
  if (node.type === 'horizontalRule') {
    return '\n';
  }
  if (node.type === 'embed') {
    const title = typeof node.attrs?.title === 'string' ? node.attrs.title : '';
    return title;
  }

  const children = node.content ?? [];
  const isBlockContainer =
    node.type === 'doc' ||
    node.type === 'blockquote' ||
    node.type === 'bulletList' ||
    node.type === 'orderedList' ||
    node.type === 'listItem';

  const parts = children.map((child) => extractPlainTextFromDocument(child));
  return isBlockContainer ? parts.join('\n') : parts.join('');
}

export function countWordsInPlainText(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) {
    return 0;
  }
  const tokens = cleaned.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token));
  return tokens.length;
}

export function calculateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(wordCount / 200));
}

export function documentToMarkdown(doc: TiptapDocument): string {
  function renderInline(nodes: readonly TiptapNode[] = []): string {
    return nodes
      .map((node) => {
        if (node.type === 'hardBreak') {
          return '  \n';
        }
        if (node.type !== 'text') {
          return extractPlainTextFromDocument(node);
        }
        let text = node.text ?? '';
        for (const mark of node.marks ?? []) {
          if (mark.type === 'code') {
            text = `\`${text}\``;
          } else if (mark.type === 'bold') {
            text = `**${text}**`;
          } else if (mark.type === 'italic') {
            text = `*${text}*`;
          } else if (mark.type === 'link' && typeof mark.attrs?.href === 'string') {
            text = `[${text}](${mark.attrs.href})`;
          }
        }
        return text;
      })
      .join('');
  }

  function renderBlock(node: TiptapNode): string {
    switch (node.type) {
      case 'heading': {
        const level = node.attrs?.level === 3 ? 3 : 2;
        return `${'#'.repeat(level)} ${renderInline(node.content)}`;
      }
      case 'paragraph':
        return renderInline(node.content);
      case 'blockquote':
        return (node.content ?? [])
          .map((child) => renderBlock(child))
          .join('\n')
          .split('\n')
          .map((line) => `> ${line}`)
          .join('\n');
      case 'bulletList':
        return (node.content ?? [])
          .map((item) => `- ${(item.content ?? []).map(renderBlock).join(' ')}`)
          .join('\n');
      case 'orderedList':
        return (node.content ?? [])
          .map((item, idx) => `${idx + 1}. ${(item.content ?? []).map(renderBlock).join(' ')}`)
          .join('\n');
      case 'codeBlock': {
        const lang = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
        return `\`\`\`${lang}\n${renderInline(node.content)}\n\`\`\``;
      }
      case 'horizontalRule':
        return '---';
      case 'embed': {
        const title = typeof node.attrs?.title === 'string' ? node.attrs.title : 'Mídia';
        const url = typeof node.attrs?.url === 'string' ? node.attrs.url : '';
        return `[${title}](${url})`;
      }
      default:
        return extractPlainTextFromDocument(node);
    }
  }

  return doc.content
    .map((block) => renderBlock(block))
    .filter((section) => section.trim().length > 0)
    .join('\n\n');
}

export function markdownToTiptapDocument(markdown: string): TiptapDocument {
  const trimmed = markdown.trim();
  if (!trimmed) {
    return createEmptyTiptapDocument();
  }

  const blocks = trimmed.split(/\r?\n\r?\n+/);
  const content: TiptapNode[] = [];

  for (const block of blocks) {
    const clean = block.trim();
    if (!clean) {
      continue;
    }
    if (clean.startsWith('### ')) {
      content.push({
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: clean.slice(4).trim() }],
      });
    } else if (clean.startsWith('## ')) {
      content.push({
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: clean.slice(3).trim() }],
      });
    } else if (clean.startsWith('> ')) {
      content.push({
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: clean.replace(/^>\s?/gm, '').trim() }],
          },
        ],
      });
    } else if (clean === '---') {
      content.push({ type: 'horizontalRule' });
    } else {
      content.push({
        type: 'paragraph',
        content: [{ type: 'text', text: clean }],
      });
    }
  }

  return {
    type: 'doc',
    content: content.length > 0 ? content : [{ type: 'paragraph', content: [] }],
  };
}
