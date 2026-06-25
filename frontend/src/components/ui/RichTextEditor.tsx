'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TiptapImage from '@tiptap/extension-image';
import TiptapLink from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Youtube from '@tiptap/extension-youtube';
import TextAlign from '@tiptap/extension-text-align';
import {
  HiOutlineBold,
  HiOutlineCodeBracket,
  HiOutlineItalic,
  HiOutlineLink,
  HiOutlineListBullet,
  HiOutlinePhoto,
  HiOutlineUnderline,
  HiOutlineVideoCamera,
  HiXMark,
} from 'react-icons/hi2';
import {
  LuAlignCenter,
  LuAlignJustify,
  LuAlignLeft,
  LuAlignRight,
  LuHeading1,
  LuHeading2,
  LuHeading3,
  LuListOrdered,
  LuMaximize2,
  LuMinimize2,
  LuMinus,
  LuQuote,
  LuRedo2,
  LuUndo2,
} from 'react-icons/lu';
import './RichTextEditor.css';

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

type MediaType = 'link' | 'image' | 'video';

interface MediaModalState {
  isOpen: boolean;
  type: MediaType | null;
  url: string;
  selection?: { from: number; to: number };
}

const MEDIA_TITLES: Record<MediaType, string> = {
  link: 'Tautan',
  image: 'Gambar',
  video: 'Video YouTube',
};

const MEDIA_PLACEHOLDERS: Record<MediaType, string> = {
  link: 'https://contoh.com',
  image: 'https://contoh.com/gambar.png',
  video: 'https://youtube.com/watch?v=...',
};

