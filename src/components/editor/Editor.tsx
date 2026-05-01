import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useRef } from 'react'

interface EditorProps {
  content: string
  onChange: (next: string) => void
  placeholder?: string
}

/**
 * TipTap-based long-form editor.
 *
 * Stored content is HTML — TipTap can read it back losslessly enough for prose
 * (we don't use complex marks that need JSON). HTML keeps the draft data
 * editable with any other tool too.
 *
 * CJK is handled by TipTap/ProseMirror natively; we only set typography via
 * the `prose-cjk` class which gives more line-height for Chinese reading.
 */
export function Editor({ content, onChange, placeholder }: EditorProps) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const editor = useEditor({
    extensions: [StarterKit],
    content: content || '',
    editorProps: {
      attributes: {
        class:
          'prose prose-invert prose-cjk max-w-none focus:outline-none px-6 py-8 min-h-full text-base leading-relaxed',
      },
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.getHTML())
    },
  })

  // Keep the editor in sync if content changes externally (e.g. node switch).
  useEffect(() => {
    if (!editor) return
    if (editor.getHTML() === content) return
    editor.commands.setContent(content || '', false)
  }, [content, editor])

  return (
    <div className="flex-1 min-h-0 overflow-auto bg-neutral-950" data-placeholder={placeholder}>
      <EditorContent editor={editor} />
    </div>
  )
}
