// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 发布页富文本编辑器 — Markdown 源码 + 所见即所得双模式。
 *
 * 所见即所得统一复用 `components/editor/RichTextEditor`（底层为 TiptapRichText + TiptapToolbar），
 * 不再自建 contentEditable 编辑器，避免第二套工具栏、快捷键和图片上传实现。
 * 该文件只保留发布页特有的 Markdown 契约、源码模式、字数统计与草稿自动保存适配。
 */

import { escapeHtmlLite } from '@ihui/shared/utils/escape-html'
import { decodeHtmlEntities } from '@ihui/shared/utils/html-entities'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  Heading3,
  Link2,
  Image as ImageIcon,
  Code,
  Quote,
  List,
  ListOrdered,
  Table as TableIcon,
} from 'lucide-react'
import { Button, InputShellProvider, Textarea } from '@ihui/ui-react'
import { RichTextEditor as UnifiedRichTextEditor } from '@/components/editor/RichTextEditor'
import { Tooltip } from '@/components/feedback'
// CSP img-src 收窄后,所有外部 http(s) 图片必须走同源代理 /api/media/image,否则被 CSP 拦
import { toMediaImageUrl } from '@/lib/media-proxy'

interface RichTextEditorProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly placeholder?: string
  readonly maxLength?: number
}

type EditMode = 'markdown' | 'richtext'

const DRAFT_KEY = 'ihui-publish-draft'
/** 停止输入后多久把草稿写进 localStorage(防抖;原先 30s 周期会被连续输入不断重建) */
const AUTO_SAVE_DEBOUNCE_MS = 1_500

/** 粘贴净化:去除危险标签(<script>/<iframe>/<style>/<object>/<embed>),保留结构 */
function sanitizeHtml(html: string): string {
  return (
    html
      .replace(
        /<\s*(script|iframe|style|object|embed|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
        '',
      )
      .replace(/<\s*(script|iframe|style|object|embed|link|meta)[^>]*\/?>/gi, '')
      // §4 禁止 <hr>:粘贴/回填的 HTML 直接剔除水平线,不靠 CSS 隐藏
      .replace(/<\s*hr[^>]*\/?>/gi, '')
      .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
      .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
      .replace(/javascript:/gi, '')
  )
}

/** 把 Tiptap 输出的简易 HTML 转回 Markdown(发布页 Markdown 契约) */
function htmlToMarkdown(html: string): string {
  let s = sanitizeHtml(html)
  s = s.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
  s = s.replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
  s = s.replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
  s = s.replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '*$1*')
  s = s.replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, '*$1*')
  s = s.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
  s = s.replace(
    /<img[^>]*src="([^"]*)"[^>]*\/?>/gi,
    (_m, src: string) => '![](' + toMediaImageUrl(src) + ')',
  )
  s = s.replace(
    /<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi,
    (_m, c: string) =>
      '\n' +
      c
        .split('\n')
        .map((l: string) => '> ' + l)
        .join('\n') +
      '\n',
  )
  s = s.replace(
    /<ul[^>]*>([\s\S]*?)<\/ul>/gi,
    (_m, c: string) => '\n' + c.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n'),
  )
  s = s.replace(
    /<ol[^>]*>([\s\S]*?)<\/ol>/gi,
    (_m, c: string) => '\n' + c.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '1. $1\n'),
  )
  s = s.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, '\n```\n$1\n```\n')
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
  s = s.replace(/<br\s*\/?>/gi, '\n')
  s = s.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '$1\n\n')
  s = s.replace(/<[^>]+>/g, '')
  s = decodeHtmlEntities(s)
  return s.replace(/\n{3,}/g, '\n\n').trim()
}

