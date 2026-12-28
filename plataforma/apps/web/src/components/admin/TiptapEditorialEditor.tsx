'use client';

import * as React from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import LinkExtension from '@tiptap/extension-link';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { countWordsInTiptapJson } from '@/lib/admin-editorial-shared';

const ALLOWED_EMBED_HOSTS = new Set([
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
  'www.youtube.com',
  'youtube.com',
  'youtu.be',
  'player.vimeo.com',
  'vimeo.com',
]);

function hasControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

function isSafeLinkHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || hasControlChars(trimmed)) {
    return false;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function validateEmbedUrl(raw: string): { url: string; provider: string } | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_EMBED_HOSTS.has(host)) {
      return null;
    }
    return {
      url: parsed.toString(),
      provider: host.includes('vimeo') ? 'vimeo' : 'youtube',
    };
  } catch {
    return null;
  }
}

const RestrictedEmbedNode = Node.create({
  name: 'embed',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      url: { default: '' },
      provider: { default: 'youtube' },
      title: { default: 'Mídia incorporada' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-orbyze-embed]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-orbyze-embed': 'true',
        class:
          'my-3 rounded-lg border border-[#D9D9D9] bg-[#F2F2F2] px-3 py-2 text-xs text-[#242424]',
      }),
      `Mídia incorporada (${String(HTMLAttributes.provider ?? 'youtube')}): ${String(HTMLAttributes.title ?? '')} — ${String(HTMLAttributes.url ?? '')}`,
    ];
  },
});

export interface TiptapEditorialEditorProps {
  value: Record<string, unknown>;
  onChange: (nextDoc: Record<string, unknown>, wordCount: number) => void;
  disabled?: boolean;
  label?: string;
}

