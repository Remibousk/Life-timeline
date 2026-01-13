"use client";

import { useEffect, useRef, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import { Markdown } from "tiptap-markdown";
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Link as LinkIcon,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Code2,
} from "lucide-react";

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function MarkdownEditor({
  value,
  onChange,
  placeholder = "Start typing... (use markdown shortcuts)",
  className = "",
}: MarkdownEditorProps) {
  const isInternalUpdate = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Placeholder.configure({
        placeholder,
        showOnlyWhenEditable: true,
        showOnlyCurrent: true,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-[var(--theme-text-accent)] underline cursor-pointer",
        },
      }),
      Markdown.configure({
        html: false,
        transformPastedText: true,
        transformCopiedText: true,
      }),
    ],
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "outline-none h-full",
      },
    },
    onUpdate: ({ editor }) => {
      isInternalUpdate.current = true;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const markdown = (editor.storage as any).markdown.getMarkdown();
      onChange(markdown);
    },
  });

  // Sync external value changes (only when not from internal update)
  useEffect(() => {
    if (isInternalUpdate.current) {
      isInternalUpdate.current = false;
      return;
    }
    if (editor && !editor.isFocused) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const currentMarkdown = (editor.storage as any).markdown?.getMarkdown() ?? "";
      if (value !== currentMarkdown) {
        editor.commands.setContent(value);
      }
    }
  }, [editor, value]);

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("URL", previousUrl);
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  if (!editor) {
    return null;
  }

  return (
    <div className={`markdown-editor flex flex-col h-full ${className}`}>
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 pb-2 mb-2 border-b border-[var(--theme-border-neutral-default)] flex-wrap">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          isActive={editor.isActive("heading", { level: 1 })}
          title="Heading 1"
        >
          <Heading1 size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          isActive={editor.isActive("heading", { level: 2 })}
          title="Heading 2"
        >
          <Heading2 size={14} />
        </ToolbarButton>
        <div className="w-px h-4 bg-[var(--theme-border-neutral-default)] mx-1" />
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive("bold")}
          title="Bold (⌘B)"
        >
          <Bold size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive("italic")}
          title="Italic (⌘I)"
        >
          <Italic size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleStrike().run()}
          isActive={editor.isActive("strike")}
          title="Strikethrough"
        >
          <Strikethrough size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleCode().run()}
          isActive={editor.isActive("code")}
          title="Inline Code"
        >
          <Code size={14} />
        </ToolbarButton>
        <div className="w-px h-4 bg-[var(--theme-border-neutral-default)] mx-1" />
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive("bulletList")}
          title="Bullet List"
        >
          <List size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive("orderedList")}
          title="Numbered List"
        >
          <ListOrdered size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          isActive={editor.isActive("blockquote")}
          title="Quote"
        >
          <Quote size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          isActive={editor.isActive("codeBlock")}
          title="Code Block"
        >
          <Code2 size={14} />
        </ToolbarButton>
        <div className="w-px h-4 bg-[var(--theme-border-neutral-default)] mx-1" />
        <ToolbarButton
          onClick={setLink}
          isActive={editor.isActive("link")}
          title="Link"
        >
          <LinkIcon size={14} />
        </ToolbarButton>
      </div>

      <EditorContent
        editor={editor}
        className="flex-1 min-h-0 overflow-auto text-sm text-[var(--theme-text-default)] leading-relaxed"
      />
      <style jsx global>{`
        .markdown-editor .tiptap {
          height: 100%;
          outline: none;
        }
        .markdown-editor .tiptap p {
          margin: 0.25rem 0;
        }
        .markdown-editor .tiptap h1 {
          font-size: 1.25rem;
          font-weight: 600;
          margin: 0.5rem 0 0.25rem;
        }
        .markdown-editor .tiptap h2 {
          font-size: 1.1rem;
          font-weight: 600;
          margin: 0.5rem 0 0.25rem;
        }
        .markdown-editor .tiptap h3 {
          font-size: 1rem;
          font-weight: 600;
          margin: 0.5rem 0 0.25rem;
        }
        .markdown-editor .tiptap ul {
          list-style-type: disc;
          padding-left: 1.25rem;
          margin: 0.25rem 0;
        }
        .markdown-editor .tiptap ol {
          list-style-type: decimal;
          padding-left: 1.25rem;
          margin: 0.25rem 0;
        }
        .markdown-editor .tiptap li {
          margin: 0.125rem 0;
        }
        .markdown-editor .tiptap blockquote {
          border-left: 2px solid var(--theme-border-neutral-default);
          padding-left: 0.75rem;
          margin: 0.5rem 0;
          color: var(--theme-text-low);
          font-style: italic;
        }
        .markdown-editor .tiptap code {
          background: var(--theme-background-neutral-hover);
          padding: 0.125rem 0.25rem;
          border-radius: 0.25rem;
          font-size: 0.75rem;
        }
        .markdown-editor .tiptap pre {
          background: var(--theme-background-neutral-hover);
          padding: 0.5rem;
          border-radius: 0.25rem;
          margin: 0.5rem 0;
          overflow-x: auto;
        }
        .markdown-editor .tiptap pre code {
          background: none;
          padding: 0;
        }
        .markdown-editor .tiptap hr {
          border: none;
          border-top: 1px solid var(--theme-border-neutral-default);
          margin: 0.75rem 0;
        }
        .markdown-editor .tiptap strong {
          font-weight: 600;
        }
        .markdown-editor .tiptap em {
          font-style: italic;
        }
        .markdown-editor .tiptap p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          color: var(--theme-text-low);
          float: left;
          height: 0;
          pointer-events: none;
        }
        .markdown-editor .tiptap a {
          color: var(--theme-text-accent);
          text-decoration: underline;
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}

// Toolbar button component
function ToolbarButton({
  onClick,
  isActive,
  title,
  children,
}: {
  onClick: () => void;
  isActive: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded transition-colors ${
        isActive
          ? "bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-default)]"
          : "text-[var(--theme-text-low)] hover:bg-[var(--theme-background-neutral-hover)] hover:text-[var(--theme-text-default)]"
      }`}
    >
      {children}
    </button>
  );
}
