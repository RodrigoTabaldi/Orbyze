import * as React from 'react';

interface TiptapMarkLike {
  type?: string;
  attrs?: Record<string, unknown>;
}

interface TiptapNodeLike {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNodeLike[];
  marks?: TiptapMarkLike[];
  text?: string;
}

function hasControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

function sanitizeRenderHref(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || hasControlChars(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function renderInlineNodes(nodes: TiptapNodeLike[] = [], keyPrefix = 'in'): React.ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (node.type === 'hardBreak') {
      return <br key={key} />;
    }
    if (node.type !== 'text') {
      return null;
    }

    let content: React.ReactNode = node.text ?? '';
    for (const mark of node.marks ?? []) {
      if (mark.type === 'code') {
        content = (
          <code className="rounded bg-[#F2F2F2] px-1 py-0.5 font-mono text-sm">{content}</code>
        );
      } else if (mark.type === 'bold') {
        content = <strong>{content}</strong>;
      } else if (mark.type === 'italic') {
        content = <em>{content}</em>;
      } else if (mark.type === 'link') {
        const href = sanitizeRenderHref(mark.attrs?.href);
        if (href) {
          const isExternal = href.startsWith('http://') || href.startsWith('https://');
          content = (
            <a
              href={href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="underline underline-offset-4 hover:text-[#242424]"
            >
              {content}
            </a>
          );
        }
      }
    }

    return <React.Fragment key={key}>{content}</React.Fragment>;
  });
}

function renderBlockNode(node: TiptapNodeLike, key: string): React.ReactNode {
  switch (node.type) {
    case 'paragraph':
      return (
        <p key={key} className="my-3 text-base leading-relaxed text-[#111111]">
          {renderInlineNodes(node.content, key)}
        </p>
      );
    case 'heading': {
      const level = node.attrs?.level === 3 ? 3 : 2;
      if (level === 3) {
        return (
          <h3 key={key} className="mt-5 mb-2 text-lg font-bold text-[#000000]">
            {renderInlineNodes(node.content, key)}
          </h3>
        );
      }
      return (
        <h2 key={key} className="mt-6 mb-2 text-2xl font-bold text-[#000000]">
          {renderInlineNodes(node.content, key)}
        </h2>
      );
    }
    case 'bulletList':
      return (
        <ul key={key} className="my-3 list-disc space-y-1 pl-6 text-[#111111]">
          {(node.content ?? []).map((item, idx) => (
            <li key={`${key}-li-${idx}`}>
              {(item.content ?? []).map((c, cIdx) =>
                renderBlockNode(c, `${key}-li-${idx}-${cIdx}`),
              )}
            </li>
          ))}
        </ul>
      );
    case 'orderedList':
      return (
        <ol key={key} className="my-3 list-decimal space-y-1 pl-6 text-[#111111]">
          {(node.content ?? []).map((item, idx) => (
            <li key={`${key}-li-${idx}`}>
              {(item.content ?? []).map((c, cIdx) =>
                renderBlockNode(c, `${key}-li-${idx}-${cIdx}`),
              )}
            </li>
          ))}
        </ol>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-4 border-l-2 border-[#000000] pl-4 italic text-[#242424]"
        >
          {(node.content ?? []).map((c, idx) => renderBlockNode(c, `${key}-bq-${idx}`))}
        </blockquote>
      );
    case 'codeBlock':
      return (
        <pre
          key={key}
          className="my-4 overflow-x-auto rounded-lg border border-[#D9D9D9] bg-[#F2F2F2] p-3 font-mono text-sm text-[#000000]"
        >
          <code>{(node.content ?? []).map((c) => c.text ?? '').join('')}</code>
        </pre>
      );
    case 'horizontalRule':
      return <hr key={key} className="my-6 border-[#D9D9D9]" />;
    case 'embed': {
      const safeUrl = sanitizeRenderHref(node.attrs?.url);
      const title = typeof node.attrs?.title === 'string' ? node.attrs.title : 'Mídia incorporada';
      if (!safeUrl || !safeUrl.startsWith('https://')) {
        return null;
      }
      return (
        <div
          key={key}
          className="my-4 rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4 text-sm text-[#242424]"
        >
          <p className="font-mono-label text-xs uppercase text-[#595959]">Mídia incorporada</p>
          <p className="mt-1 font-bold text-[#000000]">{title}</p>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-xs underline underline-offset-4"
          >
            Abrir mídia externa ({safeUrl})
          </a>
        </div>
      );
    }
    default:
      return null;
  }
}

export function TiptapReadOnlyRenderer({ document }: { document: Record<string, unknown> }) {
  const root = document as unknown as TiptapNodeLike;
  const blocks = Array.isArray(root?.content) ? root.content : [];

  return (
    <div className="orbyze-prose max-w-none">
      {blocks.length === 0 ? (
        <p className="text-sm text-[#595959]">Nenhum conteúdo textual nesta revisão.</p>
      ) : (
        blocks.map((block, index) => renderBlockNode(block, `blk-${index}`))
      )}
    </div>
  );
}