/** Editor rich text berbasis Tiptap dengan toolbar lengkap + mode fokus fullscreen. */
export default function RichTextEditor({
  content,
  onChange,
  placeholder = 'Mulai menulis…',
}: RichTextEditorProps) {
  const [focusMode, setFocusMode] = useState(false);
  const [mediaModal, setMediaModal] = useState<MediaModalState>({
    isOpen: false,
    type: null,
    url: '',
  });

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: { HTMLAttributes: { class: 'rte-code-block' } },
      }),
      Underline,
      TiptapImage.configure({ inline: false, allowBase64: false }),
      TiptapLink.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
      }),
      Youtube.configure({
        controls: true,
        nocookie: false,
        width: 640,
        height: 360,
        HTMLAttributes: { class: 'rte-youtube' },
      }),
      TextAlign.configure({ types: ['heading', 'paragraph', 'image', 'youtube'] }),
      Placeholder.configure({ placeholder }),
    ],
    content,
    onUpdate: ({ editor: ed }) => onChange(ed.getHTML()),
    editorProps: {
      attributes: {
        // lesson-content = tipografi shared (globals.css)
        // rte-editor     = layout editor (min-height, padding)
        class: 'lesson-content rte-editor',
      },
    },
  });

  // Sync konten dari luar (mis. saat load awal selesai)
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== content) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

  // Mode fokus: kunci scroll body + listener Escape
  useEffect(() => {
    if (!focusMode) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusMode(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onEsc);
    };
  }, [focusMode]);

  const openMediaModal = useCallback(
    (type: MediaType) => {
      if (!editor) return;
      const initialUrl = type === 'link' ? editor.getAttributes('link').href || 'https://' : '';
      const { from, to } = editor.state.selection;
      setMediaModal({ isOpen: true, type, url: initialUrl, selection: { from, to } });
    },
    [editor],
  );

  const closeMediaModal = () => setMediaModal({ isOpen: false, type: null, url: '' });

  const handleMediaSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editor || !mediaModal.type) return;
    let url = mediaModal.url.trim();

    if (mediaModal.selection) {
      editor.chain().setTextSelection(mediaModal.selection).run();
    }

    if (mediaModal.type === 'link') {
      const hasSelection =
        mediaModal.selection && mediaModal.selection.from !== mediaModal.selection.to;
      if (!url || url === 'https://') {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
      } else {
        url = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        if (hasSelection) {
          editor
            .chain()
            .focus()
            .extendMarkRange('link')
            .setLink({ href: url, target: '_blank' })
            .run();
        } else {
          editor
            .chain()
            .focus()
            .insertContent(`<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`)
            .run();
        }
      }
    } else if (mediaModal.type === 'image' && url) {
      editor.chain().focus().setImage({ src: url }).run();
    } else if (mediaModal.type === 'video' && url) {
      editor.chain().focus().setYoutubeVideo({ src: url }).run();
    }

    closeMediaModal();
  };

  if (!editor) return null;

  type BtnConfig =
    | {
        icon: ReactNode;
        action: () => void;
        active: boolean;
        title: string;
        shortcut?: string;
      }
    | 'sep';

  const buttons: BtnConfig[] = [
    {
      icon: <HiOutlineBold className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleBold().run(),
      active: editor.isActive('bold'),
      title: 'Tebal',
      shortcut: 'Ctrl+B',
    },
    {
      icon: <HiOutlineItalic className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleItalic().run(),
      active: editor.isActive('italic'),
      title: 'Miring',
      shortcut: 'Ctrl+I',
    },
    {
      icon: <HiOutlineUnderline className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleUnderline().run(),
      active: editor.isActive('underline'),
      title: 'Garis bawah',
      shortcut: 'Ctrl+U',
    },
    'sep',
    {
      icon: <LuHeading1 className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      active: editor.isActive('heading', { level: 1 }),
      title: 'Heading 1',
    },
    {
      icon: <LuHeading2 className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      active: editor.isActive('heading', { level: 2 }),
      title: 'Heading 2',
    },
    {
      icon: <LuHeading3 className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      active: editor.isActive('heading', { level: 3 }),
      title: 'Heading 3',
    },
    'sep',
    {
      icon: <LuAlignLeft className="w-4 h-4" />,
      action: () => editor.chain().focus().setTextAlign('left').run(),
      active: editor.isActive({ textAlign: 'left' }),
      title: 'Rata kiri',
    },
    {
      icon: <LuAlignCenter className="w-4 h-4" />,
      action: () => editor.chain().focus().setTextAlign('center').run(),
      active: editor.isActive({ textAlign: 'center' }),
      title: 'Rata tengah',
    },
    {
      icon: <LuAlignRight className="w-4 h-4" />,
      action: () => editor.chain().focus().setTextAlign('right').run(),
      active: editor.isActive({ textAlign: 'right' }),
      title: 'Rata kanan',
    },
    {
      icon: <LuAlignJustify className="w-4 h-4" />,
      action: () => editor.chain().focus().setTextAlign('justify').run(),
      active: editor.isActive({ textAlign: 'justify' }),
      title: 'Rata kanan-kiri',
    },
    'sep',
    {
      icon: <HiOutlineListBullet className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleBulletList().run(),
      active: editor.isActive('bulletList'),
      title: 'List bullet',
    },
    {
      icon: <LuListOrdered className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleOrderedList().run(),
      active: editor.isActive('orderedList'),
      title: 'List bernomor',
    },
    {
      icon: <LuQuote className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleBlockquote().run(),
      active: editor.isActive('blockquote'),
      title: 'Kutipan',
    },
    {
      icon: <HiOutlineCodeBracket className="w-4 h-4" />,
      action: () => editor.chain().focus().toggleCodeBlock().run(),
      active: editor.isActive('codeBlock'),
      title: 'Blok kode',
    },
    {
      icon: <LuMinus className="w-4 h-4" />,
      action: () => editor.chain().focus().setHorizontalRule().run(),
      active: false,
      title: 'Garis horizontal',
    },
    'sep',
    {
      icon: <HiOutlineLink className="w-4 h-4" />,
      action: () => openMediaModal('link'),
      active: editor.isActive('link'),
      title: 'Sisipkan tautan',
    },
    {
      icon: <HiOutlinePhoto className="w-4 h-4" />,
      action: () => openMediaModal('image'),
      active: editor.isActive('image'),
      title: 'Sisipkan gambar',
    },
    {
      icon: <HiOutlineVideoCamera className="w-4 h-4" />,
      action: () => openMediaModal('video'),
      active: editor.isActive('youtube'),
      title: 'Sematkan video YouTube',
    },
    'sep',
    {
      icon: <LuUndo2 className="w-4 h-4" />,
      action: () => editor.chain().focus().undo().run(),
      active: false,
      title: 'Undo',
      shortcut: 'Ctrl+Z',
    },
    {
      icon: <LuRedo2 className="w-4 h-4" />,
      action: () => editor.chain().focus().redo().run(),
      active: false,
      title: 'Redo',
      shortcut: 'Ctrl+Shift+Z',
    },
  ];

  const renderToolbar = () => (
    <div className="rte-toolbar">
      {buttons.map((btn, i) =>
        btn === 'sep' ? (
          <div key={`sep-${i}`} className="rte-sep" aria-hidden />
        ) : (
          <button
            key={i}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              btn.action();
            }}
            title={btn.shortcut ? `${btn.title} (${btn.shortcut})` : btn.title}
            aria-label={btn.title}
            aria-pressed={btn.active}
            className={`rte-btn ${btn.active ? 'rte-btn-active' : ''}`}
          >
            {btn.icon}
          </button>
        ),
      )}
      <div className="rte-toolbar-spacer" />
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          setFocusMode((p) => !p);
        }}
        title={focusMode ? 'Keluar mode fokus (Esc)' : 'Mode fokus'}
        aria-label={focusMode ? 'Keluar mode fokus' : 'Masuk mode fokus'}
        className={`rte-btn ${focusMode ? 'rte-btn-active' : ''}`}
      >
        {focusMode ? <LuMinimize2 className="w-4 h-4" /> : <LuMaximize2 className="w-4 h-4" />}
      </button>
    </div>
  );

  const renderMediaModal = () => {
    if (!mediaModal.isOpen || !mediaModal.type) return null;
    return createPortal(
      <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={closeMediaModal}
        />
        <div className="relative w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] rounded-2xl overflow-hidden animate-scale-in">
          <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Sisipkan {MEDIA_TITLES[mediaModal.type]}
            </h2>
            <button
              type="button"
              onClick={closeMediaModal}
              aria-label="Tutup"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <HiXMark className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleMediaSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                URL
              </label>
              <input
                type="url"
                value={mediaModal.url}
                onChange={(e) => setMediaModal((prev) => ({ ...prev, url: e.target.value }))}
                placeholder={MEDIA_PLACEHOLDERS[mediaModal.type]}
                className="w-full px-4 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-input)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeMediaModal}
                className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-sm font-medium bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition-colors cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body,
    );
  };

  if (!focusMode) {
    return (
      <div className="rte-wrapper">
        {renderToolbar()}
        <EditorContent editor={editor} />
        {renderMediaModal()}
      </div>
    );
  }

  return (
    <>
      {/* Placeholder agar layout tidak lompat saat editor pindah ke fullscreen */}
      <div className="rte-wrapper rte-placeholder-collapsed" />
      {createPortal(
        <div className="rte-focus-overlay">
          <div className="rte-focus-container">
            {renderToolbar()}
            <div className="rte-focus-editor-wrap">
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>,
        document.body,
      )}
      {renderMediaModal()}
    </>
  );
}
