'use client'

import { useState, useEffect, useLayoutEffect, useCallback, useRef, type ReactNode } from 'react'
import { useEditor, EditorContent, BubbleMenu } from '@tiptap/react'
import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import { PublicationTimestamp } from '@/components/PublicationTimestamp'

import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import Underline from '@tiptap/extension-underline'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Button } from '@/components/ui/button'
import { Input } from "@/components/ui/input"
import { Bold, Italic, Strikethrough, Quote, LinkIcon, ImageIcon, List, ListOrdered, ChevronDown, Underline as UnderlineIcon } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import './editor.css'
import type { Author } from '@/lib/db/objects'
import { PUBLICATION_SUBTITLE_MAX_LENGTH } from '@/lib/publication-limits'
import { ARTICLE_PROSE_CLASS, READING_MEASURE_CLASS } from '@/components/Publication/prose-class'
import { all, createLowlight } from 'lowlight'

const lowlight = createLowlight(all)

const ToolbarButton = ({ label, active = false, onClick, children }: {
  label: string
  active?: boolean
  onClick: () => void
  children: ReactNode
}) => (
  <Button
    type="button"
    variant="ghost"
    aria-label={label}
    aria-pressed={active}
    title={label}
    onClick={onClick}
    className={`h-9 w-[1.9rem] shrink-0 p-0 sm:w-9 ${active ? 'bg-blurple/10 text-blurple hover:bg-blurple/10 hover:text-blurple' : ''}`}
  >
    {children}
  </Button>
)

