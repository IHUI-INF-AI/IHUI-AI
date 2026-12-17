// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import {
  Check,
  Copy,
  Download,
  FileText,
  ImageDown,
  ImageOff,
  Play,
  Loader2,
  FilePlus2,
  TextCursorInput,
  TextWrap,
  Maximize2,
  X,
} from 'lucide-react'
import {
  STREAM_HEADER_ACTION_CLASS,
  STREAM_HEADER_ROW_CLASS,
  streamKindIcon,
} from '@/components/chat/stream/stream-ui'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import ReactMarkdown, { type Components, type Options } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
// 2026-10-29:中文全角括号 autolink 收尾修正(GFM 只认 ASCII 边界,全角右括号会被吞进 href)
import { remarkTrimCjkAutolink } from '@/lib/markdown-autolink-cjk'
import { hasMarkdownMath, useMarkdownRehypePlugins } from './markdown-katex-lazy'
import { useDebounce } from '@/hooks/use-debounce'
import { cn } from '@/lib/utils'
import { MarkdownTableBlock } from './markdown-table-toolbar'
import { OverflowShadow } from './overflow-shadow'
import { Tooltip } from '@/components/feedback'
import { useWorkPanelStore } from '@/stores/work-panel'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { parseMarkdownFileLink } from '@/lib/markdown-file-link'
import { previewExtOf, previewKindOf } from '@/lib/file-preview-kind'
import { openWorkspaceFileInIde } from '@/lib/workspace-file-open'
// D129:点开图片的唯一出口(外链 window.open / 其余进工作面板);助手侧与用户气泡共用一份判断
import { openImageSource } from '@/lib/open-image-source'
// CSP img-src 收窄后,所有外部 http(s) 图片必须走同源代理 /api/media/image,否则被 CSP 拦
import { toMediaImageUrl, toMediaStreamUrl } from '@/lib/media-proxy'
import { useCanvasStore } from '@/stores/canvas-store'
import { applyCodeBlockToFile } from '@/lib/apply-code-block'
import { bionicizeText } from '@/lib/bionic-reading'
import { useResolvedAppearanceConfig } from '@/hooks/use-resolved-appearance'
// D197:代码块「自动换行」偏好(zustand persist,跨会话记忆);D198:代码块「复制为图片」落盘
import { useCodeBlockPrefsStore } from '@/stores/code-block-prefs'
import { codeTextToPngBlob } from '@/lib/copy-as-image'
import { useCodeBlockRun, isRunnableLanguage, type RunResult } from '@/components/ai/code-block-run'
// P3 #35(2026-09-16 立):流式稳定段/活跃段切分——稳定前缀 memo 缓存跳过 parse
// 2026-10-30:块级增量——稳定前缀再按安全切点拆块,每块独立 memo,每帧只重解析最后一块
import {
  splitMarkdownBlocks,
  splitMarkdownStable,
  judgeBlockStability,
} from '@/lib/markdown-stable-split'
import { healIncompleteMarkdown } from '@/lib/markdown-incomplete-heal'

// 性能(2026-12-17 对标 Chrome):流式正文每帧都渲染 ActiveBlock/无 stable 分支,
// 旧实现每帧新建三组插件数组与 GFM 选项对象;外提为模块常量后所有分支共享同一引用。
const STREAM_REMARK_PLUGINS: NonNullable<Options['remarkPlugins']> = [
  [remarkGfm, { singleTilde: false }],
  remarkMath,
  remarkTrimCjkAutolink,
]
// 2026-10-29(遵循统一工程规范):静态长文档块级虚拟化 —— 流式已完且 ≥16384 字符时
// 只挂可视区块 + overscan,窗口外不进 React 树(用上下占位撑住总高)。
// 刻意**不用** content-visibility / contain-intrinsic-size(AGENTS G-828 明文禁恢复)。
import {
  STATIC_BLOCK_OVERSCAN,
  STATIC_BLOCK_VIRTUALIZE_MIN_BLOCKS,
  STATIC_BLOCK_VIRTUALIZE_MIN_CHARS,
  buildStaticBlockOffsets,
  resolveStaticBlockWindow,
  sliceBlocksForWindow,
} from '@/lib/markdown-block-window'
// V3 #70(2026-09-27 立):PDF/CSV/TSV/office 消息内富预览的唯一入口。
// 取代此前 P3 #32 的两个分支与 D41 的 office 分支 —— 直接交统一派发器,
// 内部仍复用既有 PDFViewer(pdf.js)/ OfficePreview(SUPPORTED_EXTS 唯一支持表)。
// D76 残余②(2026-09-25 立):正文产物链接 → 反向聚焦产物卡。复用 MessageList 已挂的
// ihui:focus-artifact 通道(不新增事件名/payload 形状);无对应卡时接管失败,保持原行为。
import { tryFocusArtifactFromLink } from '@/components/media/artifact-turn-badge'
// 语法高亮主题(对象常量,体积小,可静态导入;同时导入 dark/light 两份,运行时按主题切换)
import oneDark from 'react-syntax-highlighter/dist/esm/styles/prism/one-dark'
import oneLight from 'react-syntax-highlighter/dist/esm/styles/prism/one-light'

const CodeBlockIcon = streamKindIcon('code')

// 移除主题中的 background / backgroundColor,避免每行被主题样式强制染色
function stripBackground(
  style: Record<string, React.CSSProperties>,
): Record<string, React.CSSProperties> {
  const next: Record<string, React.CSSProperties> = {}
  for (const key of Object.keys(style)) {
    const value = style[key]
    if (value && typeof value === 'object') {
      const {
        background: _background,
        backgroundColor: _backgroundColor,
        ...rest
      } = value as React.CSSProperties
      next[key] = { ...rest, background: 'transparent', backgroundColor: 'transparent' }
      continue
    }
    next[key] = value as unknown as React.CSSProperties
  }
  return next
}

const ONE_DARK = stripBackground(oneDark)
const ONE_LIGHT = stripBackground(oneLight)

// MermaidDiagram 仅在客户端加载,不影响首屏 bundle
const MermaidDiagram = dynamic(() => import('@/components/media/MermaidDiagram'), {
  ssr: false,
  loading: () => <div className="animate-pulse text-label text-muted-foreground">…</div>,
})

// 语法高亮组件懒加载,避免首屏 bundle 过大
import type { Prism as PrismType } from 'react-syntax-highlighter'
import { TapTarget, Button } from '@ihui/ui-react'
type PrismComponent = typeof PrismType
// 2026-12-17 对标 Chrome:Prism 全量版经 refractor/all 打包全部 300+ 语言;
// 改走 prism-light 只注册常用语言(code-highlighter-light.ts),首条代码块分包大幅瘦身。
const SyntaxHighlighter = dynamic(
  (): Promise<PrismComponent> =>
    import('@/components/ai/code-highlighter-light').then(
      (m) => m.default as unknown as PrismComponent,
    ),
  {
    ssr: false,
    loading: () => null,
  },
)

// 2026-12-17 对标 Chrome(首屏瘦身):统一文件预览栈(FilePreview / PDF.js 运行时 /
// Office 转换 / 三维查看器)只会在消息里真出现可预览附件时用到,不再静态挂进
// GlobalShell → AISidePanel → MarkdownStream 的全局初始模块图。动态 import 仍直连
// 唯一统一派发器 UniversalFilePreview,不另起预览实现。
const UniversalFilePreview = dynamic(
  () => import('@/components/media/universal-file-preview').then((m) => m.UniversalFilePreview),
  {
    ssr: false,
    loading: () => (
      <div
        className="my-2 h-16 animate-pulse rounded-md border border-stroke-default bg-muted/30"
        aria-hidden
      />
    ),
  },
)

interface MarkdownStreamProps {
  content: string
  isStreaming?: boolean
  /** 代码块默认折叠行数阈值，超过该行数默认折叠，<=0 表示不折叠 */
  collapseLines?: number
  /** 行内文件名引用解析(2026-11-14,遵循统一工程规范):
   *  只在本轮真实产出/交付路径里解析;歧义/未知一律保持普通 code。 */
  fileMention?: FileMention
}

/** 行内 code 文件引用的解析与打开出口(由消息层按本轮 toolCalls 提供)。 */
export interface FileMention {
  resolve(value: string): { path: string; label: string } | undefined
  open(path: string): void
}

// 复制到剪贴板 hook
function useCopy() {
  const [copied, setCopied] = React.useState(false)
  // G-834:「已复制」回退 timer 收进 ref,卸载时 clearTimeout ——
  // 此前裸调 setTimeout 不留句柄:组件先卸载时 timer 仍会触发 setState,连续复制还会叠 timer。
  // 写法与本文件既有 applyTimerRef(:255-260)同型,先例:progress-sections/plan-steps-card.tsx:347-368。
  const copyTimerRef = React.useRef<number | null>(null)
  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [])
  const copy = React.useCallback((text: string) => {
    // 竞品对标(Cursor appmap:125 处 clipboard effects):桌面走主进程 API、Web/扩展走
    // 浏览器 API 且带降级。我们已有 @/hooks/use-clipboard 双通道,但本组件是用户最高频
    // 的「复制代码」入口,此前只调 navigator.clipboard.writeText、.catch(() => {}) 静默吞,
    // 非 HTTPS / 权限被拒 / 移动端 WebView 里点了没反应。这里内嵌同款 legacy 降级,
    // 保留本组件 1.5s 回退 timer + 卸载清理契约(G-834)不变,不引入 hook 的 2s 语义。
    const markCopied = () => {
      setCopied(true)
      // 再次复制先清旧句柄,保证任一时刻至多一个回退 timer
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500)
    }
    const legacyCopy = (): boolean => {
      try {
        const textarea = document.createElement('textarea')
        textarea.value = text
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(textarea)
        return ok
      } catch {
        return false
      }
    }
    const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard
    if (!clipboard?.writeText) {
      // 非安全上下文(navigator.clipboard 缺失)→ 直接走 legacy
      if (legacyCopy()) markCopied()
      return
    }
    clipboard
      .writeText(text)
      .then(markCopied)
      .catch(() => {
        // 权限拒绝 / 写入抛错 → 降级;仍失败则保持 copied=false,不谎报成功
        if (legacyCopy()) markCopied()
      })
  }, [])
  return { copied, copy }
}

// 语法高亮错误降级边界:渲染失败时降级到原始 <pre><code>
class CodeBlockErrorBoundary extends React.PureComponent<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  componentDidCatch() {
    // 静默错误,降级到 fallback 渲染
  }
  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

// 这些语言用纯文本渲染,不走 SyntaxHighlighter(避免开销)
const PLAIN_TEXT_LANGS = new Set(['', 'text', 'plain', 'txt'])

// G-842(2026-09-29):代码块 header —— 文件图标 + 语言名映射出的示例文件名。
// 形态对齐上游 ai-elements/code-block.tsx 的「language → 示例文件名映射 + header」结构
// (结构对齐,条目为本仓自拟,非上游文案);未收录语言兜底 code.<lang>,无语言兜底 code.txt。
const CODE_FILE_NAME_BY_LANGUAGE: Record<string, string> = {
  bash: 'script.sh',
  c: 'main.c',
  cpp: 'main.cpp',
  cs: 'Program.cs',
  csharp: 'Program.cs',
  css: 'style.css',
  dart: 'main.dart',
  go: 'main.go',
  html: 'index.html',
  java: 'Main.java',
  js: 'index.js',
  json: 'data.json',
  jsx: 'component.jsx',
  kotlin: 'Main.kt',
  md: 'README.md',
  php: 'index.php',
  plain: 'code.txt',
  py: 'main.py',
  python: 'main.py',
  ruby: 'main.rb',
  rust: 'main.rs',
  sh: 'script.sh',
  shell: 'script.sh',
  sql: 'query.sql',
  swift: 'main.swift',
  text: 'code.txt',
  ts: 'index.ts',
  tsx: 'component.tsx',
  typescript: 'index.ts',
  vue: 'App.vue',
  xml: 'data.xml',
  yaml: 'config.yaml',
}