/** Markdown → HTML(供所见即所得模式初始化) */
function markdownToHtml(md: string): string {
  const esc = escapeHtmlLite(md)
  let s = esc
  s = s.replace(/^### (.+)$/gm, '<h3>$1</h3>')
  s = s.replace(/^## (.+)$/gm, '<h2>$1</h2>')
  s = s.replace(/^# (.+)$/gm, '<h1>$1</h1>')
  s = s.replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/\*([^\*]+)\*/g, '<em>$1</em>')
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>')
  // 2026-10-31 安全强化第 10 批:url/src 内的 `"` 会闭合属性注入 onmouseover 等
  // 事件处理器 —— 转义后再进属性;链接目标只放行 http(s)/站内/锚点/mailto,
  // javascript: 同族 scheme 一律降级为无 href 的 <a>。
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text: string, url: string) => {
    const safeUrl = url.replace(/"/g, '%22')
    const safeText = text.replace(/"/g, '&quot;')
    if (!/^(https?:\/\/|\/|#|mailto:)/i.test(url)) return `<a>${safeText}</a>`
    return `<a href="${safeUrl}">${safeText}</a>`
  })
  s = s.replace(
    /!\[\]\(([^)]+)\)/g,
    (_m, src: string) => '<img src="' + toMediaImageUrl(src).replace(/"/g, '%22') + '" alt="" />',
  )
  s = s.replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
  // §4 禁止 <hr>:分隔符 `---` 只留空行,由编辑器段落间距承担分层
  s = s.replace(/^---$/gm, '')
  s = s.replace(/\n{3,}/g, '\n\n')
  s = s.replace(/\n/g, '<br/>')
  return s
}

function countWords(text: string): { chars: number; paragraphs: number; minutes: number } {
  const chars = text.replace(/\s/g, '').length
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
  const minutes = Math.max(1, Math.ceil(chars / 400))
  return { chars, paragraphs, minutes }
}

interface ToolbarAction {
  readonly icon: React.ComponentType<{ className?: string }>
  readonly labelKey: string
  readonly wrap: [string, string]
  readonly shortcut?: string
}

const ACTIONS: readonly ToolbarAction[] = [
  { icon: Bold, labelKey: 'editor.bold', wrap: ['**', '**'], shortcut: 'Ctrl+B' },
  { icon: Italic, labelKey: 'editor.italic', wrap: ['*', '*'], shortcut: 'Ctrl+I' },
  {
    icon: Heading1,
    labelKey: 'editor.heading',
    wrap: ['\n# ', '\n'],
    shortcut: 'Ctrl+1',
  },
  {
    icon: Heading2,
    labelKey: 'editor.heading',
    wrap: ['\n## ', '\n'],
    shortcut: 'Ctrl+2',
  },
  {
    icon: Heading3,
    labelKey: 'editor.heading',
    wrap: ['\n### ', '\n'],
    shortcut: 'Ctrl+3',
  },
  {
    icon: Link2,
    labelKey: 'editor.link',
    wrap: ['[', '](https://)'],
    shortcut: 'Ctrl+K',
  },
  { icon: ImageIcon, labelKey: 'editor.image', wrap: ['![alt](', ')'] },
  {
    icon: Code,
    labelKey: 'editor.code',
    wrap: ['`', '`'],
    shortcut: 'Ctrl+Shift+K',
  },
  { icon: Quote, labelKey: 'editor.quote', wrap: ['\n> ', '\n'] },
  { icon: List, labelKey: 'editor.list', wrap: ['\n- ', '\n'] },
  { icon: ListOrdered, labelKey: 'editor.list', wrap: ['\n1. ', '\n'] },
  {
    icon: TableIcon,
    labelKey: 'editor.table',
    wrap: ['\n| 列1 | 列2 |\n| --- | --- |\n| ', ' | |\n'],
  },
]

/** 本编辑器自有 chord 的键位(从 ACTIONS 派生,与工具条标签同源不漂移) */
const EDITOR_OWNED_CHORDS = new Set(
  ACTIONS.map((a) => a.shortcut?.split('+').pop()?.toLowerCase()).filter((k): k is string =>
    Boolean(k),
  ),
)

export function RichTextEditor({ value, onChange, placeholder, maxLength }: RichTextEditorProps) {
  const t = useTranslations('publish')
  const [mode, setMode] = React.useState<EditMode>('markdown')
  const [richHtml, setRichHtml] = React.useState('')
  const [autoSaved, setAutoSaved] = React.useState(false)
  const taRef = React.useRef<HTMLTextAreaElement>(null)
  const lastEmittedMarkdownRef = React.useRef<string | null>(null)

  const stats = React.useMemo(() => countWords(value), [value])

  // 在 textarea 当前光标处插入 wrap
  const applyWrap = React.useCallback(
    (wrap: readonly [string, string]) => {
      const ta = taRef.current
      if (!ta) return
      const start = ta.selectionStart
      const end = ta.selectionEnd
      const selected = value.slice(start, end)
      const next = value.slice(0, start) + wrap[0] + selected + wrap[1] + value.slice(end)
      onChange(next)
      requestAnimationFrame(() => {
        ta.focus()
        ta.selectionStart = start + wrap[0].length
        ta.selectionEnd = end + wrap[0].length
      })
    },
    [value, onChange],
  )

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!e.ctrlKey && !e.metaKey) return
      const k = (e.key ?? '').toLowerCase() // WebView2 偶发 key 为 undefined(IME/合成事件)
      // 本编辑器自有的 chord 必须截断冒泡:React 根容器监听早于 window,
      // 不截断则同一次按键还会再命中 use-global-shortcuts 的全局注册表
      // (Ctrl+1/2/3 = 切对话模式,Ctrl+K = 命令面板),造成"一次按键两件事"。
      if (EDITOR_OWNED_CHORDS.has(k)) e.stopPropagation()
      if (k === 'b') {
        e.preventDefault()
        applyWrap(['**', '**'])
      } else if (k === 'i') {
        e.preventDefault()
        applyWrap(['*', '*'])
      } else if (k === 'k') {
        e.preventDefault()
        applyWrap(['[', '](https://)'])
      } else if (e.shiftKey && k === 'k') {
        e.preventDefault()
        applyWrap(['`', '`'])
      } else if (k === '1') {
        e.preventDefault()
        applyWrap(['\n# ', '\n'])
      } else if (k === '2') {
        e.preventDefault()
        applyWrap(['\n## ', '\n'])
      } else if (k === '3') {
        e.preventDefault()
        applyWrap(['\n### ', '\n'])
      }
    },
    [applyWrap],
  )

  const handlePaste = React.useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const text = e.clipboardData.getData('text/plain')
      if (text) {
        e.preventDefault()
        const ta = e.currentTarget
        const start = ta.selectionStart
        const end = ta.selectionEnd
        const next = value.slice(0, start) + text + value.slice(end)
        onChange(next)
      }
    },
    [value, onChange],
  )

  const switchMode = React.useCallback(
    (next: EditMode) => {
      if (next === mode) return
      if (next === 'richtext') {
        lastEmittedMarkdownRef.current = value
        setRichHtml(markdownToHtml(value))
      }
      setMode(next)
    },
    [mode, value],
  )

  // 外部改值(如切换文章)时同步给所见即所得编辑器;自身编辑产生的回写不重置内容。
  React.useEffect(() => {
    if (mode !== 'richtext') return
    if (value === lastEmittedMarkdownRef.current) return
    lastEmittedMarkdownRef.current = value
    setRichHtml(markdownToHtml(value))
  }, [mode, value])

  const handleRichChange = React.useCallback(
    (html: string) => {
      setRichHtml(html)
      const md = htmlToMarkdown(html)
      lastEmittedMarkdownRef.current = md
      onChange(md)
    },
    [onChange],
  )

  // 自动保存草稿(防抖)
  const autoSaveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const savedHintTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  React.useEffect(() => {
    if (!value) {
      try {
        localStorage.removeItem(DRAFT_KEY)
      } catch {
        /* 隐私模式禁用 localStorage:静默 */
      }
      return
    }
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, value)
        setAutoSaved(true)
        if (savedHintTimerRef.current) clearTimeout(savedHintTimerRef.current)
        savedHintTimerRef.current = setTimeout(() => setAutoSaved(false), 2000)
      } catch {
        // localStorage 满或禁用,静默
      }
    }, AUTO_SAVE_DEBOUNCE_MS)
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [value])
  React.useEffect(
    () => () => {
      if (savedHintTimerRef.current) clearTimeout(savedHintTimerRef.current)
    },
    [],
  )

  return (
    <InputShellProvider>
      <div className="overflow-hidden rounded-md border border-line-container transition-colors focus-within:border-line-focus">
        {/* 模式切换 + 源码模式工具栏 */}
        <div className="flex flex-wrap items-center gap-2 bg-muted/30 p-1.5">
          <div className="flex items-center gap-0.5">
            {(['markdown', 'richtext'] as const).map((m) => (
              <Button
                key={m}
                type="button"
                variant={mode === m ? 'default' : 'ghost'}
                size="xs"
                className="font-[weight:inherit] px-2 text-label"
                onClick={() => switchMode(m)}
              >
                {t(m === 'markdown' ? 'editor.markdown' : 'editor.richText')}
              </Button>
            ))}
          </div>
          {mode === 'markdown' && (
            <div className="flex flex-wrap items-center gap-0.5">
              {ACTIONS.map((act, i) => {
                const Icon = act.icon
                return (
                  <Tooltip
                    key={`${act.labelKey}-${i}`}
                    content={t(act.labelKey as never) + (act.shortcut ? ` (${act.shortcut})` : '')}
                  >
                    <span className="inline-flex">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => applyWrap(act.wrap)}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  </Tooltip>
                )
              })}
            </div>
          )}
        </div>

        {/* 编辑区:源码用 textarea,所见即所得统一复用 Tiptap 富文本编辑器 */}
        {mode === 'markdown' ? (
          <Textarea
            ref={taRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            rows={12}
            maxLength={maxLength}
            placeholder={placeholder}
            className="font-[weight:inherit] block w-full resize-y rounded-none border-0 bg-transparent px-3 py-2.5 text-body leading-relaxed focus-visible:outline-none"
          />
        ) : (
          <UnifiedRichTextEditor
            value={richHtml}
            onChange={handleRichChange}
            placeholder={placeholder}
            className="rounded-none border-0"
          />
        )}

        {/* 底部状态栏 */}
        <div className="flex items-center justify-between bg-muted/20 px-3 py-1.5 text-size-badge text-muted-foreground">
          <span>{t('editor.wordCount', { count: stats.chars })}</span>
          <span>{t('editor.readingTime', { minutes: stats.minutes })}</span>
          {autoSaved && (
            <span className="text-emerald-600 dark:text-emerald-400">{t('editor.autoSaved')}</span>
          )}
        </div>
      </div>
    </InputShellProvider>
  )
}