export default function Editor({ 
  authors, 
  initialContent, 
  setContent = () => {},
  initialTitle, 
  setTitle = () => {},
  initialSubtitle, 
  setSubtitle = () => {},
  initialAuthorId, 
  setAuthorId = () => {},
  publicationDate,
  editable = true,
  codeBlocks = false
}: { 
  authors: Author[], 
  initialContent: Object | null, 
  setContent?: (content: { html: string }) => void,
  initialTitle: string, 
  setTitle?: (title: string) => void,
  initialSubtitle: string, 
  setSubtitle?: (subtitle: string) => void,
  initialAuthorId: string | null, 
  setAuthorId?: (authorId: string | null) => void,
  publicationDate?: string,
  editable?: boolean,
  codeBlocks?: boolean
}) {
  const pathname = usePathname()
  const findAuthor = useCallback((): Author[] => {
    if (initialAuthorId) {
      const matchedAuthor = authors.find(author => author.id === initialAuthorId)
      if (matchedAuthor) {
        return [matchedAuthor]
      }
    }
    return []
  }, [initialAuthorId, authors])
  const [author, setLocalAuthor] = useState<Author[]>(findAuthor())
  const [title, setLocalTitle] = useState(initialTitle)
  const [subtitle, setLocalSubtitle] = useState(initialSubtitle)
  const subtitleRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')

  useLayoutEffect(() => {
    const textarea = subtitleRef.current
    if (!textarea) return

    const resize = () => {
      textarea.style.height = '0px'
      textarea.style.height = `${textarea.scrollHeight}px`
    }
    resize()

    let width = textarea.getBoundingClientRect().width
    const observer = new ResizeObserver(() => {
      const nextWidth = textarea.getBoundingClientRect().width
      if (nextWidth !== width) {
        width = nextWidth
        resize()
      }
    })
    observer.observe(textarea)
    return () => observer.disconnect()
  }, [subtitle, editable])

  useEffect(() => {
    setLocalAuthor(findAuthor())
  }, [initialAuthorId, authors, findAuthor])

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'underline'
        },
      }),
      Image.configure({
        inline: true,
        allowBase64: true,
      }),
      Placeholder.configure({
        placeholder: editable ? 'Tell your story' : '',
      }),
      ...(codeBlocks ? [CodeBlockLowlight.configure({
        lowlight: lowlight,
      })] : []),
    ],
    content: initialContent,
    editable,
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      setContent({ html: editor.getHTML() })
    }
  })

  const toggleFormat = (type: string) => {
    if (!editor) return
    switch (type) {
      case 'bold':
        editor.chain().focus().toggleBold().run()
        break
      case 'italic':
        editor.chain().focus().toggleItalic().run()
        break
      case 'strike':
        editor.chain().focus().toggleStrike().run()
        break
      case 'underline':
        editor.chain().focus().toggleUnderline().run()
        break
      case 'quote':
        editor.chain().focus().toggleBlockquote().run()
        break
      case 'bullet-list':
        editor.chain().focus().toggleBulletList().run()
        break
      case 'ordered-list':
        editor.chain().focus().toggleOrderedList().run()
        break
    }
  }

  const handleStyleChange = (style: string) => {
    if (!editor) return
    switch (style) {
      case 'normal':
        editor.chain().focus().setParagraph().run()
        break
      case 'heading-1':
        editor.chain().focus().toggleHeading({ level: 1 }).run()
        break
      case 'heading-2':
        editor.chain().focus().toggleHeading({ level: 2 }).run()
        break
    }
  }

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result as string
      if (editor && base64) {
        editor.chain().focus().setImage({ src: base64 }).run()
      }
    }
    reader.readAsDataURL(file)
  }

  const addLink = () => {
    if (!editor || !linkUrl) return

    // If there's a selection, add the link to the selected text
    if (editor.state.selection.empty) {
      // If no text is selected, insert the URL as the link text
      editor.chain().focus().setLink({ href: linkUrl }).run()
    } else {
      // If text is selected, make it a link
      editor.chain().focus().setLink({ href: linkUrl }).run()
    }

    setLinkUrl('')
    setIsLinkDialogOpen(false)
  }

  const removeLink = () => {
    if (!editor) return
    editor.chain().focus().unsetLink().run()
  }

  return (
    <div>
      {editable && (
        <div
          role="toolbar"
          aria-label="Formatting"
          className="sticky top-[7rem] z-10 -mx-4 mb-6 overflow-x-auto border-b bg-background/95 px-1 py-1 backdrop-blur [scrollbar-width:none] sm:top-[7.25rem] lg:top-[3.75rem] lg:mx-0 lg:px-2 [&::-webkit-scrollbar]:hidden"
        >
        <div className="mx-auto flex w-max items-center sm:gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-9 shrink-0 gap-0.5 px-1.5 sm:px-3" aria-label="Text style">
                Style
                <ChevronDown className="!size-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => handleStyleChange('normal')}>Normal</DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleStyleChange('heading-1')}>Heading 1</DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleStyleChange('heading-2')}>Heading 2</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex items-center border-x sm:gap-1 sm:px-2">
            <ToolbarButton label="Bold" active={editor?.isActive('bold')} onClick={() => toggleFormat('bold')}><Bold /></ToolbarButton>
            <ToolbarButton label="Italic" active={editor?.isActive('italic')} onClick={() => toggleFormat('italic')}><Italic /></ToolbarButton>
            <ToolbarButton label="Underline" active={editor?.isActive('underline')} onClick={() => toggleFormat('underline')}><UnderlineIcon /></ToolbarButton>
            <ToolbarButton label="Strikethrough" active={editor?.isActive('strike')} onClick={() => toggleFormat('strike')}><Strikethrough /></ToolbarButton>
            <ToolbarButton label="Quote" active={editor?.isActive('blockquote')} onClick={() => toggleFormat('quote')}><Quote /></ToolbarButton>
          </div>
          <div className="flex items-center border-r sm:gap-1 sm:px-2">
            <ToolbarButton label="Link" active={editor?.isActive('link')} onClick={() => setIsLinkDialogOpen(true)}><LinkIcon /></ToolbarButton>
            <ToolbarButton label="Image" onClick={() => fileInputRef.current?.click()}><ImageIcon /></ToolbarButton>
          </div>
          <div className="flex items-center sm:gap-1 sm:px-2">
            <ToolbarButton label="Bulleted list" active={editor?.isActive('bulletList')} onClick={() => toggleFormat('bullet-list')}><List /></ToolbarButton>
            <ToolbarButton label="Numbered list" active={editor?.isActive('orderedList')} onClick={() => toggleFormat('ordered-list')}><ListOrdered /></ToolbarButton>
          </div>
        </div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            aria-label="Upload an image"
            className="hidden"
          />
        </div>
      )}

      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add a link</DialogTitle>
            <DialogDescription>It applies to the text you selected.</DialogDescription>
          </DialogHeader>
          <Input
            type="url"
            placeholder="https://"
            aria-label="Link address"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addLink()
              }
            }}
          />
          <DialogFooter>
            {editor?.isActive('link') && (
              <Button
                variant="ghost"
                onClick={() => {
                  removeLink()
                  setIsLinkDialogOpen(false)
                }}
              >
                Remove link
              </Button>
            )}
            <Button onClick={addLink} disabled={!linkUrl}>Add link</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className={READING_MEASURE_CLASS}>
        <textarea
          value={title}
          onChange={(e) => {
            const newValue = e.target.value.slice(0, 80);
            setLocalTitle(newValue);
            setTitle(newValue);
          }}
          placeholder="Title"
          aria-label="Title"
          autoFocus={editable && !initialTitle}
          className="editor-input spectral block w-full resize-none overflow-hidden whitespace-pre-wrap break-words px-0 text-display font-semibold placeholder:text-muted-foreground/60"
          readOnly={!editable}
          rows={1}
          ref={(textarea) => {
            if (textarea) {
              textarea.style.height = '0';
              textarea.style.height = `${textarea.scrollHeight}px`;
            }
          }}
          onInput={(e) => {
            const target = e.target as HTMLTextAreaElement;
            target.style.height = '0';
            target.style.height = `${target.scrollHeight}px`;
          }}
        />
        
        {editable || subtitle ? (
          <textarea
            ref={subtitleRef}
            rows={1}
            aria-label="Subtitle"
            value={subtitle}
            onChange={(e) => {
              const newValue = e.target.value.slice(0, PUBLICATION_SUBTITLE_MAX_LENGTH);
              setLocalSubtitle(newValue);
              setSubtitle(newValue);
            }}
            placeholder="Add a subtitle"
            maxLength={PUBLICATION_SUBTITLE_MAX_LENGTH}
            className="editor-input spectral mt-3 block w-full resize-none overflow-hidden whitespace-pre-wrap break-words px-0 text-reading leading-snug text-muted-foreground placeholder:text-muted-foreground/60"
            readOnly={!editable}
          />
        ) : null}

        {/* While editing, the author is chosen in the publish sheet; show the byline read-only. */}
        {!editable && (
          <div className="flex flex-wrap items-center gap-2 mt-6 text-sm text-muted-foreground">
            {author.map((author, index) => (
              <div key={index} className="flex flex-col items-start gap-1">
                <div className="">
                  <span>By </span> <NextLink href={`/@${author.handle}`} className="text-blurple hover:underline">
                    @{author.handle}
                  </NextLink>
                  <span className="ml-1">/ {author.name}</span>
                  {author.bio && (
                    <span className="ml-1">
                      — {author.bio}
                    </span>
                  )}
                  <span>.</span>
                </div>
                {publicationDate && (
                  <span>
                    Signed and published on <strong><PublicationTimestamp date={publicationDate} style="short" /></strong>. Proof of human authorship can be <NextLink href={`${pathname}/proof`} className="text-blurple hover:underline">verified</NextLink> independently.
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <div className={`mt-8 min-h-[18rem] ${ARTICLE_PROSE_CLASS}`}>
          {editable && editor && (
            <BubbleMenu
              editor={editor}
              tippyOptions={{ duration: 100 }}
              className="flex items-center gap-1 rounded-lg border bg-background p-1 shadow-md"
            >
              <ToolbarButton label="Bold" active={editor.isActive('bold')} onClick={() => toggleFormat('bold')}><Bold /></ToolbarButton>
              <ToolbarButton label="Italic" active={editor.isActive('italic')} onClick={() => toggleFormat('italic')}><Italic /></ToolbarButton>
              <ToolbarButton label="Underline" active={editor.isActive('underline')} onClick={() => toggleFormat('underline')}><UnderlineIcon /></ToolbarButton>
              <ToolbarButton label="Link" active={editor.isActive('link')} onClick={() => setIsLinkDialogOpen(true)}><LinkIcon /></ToolbarButton>
            </BubbleMenu>
          )}
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  )
}