/** G-842:语言名 → header 显示文件名(未收录兜底 code.<lang>,空语言兜底 code.txt) */
function resolveCodeFileName(language?: string): string {
  const normalized = (language ?? '').trim().toLowerCase()
  return CODE_FILE_NAME_BY_LANGUAGE[normalized] ?? `code.${normalized || 'txt'}`
}

// P0-4(2026-09-13):inline 预览守卫——仅当 content 以 <!DOCTYPE html / <html / <svg 开头
// 才渲染迷你预览条(WorkBuddy 即时可视化风格),避免流式期间无谓 iframe 抖动
const INLINE_PREVIEW_RE = /^\s*(<!DOCTYPE\s+html|<html[\s>]|<svg[\s>])/i

/** html/svg 代码块的 inline 迷你预览条:沙箱 iframe(~160px)+「在画布打开」按钮 */
function InlineHtmlPreview({ code }: { code: string }) {
  const t = useTranslations('chat')
  const openCanvas = useCanvasStore((s) => s.openCanvas)
  return (
    <div className="relative my-2 overflow-hidden rounded-lg border border-stroke-default dark:border-stroke-strong">
      <div className="flex items-center justify-between gap-2 bg-zinc-100 px-2 py-1 dark:bg-zinc-900">
        <span className="text-size-badge font-medium text-muted-foreground">
          {t('artifactPreview')}
        </span>
        <Button
          variant="bare"
          type="button"
          onClick={() => openCanvas(code)}
          className="h-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-size-badge text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        >
          <Maximize2 className="h-3 w-3" />
          {t('canvasOpenInCanvas')}
        </Button>
      </div>
      <iframe
        title="inline-html-preview"
        /* iframe-sandbox-relax: 预览的是模型现写的 html/svg 代码块(srcDoc),不给 allow-scripts
           则内联预览整块空白,该功能即失效。档值 = MODEL_CONTENT_SANDBOX
           (packages/ui-react/src/components/webview-frame.tsx 的唯一实现),
           刻意**不含** allow-same-origin ⇒ 帧内 opaque origin,读不到本站 Cookie/存储。 */
        sandbox="allow-scripts"
        srcDoc={code}
        className="h-[160px] w-full bg-white"
      />
    </div>
  )
}

// P1 #28(2026-09-16):代码块运行结果内联输出面板。
// 2026-11-21 用户口径:过程类容器不画底色、不画描边 —— 本面板不再套 bg-muted-soft / stroke-default 外框,
// 命令行、合并输出、exitCode 徽章直接落在画布上,层级靠缩进与字号表达。
function CodeRunOutput({ result, onClose }: { result: RunResult; onClose: () => void }) {
  const t = useTranslations('chat')
  const isSuccess = result.status === 'success'
  const isRunning = result.status === 'running'
  const exitBadge =
    result.exitCode !== null ? (
      <span
        className={cn(
          'shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium tabular-nums',
          isSuccess
            ? 'bg-green-500/15 text-green-600 dark:text-green-400'
            : 'bg-red-500/15 text-red-600 dark:text-red-400',
        )}
        aria-label={`${t('codeRun.exit')} ${result.exitCode}`}
      >
        {isSuccess ? `exit 0` : `exit ${result.exitCode}`}
      </span>
    ) : null

  return (
    <div data-testid="code-run-output" className="mt-1.5 overflow-hidden pl-1">
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <span className="truncate text-size-badge font-medium text-muted-foreground">
          {t('codeRun.title')}
        </span>
        <TapTarget
          type="button"
          onClick={onClose}
          data-testid="code-run-close"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
          aria-label={t('codeRun.close')}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </TapTarget>
      </div>
      <div className="max-h-[240px] overflow-auto p-2">
        <code className="block break-all font-mono text-size-caption text-muted-foreground">
          {result.command}
        </code>
        <pre className="mt-1 whitespace-pre-wrap break-all font-mono text-size-label leading-relaxed text-zinc-800 dark:text-zinc-200">
          {isRunning ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              {t('codeRun.running')}
            </span>
          ) : (
            result.output || t('codeRun.failed')
          )}
        </pre>
        <div className="mt-1 flex items-center gap-2">{exitBadge}</div>
      </div>
    </div>
  )
}

