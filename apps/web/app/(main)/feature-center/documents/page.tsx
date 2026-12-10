// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import {
  Loader2,
  Search,
  FileText,
  Eye,
  FileType2,
  Clock,
  Copy,
  Check,
  List,
  Sparkles,
  MessageSquare,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { fetchApi, fetchRaw } from '@/lib/api'
import { Tooltip } from '@/components/feedback'
import { Card, CardContent, Input, Button, TapTarget } from '@ihui/ui-react'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import { FeatureCenterHeader, FeatureCenterNav } from '@/components/feature-center'
import { FileViewerDialog, type FileViewerTarget } from '@/components/media/file-viewer-dialog'
import { UniversalFilePreview } from '@/components/media/universal-file-preview'
import { DocumentAnnotationsPanel } from '@/components/docs/document-annotations-panel'
import {
  fetchDocumentAnnotations,
  toPreviewAnnotationPin,
  type PreviewAnnotationPin,
} from '@/lib/document-annotations'
import {
  ADD_TEXT_REFERENCE_EVENT,
  type AnchorReferenceDetail,
} from '@/components/chat/annotation-anchor'
import { toast } from '@/components/common'
import { formatDateOnly } from '@/lib/date-utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

interface DocItem {
  id: string
  title: string
  description: string
  excerpt: string
  category: string
  format:
    | 'markdown'
    | 'pdf'
    | 'office'
    | 'delimited'
    | 'text'
    | 'image'
    | 'audio'
    | 'video'
    | 'three'
    | 'download'
  url: string
  updatedAt: string
}

async function fetchDocs(): Promise<DocItem[]> {
  const res = await fetchApi<DocItem[]>('/api/feature-center/documents')
  if (!res.success) throw new Error(res.error)
  return res.data
}

// 分类英文 key → 中文显示映射(与后端 deriveCategory() 输出对齐)
const CATEGORY_LABELS: Record<string, string> = {
  api: 'API 参考',
  sdk: 'SDK',
  integration: '集成',
  'incentive-program': '激励计划',
  development: '开发',
  'getting-started': '入门',
  'user-feature': '功能',
  user: '用户',
  guide: '指南',
  enterprise: '企业服务',
  faq: 'FAQ',
  'best-practice': '最佳实践',
  changelog: '更新日志',
}

// format → 显示标签
const FORMAT_LABELS: Record<string, string> = {
  markdown: 'Markdown',
  pdf: 'PDF',
  office: 'Office',
  delimited: '表格',
  text: '文本',
  image: '图片',
  audio: '音频',
  video: '视频',
  three: '3D',
  download: '文件',
  html: 'HTML',
}

// format → 徽章配色(只做视觉分组,不影响判型与渲染)
const FORMAT_BADGE_CLASS: Record<string, string> = {
  markdown: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  pdf: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  office: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  delimited: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  text: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  image: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  audio: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
  video: 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400',
  three: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  download: 'bg-muted text-muted-foreground',
}

// TOC 标题项
interface TocItem {
  level: number
  text: string
  id: string
}

// 标题文本 → HTML id(slug)
function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'heading'
  )
}

