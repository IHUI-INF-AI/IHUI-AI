// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Check,
  Copy,
  ImageDown,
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
} from '@/components/chat/stream/stream-ui'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { useDebounce } from '@/hooks/use-debounce'
import { cn } from '@/lib/utils'
import { OverflowShadow } from './overflow-shadow'
import { Tooltip } from '@/components/feedback'
import { useCanvasStore } from '@/stores/canvas-store'
import { applyCodeBlockToFile } from '@/lib/apply-code-block'
import { useCodeBlockPrefsStore } from '@/stores/code-block-prefs'
import { codeTextToPngBlob } from '@/lib/copy-as-image'
import { useCodeBlockRun, isRunnableLanguage, type RunResult } from '@/components/ai/code-block-run'
import { TapTarget, Button } from '@ihui/ui-react'
import {
  CodeBlockIcon,
  ONE_DARK,
  ONE_LIGHT,
  MermaidDiagram,
  SyntaxHighlighter,
} from './markdown-stream-primitives'

export function useCopy() {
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
export class CodeBlockErrorBoundary extends React.PureComponent<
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
export const PLAIN_TEXT_LANGS = new Set(['', 'text', 'plain', 'txt'])

// G-842(2026-09-29):代码块 header —— 文件图标 + 语言名映射出的示例文件名。
// 形态对齐上游 ai-elements/code-block.tsx 的「language → 示例文件名映射 + header」结构
// (结构对齐,条目为本仓自拟,非上游文案);未收录语言兜底 code.<lang>,无语言兜底 code.txt。
export const CODE_FILE_NAME_BY_LANGUAGE: Record<string, string> = {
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
export function resolveCodeFileName(language?: string): string {
  const normalized = (language ?? '').trim().toLowerCase()
  return CODE_FILE_NAME_BY_LANGUAGE[normalized] ?? `code.${normalized || 'txt'}`
}

// P0-4(2026-09-13):inline 预览守卫——仅当 content 以 <!DOCTYPE html / <html / <svg 开头
// 才渲染迷你预览条(WorkBuddy 即时可视化风格),避免流式期间无谓 iframe 抖动
export const INLINE_PREVIEW_RE = /^\s*(<!DOCTYPE\s+html|<html[\s>]|<svg[\s>])/i

/** html/svg 代码块的 inline 迷你预览条:沙箱 iframe(~160px)+「在画布打开」按钮 */
export function InlineHtmlPreview({ code }: { code: string }) {
  const t = useTranslations('chat')
  const openCanvas = useCanvasStore((s) => s.openCanvas)
  return (
    <div className="relative my-2 overflow-hidden rounded-lg">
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
        title="内联 HTML 预览"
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
// 2026-11-21 用户口径:过程类容器不画底色、不画描边 —— 本面板不再套 bg-muted-soft / line-container 外框,
// 命令行、合并输出、exitCode 徽章直接落在画布上,层级靠缩进与字号表达。
export function CodeRunOutput({ result, onClose }: { result: RunResult; onClose: () => void }) {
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
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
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

export const CodeBlockImpl = function CodeBlock({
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
          className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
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
export const CodeBlock = React.memo(CodeBlockImpl)

/**
 * G-827 代码块横滚壳:非 wrap 档(横滚)时套 OverflowShadow 出方向阴影;
 * wrap 档无横向溢出 ⇒ 直接透传 children(不多一层 DOM,也不产生可命中的阴影节点)。
 * 初始(未测量)时 OverflowShadow 两态皆 false ⇒ 只渲染容器、不渲染阴影,不闪跳。
 */
export function CodeOverflowShell({
  wrap,
  children,
}: {
  wrap: boolean
  children: React.ReactNode
}) {
  if (wrap) return <>{children}</>
  return <OverflowShadow>{children}</OverflowShadow>
}

/**
 * 主题感知包装层:在 useTheme hook 中读取 resolvedTheme,转成 syntaxStyle 注入 CodeBlock。
 * 不放在 CodeBlock 内部:React.memo 会因 props 未变而跳过重渲染,
 * 把 syntaxStyle 提升为 prop 后,memo 能在引用变化时正常触发更新。
 */
export function ThemedCodeBlock(props: {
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