const CodeBlockImpl = function CodeBlock({
  language,
  code,
  isStreaming,
  syntaxStyle,
  collapseLines = 5,
  lineNumberStyle,
  preserveExpanded = false,
  dark = false,
}: {
  language?: string
  code: string
  isStreaming?: boolean
  syntaxStyle: Record<string, React.CSSProperties>
  collapseLines?: number
  /** 四竞品对齐 V2 #17(2026-09-15):行号样式,undefined = 不显示行号(纯文本/降级路径不传) */
  lineNumberStyle?: React.CSSProperties
  /** 2026-10-29 流式观感档⑦:stable 晋升跨树 remount 时携带的"保持展开"事实(见 useState 注记) */
  preserveExpanded?: boolean
  /** D198:复制为图片的底色/前景色取深色或浅色主题(由 ThemedCodeBlock 注入,与语法高亮同生命周期) */
  dark?: boolean
}): React.ReactElement {
  const tA11y = useTranslations('a11y')
  const t = useTranslations('chat')
  const { copied, copy } = useCopy()
  // 流式场景下 mermaid 代码会频繁变化,用 debounce 减少 mermaid.render 调用
  const debouncedCode = useDebounce(code, 300)

  // D197:自动换行偏好(全站单选持久,zustand persist store ihui-code-block-prefs)
  const wrap = useCodeBlockPrefsStore((s) => s.wrap)
  const toggleWrap = useCodeBlockPrefsStore((s) => s.toggleWrap)

  // D198:「复制为图片」状态(成功后短暂显示 Check,与 applyState/copy 回退同型)
  const [imageCopied, setImageCopied] = React.useState(false)
  const imageTimerRef = React.useRef<number | null>(null)
  React.useEffect(() => {
    return () => {
      if (imageTimerRef.current !== null) window.clearTimeout(imageTimerRef.current)
    }
  }, [])

  const handleCopyImage = React.useCallback(() => {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return
    void codeTextToPngBlob(code, { dark })
      .then((blob) => navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]))
      .then(() => {
        setImageCopied(true)
        if (imageTimerRef.current !== null) window.clearTimeout(imageTimerRef.current)
        imageTimerRef.current = window.setTimeout(() => setImageCopied(false), 1500)
      })
      .catch(() => {})
  }, [code, dark])

  // P0-2「应用到文件」状态:idle / applying / done(成功后短暂显示 Check)
  const [applyState, setApplyState] = React.useState<'idle' | 'applying' | 'done'>('idle')
  const applyTimerRef = React.useRef<number | null>(null)
  React.useEffect(() => {
    return () => {
      if (applyTimerRef.current) window.clearTimeout(applyTimerRef.current)
    }
  }, [])

  /** 应用到工作区文件(P0-2):流式中禁用;完成后 1.5s 恢复图标 */
  const handleApplyToFile = React.useCallback(() => {
    if (isStreaming || applyState === 'applying') return
    setApplyState('applying')
    void applyCodeBlockToFile(code, language).then((r) => {
      if (r.ok) {
        setApplyState('done')
        applyTimerRef.current = window.setTimeout(() => setApplyState('idle'), 1500)
      } else {
        setApplyState('idle')
      }
    })
  }, [code, language, isStreaming, applyState])

  /** 插入到编辑器当前光标处(P0-2):派发全局事件由 code-editor-pane 消费 */
  const handleInsertAtCursor = React.useCallback(() => {
    if (isStreaming) return
    window.dispatchEvent(
      new CustomEvent('ihui:insert-at-cursor', { detail: { code, language: language ?? '' } }),
    )
  }, [code, language, isStreaming])

  // 2026-10-29 流式观感档⑦:折叠初值可被 preserveExpanded 携带 —— stable 晋升跨
  // ReactMarkdown 双树 remount 时(键不互通,React 树间无法迁移节点)新实例若一律
  // 折叠,用户看到"围栏块写完瞬间塌回 5 行"=「闭合跳一下」的根子;该 prop 由
  // MarkdownStream 的实例级登记簿给出该 prop:判序=**先记后判**(闭合与下一栏开栏挤同一拍
  // 时,该块首拍挂载前一刻刚入簿仍被认可);历史重载被闸死(见 sessionStreamedRef 注记),
  // 在写尾块不入簿。
  const [collapsed, setCollapsed] = React.useState(() => !preserveExpanded)
  // 2026-11-15:collapseLines > 0 才允许折叠;<=0(如 repo-wiki 传 0)保持始终展开。
  const canCollapse = collapseLines > 0
  // 2026-10-29 流式观感档⑩(e2e 像素守门现形):闭合沿变那一拍,prop preserveExpanded
  // 已为 true 但 collapsed 还是挂载旧值 true —— 档③ 的 setCollapsed(false) 在 effect 里
  // (paint 之后),中间存在**一帧折叠闪位**(实浏览器逐帧量到 302px→99px→302px;jsdom 恒不可见)。
  // 修:展开判定在"用户未亲手点过折叠钮"期间由 collapsed 态 ∪ carry 事实共同决定 ——
  // carry 在场即视为展开(挂载/沿变两型统一),用户一旦亲手操作,其意志最高、立即接管。
  const userToggledCollapseRef = React.useRef(false)
  const preRef = React.useRef<HTMLPreElement>(null)

  // 当代码块展开/折叠时，自动滚动到代码块位置
  React.useEffect(() => {
    if (!collapsed && preRef.current) {
      requestAnimationFrame(() => {
        preRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      })
    }
  }, [collapsed])

  /* 2026-10-28 流式观感档③:流式中代码块**尾部跟随全展**(Qoder 式"看着写完"),
     此前流式只冻前 5 行 = 中段在写、屏幕上纹丝不动,观感断档最大的一处。
     刚结束(本会话内 流式→完成)的块保持展开不闪折;历史重载(挂载即非流式)默认折叠
     为 header 卡片、点击 header 展开 —— 用 wasStreaming ref 只接 in-session 沿变。 */
  const wasStreamingRef = React.useRef(Boolean(isStreaming))
  React.useEffect(() => {
    if (isStreaming) wasStreamingRef.current = true
    else if (wasStreamingRef.current) {
      wasStreamingRef.current = false
      // 用户流式中途亲手折叠过 ⇒ 保持其意志,不强行展开
      if (!userToggledCollapseRef.current) setCollapsed(false)
    }
  }, [isStreaming])

  // 2026-10-28 流式观感档②:流式高亮输入走 300ms 防抖值(mermaid/html 预览同源做法)——
  // batcher 每帧 append,若每帧都让 SyntaxHighlighter 全量重新 tokenize,长代码块必掉帧;
  // 防抖把高亮重排频率钳到 3.3Hz,字符流本身仍逐帧平滑。完成态(含中止/flush)恒取
  // 最新 code,防抖快照不可能盖住终值(非流式分支直接用原值)。
  const hlSource = isStreaming ? debouncedCode : code
  // 档⑩:未亲手点过钮时,carry 事实(preserveExpanded)与 collapsed 取并集判展开 ——
  // 闭合沿变那一拍不再闪一帧折叠;用户一旦操作,其意志立即接管。
  // 2026-11-15:默认折叠 = 只露 header,点击 header 才展开正文(canCollapse=false 恒展开)。
  const effectiveCollapsed = !canCollapse
    ? false
    : userToggledCollapseRef.current
      ? collapsed
      : isStreaming
        ? false
        : collapsed && !preserveExpanded

  const lang = (language ?? '').trim().toLowerCase()
  const isPlain = PLAIN_TEXT_LANGS.has(lang)

  // P1 #28(2026-09-16):代码块一键运行(遵循统一工程规范)。
  // 复用的执行 API 仅需 workspacePath(从既有 store 取值),无需 messageId,不改动 props 链。
  // 置于 mermaid 提前 return 之前,遵守 rules-of-hooks(所有 hook 在任意 return 前调用)。
  const { result: runResult, run: runCodeBlock, clear: clearRunResult } = useCodeBlockRun()
  const showRunButton = !isStreaming && isRunnableLanguage(lang)
  const isRunning = runResult?.status === 'running'

  const handleRun = React.useCallback(() => {
    if (runResult?.status === 'running') return
    void runCodeBlock({ language: lang, code })
  }, [runResult, runCodeBlock, lang, code])

  // mermaid 块交给 MermaidDiagram 客户端渲染。
  // 判据取已小写的 `lang` 而非原始 `language`:此前这里是 `language === 'mermaid'`,
  // 于是 ```Mermaid(首字母大写,模型很常这么写)匹配不到、整块掉进 Prism 高亮分支,
  // 既不走图表也不受 MermaidDiagram 内的渲染预算管 —— 唯一出口上开了一个 bypass。
  // 预算只在 MermaidDiagram 一处判(它是 web 端唯一的 mermaid 渲染点),这里负责
  // 保证"该进那道闸的都进得去"。
  if (lang === 'mermaid') {
    return <MermaidDiagram code={debouncedCode} />
  }

  // P0-4(2026-09-13):html/svg 代码块 inline 迷你预览条(渲染在代码块上方,
  // 仿 mermaid 特例;点击「在画布打开」进入全屏画布闭环)
  const inlinePreview =
    (lang === 'html' || lang === 'svg') && INLINE_PREVIEW_RE.test(debouncedCode) ? (
      <InlineHtmlPreview code={debouncedCode} />
    ) : null

  // 代码块操作按钮组(置于 header 右侧)
  // 2026-07-31 对齐 主流 AI IDE:默认无背景,hover 时显示底色。
  // 2026-09-12 P0-2:追加「应用到文件」「插入光标」(对齐 CodeX/Trae/Qoder 代码块动作)。
  // 2026-11-16:头行统一为 24px 后,动作按钮改走 STREAM_HEADER_ACTION_CLASS(24px 档),
  // 不再用 32px IconButton —— 否则头行被撑高,与思考/过程叙述头行的大小不一致。
  const actionIconClass = 'h-4 w-4'
  const copyButton = (
    <div className="ml-auto flex shrink-0 items-center gap-0.5">
      {/* 一键运行:仅非流式且语言在可运行集合内显示(对齐统一规范) */}
      {showRunButton && (
        <Tooltip content={isRunning ? t('codeRun.running') : t('codeRun.run')}>
          {/* disabled 按钮收不到 Radix Trigger 的 pointer 事件 → hover 提示会静默消失;
              由外层 span 承接 trigger(守门 18 Tooltip+disabled 规则) */}
          <span className="inline-flex h-full items-center">
            <button
              type="button"
              onClick={handleRun}
              disabled={isRunning}
              data-testid="run-code-button"
              className={STREAM_HEADER_ACTION_CLASS}
              aria-label={isRunning ? t('codeRun.running') : t('codeRun.run')}
            >
              {isRunning ? (
                <Loader2 className={cn(actionIconClass, 'animate-spin')} aria-hidden="true" />
              ) : (
                <Play className={actionIconClass} aria-hidden="true" />
              )}
            </button>
          </span>
        </Tooltip>
      )}
      {/* 应用到工作区文件:仅非流式且有语言标记的代码块显示 */}
      {!isStreaming && (
        <Tooltip content={t('codeBlock.applyToFile')}>
          <span className="inline-flex h-full items-center">
            <button
              type="button"
              onClick={handleApplyToFile}
              disabled={applyState === 'applying'}
              data-testid="apply-to-file-button"
              className={STREAM_HEADER_ACTION_CLASS}
              aria-label={t('codeBlock.applyToFile')}
            >
              {applyState === 'done' ? (
                <Check className={cn(actionIconClass, 'text-green-600')} aria-hidden="true" />
              ) : applyState === 'applying' ? (
                <Loader2 className={cn(actionIconClass, 'animate-spin')} aria-hidden="true" />
              ) : (
                <FilePlus2 className={actionIconClass} aria-hidden="true" />
              )}
            </button>
          </span>
        </Tooltip>
      )}
      {/* 插入到编辑器光标处:仅非流式显示 */}
      {!isStreaming && (
        <Tooltip content={t('codeBlock.insertAtCursor')}>
          <button
            type="button"
            onClick={handleInsertAtCursor}
            data-testid="insert-at-cursor-button"
            className={STREAM_HEADER_ACTION_CLASS}
            aria-label={t('codeBlock.insertAtCursor')}
          >
            <TextCursorInput className={actionIconClass} aria-hidden="true" />
          </button>
        </Tooltip>
      )}
      {/* D197:自动换行开关(偏好持久化;aria-pressed 表达当前态,文案随态切换 开启/关闭) */}
      <Tooltip content={wrap ? t('codeBlock.wrapOff') : t('codeBlock.wrapOn')}>
        <button
          type="button"
          onClick={toggleWrap}
          data-testid="wrap-toggle-button"
          className={STREAM_HEADER_ACTION_CLASS}
          aria-label={wrap ? t('codeBlock.wrapOff') : t('codeBlock.wrapOn')}
          aria-pressed={wrap}
        >
          <TextWrap className={cn(actionIconClass, wrap && 'text-primary')} aria-hidden="true" />
        </button>
      </Tooltip>
      {/* D198:复制为图片(代码块文本 canvas 绘制为 PNG 写入剪贴板) */}
      <Tooltip content={t('codeBlock.copyImage')}>
        <button
          type="button"
          onClick={handleCopyImage}
          data-testid="copy-image-button"
          className={STREAM_HEADER_ACTION_CLASS}
          aria-label={t('codeBlock.copyImage')}
        >
          {imageCopied ? (
            <Check className={cn(actionIconClass, 'text-green-600')} aria-hidden="true" />
          ) : (
            <ImageDown className={actionIconClass} aria-hidden="true" />
          )}
        </button>
      </Tooltip>
      <button
        type="button"
        onClick={() => copy(code)}
        data-testid="copy-button"
        className={STREAM_HEADER_ACTION_CLASS}
        aria-label={copied ? tA11y('codeCopied') : tA11y('copyCode')}
      >
        {copied ? (
          <Check className={actionIconClass} aria-hidden="true" />
        ) : (
          <Copy className={actionIconClass} aria-hidden="true" />
        )}
      </button>
    </div>
  )

  // 流式中的代码块不再整块压暗(2026-10-28 档④:此前 opacity-60 "草稿灰"+完成瞬间翻亮,
  // 观感断档;在写信号已交给硬闪光标与流式指示条,代码本体保持正常色=所见即终稿)。
  // 2026-08-02:对话文字整体放大,代码块 14px → 15px(text-size-strong)
  // 2026-08-17 P3:dark 模式代码块曾用 zinc-950;2026-11-15 起统一走 --color-muted-soft 实色档
  // 2026-11-16:头行独立于正文面板(与思考/过程叙述同一种头行),底色只画在正文面板上
  // D197:开启自动换行时横滚让位于 pre-wrap(白空格继承到内层 code),否则维持横滚原状
  // 2026-11-15:代码底色统一取 --color-muted-soft(与气泡/header 同一实色档,不再用 zinc 色阶)
  const preClassName = cn(
    'relative my-0 p-3 text-size-strong',
    wrap ? 'whitespace-pre-wrap break-words' : 'overflow-x-auto',
    'bg-transparent text-foreground',
  )
  // G-842:外层 frame(仿本文件 CodeRunOutput 的「外框 + header 条 + 主体」形态)
  // 2026-11-21 用户口径:头行不再画容器 —— 外框去掉底色,正文本体才画 --color-muted-soft 实色面,
  // 于是 header 与消息画布同底(无灰底、无描边),代码面仍是单一实色档。
  const codeFrameClass = 'overflow-hidden rounded-lg'
  const codeBodyClass = 'bg-muted-soft'
  // G-842:代码块 header —— 折叠开关(文件图标 + 示例文件名)+ 右侧操作按钮组
  // 2026-11-15:header 即折叠开关,默认只露 header,点击展开正文。
  // 2026-11-16:头行统一走 STREAM_HEADER_ROW_CLASS(24px 高 / 13px·400 字 / 无底色无描边),
  // 与思考行、过程叙述组头完全同档;底色只画在正文本体上 ⇒ 头行与消息画布同底。
  // 2026-11-21:带 data-stream-row —— 行级字形补偿按"行"生效,与内层按钮/div 无关。
  // 展开指示不画箭头,整行仍是折叠开关。
  const codeHeader = (
    <div data-testid="code-block-header" data-stream-row="true" className={STREAM_HEADER_ROW_CLASS}>
      {canCollapse ? (
        <button
          type="button"
          onClick={() => {
            userToggledCollapseRef.current = true
            setCollapsed(!effectiveCollapsed)
          }}
          aria-expanded={!effectiveCollapsed}
          aria-label={effectiveCollapsed ? '展开代码' : '收起代码'}
          data-testid="code-block-toggle"
          // 2026-11-16:悬停反馈由头行常量统一提供(与思考/过程叙述头行同档),开关本身不再单独变色
          className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
        >
          <CodeBlockIcon className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
          <span className="min-w-0 truncate font-mono">{resolveCodeFileName(language)}</span>
        </button>
      ) : (
        <div className="flex h-full min-w-0 flex-1 items-center gap-1.5">
          <CodeBlockIcon className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
          <span className="min-w-0 truncate font-mono">{resolveCodeFileName(language)}</span>
        </div>
      )}
      {copyButton}
    </div>
  )

  // 纯文本或无语言:不调 SyntaxHighlighter,避免开销
  if (isPlain) {
    return (
      <>
        {inlinePreview}
        {/* 2026-11-16:代码块与上下正文的间距按用户指定定 6px(my-1.5);
            根容器已移除 !space-y-0,margin 能真实生效。 */}
        <div className="my-1.5">
          <div className={codeFrameClass}>
            {codeHeader}
            {/* G-827:横滚代码块的方向阴影线索。wrap 档无横向溢出,不套壳(避免无意义 DOM)。 */}
            <div className={codeBodyClass} hidden={effectiveCollapsed}>
              <CodeOverflowShell wrap={!!wrap}>
                <pre
                  ref={preRef}
                  className={preClassName}
                  style={{
                    fontSize:
                      'var(--message-code-font-size, var(--chat-code-font-size, var(--text-strong)))',
                  }}
                >
                  <code className="font-mono">{hlSource}</code>
                </pre>
              </CodeOverflowShell>
            </div>
          </div>
        </div>
        {runResult && <CodeRunOutput result={runResult} onClose={clearRunResult} />}
      </>
    )
  }

  // 语法高亮失败时的降级渲染(头行在错误边界之外,降级只替换正文面板)
  const fallback = (
    <div className={codeBodyClass} hidden={effectiveCollapsed}>
      <CodeOverflowShell wrap={!!wrap}>
        <pre
          ref={preRef}
          className={preClassName}
          style={{
            fontSize:
              'var(--message-code-font-size, var(--chat-code-font-size, var(--text-strong)))',
          }}
        >
          <code className={cn('font-mono', language && `language-${language}`)}>{hlSource}</code>
        </pre>
      </CodeOverflowShell>
    </div>
  )

  return (
    <>
      {inlinePreview}
      {/* 2026-11-16:与纯文本分支同一间距档(用户指定 6px);头行与正文同一 code 面 */}
      <div className="my-1.5">
        <div className={codeFrameClass}>
          {codeHeader}
          <CodeBlockErrorBoundary fallback={fallback}>
            <div className={codeBodyClass} hidden={effectiveCollapsed}>
              <CodeOverflowShell wrap={!!wrap}>
                <pre ref={preRef} className={preClassName}>
                  <SyntaxHighlighter
                    language={lang}
                    style={syntaxStyle}
                    showLineNumbers={!!lineNumberStyle}
                    lineNumberStyle={lineNumberStyle}
                    // D197:换行偏好传导进高亮器(code 标签 whiteSpace: pre-wrap;与行号并存时行转 flex)
                    wrapLongLines={wrap}
                    customStyle={{
                      margin: 0,
                      padding: 0,
                      background: 'transparent',
                      fontSize:
                        'var(--message-code-font-size, var(--chat-code-font-size, var(--text-strong)))',
                    }}
                  >
                    {hlSource}
                  </SyntaxHighlighter>
                </pre>
              </CodeOverflowShell>
            </div>
          </CodeBlockErrorBoundary>
        </div>
      </div>
      {runResult && <CodeRunOutput result={runResult} onClose={clearRunResult} />}
    </>
  )
}