export function TiptapEditorialEditor({
  value,
  onChange,
  disabled = false,
  label = 'Corpo estruturado (Tiptap)',
}: TiptapEditorialEditorProps) {
  const [linkUrlInput, setLinkUrlInput] = React.useState('');
  const [showLinkPrompt, setShowLinkPrompt] = React.useState(false);
  const [embedUrlInput, setEmbedUrlInput] = React.useState('');
  const [embedTitleInput, setEmbedTitleInput] = React.useState('');
  const [showEmbedPrompt, setShowEmbedPrompt] = React.useState(false);
  const [toolbarMessage, setToolbarMessage] = React.useState<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        strike: false,
      }),
      LinkExtension.configure({
        openOnClick: false,
        autolink: false,
        validate: (href) => isSafeLinkHref(href),
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          class: 'underline underline-offset-4 text-[#000000]',
        },
      }),
      RestrictedEmbedNode,
    ],
    content: value,
    onUpdate: ({ editor: currentEditor }) => {
      const json = currentEditor.getJSON() as Record<string, unknown>;
      onChange(json, countWordsInTiptapJson(json));
    },
  });

  // Sincroniza apenas quando o documento muda externamente (ex.: recarregar versão após conflito)
  const serializedExternal = React.useMemo(() => JSON.stringify(value), [value]);
  React.useEffect(() => {
    if (!editor) {
      return;
    }
    const current = JSON.stringify(editor.getJSON());
    if (current !== serializedExternal) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, serializedExternal, value]);

  React.useEffect(() => {
    if (editor) {
      editor.setEditable(!disabled);
    }
  }, [editor, disabled]);

  const wordCount = React.useMemo(() => countWordsInTiptapJson(value), [value]);

  function applyLink(e: React.FormEvent) {
    e.preventDefault();
    if (!editor) {
      return;
    }
    const trimmed = linkUrlInput.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      setShowLinkPrompt(false);
      setToolbarMessage(null);
      return;
    }
    if (!isSafeLinkHref(trimmed)) {
      setToolbarMessage(
        'URL inválida. Use apenas links https://, http:// ou caminhos internos iniciados por "/".',
      );
      return;
    }
    editor.chain().focus().setLink({ href: trimmed }).run();
    setLinkUrlInput('');
    setShowLinkPrompt(false);
    setToolbarMessage(null);
  }

  function applyEmbed(e: React.FormEvent) {
    e.preventDefault();
    if (!editor) {
      return;
    }
    const safe = validateEmbedUrl(embedUrlInput);
    if (!safe) {
      setToolbarMessage('Incorporação bloqueada: informe uma URL HTTPS do YouTube ou Vimeo.');
      return;
    }
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'embed',
        attrs: {
          url: safe.url,
          provider: safe.provider,
          title: embedTitleInput.trim() || 'Vídeo de apoio',
        },
      })
      .run();
    setEmbedUrlInput('');
    setEmbedTitleInput('');
    setShowEmbedPrompt(false);
    setToolbarMessage(null);
  }

  const toolbarBtn = (active: boolean) =>
    `min-h-[36px] rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
      active
        ? 'border-[#000000] bg-[#000000] text-[#FFFFFF]'
        : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#000000] hover:bg-[#F2F2F2]'
    } disabled:cursor-not-allowed disabled:opacity-50`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-[#000000]">{label}</span>
        <span className="font-mono-label text-xs text-[#595959]" data-testid="editor-word-count">
          {wordCount} {wordCount === 1 ? 'palavra' : 'palavras'}
        </span>
      </div>

      <div className="rounded-xl border border-[#D9D9D9] bg-[#FFFFFF]">
        <div
          className="flex flex-wrap gap-1.5 border-b border-[#D9D9D9] bg-[#F2F2F2] p-2"
          role="toolbar"
          aria-label="Formatação do documento estruturado"
        >
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().setParagraph().run()}
            className={toolbarBtn(Boolean(editor?.isActive('paragraph')))}
          >
            Texto
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            className={toolbarBtn(Boolean(editor?.isActive('heading', { level: 2 })))}
          >
            H2
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
            className={toolbarBtn(Boolean(editor?.isActive('heading', { level: 3 })))}
          >
            H3
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            className={toolbarBtn(Boolean(editor?.isActive('bold')))}
          >
            Negrito
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            className={toolbarBtn(Boolean(editor?.isActive('italic')))}
          >
            Itálico
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleCode().run()}
            className={toolbarBtn(Boolean(editor?.isActive('code')))}
          >
            Código
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            className={toolbarBtn(Boolean(editor?.isActive('bulletList')))}
          >
            Lista
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            className={toolbarBtn(Boolean(editor?.isActive('orderedList')))}
          >
            Numerada
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            className={toolbarBtn(Boolean(editor?.isActive('blockquote')))}
          >
            Citação
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
            className={toolbarBtn(Boolean(editor?.isActive('codeBlock')))}
          >
            Bloco código
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            className={toolbarBtn(false)}
          >
            Divisor
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => {
              setShowEmbedPrompt(false);
              setShowLinkPrompt((prev) => !prev);
              setToolbarMessage(null);
            }}
            className={toolbarBtn(Boolean(editor?.isActive('link')))}
          >
            Link
          </button>
          <button
            type="button"
            disabled={disabled || !editor}
            onClick={() => {
              setShowLinkPrompt(false);
              setShowEmbedPrompt((prev) => !prev);
              setToolbarMessage(null);
            }}
            className={toolbarBtn(false)}
          >
            Incorporar vídeo
          </button>
        </div>

        {showLinkPrompt ? (
          <form
            onSubmit={applyLink}
            className="flex flex-wrap items-center gap-2 border-b border-[#D9D9D9] bg-[#FFFFFF] p-2"
          >
            <input
              type="text"
              value={linkUrlInput}
              onChange={(e) => setLinkUrlInput(e.target.value)}
              placeholder="https://exemplo.org/fonte ou /atlas/contexto"
              className="min-h-[36px] flex-1 rounded border border-[#D9D9D9] px-2.5 text-xs text-[#000000]"
            />
            <button
              type="submit"
              className="min-h-[36px] rounded bg-[#000000] px-3 text-xs font-bold text-[#FFFFFF]"
            >
              Aplicar link
            </button>
            <button
              type="button"
              onClick={() => setShowLinkPrompt(false)}
              className="min-h-[36px] rounded border border-[#D9D9D9] px-3 text-xs text-[#000000]"
            >
              Cancelar
            </button>
          </form>
        ) : null}

        {showEmbedPrompt ? (
          <form
            onSubmit={applyEmbed}
            className="flex flex-wrap items-center gap-2 border-b border-[#D9D9D9] bg-[#FFFFFF] p-2"
          >
            <input
              type="text"
              value={embedUrlInput}
              onChange={(e) => setEmbedUrlInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... ou https://vimeo.com/..."
              className="min-h-[36px] flex-1 rounded border border-[#D9D9D9] px-2.5 text-xs text-[#000000]"
            />
            <input
              type="text"
              value={embedTitleInput}
              onChange={(e) => setEmbedTitleInput(e.target.value)}
              placeholder="Título acessível do vídeo"
              className="min-h-[36px] w-48 rounded border border-[#D9D9D9] px-2.5 text-xs text-[#000000]"
            />
            <button
              type="submit"
              className="min-h-[36px] rounded bg-[#000000] px-3 text-xs font-bold text-[#FFFFFF]"
            >
              Inserir
            </button>
            <button
              type="button"
              onClick={() => setShowEmbedPrompt(false)}
              className="min-h-[36px] rounded border border-[#D9D9D9] px-3 text-xs text-[#000000]"
            >
              Cancelar
            </button>
          </form>
        ) : null}

        {toolbarMessage ? (
          <p
            role="alert"
            className="border-b border-[#D9D9D9] bg-[#F2F2F2] px-3 py-2 text-xs font-medium text-[#000000]"
          >
            {toolbarMessage}
          </p>
        ) : null}

        <div className="min-h-[220px] p-4">
          <EditorContent
            editor={editor}
            className="orbyze-prose max-w-none focus:outline-none [&_.ProseMirror]:min-h-[190px] [&_.ProseMirror]:outline-none [&_.ProseMirror_blockquote]:border-l-2 [&_.ProseMirror_blockquote]:border-[#000000] [&_.ProseMirror_blockquote]:pl-4 [&_.ProseMirror_h2]:mt-4 [&_.ProseMirror_h2]:text-xl [&_.ProseMirror_h2]:font-bold [&_.ProseMirror_h3]:mt-3 [&_.ProseMirror_h3]:text-lg [&_.ProseMirror_h3]:font-bold [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-6 [&_.ProseMirror_p]:my-2 [&_.ProseMirror_pre]:rounded [&_.ProseMirror_pre]:bg-[#F2F2F2] [&_.ProseMirror_pre]:p-3 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-6"
          />
        </div>
      </div>
    </div>
  );
}