// 从 markdown 提取 TOC 标题(仅 ## 和 ###,避免 # 一级标题过多)
function extractToc(content: string): TocItem[] {
  const lines = content.split('\n')
  const items: TocItem[] = []
  let inCodeBlock = false
  for (const line of lines) {
    if (line.startsWith('```')) {
      inCodeBlock = !inCodeBlock
      continue
    }
    if (inCodeBlock) continue
    const m = line.match(/^(#{2,3})\s+(.+?)\s*$/)
    if (!m || !m[1] || !m[2]) continue
    const level = m[1].length
    const text = m[2].replace(/[*`_~]/g, '').trim()
    if (!text) continue
    items.push({ level, text, id: slugifyHeading(text) })
  }
  return items
}

// 把 ReactNode 拍平为纯文本(用于代码块复制按钮)
function extractText(node: React.ReactNode): string {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string') return node
  if (typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (React.isValidElement(node)) {
    return extractText((node.props as { children?: React.ReactNode }).children)
  }
  return ''
}

// 代码块:语言徽章 + 一键复制按钮(重写 pre 组件,inline code 不受影响)
function CodeBlock({ children, ...props }: React.ComponentProps<'pre'>) {
  const [copied, setCopied] = React.useState(false)
  const childArr = React.Children.toArray(children)
  const codeEl = childArr.find(
    (c): c is React.ReactElement<{ className?: string; children?: React.ReactNode }> =>
      React.isValidElement(c) && c.type === 'code',
  )
  if (!codeEl) return <pre {...props}>{children}</pre>
  const className = codeEl.props.className ?? ''
  const match = /language-([\w-]+)/.exec(className)
  const lang = match?.[1] ?? ''
  const rawText = extractText(codeEl.props.children)

  function handleCopy() {
    if (!rawText) return
    navigator.clipboard
      .writeText(rawText)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      })
      .catch(() => {
        // 忽略复制失败(无 clipboard 权限或非 https)
      })
  }

  return (
    <div className="group relative my-3 overflow-hidden rounded-md bg-muted/60">
      <div className="flex items-center justify-between bg-muted px-3 py-1">
        <span className="font-mono text-xs text-muted-foreground">{lang || 'text'}</span>
        <TapTarget
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
          aria-label="复制代码"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? '已复制' : '复制'}
        </TapTarget>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed" {...props}>
        <code className={className}>{codeEl.props.children}</code>
      </pre>
    </div>
  )
}

/** 层栈 id(见 @/lib/overlay-stack):文档预览 modal 的 Esc 只在栈顶时被消费 */
const DOC_PREVIEW_OVERLAY_ID = 'feature-center-documents-preview'

export default function DocumentsPage() {
  const t = useTranslations('featureCenter.documents')
  const fileT = useTranslations('docs.projectFiles')
  const { data, isLoading } = useQuery({
    queryKey: ['feature-center-docs'],
    queryFn: fetchDocs,
  })
  const [keyword, setKeyword] = React.useState('')
  const [category, setCategory] = React.useState('全部')
  const [format, setFormat] = React.useState('all')
  const [previewId, setPreviewId] = React.useState<string | null>(null)
  // 用户通过点击 markdown 内部 .md 链接跳转的目标 slug(覆盖 previewSlug)
  const [navigatedSlug, setNavigatedSlug] = React.useState<string | null>(null)
  // 预览内容区 ref,用于 TOC 点击滚动
  const contentRef = React.useRef<HTMLDivElement>(null)
  // 当前滚动高亮的 TOC 项 id
  const [activeHeadingId, setActiveHeadingId] = React.useState<string | null>(null)
  // 阅读进度百分比(0-100)
  const [progress, setProgress] = React.useState(0)
  // 移动端 TOC 抽屉开关(md 以下小屏才显示)
  const [showTocDrawer, setShowTocDrawer] = React.useState(false)

  // 动态生成分类按钮(从返回数据的 unique category 值)
  const categories = React.useMemo(() => {
    const unique = [...new Set((data ?? []).map((d) => d.category))]
    return ['全部', ...unique.sort()]
  }, [data])

  // 只显示当前数据里真实存在的格式,避免出现点进去必然空列表的筛选项
  const formats = React.useMemo(() => {
    const present = new Set((data ?? []).map((d) => d.format))
    return Object.keys(FORMAT_LABELS).filter((key) => present.has(key as DocItem['format']))
  }, [data])

  const formatCounts = React.useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of data ?? []) counts.set(item.format, (counts.get(item.format) ?? 0) + 1)
    return counts
  }, [data])

  const list = React.useMemo(() => {
    const all = data ?? []
    return all.filter((item) => {
      const matchKeyword =
        !keyword ||
        item.title.toLowerCase().includes(keyword.toLowerCase()) ||
        item.excerpt.toLowerCase().includes(keyword.toLowerCase())
      const matchCategory = category === '全部' || item.category === category
      const matchFormat = format === 'all' || item.format === format
      return matchKeyword && matchCategory && matchFormat
    })
  }, [data, keyword, category, format])

  const previewDoc = list.find((d) => d.id === previewId) ?? null
  // Markdown 走正文渲染;其余文件档(pdf/office/表格/文本/图片/归档)走统一全格式预览直出
  const isMarkdownPreview = previewDoc?.format === 'markdown'

  // 当前预览文档的 slug(含子目录路径,如 developer/incentive-program/course)
  // 用于 ReactMarkdown 改写相对图片路径 ./images/xxx.png → /api/feature-center/documents/asset/<dir>/images/xxx.png
  const previewSlug = React.useMemo(() => {
    if (!previewDoc) return ''
    return previewDoc.url
      ? previewDoc.url.replace('/docs/', '')
      : previewDoc.id.replace('file:', '')
  }, [previewDoc])

  // 点击 preview 时加载 markdown 内容(DB 优先,文件兜底)
  const { data: previewContent, isLoading: previewLoading } = useQuery({
    queryKey: ['doc-content', previewId],
    queryFn: async () => {
      if (!previewId) return ''
      const doc = (data ?? []).find((d) => d.id === previewId)
      if (!doc) return ''
      const slug = doc.url ? doc.url.replace('/docs/', '') : doc.id.replace('file:', '')
      const res = await fetchApi<{ content: string }>(
        `/api/feature-center/documents/${slug}/content`,
      )
      if (!res.success) throw new Error(res.error)
      return res.data.content
    },
    enabled: !!previewId && isMarkdownPreview,
  })

  // 点击 markdown 内部 .md 链接时加载目标文档内容(覆盖 previewContent)
  const { data: navigatedContent, isLoading: navigatedLoading } = useQuery({
    queryKey: ['doc-content-nav', navigatedSlug],
    queryFn: async () => {
      if (!navigatedSlug) return ''
      const res = await fetchApi<{ content: string }>(
        `/api/feature-center/documents/${navigatedSlug}/content`,
      )
      if (!res.success) throw new Error(res.error)
      return res.data.content
    },
    enabled: !!navigatedSlug,
  })

  // 实际显示的内容与 slug(navigated 优先,覆盖 preview)
  const displayContent = navigatedSlug ? (navigatedContent ?? '') : (previewContent ?? '')
  const displaySlug = navigatedSlug ?? previewSlug
  const displayLoading = navigatedSlug ? navigatedLoading : previewLoading
  // 非 Markdown 文档直接拿列表里给的文件直出地址(不经 content 接口)
  const filePreviewSrc = previewDoc && !isMarkdownPreview ? previewDoc.url : ''
  const filePreviewName = previewDoc
    ? previewDoc.description.split('/').pop() || previewDoc.title || ''
    : ''
  const previewDocId = previewDoc?.id ?? ''
  // 文件档带鉴权取字节:直接给 <img>/<iframe> 用裸 URL 不会带 Authorization,
  // 顶层文档(仅管理员)会 401;统一取 blob 后再渲染,和项目文件/IDE 同一条路径。
  const [filePreviewUrl, setFilePreviewUrl] = React.useState('')
  const [filePreviewBlob, setFilePreviewBlob] = React.useState<Blob | null>(null)
  const [filePreviewFailed, setFilePreviewFailed] = React.useState(false)
  const [fileAiTarget, setFileAiTarget] = React.useState<FileViewerTarget | null>(null)
  const [annotationsOpen, setAnnotationsOpen] = React.useState(false)
  const [annotationsRefreshKey, setAnnotationsRefreshKey] = React.useState(0)
  const [annotationPins, setAnnotationPins] = React.useState<readonly PreviewAnnotationPin[]>([])
  const [focusedAnnotationId, setFocusedAnnotationId] = React.useState<string | null>(null)

  React.useEffect(() => {
    setFocusedAnnotationId(null)
    setAnnotationsOpen(false)
  }, [previewDocId])

  React.useEffect(() => {
    if (!previewDocId || !filePreviewSrc) {
      setAnnotationPins([])
      return
    }
    let cancelled = false
    void fetchDocumentAnnotations(previewDocId)
      .then((records) => {
        if (cancelled) return
        setAnnotationPins(
          records.map(toPreviewAnnotationPin).filter((pin): pin is PreviewAnnotationPin => !!pin),
        )
      })
      .catch(() => {
        if (!cancelled) setAnnotationPins([])
      })
    return () => {
      cancelled = true
    }
  }, [previewDocId, filePreviewSrc, annotationsRefreshKey])

  const selectAnnotation = React.useCallback((id: string) => {
    setFocusedAnnotationId(id)
    setAnnotationsOpen(true)
  }, [])
  const handleAnnotationsMutated = React.useCallback(() => {
    setAnnotationsRefreshKey((value) => value + 1)
  }, [])
  React.useEffect(() => {
    if (!filePreviewSrc) {
      setFilePreviewUrl('')
      setFilePreviewBlob(null)
      setFilePreviewFailed(false)
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    setFilePreviewUrl('')
    setFilePreviewBlob(null)
    setFilePreviewFailed(false)
    setFileAiTarget(null)
    void fetchRaw(filePreviewSrc)
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setFilePreviewBlob(blob)
        setFilePreviewUrl(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setFilePreviewFailed(true)
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [filePreviewSrc])

  /**
   * D91 锚点 → 文档线程持久化(2026-11-27 立)。
   *
   * 采集卡只发 `ihui:add-text-reference`;文档中心在“添加到任务”时旁路一份到服务端,
   * 用户不必再点第二个“保存批注”按钮。事件 detail 里 note 是增量字段,
   * 旧派发方没有 note 时从 text 的 `[坐标] 备注` 中兜底解析。
   */
  React.useEffect(() => {
    if (!previewDocId || !filePreviewSrc) return
    const documentId = previewDocId
    const handler = (event: Event): void => {
      const detail = (event as CustomEvent<AnchorReferenceDetail>).detail
      if (!detail?.anchor || typeof detail.text !== 'string') return
      // 「交给主 AI」是 AI 结论回主对话的通道,不是人工“添加到任务”;
      // 若旁路落库会制造一条与 AI 线程重复的人类署名批注。
      if (detail.source === 'ai-finding') return
      const note = detail.note?.trim() || detail.text.replace(/^\[[^\]]*\]\s*/, '').trim()
      if (!note) return
      const close = detail.text.startsWith('[') ? detail.text.indexOf(']') : -1
      const label = close > 0 ? detail.text.slice(1, close).trim() : ''
      void fetchApi('/api/feature-center/documents/annotations', {
        method: 'POST',
        body: JSON.stringify({
          documentId,
          body: note,
          label,
          anchorKind: detail.anchor.kind,
          // DOCX 的段落序号是 D91 扩展字段,不在 shared AnnotationAnchor 形状里;
          // 不并进 anchor 就会丢掉唯一可定位坐标,pin 只能落成空壳。
          anchor:
            detail.anchor.kind === 'docx' && detail.paragraph
              ? { ...detail.anchor, paragraph: detail.paragraph }
              : detail.anchor,
          excerpt: detail.excerpt ?? '',
        }),
      })
        .then((res) => {
          if (res.success) {
            setAnnotationsRefreshKey((v) => v + 1)
            toast.success('批注已同步')
          } else {
            toast.error(res.error || '批注同步失败')
          }
        })
        .catch(() => toast.error('批注同步失败'))
    }
    window.addEventListener(ADD_TEXT_REFERENCE_EVENT, handler)
    return () => window.removeEventListener(ADD_TEXT_REFERENCE_EVENT, handler)
  }, [previewDocId, filePreviewSrc])

  // 从当前显示内容提取 TOC
  const tocItems = React.useMemo(() => extractToc(displayContent), [displayContent])

  // 阅读时长估算:中文按 300 字/分钟(英文按字符近似估算)
  const readingTime = React.useMemo(() => {
    if (!displayContent) return 0
    const chars = displayContent.replace(/\s+/g, '').length
    return Math.max(1, Math.ceil(chars / 300))
  }, [displayContent])

  // 当前预览文档在 list 中的索引(navigatedSlug 跳转不影响,基于 previewDoc 位置)
  const navIndex = React.useMemo(() => {
    if (!previewDoc) return -1
    return list.findIndex((d) => d.id === previewDoc.id)
  }, [list, previewDoc])
  // 上一篇 / 下一篇文档(提取为局部变量以便 TS 类型收窄)
  const navPrev = navIndex > 0 ? list[navIndex - 1] : undefined
  const navNext = navIndex >= 0 && navIndex < list.length - 1 ? list[navIndex + 1] : undefined

  // 点击 TOC 项:滚动到对应标题
  function scrollToHeading(id: string) {
    const container = contentRef.current
    if (!container) return
    const el = container.querySelector(`#${CSS.escape(id)}`) as HTMLElement | null
    if (!el) return
    setActiveHeadingId(id)
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // 内容滚动时:1)更新阅读进度条;2)高亮当前可视 TOC 标题
  function handleContentScroll() {
    const container = contentRef.current
    if (!container) return
    // 1. 进度条
    const max = container.scrollHeight - container.clientHeight
    const p = max > 0 ? (container.scrollTop / max) * 100 : 0
    setProgress(clampPercent(p))
    // 2. TOC 高亮
    if (tocItems.length === 0) return
    const scrollTop = container.scrollTop
    // 找到最后一个顶部位置 <= scrollTop+80 的标题
    let current: string | null = null
    for (const item of tocItems) {
      const el = container.querySelector(`#${CSS.escape(item.id)}`) as HTMLElement | null
      if (!el) continue
      const top = el.offsetTop
      if (top <= scrollTop + 80) {
        current = item.id
      }
    }
    setActiveHeadingId(current)
  }

  // 切换文档(navigatedSlug 或 previewSlug 变化)时重置进度、高亮,并滚动到顶部
  React.useEffect(() => {
    setProgress(0)
    setActiveHeadingId(null)
    contentRef.current?.scrollTo(0, 0)
  }, [displaySlug])

  // ESC 关闭预览 modal
  React.useEffect(() => {
    if (!previewDoc) return
    // 层栈:预览 modal 打开即入栈为栈顶;Esc 只由栈顶消费(多层同时打开时不再一起关)
    pushOverlay(DOC_PREVIEW_OVERLAY_ID)
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (!isTopOverlay(DOC_PREVIEW_OVERLAY_ID)) return
        e.preventDefault()
        closePreview()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(DOC_PREVIEW_OVERLAY_ID)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [previewDoc])

  // 把 markdown 中的相对 .md 链接改写为可点击的内部导航
  // ./xxx.md 或 ./dir/xxx.md → 基于 displaySlug 推导 dirBase,组合成绝对 slug
  // ../xxx.md 或 ../../xxx.md → 逐级回退 dirBase
  function resolveMdLink(href: string): string | null {
    if (!href.endsWith('.md') && !href.includes('.md#')) return null
    // digest-name-exempt: hashIdx 是 URL 片段('#')的**位置下标**,与"摘要"无关 —— 同词不同义。
    const hashIdx = href.indexOf('#')
    const mdPart = hashIdx >= 0 ? href.slice(0, hashIdx) : href
    const hash = hashIdx >= 0 ? href.slice(hashIdx) : ''
    const dirBase = displaySlug.includes('/')
      ? displaySlug.slice(0, displaySlug.lastIndexOf('/'))
      : ''
    let target: string
    if (mdPart.startsWith('./')) {
      target = mdPart.slice(2)
      target = dirBase ? `${dirBase}/${target}` : target
    } else if (mdPart.startsWith('../')) {
      const parts = mdPart.split('/')
      let cur = dirBase ? dirBase.split('/') : []
      for (const p of parts) {
        if (p === '..') {
          cur = cur.slice(0, -1)
        } else if (p === '.' || p === '') {
          continue
        } else {
          cur = [...cur, p]
        }
      }
      target = cur.join('/')
    } else if (mdPart.startsWith('/')) {
      target = mdPart.slice(1)
    } else {
      target = mdPart
      if (dirBase) target = `${dirBase}/${target}`
    }
    return target.replace(/\.md$/, '') + hash
  }

  // 关闭预览时清空 navigated 状态
  function closePreview() {
    setPreviewId(null)
    setNavigatedSlug(null)
    setFileAiTarget(null)
    setAnnotationsOpen(false)
  }

  // 上一篇/下一篇导航:切换 previewId 并清空 navigated 状态(滚动到顶部由 displaySlug effect 处理)
  function goToDoc(doc: DocItem) {
    setPreviewId(doc.id)
    setNavigatedSlug(null)
    setFileAiTarget(null)
    setAnnotationsOpen(false)
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <FeatureCenterHeader title={t('title')} description={t('description')} />
      <FeatureCenterNav />

      <div className="flex flex-col gap-3 min-[640px]:flex-row min-[640px]:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t('searchPlaceholder')}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={
                'rounded-md border px-3 py-1 text-sm transition-colors ' +
                (category === c
                  ? 'border-brand-accent-deep bg-cta text-cta-foreground'
                  : 'border-border hover:bg-muted')
              }
            >
              {c === '全部' ? t('catAll') : (CATEGORY_LABELS[c] ?? c)}
            </button>
          ))}
        </div>
      </div>

      {/* 格式筛选:直接按判型表分组,Office/PDF/图片/音视频可一键只看 */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">{t('formatFilter')}</span>
        {[{ key: 'all', label: t('catAllFormats'), count: (data ?? []).length }]
          .concat(
            formats.map((key) => ({
              key,
              label: FORMAT_LABELS[key] ?? key,
              count: formatCounts.get(key) ?? 0,
            })),
          )
          .map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFormat(item.key)}
              className={
                'rounded-full border px-2.5 py-0.5 text-xs transition-colors ' +
                (format === item.key
                  ? 'border-brand-accent-deep bg-cta text-cta-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted')
              }
            >
              {item.label}
              <span className="ml-1 tabular-nums opacity-60">{item.count}</span>
            </button>
          ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
            {t('noMatch')}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setKeyword('')
                setCategory('全部')
                setFormat('all')
              }}
            >
              {t('clearFilters')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {list.map((item) => {
            const formatLabel = FORMAT_LABELS[item.format] ?? item.format
            const categoryLabel = CATEGORY_LABELS[item.category] ?? item.category
            return (
              <Card
                key={item.id}
                className="flex h-full flex-col"
              >
                <CardContent className="min-[640px]:p-3 flex flex-1 flex-col gap-3 p-3">
                  {/* 顶部:format 标签 + 分类徽章 */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                        FORMAT_BADGE_CLASS[item.format] ?? 'bg-muted text-muted-foreground'
                      }`}
                    >
                      <FileType2 className="h-3 w-3" />
                      {formatLabel}
                    </span>
                    <span className="shrink-0 rounded-md bg-cta/10 px-2 py-0.5 text-xs font-medium text-primary">
                      {categoryLabel}
                    </span>
                  </div>

                  {/* 标题 */}
                  <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</h3>

                  {/* excerpt 缩略预览 */}
                  {item.excerpt && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {item.excerpt}
                    </p>
                  )}

                  {/* 底部:日期 + 预览按钮 */}
                  <div className="mt-auto flex items-center justify-between pt-2">
                    {item.updatedAt ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDateOnly(item.updatedAt)}
                      </span>
                    ) : (
                      <span />
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setPreviewId(item.id)}>
                      <Eye className="mr-1 h-3.5 w-3.5" />
                      {t('preview')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {previewDoc && (
        <Card className="fixed inset-4 z-modal flex flex-col overflow-hidden min-[768px]:inset-x-1/4 min-[768px]:top-1/4 min-[768px]:bottom-1/4 relative">
          <CardContent className="min-[640px]:p-3 flex flex-1 flex-col gap-3 p-3">
            <div className="flex shrink-0 items-center justify-between gap-2">
              <h3 className="flex min-w-0 flex-1 items-center gap-2 text-lg font-semibold">
                <FileText className="h-5 w-5 shrink-0 text-primary" />
                <span className="truncate">{previewDoc.title}</span>
                {readingTime > 0 && (
                  <span className="shrink-0 text-xs font-normal text-muted-foreground">
                    {readingTime} 分钟阅读
                  </span>
                )}
                {navigatedSlug && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setNavigatedSlug(null)}
                    className="shrink-0 px-2 text-xs"
                  >
                    返回原文
                  </Button>
                )}
              </h3>
              <div className="flex shrink-0 items-center gap-1">
                {tocItems.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowTocDrawer(true)}
                    className="min-[768px]:hidden"
                    aria-label="打开目录"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                )}
                {filePreviewSrc ? (
                  <Button
                    variant={annotationsOpen ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => {
                      setAnnotationsOpen((value) => {
                        if (value) setFocusedAnnotationId(null)
                        return !value
                      })
                    }}
                    className="gap-1.5"
                    aria-label="打开文档批注"
                    title="打开文档批注"
                  >
                    <MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span className="hidden text-xs sm:inline">批注</span>
                  </Button>
                ) : null}
                {filePreviewSrc ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setFileAiTarget({
                        name: filePreviewName,
                        load: filePreviewBlob
                          ? async () => filePreviewBlob as Blob
                          : () => fetchRaw(filePreviewSrc),
                      })
                    }
                    className="gap-1.5"
                  >
                    <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span className="hidden text-xs sm:inline">{fileT('aiAnalyze')}</span>
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={closePreview}>
                  {t('close')}
                </Button>
              </div>
            </div>
            {/* 阅读进度条:2px 高,随内容滚动百分比填充(文件档无阅读进度,不显示) */}
            {isMarkdownPreview && (
              <div className="h-0.5 shrink-0 overflow-hidden rounded-md bg-muted">
                <div
                  className="h-full bg-cta transition-[width] duration-100 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
            {/* 上一篇 / 下一篇文档导航 */}
            {navIndex >= 0 && (navPrev || navNext) && (
              <div className="flex shrink-0 items-center justify-between gap-2">
                {navPrev ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => goToDoc(navPrev)}
                    className="min-w-0"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0" />
                    <span className="max-w-[200px] truncate">上一篇:{navPrev.title}</span>
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" disabled>
                    <ChevronLeft className="h-4 w-4" />
                    上一篇
                  </Button>
                )}
                {navNext ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => goToDoc(navNext)}
                    className="min-w-0"
                  >
                    <span className="max-w-[200px] truncate">下一篇:{navNext.title}</span>
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" disabled>
                    下一篇
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )}
            {filePreviewSrc ? (
              <div className="flex-1 overflow-auto rounded-md border p-2">
                {filePreviewFailed ? (
                  <p className="py-8 text-center text-body text-muted-foreground">
                    {t('previewFailed')}
                  </p>
                ) : filePreviewUrl ? (
                  <UniversalFilePreview
                    src={filePreviewUrl}
                    name={filePreviewName}
                    className="max-h-[60vh]"
                    annotationPins={annotationPins}
                    focusedAnnotationId={focusedAnnotationId}
                    onAnnotationSelect={selectAnnotation}
                    documentId={previewDocId}
                    documentName={filePreviewName}
                    onAnnotationsMutated={handleAnnotationsMutated}
                  />
                ) : (
                  <div className="flex items-center justify-center py-8 text-muted-foreground">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('loading')}
                  </div>
                )}
              </div>
            ) : displayLoading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('loading')}
              </div>
            ) : (
              <div className="flex flex-1 gap-4 overflow-hidden">
                {/* TOC 侧边栏(仅当有标题时显示) */}
                {tocItems.length > 0 && (
                  <nav className="hidden w-56 shrink-0 overflow-y-auto rounded-md bg-muted/40 p-2 min-[768px]:block">
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      目录
                    </div>
                    <ul className="space-y-0.5">
                      {tocItems.map((item) => (
                        <li
                          key={item.id}
                          style={{
                            paddingLeft: `${(item.level - 2) * 12}px`,
                          }}
                        >
                          <Tooltip content={item.text}>
                            <TapTarget
                              type="button"
                              onClick={() => scrollToHeading(item.id)}
                              className={
                                'block w-full truncate rounded px-2 py-1 text-left text-xs transition-colors ' +
                                (activeHeadingId === item.id
                                  ? 'bg-primary/10 font-medium text-primary'
                                  : 'text-muted-foreground hover:bg-muted hover:text-foreground')
                              }
                            >
                              {item.text}
                            </TapTarget>
                          </Tooltip>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
                {/* 内容区 */}
                <div
                  ref={contentRef}
                  onScroll={handleContentScroll}
                  className="prose prose-sm dark:prose-invert max-w-none flex-1 overflow-y-auto pr-2"
                >
                  <ReactMarkdown
                    remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
                    components={{
                      // §4 禁止 <hr>:Markdown 的 --- 不画线
                      hr: () => null,
                      pre: CodeBlock,
                      h2: ({ children, ...props }: React.ComponentProps<'h2'>) => {
                        const text = String(children ?? '')
                        return (
                          <h2 id={slugifyHeading(text)} {...props}>
                            {children}
                          </h2>
                        )
                      },
                      h3: ({ children, ...props }: React.ComponentProps<'h3'>) => {
                        const text = String(children ?? '')
                        return (
                          <h3 id={slugifyHeading(text)} {...props}>
                            {children}
                          </h3>
                        )
                      },
                      img: ({
                        src,
                        alt,
                        width: mdWidth,
                        height: mdHeight,
                        ...props
                      }: React.ComponentProps<'img'>) => {
                        // next/image 要求合法 src,无 src 的 markdown 图片直接跳过(原空 img 无视觉输出)
                        if (!src) return null
                        // next/image 的 width/height 只接受 number 或数字字符串;markdown 里可能是任意值,取有效值否则用默认占位
                        const isNumeric = (v: unknown): v is number | `${number}` =>
                          typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v))
                        const isHttp = /^(https?:)?\/\//.test(String(src))
                        const isAbsolute = String(src).startsWith('/')
                        let finalSrc = String(src)
                        if (!isHttp && !isAbsolute && displaySlug) {
                          const dirBase = displaySlug.includes('/')
                            ? displaySlug.slice(0, displaySlug.lastIndexOf('/'))
                            : ''
                          const cleanSrc = String(src)
                            .replace(/^\.\//, '')
                            .replace(/^\.\.\//, '')
                          finalSrc = dirBase
                            ? `/api/feature-center/documents/asset/${dirBase}/${cleanSrc}`
                            : `/api/feature-center/documents/asset/${cleanSrc}`
                        }
                        // 尺寸未知:width/height 仅作占位比例,实际布局由 max-h-[480px] w-auto 决定;
                        // src 可能是任意远程 URL,显式 unoptimized 不走优化管线(全局 images.unoptimized 兜底)
                        return (
                          <Image
                            src={finalSrc}
                            alt={alt ?? ''}
                            width={isNumeric(mdWidth) ? mdWidth : 1200}
                            height={isNumeric(mdHeight) ? mdHeight : 800}
                            unoptimized
                            {...props}
                            className="max-h-[480px] w-auto rounded-md"
                          />
                        )
                      },
                      a: ({ href, children, ...props }: React.ComponentProps<'a'>) => {
                        if (!href) return <a href={href}>{children}</a>
                        const targetSlug = resolveMdLink(String(href))
                        if (targetSlug) {
                          return (
                            <a
                              href={`#doc-${targetSlug}`}
                              onClick={(e) => {
                                e.preventDefault()
                                setNavigatedSlug(targetSlug)
                              }}
                              className="text-primary underline underline-offset-2 hover:opacity-80"
                              {...props}
                            >
                              {children}
                            </a>
                          )
                        }
                        const isHttp = /^(https?:)?\/\//.test(String(href))
                        if (isHttp) {
                          return (
                            <a
                              href={String(href)}
                              target="_blank"
                              rel="noopener noreferrer"
                              {...props}
                            >
                              {children}
                            </a>
                          )
                        }
                        return <a href={String(href)}>{children}</a>
                      },
                    }}
                  >
                    {displayContent}
                  </ReactMarkdown>
                </div>
                {/* 移动端 TOC 抽屉:fixed 覆盖在内容区上方 */}
                {showTocDrawer && tocItems.length > 0 && (
                  <div className="fixed inset-y-0 right-0 z-modal w-64 overflow-y-auto bg-card p-3 shadow-elevation-lg min-[768px]:hidden">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        目录
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setShowTocDrawer(false)}
                        aria-label="关闭目录"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <ul className="space-y-0.5">
                      {tocItems.map((item) => (
                        <li
                          key={item.id}
                          style={{
                            paddingLeft: `${(item.level - 2) * 12}px`,
                          }}
                        >
                          <Tooltip content={item.text}>
                            <TapTarget
                              type="button"
                              onClick={() => {
                                scrollToHeading(item.id)
                                setShowTocDrawer(false)
                              }}
                              className={
                                'block w-full truncate rounded px-2 py-1 text-left text-xs transition-colors ' +
                                (activeHeadingId === item.id
                                  ? 'bg-primary/10 font-medium text-primary'
                                  : 'text-muted-foreground hover:bg-muted hover:text-foreground')
                              }
                            >
                              {item.text}
                            </TapTarget>
                          </Tooltip>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {annotationsOpen && filePreviewSrc && previewDoc ? (
        <div className="fixed inset-y-2 right-2 z-popover w-[min(92vw,380px)]">
          <DocumentAnnotationsPanel
            documentId={previewDoc.id}
            documentTitle={previewDoc.title}
            refreshKey={annotationsRefreshKey}
            focusId={focusedAnnotationId}
            onMutated={handleAnnotationsMutated}
            onClose={() => {
              setAnnotationsOpen(false)
              setFocusedAnnotationId(null)
            }}
          />
        </div>
      ) : null}

      {fileAiTarget ? (
        <FileViewerDialog
          target={fileAiTarget}
          onClose={() => {
            setFileAiTarget(null)
            setPreviewId(null)
          }}
        />
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