// React.memo 包裹:code/language/syntaxStyle 不变时跳过重渲染
const CodeBlock = React.memo(CodeBlockImpl)

/**
 * G-827 代码块横滚壳:非 wrap 档(横滚)时套 OverflowShadow 出方向阴影;
 * wrap 档无横向溢出 ⇒ 直接透传 children(不多一层 DOM,也不产生可命中的阴影节点)。
 * 初始(未测量)时 OverflowShadow 两态皆 false ⇒ 只渲染容器、不渲染阴影,不闪跳。
 */
function CodeOverflowShell({ wrap, children }: { wrap: boolean; children: React.ReactNode }) {
  if (wrap) return <>{children}</>
  return <OverflowShadow>{children}</OverflowShadow>
}

/**
 * 主题感知包装层:在 useTheme hook 中读取 resolvedTheme,转成 syntaxStyle 注入 CodeBlock。
 * 不放在 CodeBlock 内部:React.memo 会因 props 未变而跳过重渲染,
 * 把 syntaxStyle 提升为 prop 后,memo 能在引用变化时正常触发更新。
 */
function ThemedCodeBlock(props: {
  language?: string
  code: string
  isStreaming?: boolean
  collapseLines?: number
  /** 2026-10-29 流式观感档⑦:stable 晋升跨树 remount 时携"已展开"事实,透传 CodeBlockImpl */
  preserveExpanded?: boolean
}) {
  const { resolvedTheme } = useTheme()
  const syntaxStyle = resolvedTheme === 'dark' ? ONE_DARK : ONE_LIGHT
  // 四竞品对齐 V2 #17(2026-09-15 立):语法高亮路径显示行号(遵循统一工程规范)。
  // 行号色随主题:dark=zinc-400 / light=zinc-500,半透明 + 禁止选中(复制不夹带行号)。
  // 纯文本/高亮降级路径不传 → 无行号(优雅降级,与高亮能力同生命周期)。
  const lineNumberStyle: React.CSSProperties =
    resolvedTheme === 'dark'
      ? { color: '#a1a1aa', opacity: 0.7, userSelect: 'none' }
      : { color: '#71717a', opacity: 0.7, userSelect: 'none' }
  // D198:主题同时供给「复制为图片」的底色/前景色选择
  return (
    <CodeBlock
      {...props}
      syntaxStyle={syntaxStyle}
      lineNumberStyle={lineNumberStyle}
      dark={resolvedTheme === 'dark'}
    />
  )
}

// 图片放大容器:点击图片在 WorkPanel 打开(同源);外链在新标签页打开
// G-738(2026-09-28 立,吸收上游 ui/ai-elements/markdown-image.tsx 的三态纪律):
// 此前内联 <img> 裸挂载——加载失败只剩空白区域且零状态;而流式中同位置图片改写
// (src 变化)时 React 会复用旧 img 节点,旧资源的异步事件可能命中新 src 的处理器。
// 两条写法纪律:① **状态↔src 配对**——状态只在属于它的 source 与当前 src 等值时可信,
// src 换了旧状态一律作废;该判据语义与本仓 `use-preview-staleness.ts` 的 `case 'reset'`
// ("url 变了:上一文件的记录必须作废")同源。那台状态机服务的是 fetch 文本内容身份
// (content/version/pending 维度),内联图的事件源是 DOM img 的 onLoad/onError,不能直接
// 复用其 reducer,但"资源变更 ⇒ 旧记录不得续用"只此一条判据,不造第二种语义。
// ② **key 按资源重建**——<img key={srcStr}>,换 src 即换节点,load/error 只更新
// 触发该事件的那张图的状态。
type MarkdownImageStatus = 'loading' | 'loaded' | 'error'

function MarkdownImage({ src, alt }: { src?: string; alt?: string }) {
  const tA11y = useTranslations('a11y')
  // 复用既有键(ai.toolCall.imageLoadFailed = "图片加载失败",五语言已在位),
  // 不新增语言包键;加载中文案同理复用 a11y.loading。
  const tImage = useTranslations('ai.toolCall')
  const srcStr = typeof src === 'string' ? src : undefined
  const [imageState, setImageState] = React.useState<{
    source: string
    status: MarkdownImageStatus
  }>(() => ({ source: srcStr ?? '', status: 'loading' }))
  if (!srcStr) return null

  // 纪律①:状态↔src 配对。state.source !== 当前 src ⇒ 旧状态不可信,视为 loading。
  const effectiveStatus = imageState.source === srcStr ? imageState.status : 'loading'

  const isDataUri = srcStr.startsWith('data:')
  const isImage = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif)(\?|$)/i.test(srcStr) || isDataUri
  if (!isImage) return null

  const handleOpen = () => {
    // D129:点开图片的行为抽到唯一出口 `openImageSource`(外链 window.open / 其余进工作面板)——
    // 用户自己上传的图现在要走同一套行为,在组件里再抄一份判断就会漂开
    // (漂开的表现是"助手发的图能点开、用户传的图点不开",最难归因的那一型)。
    openImageSource(srcStr, 'markdown-image')
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      className="my-0 block max-w-full overflow-hidden rounded-md bg-streamed-container-bg transition-colors hover:bg-streamed-container-bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
      aria-label={alt ? `图片: ${alt}` : '点击放大图片'}
    >
      {effectiveStatus === 'error' ? (
        // G-738:失败态独立容器 role="img" + aria-label(上游 markdown-image.tsx 同构),
        // 与加载中的 role="status" **分开**——两种 aria 语义不共用一个承载元素。
        <span
          role="img"
          aria-label={tImage('imageLoadFailed')}
          data-markdown-image-state="error"
          className="flex min-h-24 w-full items-center justify-center px-3 py-2 text-muted-foreground"
        >
          <ImageOff className="h-6 w-6" aria-hidden />
        </span>
      ) : (
        <>
          {effectiveStatus === 'loading' && (
            <span
              role="status"
              data-markdown-image-state="loading"
              className="flex min-h-24 w-full items-center justify-center gap-1.5 px-3 py-2 text-label text-muted-foreground"
            >
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {tA11y('loading')}
            </span>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element -- AI 返回的图片 URL 可能是任意来源,不走 next/image 优化 */}
          <img
            // G-738 纪律②:按资源重建节点(上游 key={displaySrc} 同判据)——React 复用
            // 同一 img 时,旧资源的异步事件可能命中新 src 的处理器;换 key 即换节点。
            key={srcStr}
            src={toMediaImageUrl(srcStr)}
            alt={alt ?? ''}
            className={cn(
              'max-h-[400px] max-w-full object-contain',
              effectiveStatus === 'loading' && 'invisible',
            )}
            loading="lazy"
            onLoad={() => setImageState({ source: srcStr, status: 'loaded' })}
            onError={() => setImageState({ source: srcStr, status: 'error' })}
          />
        </>
      )}
    </button>
  )
}

// 视频内嵌播放:判型走 lib/file-preview-kind.ts
function MarkdownVideo({ src }: { src?: string }) {
  const srcStr = typeof src === 'string' ? src : undefined
  if (!srcStr) return null
  const isVideo = previewKindOf(previewExtOf(srcStr)) === 'video'
  if (!isVideo) return null
  return (
    <video
      src={toMediaStreamUrl(srcStr)}
      controls
      className="my-0 max-w-full rounded-md"
      preload="metadata"
    >
      <track kind="captions" />
    </video>
  )
}

// Office 文件链接卡片:Word/Excel/PPT/PDF/表格/纯文本文档。
// 判型仍走 lib/file-preview-kind.ts;md/txt 只是"按文档卡片展示"的呈现策略,不是第二张能力表。
function isOfficeLink(href: string): boolean {
  const ext = previewExtOf(href)
  const kind = previewKindOf(ext)
  return (
    kind === 'pdf' ||
    kind === 'office' ||
    kind === 'delimited' ||
    ext === 'md' ||
    ext === 'markdown' ||
    ext === 'txt'
  )
}

/** 目标末段含扩展名才算"像文件"的链接(站内路由 / 锚点 / 目录链接不接管)。 */
const FILE_LIKE_TARGET = /[^/?#]+\.[^/?#]+$/

/**
 * 2026-11-14(遵循统一工程规范):
 * 相对路径 / Windows 绝对路径 / file:// 由 workspace 语境解析成磁盘路径;
 * http(s)/mailto/# 不接管;解析失败(逃逸、非法、无法归一)保持原文不可点。
 */
function resolveWorkspaceFileTarget(
  href: string,
  workspacePath: string,
): ReturnType<typeof parseMarkdownFileLink> {
  if (!FILE_LIKE_TARGET.test(href)) return null
  if (/^(https?:|mailto:|#)/i.test(href)) return null
  // IHUI 的 `/files/...`、`/uploads/...` 是应用已提供的 HTTP 路由(产物下载/预览),
  // 不是本地工作区文件:必须保持原有 anchor 语义(含产物卡反向聚焦/WorkPanel)。
  if (href.startsWith('/')) return null
  try {
    return parseMarkdownFileLink(href, { workspacePath: workspacePath || undefined })
  } catch {
    return null
  }
}

function MarkdownLink({
  href,
  children,
  isStreaming,
}: {
  href?: string
  children?: React.ReactNode
  /** P3 #32:流式中 PDF/CSV 仍渲染下载卡,完成后升级为富预览(避免 iframe 抖动) */
  isStreaming?: boolean
}) {
  const hrefStr = typeof href === 'string' ? href : undefined
  const workspacePath = useIDEWorkspace((s) => s.workspacePath)
  if (!hrefStr) {
    // 无 href 的链接:渲染为 span(避免 a11y 警告)
    return <span>{children}</span>
  }

  // 工作区文件引用:相对/绝对磁盘路径落到 IDE;有对应产物卡时仍优先反向聚焦产物卡。
  const fileTarget = resolveWorkspaceFileTarget(hrefStr, workspacePath)
  if (fileTarget) {
    return (
      <button
        type="button"
        title={fileTarget.path}
        data-testid="markdown-workspace-file-link"
        className="mx-0.5 inline-flex items-baseline gap-0.5 text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        onClick={(e) => {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
          if (tryFocusArtifactFromLink(hrefStr)) return
          openWorkspaceFileInIde(fileTarget.path, fileTarget.line, fileTarget.column)
        }}
      >
        {children}
      </button>
    )
  }

  const isSafeUrl = /^(https?:|mailto:|\/|#)/.test(hrefStr)
  if (!isSafeUrl) {
    return <span>{children}</span>
  }

  // Office/数据/图片/音视频文件:统一按 lib/file-preview-kind 判型后交富预览或下载卡片,
  // 不再只认 pdf/csv/tsv/docx/xlsx/pptx 六档(那会让 png/mp4/mp3 在 AI 面板里一路落到普通链接)。
  const fileExt = (
    hrefStr
      .split('/')
      .pop()
      ?.split('?')[0]
      ?.match(/\.([^.]+)$/)?.[1] ?? ''
  ).toLowerCase()
  const fileKind = previewKindOf(fileExt)
  const previewable =
    fileKind === 'pdf' ||
    fileKind === 'delimited' ||
    fileKind === 'image' ||
    fileKind === 'video' ||
    fileKind === 'audio' ||
    fileKind === 'three' ||
    (fileKind === 'office' && isOfficeLink(hrefStr))
  if (!isStreaming && previewable && fileExt !== '') {
    return <UniversalFilePreview src={hrefStr} ext={fileExt} />
  }

  // Office/数据文件:渲染为下载卡片
  if (isOfficeLink(hrefStr)) {
    const fileName = hrefStr.split('/').pop()?.split('?')[0] ?? 'file'
    const ext = (fileName.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase()

    return (
      <a
        href={hrefStr}
        target="_blank"
        rel="noopener noreferrer"
        download={fileName}
        className="my-0 flex items-center gap-2 rounded-md border border-stroke-default bg-streamed-container-bg px-3 py-2 text-body transition-colors hover:bg-streamed-container-bg-hover"
        onClick={(e) => {
          // D76 残余②:正文产物链接反向聚焦。仅当消息流里有同锚点产物卡时接管
          // (preventDefault + ihui:focus-artifact);无卡保持原下载行为不改语义。
          // 修饰键/中键点击交还浏览器(与新标签页/另存为惯例一致)。
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
          if (tryFocusArtifactFromLink(hrefStr)) e.preventDefault()
        }}
      >
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate">{fileName}</span>
        <span className="ml-auto shrink-0 rounded bg-muted px-1.5 py-0.5 text-size-badge uppercase text-muted-foreground">
          {ext}
        </span>
        <Download className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </a>
    )
  }

  // 视频链接(非内嵌):渲染为带 Play 图标的链接
  if (fileKind === 'video') {
    return (
      <a
        href={hrefStr}
        target="_blank"
        rel="noopener noreferrer"
        className="my-0 inline-flex items-center gap-1.5 rounded-md border border-stroke-default bg-streamed-container-bg px-2.5 py-1 text-body transition-colors hover:bg-streamed-container-bg-hover"
      >
        <Play className="h-3.5 w-3.5" aria-hidden />
        <span>{children}</span>
      </a>
    )
  }

  // 普通链接:左键无修饰键在 WorkPanel 打开
  return (
    <a
      href={hrefStr}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-2 hover:text-primary/80"
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        // D76 残余②:命中产物卡的链接优先反向聚焦卡片(与下载卡分支同一判据),
        // 无卡再走 WorkPanel 打开原行为。
        if (tryFocusArtifactFromLink(hrefStr)) return
        useWorkPanelStore.getState().openPanel({ url: hrefStr, source: 'markdown-link' })
      }}
    >
      {children}
    </a>
  )
}

/**
 * 观感档⑦:本实例"已渲染过的完整代码文本"登记簿(跨 stable 晋升 remount 移交展开态)。
 * 先记后判的出口:重复文本 delete 再 add,挪到 FIFO 队尾(长代码块逐拍入簿时,
 * 旧前缀先被挤掉、终稿常驻);超上限只淘汰最久未更新的一条头。行首围栏缩进容错
 * ≤3 空格,与 markdown-stable-split 同一形态。
 */
const STREAMED_CODE_TEXTS_MAX = 256
function noteStreamedCodeText(set: Set<string>, text: string): void {
  if (!text) return
  set.delete(text)
  set.add(text)
  if (set.size > STREAMED_CODE_TEXTS_MAX) {
    const oldest = set.values().next().value
    if (oldest !== undefined) set.delete(oldest)
  }
}

/**
 * 观感档⑦/⑧:切出最后一个"开了还没闭"围栏的**块体文本**;全闭 ⇒ null。
 * 行首 ```/~~~ 计一次翻转(与切分判据同行首形态);尾沿剥一个 '\n' 的口径与
 * code() 渲染侧的 `String(children).replace(/\n$/,'')` 逐字节对齐,两侧可比。
 * 判"在写尾块"用**内容等值而非行号**:react-markdown 的 node.position 行号是
 * 相对各自 parse 输入(stable 切片 / active 切片)的起点,跨树比较必错位
 * (⑦ 初版用全局行号对 active 恰好可用、对 stable 恒假 —— ⑧ 逐块化后 stable 侧
 * 也要判,行号法不再安全,2026-10-29 自查换为内容判据)。
 * 与 healIncompleteMarkdown 的围栏奇偶分工:补全管虚拟闭合,本函数给块体;
 * 粗判真而本函数 null(行内 ``` 噪声造成)的罕见分歧 ⇒ 调用侧回退旧粗判,失效方向无害。
 */
function lastOpenFenceBody(content: string): string | null {
  const lines = content.split('\n')
  let open = false
  let openedAt = -1
  for (let i = 0; i < lines.length; i++) {
    if (/^\s{0,3}(```|~~~)/.test(lines[i] ?? '')) {
      if (open) {
        open = false
      } else {
        open = true
        openedAt = i
      }
    }
  }
  if (!open || openedAt < 0) return null
  // 尾沿换行归一(档⑦/⑧边界修正,e2e 像素守门现形):content 尾恰好停在换行符时,
  // 渲染侧 codeText(虚拟闭栏前多一个 \n,只 strip 一个)与切片侧 body 会差一个尾 \n ——
  // 等值误判"已写完"→ 完成态/在写态逐拍交替 + 防抖快照回卷(实测行数 9→2 闪回)。
  // 比对值双侧去尾 \n 归一;显示值(codeText 本体)一字不动。
  return lines
    .slice(openedAt + 1)
    .join('\n')
    .replace(/\n+$/, '')
}

/** P3 #35:稳定段渲染组件——content 字符串不变时 memo 命中,整段跳过 react-markdown parse。 */
const StableBlock = React.memo(function StableBlock({
  content,
  components,
  rehypePlugins,
}: {
  content: string
  components: Components
  rehypePlugins: Options['rehypePlugins']
}) {
  return (
    <ReactMarkdown
      remarkPlugins={STREAM_REMARK_PLUGINS}
      rehypePlugins={rehypePlugins}
      components={components}
    >
      {content}
    </ReactMarkdown>
  )
})

/**
 * 活跃段渲染组件(2026-10-29 抽出:此前是两处内联 `<ReactMarkdown>` 字面量)。
 *
 * 抽出的**唯一理由**是块级虚拟化需要给 active 尾巴包一层测高容器,而内联字面量
 * 一旦复制就会变成四处(`markdown-autolink-cjk.test.ts` 的接线锁量的是**三处**,
 * 复制第四处既破坏该锁的语义、也让"插件装了几处"从此数不清)。
 * 抽成一个组件后仍是三处 `remarkPlugins` 字面量:StableBlock / ActiveBlock / 无 stable 分支。
 *
 * memo 的理由与 StableBlock 同:窗口滑动时 mounted 区的 active 尾巴若内容未变,
 * 不该跟着父组件重渲染而重跑一遍 parse。
 */
const ActiveBlock = React.memo(function ActiveBlock({
  content,
  components,
  rehypePlugins,
}: {
  content: string
  components: Components
  rehypePlugins: Options['rehypePlugins']
}) {
  return (
    <ReactMarkdown
      remarkPlugins={STREAM_REMARK_PLUGINS}
      rehypePlugins={rehypePlugins}
      components={components}
    >
      {content}
    </ReactMarkdown>
  )
})

/**
 * 仿生阅读(2026-11-15 v2):只改写字符串子节点,React 元素与代码块原样透传。
 * 无可加粗 token 时返回原 children(保持节点身份,避免无意义的子树重建)。
 */
function bionicizeChildren(children: React.ReactNode, enabled: boolean): React.ReactNode {
  if (!enabled) return children
  const nodes = React.Children.toArray(children)
  let changed = false
  const next = nodes.map((child, index) => {
    if (typeof child !== 'string') return child
    const segments = bionicizeText(child)
    if (!segments) return child
    changed = true
    return (
      <React.Fragment key={`bionic-${index}`}>
        {segments.map((segment, segmentIndex) =>
          segment.bold ? (
            <b key={segmentIndex} data-bionic="">
              {segment.text}
            </b>
          ) : (
            <React.Fragment key={segmentIndex}>{segment.text}</React.Fragment>
          ),
        )}
      </React.Fragment>
    )
  })
  return changed ? next : children
}

function MarkdownStreamImpl({
  content,
  isStreaming,
  collapseLines = 5,
  fileMention,
}: MarkdownStreamProps) {
  // G-737 同型纪律:解析上下文不进 components 身份 —— toolCalls 流式增长会让
  // fileMention 引用逐拍变化,若进 deps,稳定前缀的 memo 每拍失效、整段重 parse。
  // 用 ref 在渲染 pass 前同步,身份仍只由 collapseLines 决定。
  const fileMentionRef = React.useRef<FileMention | undefined>(fileMention)
  fileMentionRef.current = fileMention
  // 2026-12-17 对标 Chrome:KaTeX 静态包约 258KB,只在内容含公式时才动态加载
  const markdownHasMath = React.useMemo(() => hasMarkdownMath(content), [content])
  const rehypePlugins = useMarkdownRehypePlugins(markdownHasMath)
  // 流式内容随平滑 batcher 逐帧增长;渲染层只做"同帧合并 + 轻节流",
  // 不再对长内容降级到 400ms(那会在长回答上重新引入整坨蹦),
  // 也不再走 useDeferredValue(其注释自承会让流式光标滞后、与正文节拍打架)。
  // 解析开销由 P3 #35 稳定/活跃切分(前缀 memo 跳过 parse)+ 代码块高亮 300ms 防抖兜底,
  // 故这里可放心贴近逐帧渲染,长回答也逐字淌、光标与正文同一拍。
  const THROTTLE_MS = 16
  const [throttledContent, setThrottledContent] = React.useState(content)
  const lastFlushRef = React.useRef<number>(0)
  const trailingTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  // D2(2026-11-12 修):**latest 快照 ref**。旧实现的 trailing timer 捕获的是"排定那一刻"的
  // content —— 最后两帧落进同一节流窗口且其后无帧时(流收尾常如此),到期写入的是倒数第二拍,
  // 收尾文字在渲染层永久缺席(store 完整、切会话重挂载才"回来")。timer 现在读 ref,末帧必刷。
  const pendingContentRef = React.useRef(content)
  pendingContentRef.current = content
  // 上一帧收到的 content —— 只服务于"这次变化是流式追加还是整体替换"这一条判定
  const lastContentRef = React.useRef(content)
  // D2 续(同轮补齐两处"等不到下一帧"的路径):
  // ① **整体替换**不是流式追加 —— 切会话/回放/清空时 content 既非延长也不再有后续帧,
  //    节流只会让它白等一个窗口(用户看到的是新会话首帧缺失)。判据用"前缀延长"而不是
  //    "变短":编辑重发、清空、换会话都落在"不是前缀"这一侧,而流式追加恒是前缀延长。
  // ② **流结束**(isStreaming true→false)—— 此后 content 不会再变,挂在 timer 里的末帧
  //    若恰好这一拍不触发渲染,就永远等不到"下一帧"来落盘。收尾必须自己冲刺。

  const clearTrailingTimer = React.useCallback(() => {
    if (trailingTimerRef.current !== null) {
      clearTimeout(trailingTimerRef.current)
      trailingTimerRef.current = null
    }
  }, [])

  React.useEffect(() => {
    const last = lastContentRef.current
    const isPrefixAppend = content.length >= last.length && content.startsWith(last)
    lastContentRef.current = content
    if (!isPrefixAppend) {
      // 非追加(切会话/替换/清空):立即上屏,不留节流尾巴,也不让旧 timer 到期覆写新内容
      clearTrailingTimer()
      lastFlushRef.current = Date.now()
      setThrottledContent(content)
      return
    }
    const now = Date.now()
    const elapsed = now - lastFlushRef.current
    if (elapsed >= THROTTLE_MS) {
      lastFlushRef.current = now
      setThrottledContent(content)
      clearTrailingTimer()
    } else if (trailingTimerRef.current === null) {
      trailingTimerRef.current = setTimeout(() => {
        lastFlushRef.current = Date.now()
        trailingTimerRef.current = null
        setThrottledContent(pendingContentRef.current)
      }, THROTTLE_MS - elapsed)
    }
  }, [content, clearTrailingTimer])

  // 流结束冲刺:读 ref 而不是 content —— 与 trailing timer 同一份最新值来源,不另立第二判据。
  React.useEffect(() => {
    if (isStreaming) return
    clearTrailingTimer()
    if (pendingContentRef.current !== throttledContent) {
      lastFlushRef.current = Date.now()
      setThrottledContent(pendingContentRef.current)
    }
    // throttledContent 有意不进依赖:它由本 effect 自己写,进依赖会变成"自我触发一次多余提交"。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStreaming, clearTrailingTimer])

  React.useEffect(() => {
    return () => {
      clearTrailingTimer()
    }
  }, [clearTrailingTimer])

  // 流式场景:未闭合代码块临时闭合让 react-markdown 能解析
  // 流式中的代码块用 isStreamingCodeRef 标记(档④:不再整块压暗,"在写"信号=尾随光标与
  // 流式指示条,代码本体保持正常色=所见即终稿)
  const isStreamingCodeRef = React.useRef(false)
  // 2026-10-29 观感档⑦:先记后判的判序是有意的 —— "本拍刚闭合、下一栏同拍开"时,该块
  // 首拍(入簿拍)即晋升拍,先判会拿不到携带、代码块空塌一次;先记后判让同一渲染拍内
  // 的迁居实例也认得出"这文本在本实例出现过"。假阳风险由下面两道闸挡住:
  // ① sessionStreamedRef —— 从未出现未闭合围栏的历史/单拍整段重载**绝不移交**(默认折叠设计逐字不变);
  // ② streamingFenceBodyRef(档⑧)—— 在写尾块(块体与最后开栏围栏内容等值)不入簿,
  //    中间态前缀不挤容量;同一 ref 供逐块化外观判定,一物两用不另设第二判据。
  const streamedCodeTextsRef = React.useRef<Set<string>>(new Set())
  const sessionStreamedRef = React.useRef(false)
  const streamingFenceBodyRef = React.useRef<string | null>(null)
  // G-737(2026-09-28 立,吸收上游 ui/ai-elements/message.tsx 的渲染键纪律——
  // "streaming/static 只是解析模式,不应参与渲染器身份;否则流式状态抖动会卸载
  // 整棵 markdown 子树,让已显示的正文重新触发淡入动画"):isStreaming 此前直接进
  // components 的 useMemo deps,它一翻 components 就是新引用 ⇒ StableBlock(默认浅
  // 比较)在内容已冻结时仍 memo 失效、稳定前缀整段重 parse。下载卡/富预览所需的
  // 读取改走 ref(与本文件既有 isStreamingCodeRef 同型):StableBlock 在 stable 非空时
  // 挂载(P3 #35 切分门,现已跨 isStreaming 翻转保持结构);流式时该路径 a 组件读到的
  // ref 为 true(整体仍在写),完成翻转时 ref 已随末块闭合转 false ⇒ 代码块自然升级完成态;
  // 非稳定路径每次随父渲染 pass,ref 在渲染前已更新为当前值 ⇒
  // "PDF/CSV 流式中渲染下载卡,完成后升级富预览"(P3 #32)行为逐字不变。
  const isStreamingRef = React.useRef(isStreaming)
  isStreamingRef.current = isStreaming
  // 仿生阅读偏好:变化时重建 components(一次性重解析),其余渲染路径不变。
  // 走 resolved 配置 ⇒ 工作区覆盖开启时也能生效。
  const { bionicReading } = useResolvedAppearanceConfig()
  const parseContent = React.useMemo(() => {
    const healed = healIncompleteMarkdown(throttledContent)
    isStreamingCodeRef.current = healed.fenceHealed
    // ⑦ 簿籍侧输入:在写尾块的开栏行号 + "本会话出现过未闭合围栏"闸。
    // ref 写入对同一 throttledContent 幂等(与上方 G-737 ref 同型),双调用评估无碍。
    streamingFenceBodyRef.current = healed.fenceHealed ? lastOpenFenceBody(throttledContent) : null
    if (healed.fenceHealed) sessionStreamedRef.current = true
    return healed.healed
  }, [throttledContent])

  // components memo:无依赖(主题感知在 ThemedCodeBlock 内部 useTheme 处理)
  const components = React.useMemo<Components>(
    () => ({
      code({ className, children, ...props }) {
        // 行内 code:`xxx` 不带 language- class,直接渲染
        // 块级 code:```lang\nxxx``` 带 language-xxx class,父级 <pre> 由我们接管
        const match = /language-(\w+)/.exec(className ?? '')
        const lang = match?.[1]
        const codeText = String(children ?? '').replace(/\n$/, '')

        // 块级代码:有 language-xxx 或多行 code → 用 CodeBlock 渲染
        if (lang || codeText.includes('\n')) {
          const streamingCode = isStreamingCodeRef.current
          // 档⑧:"在写"逐块化 —— 块体与最后开栏围栏的内容等值才是正在写的那块,
          // 其余已闭围栏当拍进完成外观(动作按钮/折叠态不再干等整实例翻转);
          // 粗判为奇但切不出发栏体(行内 ``` 噪声)⇒ 无从识别,回落旧粗判,失效方向不劣化。
          const writingBody = streamingFenceBodyRef.current
          // 比对双侧尾 \n 归一(与 lastOpenFenceBody 同一规则;displayCode 用原 codeText)
          const isWritingCode =
            streamingCode &&
            (writingBody === null ||
              codeText.replace(/\n+$/, '') === writingBody.replace(/\n+$/, ''))
          // ⑦:在写尾块不入簿(中间态前缀不是"完成过"的事实);携带 = 本会话见过未闭合围栏
          // ∧ 文本已入簿 ⇒ 晋升新实例不把折叠滚回复位。判序先记后判(闭合与下栏开挤同一拍,
          // 首拍即晋升拍,先判会空塌一次)。
          if (!isWritingCode) noteStreamedCodeText(streamedCodeTextsRef.current, codeText)
          return (
            <ThemedCodeBlock
              language={lang}
              code={codeText}
              isStreaming={isWritingCode}
              collapseLines={collapseLines}
              preserveExpanded={
                sessionStreamedRef.current && streamedCodeTextsRef.current.has(codeText)
              }
            />
          )
        }

        // 行内 code:命中本轮产出/交付路径时变成可点文件引用(歧义/未知保持普通 code)
        const mention = fileMentionRef.current?.resolve(codeText)
        if (mention) {
          return (
            <Button
              variant="bare"
              type="button"
              title={mention.path}
              data-testid="inline-file-mention"
              onClick={() => fileMentionRef.current?.open(mention.path)}
              className="h-auto rounded-md bg-muted-soft px-1.5 py-0.5 font-mono text-[0.85em] underline decoration-dotted underline-offset-2 hover:bg-muted"
            >
              {children}
            </Button>
          )
        }

        // 行内 code
        return (
          <code
            className="rounded-md bg-muted-soft px-1.5 py-0.5 font-mono text-[0.85em]"
            {...props}
          >
            {children}
          </code>
        )
      },
      // pre 包装:react-markdown 默认 <pre><code>,我们已经把 code 替换为 CodeBlock,
      // 这里让 pre 直接渲染 children(避免双重 pre 嵌套)
      pre({ children }) {
        return <>{children}</>
      },
      img({ src, alt }) {
        return <MarkdownImage src={typeof src === 'string' ? src : undefined} alt={alt} />
      },
      video({ src }) {
        return <MarkdownVideo src={typeof src === 'string' ? src : undefined} />
      },
      a({ href, children }) {
        return (
          <MarkdownLink href={href} isStreaming={isStreamingRef.current}>
            {children}
          </MarkdownLink>
        )
      },
      // 表格:G-824 抽出 MarkdownTableBlock(工具栏 + 横向滚动容器 + 真实 <table> ref)。
      // 表格节点之外一字未动,流式切分与 memo deps 不碰。
      table({ children }) {
        return <MarkdownTableBlock>{children}</MarkdownTableBlock>
      },
      thead({ children }) {
        return <thead className="bg-muted/50">{children}</thead>
      },
      th({ children }) {
        return (
          <th className="border border-stroke-default px-3 py-1.5 text-left font-medium">
            {bionicizeChildren(children, bionicReading)}
          </th>
        )
      },
      td({ children }) {
        return (
          <td className="border border-stroke-default px-3 py-1.5">
            {bionicizeChildren(children, bionicReading)}
          </td>
        )
      },
      // 分隔线:已移除,不需要
      hr() {
        return null
      },
      // 删除线:GFM ~~text~~
      del({ children }) {
        return <del className="text-muted-foreground line-through">{children}</del>
      },
      // 任务列表 checkbox:GFM - [ ] / - [x]
      input({ checked, ...props }) {
        // 仅处理 checkbox(其他 input 透传)
        if (props.type !== 'checkbox' && checked === undefined) {
          return <input {...props} />
        }
        return (
          <input
            type="checkbox"
            checked={checked}
            disabled
            className="mr-1.5 h-3.5 w-3.5 rounded-md align-middle accent-primary"
            aria-label={checked ? '已完成' : '未完成'}
            readOnly
          />
        )
      },
      // 列表项:任务列表的 li 需要去掉默认 list-style(因为前面有 checkbox)
      li({ children, ...props }) {
        // GFM 任务列表:li 内首元素是 checkbox input
        const firstChild = Array.isArray(children) ? children[0] : children
        const isTaskItem =
          React.isValidElement(firstChild) &&
          (firstChild as React.ReactElement<{ type?: string }>).props?.type === 'checkbox'
        return (
          <li
            className={cn('my-0', isTaskItem && 'list-none')}
            {...(props as React.LiHTMLAttributes<HTMLLIElement>)}
          >
            {bionicizeChildren(children, bionicReading)}
          </li>
        )
      },
      blockquote({ children }) {
        return (
          <blockquote className="my-0 border-l-2 border-stroke-default pl-3 text-muted-foreground italic">
            {bionicizeChildren(children, bionicReading)}
          </blockquote>
        )
      },
      // 标题样式(2026-11-15):改用 em 倍率而非 text-* 固定档位,
      // 让「AI 对话字号」把标题/正文/表格一起等比缩放(1x 时数值与原档位一致:
      // 24/20/18/16/14/14px ÷ 15px 基准)。
      h1({ children }) {
        return <h1 className="my-0 text-[1.6em] font-semibold">{children}</h1>
      },
      h2({ children }) {
        return <h2 className="my-0 text-[1.33em] font-semibold">{children}</h2>
      },
      h3({ children }) {
        return <h3 className="my-0 text-[1.2em] font-semibold">{children}</h3>
      },
      h4({ children }) {
        return <h4 className="my-0 text-[1.07em] font-semibold">{children}</h4>
      },
      h5({ children }) {
        return <h5 className="my-0 text-[0.93em] font-semibold">{children}</h5>
      },
      h6({ children }) {
        return <h6 className="my-0 text-[0.93em] font-medium">{children}</h6>
      },
      p({ children }) {
        // 过滤掉由 markdown 多余空行产生的空段落(<br>)和纯空白段落
        const childrenArray = React.Children.toArray(children)
        const hasRealContent = childrenArray.some((child) => {
          if (typeof child === 'string') return child.trim().length > 0
          if (typeof child === 'number') return true
          // <br> 视为空内容(由 markdown 多余空行产生)
          if (React.isValidElement(child) && child.type === 'br') return false
          return true // 其他 React 元素(如 strong、em、code、a)视为有效内容
        })
        if (!hasRealContent) return null
        return <p className="my-0 leading-relaxed">{bionicizeChildren(children, bionicReading)}</p>
      },
      ul({ children }) {
        return <ul className="my-0 list-disc space-y-1 pl-6">{children}</ul>
      },
      ol({ children }) {
        return <ol className="my-0 list-decimal space-y-1 pl-6">{children}</ol>
      },
      strong({ children }) {
        return <strong className="font-semibold">{children}</strong>
      },
      em({ children }) {
        return <em>{children}</em>
      },
    }),
    // 2026-08-16 修复:code 组件内部使用 collapseLines(透传给 ThemedCodeBlock),
    // 此前 deps 为空导致闭包捕获旧值,代码折叠行数变化不生效。
    // P3 #32:a 组件透传 isStreaming(PDF/CSV 流式中渲染下载卡,完成后升级富预览)。
    // G-737(2026-09-28):isStreaming **移出 deps** —— 解析模式不得进入渲染器身份,
    // 否则它一翻 components 新引用 ⇒ StableBlock memo 失效、冻结前缀整段重 parse。
    // a 组件改读 isStreamingRef(渲染 pass 前已同步),语义不变、身份不再抖动。
    [collapseLines, bionicReading],
  )

  // P3 #35(2026-09-16 立):稳定段/活跃段切分。
  // 流式纯追加 → 前缀冻结:splitMarkdownStable 在最后一个安全块边界(围栏外空行、
  // 非列表延续)切一刀;stable 用 memo 缓存跳过 parse,每 tick 只解析 active。
  // 2026-10-28 观感档⑥:「完成瞬间 active→stable 重排」根因修复——
  // 原实现 isStreaming=false 时强制不切分(stable=''、active=全文),渲染子节点从
  // [StableBlock, Active] 塌成 [ReactMarkdown(全文)],React 只能卸载旧子树、重建整棵
  // ⇒ 用户看到围栏闭合「跳一下」。改为**始终切分**(短内容/无安全切点由 split 内部
  // 返回 stable='' 兜底),翻转前后 content 不变 ⇒ 子节点结构恒定 ⇒ StableBlock memo
  // 命中不重渲染、Active 内容亦不变 ⇒ 零重排。代码块变实/运行按钮等「完成态」由
  // 档⑦/⑧ 起的"在写"逐块判定驱动,不再整实例一个粗判位。
  // 2026-10-29 流式观感档⑦:同区第二刀 —— 上面那格只钉住了「完成翻转」;真身还在
  // 「流式中途晋升」这格:splitStart 前进把写完的围栏块晋入 stable 前缀时,块要跨
  // ReactMarkdown 双树迁居。v10 不给块级子节点注入位置键(实测 lib/index.js,只过
  // URL 属性名),树间无节点迁移、同 index 异 type ⇒ 前缀重排处整列卸载重挂。段落重挂
  // =原位换字无手感;代码块重挂则折叠 useState 复位、新实例挂载即 collapsed=true
  // (观感档③ 保持展开沿变设计够不到"重挂载即全新实例")⇒「闭合跳一下」=刚写完的
  // 代码块瞬间塌回 collapseLines 行。修在渲染层、切分判据零改动:实例级登记簿
  // noteStreamedCodeText(先记后判;在写尾块与从未见过未闭合围栏的整段重载都不移交),
  // 晋升新实例凭簿中已有文本领 preserveExpanded 直接展开挂载。历史重载默认折叠设计逐字不变。
  // splitMarkdownStable / P3 #35 切分规则一字未动 —— 副作用面零外溢。
  // 同区两档补刀(2026-10-29 收口,切分判据依旧一字未动):
  // ⑧ 逐块化"在写"判定:code() 拿块体与"最后一个开栏围栏内容"等值比对,写完未退尾的块
  //   当拍进完成外观(按钮/折叠态不再等整实例翻粗判位)。判据材料本是 ⑦ 尾块排除一格,
  //   顺带修掉 ⑦ 初版跨树行号错位之患(node.position 行号相对各树自己的切片,全局比较是
  //   半真半假的巧合);粗判奇而切不出发栏体 ⇒ 回落旧粗判,等值误判窗口(尾块内容与更早
  //   某块全文重复)最坏=旧粗判行为,失效方向从不"提前开闸"。
  // ⑨ mermaid 重挂闪一拍:MermaidDiagram.tsx 把 renderedKeyRef 升级为模块级"已成功的
  //   消毒后 SVG 缓存 + 同键并发合流",晋升重挂实例首帧同步取图,占位闪烁与二次全量布局
  //   一并退役;容量/失效/主题隔离规则见该文件头注。
  // ⑩ 闭合沿变的一帧折叠闪位(2026-10-29 e2e 像素守门现形,jsdom 恒不可见):
  //   isStreaming prop 翻 false 那一拍 collapsed state 还是挂载旧值 true,档③ 的
  //   setCollapsed(false) 在 effect(paint 后)才落地 → 中间一帧按折叠态渲染(实测 302→99→302)。
  //   修在 CodeBlockImpl:未亲手点过折叠钮期间,展开判定由 collapsed ∪ preserveExpanded 事实
  //   并集决定(effectiveCollapsed);用户一旦操作立即接管。权威回归 = e2e/streaming-lifecycle
  //   逐帧高度单调判据;jsdom 侧另钉"用户意志接管"与"carry 优先"两型。
  // 2026-11-15 流式优化:stable 引用稳定化。
  // splitMarkdownStable 每帧返回新字符串引用(即使切点未前进、stable 内容逐字节相同),
  // 导致下游 splitMarkdownBlocks + collectSafeCutPoints + judgeBlockStability 每帧全量重扫,
  // 且 slice 出的每个 block 字符串引用也每帧变 ⇒ StableBlock 的 React.memo 不命中、每帧重 parse。
  // 实测:稳定前缀在长回答里占正文 90%+,切点一旦落地便永不再动 ⇒ 这段重扫是纯浪费。
  // 修法:记住上一帧 stable,新结果若与旧值内容相同(=== 值比较)则复用旧引用,
  // 让 renderBlocks 的 useMemo [stable] 依赖不变 ⇒ blocks 数组与每块字符串引用恒定 ⇒ memo 全部命中。
  const stableRef = React.useRef('')
  const { stable, active } = React.useMemo(() => {
    const result = splitMarkdownStable(parseContent)
    // 切点未前进 ⇒ result.stable 与 stableRef.current 内容逐字节相同 ⇒ 复用旧引用。
    // 切点前进或首次切分 ⇒ 内容变长 ⇒ 返回新引用(合法新前缀,下游重算一次)。
    if (result.stable === stableRef.current) {
      return { stable: stableRef.current, active: result.active }
    }
    stableRef.current = result.stable
    return result
  }, [parseContent])

  // 2026-10-30 块级增量渲染:stable 前缀按全部安全切点拆成有序块,每块一个 StableBlock。
  // 切点只会向后追加(流式纯追加 ⇒ 已落地切点不移动)⇒ 前缀块 content 字符串恒等,
  // StableBlock memo 命中、整块跳过 parse;新内容只落在最后一块与 active。
  // key 用序号:块的"身份"就是它在切点序列里的位置,前缀块内容不会变。
  // 其余一律不动:active 仍整段渲染(含在写代码块判定)、components 依赖仍只有
  // collapseLines、throttle 与 parseContent 的虚拟闭合逻辑原样。
  //
  // 2026-10-29 补:上面那句"切点只会向后追加"此前是**假设**,不是判据 —— 实测会破
  // (列表标记逐字符到达时块边界回退,见 judgeBlockStability 头注)。现在每拍都用
  // judgeBlockStability 对账,并把结果喂给 key:
  //   · 边界稳定(常态)⇒ 序号 key 原样,前缀块 memo 命中;
  //   · 边界漂移(判据兜住的异常型)⇒ epoch 自增,整列 key 换组强制重挂。
  //     漂移时前缀块内容已错位,**必须**重挂才正确;有了这道闸,漂移至少不会以
  //     "React 按旧下标复用错节点、界面出现张冠李戴的段落"这种最难归因的形态出现。
  // 判据本身在 lib 层(纯函数、可单测),这里只做接线与告警,不复算任何判据(§0.6)。
  const blockLedgerRef = React.useRef<{
    source: string
    blocks: readonly string[]
    epoch: number
  }>({ source: '', blocks: [], epoch: 0 })

  const renderBlocks = React.useMemo(() => {
    if (!stable) {
      blockLedgerRef.current = { source: '', blocks: [], epoch: blockLedgerRef.current.epoch }
      return [] as readonly string[]
    }
    const { blocks } = splitMarkdownBlocks(stable)
    const ledger = blockLedgerRef.current
    const v = judgeBlockStability({
      previousBlocks: ledger.blocks,
      previousSource: ledger.source,
      source: stable,
      nextBlocks: blocks,
    })
    if (v.splitEnabled) {
      // 首次开启切分(上一拍单块即全文):可预期的一次性重建,内容刚过门槛,代价可忽略。
      // 不告警、不换 epoch —— 它不是边界回退,分型与处置都必须与回退分开。
      blockLedgerRef.current = { source: stable, blocks, epoch: ledger.epoch }
      return blocks
    }
    if (v.appendOnly && !v.stable) {
      // 边界回退:本仓"失效方向必须响"纪律 —— 不静默修,点名下标后强制重挂。
      const epoch = ledger.epoch + 1
      blockLedgerRef.current = { source: stable, blocks, epoch }
      console.warn(
        `[markdown-stream] 块边界回退 block=${String(v.firstDriftIndex)} prev=${String(ledger.blocks.length)} next=${String(blocks.length)} epoch=${String(epoch)}`,
      )
      return blocks
    }
    if (!v.appendOnly) {
      // 非纯追加(stable 自身被改写,如上级回退/重放/编辑后重生成)。
      //
      // 2026-10-29 补(真浏览器验证发现的结构性缺口):这一型此前**既不告警也不换 epoch**
      // —— 判据把"上游改写"合法地归为不可判(`appendOnly: false`),但调用方只覆盖了
      // `appendOnly && !stable` 那一支,于是非追加时沿用旧 epoch 静默更新账本。
      // 后果不是"判错",而是**该重挂的时候没重挂**:块内容已整体换过,序号 key 却不变,
      // React 按旧下标复用节点 —— 段落张冠李戴、代码块折叠态与 mermaid 渲染结果串到新内容上。
      //
      // 处置:不可判 ≠ 可沿用。内容身份变了就必须换 epoch(结构性保险,不依赖判据判出漂移);
      // 同时告警,因为"stable 回退"本身在纯追加流里不该发生,出现即值得看一眼。
      const epoch = ledger.epoch + 1
      blockLedgerRef.current = { source: stable, blocks, epoch }
      console.warn(
        `[markdown-stream] stable 非纯追加(上游改写)prev=${String(ledger.source.length)} next=${String(stable.length)} epoch=${String(epoch)}`,
      )
      return blocks
    }
    blockLedgerRef.current = { source: stable, blocks, epoch: ledger.epoch }
    return blocks
  }, [stable])

  const blockKeyPrefix = `b${blockLedgerRef.current.epoch}`

  // 2026-10-29(遵循统一工程规范):静态长文档块级虚拟化。
  //
  // 判据住在 `lib/markdown-block-window.ts`(纯函数,17 例钉住六条让位分支与偏移拼装),
  // 本处只做两件事:**量几何**、**接线**。
  //
  // 为什么允许"部分实测":窗口化天生只挂一部分块,其余块永远量不到。若要求全量
  // 实测才算得出窗口,判据就死锁(不挂 ⇒ 量不到 ⇒ 不挂)。所以走
  // `buildStaticBlockOffsets`:挂过的块用实测值,没挂过的用"已测块均值"估计,
  // 每次重算都会被新实测值修正(Qoder 的 estimateSize + 测量回填同型)。
  //
  // 三个格:`measuredHeights`(逐块实测值,state 而非 ref —— 窗口重算必须真正依赖它,
  // 用 ref 就得靠一个人造的版本号去触发重算,`useMemo` 的依赖会变成假依赖)、
  // `containerRef` 本消息坐标系原点、`viewportHeight` 视口高。
  //
  // 失效方向恒为"不优化":量不到几何(resolveStaticBlockWindow 六条让位判据任一命中)
  // ⇒ 全量挂载,与优化前同形。**绝不**退化成"挂空"(正文消失比卡顿严重得多)。
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [measuredHeights, setMeasuredHeights] = React.useState<readonly number[]>([])
  const [viewportHeight, setViewportHeight] = React.useState(0)

  // `active` 必须计入块数:流式结束后 `splitMarkdownStable` 仍可能留下非空 active
  // (末个安全切点之后的那段永远不会进 stable)。漏算它,窗口就会把正文尾巴当占位
  // 隐藏 —— 那是丢内容,不是优化。
  const virtualBlockCount = renderBlocks.length + (active.trim() ? 1 : 0)
  const virtualizable: boolean =
    !isStreaming &&
    virtualBlockCount >= STATIC_BLOCK_VIRTUALIZE_MIN_BLOCKS &&
    parseContent.length >= STATIC_BLOCK_VIRTUALIZE_MIN_CHARS

  // 滚动与视口:监听最近的滚动祖先(消息列表容器),只把**视口高度**落进 state
  // (相对位移必须渲染时刻现读 rect,缓存会随容器滚动过期)。
  // 不用 IntersectionObserver 逐块判:块数可能上百,观察器本身的开销就抵掉收益。
  React.useEffect(() => {
    if (!virtualizable) return
    const root = containerRef.current
    if (!root) return
    let scroller: HTMLElement | null = root.parentElement
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) {
      scroller = scroller.parentElement
    }
    const update = (): void => {
      const next = scroller ? scroller.clientHeight : window.innerHeight
      setViewportHeight((prev) => (prev === next ? prev : next))
    }
    const target: HTMLElement | Window = scroller ?? window
    target.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(root)
    if (scroller) ro?.observe(scroller)
    // 首帧同步量一次:scroll 事件在初始位置不会触发,不量就会以 0 视口进入判据
    // ⇒ 恒命中 `viewport-unknown` ⇒ 虚拟化永远不生效(判据存在但沉默,正是本票要修的那型)。
    setViewportHeight(scroller ? scroller.clientHeight : window.innerHeight)
    return () => {
      target.removeEventListener('scroll', update)
      ro?.disconnect()
    }
  }, [virtualizable])

  const blockWindow = React.useMemo(() => {
    const { offsets } = buildStaticBlockOffsets({
      blockCount: virtualBlockCount,
      measured: measuredHeights,
    })
    // 视口坐标系:用 getBoundingClientRect 现读"本组件顶边离滚动视口上沿多远"。
    // 滚动容器不可得时取 0 —— 那时 `viewportHeight` 也来自 window,语义一致。
    let scrollTop = 0
    const root = containerRef.current
    if (root) {
      let scroller: HTMLElement | null = root.parentElement
      while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) {
        scroller = scroller.parentElement
      }
      if (scroller) {
        scrollTop = Math.max(
          0,
          scroller.getBoundingClientRect().top - root.getBoundingClientRect().top,
        )
      }
    }
    return resolveStaticBlockWindow({
      blockCount: virtualBlockCount,
      totalChars: parseContent.length,
      // prop 是可选(`boolean | undefined`),判据层要求严格布尔:undefined 语义
      // 等同"非流式"(与 `virtualizable` 的 `!isStreaming` 同口径),显式归一。
      isStreaming: isStreaming === true,
      offsets,
      scrollTop,
      viewportHeight,
      overscan: STATIC_BLOCK_OVERSCAN,
    })
  }, [virtualBlockCount, parseContent.length, isStreaming, viewportHeight, measuredHeights])

  // 逐块测高:一次布局读回填实测值。**必须排在 `blockWindow` 之后**(依赖它定窗口边界;
  // 放到前面就是 TDZ —— 实测过 28 例整批 `Cannot access 'blockWindow' before initialization`)。
  //
  // 依赖含 `blockWindow.start/end`:测高的目的就是"补上窗口内还没量过的块",
  // 所以窗口一变就量一轮。量到新值 ⇒ `measuredHeights` 变 ⇒ 窗口按新几何重算 ⇒
  // 若窗口又挪了就再量一轮。这条链**结构上收敛**:每轮至少把一个块从"估计"变成
  // "实测",块总数有限;且只有实测值与已有值差 > 0.5px 才写 state,几何稳定后自然停住。
  React.useLayoutEffect(() => {
    if (!virtualizable) {
      // 退出虚拟化(重新流式/内容变短)⇒ 实测值作废,别把旧几何带进下一次
      setMeasuredHeights((prev) => (prev.length === 0 ? prev : []))
      return
    }
    const root = containerRef.current
    if (!root) return
    const nodes = root.querySelectorAll<HTMLElement>('[data-markdown-block]')
    let next: number[] | null = null
    nodes.forEach((node) => {
      const index = Number(node.dataset.markdownBlockIndex)
      if (!Number.isInteger(index) || index < 0) return
      const h = node.getBoundingClientRect().height
      if (!(h > 0)) return
      const current = (next ?? measuredHeights)[index]
      if (Math.abs(h - (current ?? -1)) > 0.5) {
        next ??= measuredHeights.slice()
        next[index] = h
      }
    })
    if (next) setMeasuredHeights(next)
  }, [virtualizable, measuredHeights, blockWindow.start, blockWindow.end])

  // 挂载区按"块身份"取:前 renderBlocks.length 个是 stable 块,最后一个(若存在)是 active。
  // `tailMounted` 为 true 时 active 在窗口内,必须**排在下方占位之前** —— 否则占位会把
  // 正文尾巴推走(视觉上像"回答被截断",而数据是全的)。
  const tailMounted = blockWindow.enabled && blockWindow.end >= renderBlocks.length
  const stableSlice = React.useMemo(
    () => sliceBlocksForWindow(renderBlocks, blockWindow),
    [renderBlocks, blockWindow],
  )

  return (
    // 2026-08-02:AI 对话正文 14px → 15px(text-size-strong),用户反馈"太大了 小点"
    // 2026-10-28 观感档⑤:流式光标改 CSS ::after 内联尾随(stream-caret-host,定义在
    // animations.css)——旧 DOM span 挂在容器末尾,块级输出断行让它悬在下一行行首;
    // 现光标作为最后一个块元素的行内子盒,真·跟在末字符后。DOM 不再渲染 caret 节点。
    // 2026-11-16:移除 !space-y-0 —— 它用 !important 把除末位外所有直接子块的
    // margin-block 归零,代码块 my-6 / 表格 my-2 的间距全部失效(用户反馈"间距根本没有")。
    // 各块自身已有 my-0 兜底,不需要这层强制归零。
    <div
      ref={containerRef}
      className={cn('!m-0 !p-0 text-size-strong', isStreaming && 'stream-caret-host')}
      style={{
        fontSize:
          'calc(var(--text-strong) * var(--chat-font-scale, 1) * var(--message-font-multiplier, 1))',
        lineHeight: 'var(--message-line-height, var(--chat-line-height, 1.65))',
        letterSpacing: 'var(--message-letter-spacing, var(--chat-letter-spacing, normal))',
        fontFamily: 'var(--message-font-family, inherit)',
      }}
      data-testid="markdown-stream"
      data-markdown-virtualized={blockWindow.enabled ? 'true' : undefined}
    >
      {stable ? (
        <>
          {/* 稳定前缀:按块冻结,各块 memo 命中时零 parse(每帧只重解析最后一块)。
              key 前缀随边界漂移 epoch 变 —— 漂移时强制整列重挂(见 renderBlocks 注记)。

              2026-10-29 块级虚拟化(对齐统一规范):`blockWindow.enabled` 时只挂
              窗口内的块,上下各用一个 `data-markdown-block-placeholder` 占位块把总高
              撑住(滚动条长度不变、锚点位置不变)。占位高度来自实测/估计偏移表,不用
              `contain-intrinsic-size`(G-828 明令禁止恢复)。
              `data-markdown-block` + `data-markdown-block-index` 是**测高入口**
              (见上方 layoutEffect),全量挂载时也在 —— 这样"流式结束那一刻"已有几何,
              不会先闪一帧全量再收缩。 */}
          {blockWindow.enabled ? (
            <>
              {/* 虚拟化档:窗口内块各带测高属性(见上方 layoutEffect),窗口外只用
                  占位块撑高。key 跟**块身份**(全局下标)走 —— 窗口一移若按新下标复用
                  节点,代码块折叠态/mermaid 渲染结果会串位(与档⑦ 同一型)。 */}
              {blockWindow.paddingTop > 0 && (
                <div
                  aria-hidden
                  data-markdown-block-placeholder="above"
                  style={{ height: blockWindow.paddingTop }}
                />
              )}
              {stableSlice.mounted.map((block, index) => {
                const globalIndex = stableSlice.above + index
                return (
                  <div
                    key={`${blockKeyPrefix}-block-${globalIndex}`}
                    data-markdown-block=""
                    data-markdown-block-index={globalIndex}
                  >
                    <StableBlock content={block} components={components} rehypePlugins={rehypePlugins} />
                  </div>
                )
              })}
              {/* active 尾巴只在"落在窗口内"时挂 —— 否则整段正文尾巴会被下方占位块
                  挡在后面(视觉上像回答被截断,而数据是全的)。 */}
              {tailMounted && (
                <div data-markdown-block="" data-markdown-block-index={renderBlocks.length}>
                  <ActiveBlock content={active} components={components} rehypePlugins={rehypePlugins} />
                </div>
              )}
              {blockWindow.paddingBottom > 0 && (
                <div
                  aria-hidden
                  data-markdown-block-placeholder="below"
                  style={{ height: blockWindow.paddingBottom }}
                />
              )}
            </>
          ) : (
            <>
              {/* 非虚拟化档:与优化前**逐字节同形**(StableBlock 直接是子节点,
                  active 不套壳)—— 失效方向是"退回旧路径",不是"旧路径也改一点"。 */}
              {renderBlocks.map((block, index) => (
                <StableBlock
                  key={`${blockKeyPrefix}-block-${index}`}
                  content={block}
                  components={components}
                  rehypePlugins={rehypePlugins}
                />
              ))}
              <ActiveBlock content={active} components={components} rehypePlugins={rehypePlugins} />
            </>
          )}
        </>
      ) : (
        <ReactMarkdown
          remarkPlugins={STREAM_REMARK_PLUGINS}
          rehypePlugins={rehypePlugins}
          components={components}
        >
          {active}
        </ReactMarkdown>
      )}
    </div>
  )
}

export const MarkdownStream = React.memo(MarkdownStreamImpl)
MarkdownStream.displayName = 'MarkdownStream'

export default MarkdownStream
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
