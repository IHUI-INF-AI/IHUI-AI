// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { postFimMetrics } from '@ihui/api-client'
import type { AttributionSource } from '@ihui/shared/attribution'

// 类型定义:从 @monaco-editor/react 透出(避免显式 import monaco-editor 类型)
export type MonacoEditorInstance = {
  getValue(): string
  setValue(value: string): void
  executeEdits(
    source: string,
    edits: Array<{
      range: {
        startLineNumber: number
        startColumn: number
        endLineNumber: number
        endColumn: number
      }
      text: string | null
      forceMoveMarkers?: boolean
    }>,
  ): boolean
  getSelection(): {
    startLineNumber: number
    startColumn: number
    endLineNumber: number
    endColumn: number
  }
  getModel(): MonacoModel | null
  updateOptions(opts: Record<string, unknown>): void
  getOption<T>(id: number): T
  onDidChangeCursorSelection(cb: (e: { selection: MonacoSelection; source: string }) => void): {
    dispose(): void
  }
  /** 断点 gutter decoration 增量同步(1-7c 调试链路,Monaco 经典 API) */
  deltaDecorations(
    oldIds: string[],
    newDecorations: Array<{
      range: {
        startLineNumber: number
        startColumn: number
        endLineNumber: number
        endColumn: number
      }
      options: {
        isWholeLine?: boolean
        glyphMarginClassName?: string
        /** 行内高亮类(编辑意图悬停预览装饰用) */
        className?: string
        /** 行级归因标记的悬停说明 */
        hoverMessage?: { value: string }
      }
    }>,
  ): string[]
  /** gutter 点击断点切换(仅消费 target.type===2 即 GUTTER_GLYPH_MARGIN) */
  onMouseDown(
    cb: (e: {
      target: {
        type: number
        position: { lineNumber: number; column: number } | null
      }
    }) => void,
  ): {
    dispose(): void
  }
  focus(): void
  layout(): void
  /** LSP diagnostics 通道(0-4c):把后端诊断渲染为 squiggles(owner='ihui-lsp') */
  setModelMarkers(
    model: MonacoModel,
    owner: string,
    markers: Array<{
      startLineNumber: number
      startColumn: number
      endLineNumber: number
      endColumn: number
      message: string
      severity: number
      source?: string
    }>,
  ): void
  /** 模型内容变化(0-4c:diagnostics debounce 触发源;P1-9:补全接受检测) */
  onDidChangeModelContent(
    cb: (e: {
      changes?: Array<{ rangeOffset: number; rangeLength: number; text: string }>
    }) => void,
  ): { dispose(): void }
  /** 跨文件 definition 跳转落点(pendingReveal 揭示用) */
  setPosition(position: MonacoPosition): void
  revealPositionInCenter(position: MonacoPosition): void
}

// Monaco inline completion 相关最小类型(避免引入 monaco-editor 类型声明,全显式标注)
export type MonacoPosition = {
  lineNumber: number
  column: number
}

type MonacoWordRange = {
  startColumn: number
  endColumn: number
}

type MonacoModel = {
  getLanguageId(): string
  getLineContent(lineNumber: number): string
  /** 模型当前全文(编辑意图动作应用前整体校验用) */
  getValue(): string
  getWordUntilPosition(position: MonacoPosition): MonacoWordRange
  /** 光标位置 → 全文偏移(FIM 全文前缀/后缀切分用) */
  getOffsetAt(position: MonacoPosition): number
  /** 全文偏移 → 光标位置(编辑意图动作区间落成 Monaco range 用) */
  getPositionAt(offset: number): MonacoPosition
  /** 模型 uri(definition/references provider 返回同文件跳转目标用) */
  uri: { toString(): string }
}

type MonacoCancellationToken = {
  readonly isCancellationRequested: boolean
  onCancellationRequested(cb: () => void): { dispose(): void }
}

type MonacoInlineCompletionItem = {
  insertText: string
  range: {
    startLineNumber: number
    startColumn: number
    endLineNumber: number
    endColumn: number
  }
}

export type MonacoInlineCompletions = {
  items: MonacoInlineCompletionItem[]
}

type MonacoInlineCompletionContext = {
  triggerKind: 'Invoke' | 'Automatic'
  selectedSuggestionInfo?: unknown
}

export const FIM_CACHE_LIMIT = 30

export interface FimMetrics {
  requestStartedAt: number
  prefix: string
  suffix: string
}

declare global {
  interface Window {
    __ihuiFimMetrics?: {
      requestCount: number
      cacheHitCount: number
      cancellationCount: number
      failureCount: number
      suggestionCount: number
      /** 用户按 Tab 接受建议的次数(2026-09-13 P1-9 补全接受率分子) */
      acceptedCount: number
      /** 建议展示后被忽略/取消的次数(接受率副指标,不参与接受率计算) */
      dismissedCount: number
      latencyMs: number[]
      last?: { durationMs: number; fromCache: boolean; cancelled: boolean; language: string }
    }
  }
}

export const fimMetrics = {
  requestCount: 0,
  cacheHitCount: 0,
  cancellationCount: 0,
  failureCount: 0,
  suggestionCount: 0,
  acceptedCount: 0,
  dismissedCount: 0,
  latencyMs: [] as number[],
  last: undefined as
    { durationMs: number; fromCache: boolean; cancelled: boolean; language: string } | undefined,
}

// ---- 补全指标上报(P1-9 接受率闭环)----
// 后端按 model **累加**增量,故这里只上报"自上次上报以来的差值",
// 避免全量累计值被反复相加。防抖 5s,失败静默,绝不阻塞编辑器。
const FIM_REPORT_DEBOUNCE_MS = 5_000
let fimReportModel = 'auto'
// 待上报延迟样本(上报后清空)
let fimReportLatency: number[] = []
// 上次已上报的累计值基线
const fimReportBaseline = {
  requestCount: 0,
  cacheHitCount: 0,
  cancellationCount: 0,
  failureCount: 0,
  suggestionCount: 0,
  acceptedCount: 0,
  dismissedCount: 0,
}
export let fimReportTimer: ReturnType<typeof setTimeout> | null = null

/** 立即上报增量快照(无变化则跳过;失败静默,不阻塞编辑器) */
export function flushFimReport(): void {
  fimReportTimer = null
  const delta = {
    requestCount: fimMetrics.requestCount - fimReportBaseline.requestCount,
    cacheHitCount: fimMetrics.cacheHitCount - fimReportBaseline.cacheHitCount,
    cancellationCount: fimMetrics.cancellationCount - fimReportBaseline.cancellationCount,
    failureCount: fimMetrics.failureCount - fimReportBaseline.failureCount,
    suggestionCount: fimMetrics.suggestionCount - fimReportBaseline.suggestionCount,
    acceptedCount: fimMetrics.acceptedCount - fimReportBaseline.acceptedCount,
    dismissedCount: fimMetrics.dismissedCount - fimReportBaseline.dismissedCount,
  }
  const latencyMs = fimReportLatency
  const changed = latencyMs.length > 0 || Object.values(delta).some((value) => value > 0)
  if (!changed) return
  // 先推进基线再发请求:即便上报失败也不重复投递(指标尽力而为)
  fimReportBaseline.requestCount = fimMetrics.requestCount
  fimReportBaseline.cacheHitCount = fimMetrics.cacheHitCount
  fimReportBaseline.cancellationCount = fimMetrics.cancellationCount
  fimReportBaseline.failureCount = fimMetrics.failureCount
  fimReportBaseline.suggestionCount = fimMetrics.suggestionCount
  fimReportBaseline.acceptedCount = fimMetrics.acceptedCount
  fimReportBaseline.dismissedCount = fimMetrics.dismissedCount
  fimReportLatency = []
  try {
    // Promise.resolve 包裹:即便 fetchApi 返回非 Promise(mock/异常实现)也不抛错
    void Promise.resolve(
      postFimMetrics({ model: fimReportModel || 'auto', ...delta, latencyMs }),
    ).catch((error) => {
      console.warn('[ihui-fim] completion metrics report failed (ignored)', error)
    })
  } catch (error) {
    console.warn('[ihui-fim] completion metrics report threw (ignored)', error)
  }
}

/** 防抖调度上报(5s 内的多次指标变更合并为一次) */
export function scheduleFimReport(): void {
  if (fimReportTimer) clearTimeout(fimReportTimer)
  fimReportTimer = setTimeout(flushFimReport, FIM_REPORT_DEBOUNCE_MS)
}

export function fimCacheKey(prefix: string, suffix: string, language: string): string {
  return `${language}\u0000${prefix.slice(-6000)}\u0000${suffix.slice(0, 2000)}`
}

export function recordFimMetric(
  metrics: FimMetrics,
  result: {
    completion: string
    fromCache: boolean
    cancelled: boolean
    language: string
    /** 后端实际使用的模型 id(用于按模型聚合接受率) */
    model?: string
  },
): void {
  const durationMs = Date.now() - metrics.requestStartedAt
  fimMetrics.requestCount += 1
  fimMetrics.latencyMs.push(durationMs)
  fimReportLatency.push(durationMs)
  if (fimMetrics.latencyMs.length > 100) fimMetrics.latencyMs.shift()
  if (result.fromCache) fimMetrics.cacheHitCount += 1
  if (result.cancelled) fimMetrics.cancellationCount += 1
  if (!result.completion && !result.cancelled) fimMetrics.failureCount += 1
  if (result.completion) fimMetrics.suggestionCount += 1
  if (result.model) fimReportModel = result.model
  fimMetrics.last = {
    durationMs,
    fromCache: result.fromCache,
    cancelled: result.cancelled,
    language: result.language,
  }
  if (typeof window !== 'undefined') window.__ihuiFimMetrics = fimMetrics
  scheduleFimReport()
}

export type MonacoInlineCompletionsProvider = {
  provideInlineCompletions(
    model: MonacoModel,
    position: MonacoPosition,
    context: MonacoInlineCompletionContext,
    token: MonacoCancellationToken,
  ): Promise<MonacoInlineCompletions | null | undefined>
  freeInlineCompletions(completions: MonacoInlineCompletions): void
}

export type MonacoNamespace = {
  editor: {
    DefineTheme(opts: unknown): void
    registerInlineCompletionsProvider(
      languageId: string,
      provider: MonacoInlineCompletionsProvider,
    ): { dispose(): void }
  }
  /** LSP 四核心注册入口(0-4c,语言选择器 '*' 全量注册,失败静默降级) */
  languages?: {
    registerHoverProvider(
      languageSelector: string,
      provider: {
        provideHover(
          model: MonacoModel,
          position: MonacoPosition,
          token: MonacoCancellationToken,
        ): Promise<MonacoHover | null> | MonacoHover | null
      },
    ): { dispose(): void }
    registerDefinitionProvider(
      languageSelector: string,
      provider: {
        provideDefinition(
          model: MonacoModel,
          position: MonacoPosition,
          token: MonacoCancellationToken,
        ): Promise<MonacoLocationLink[] | null> | MonacoLocationLink[] | null
      },
    ): { dispose(): void }
    registerReferenceProvider(
      languageSelector: string,
      provider: {
        provideReferences(
          model: MonacoModel,
          position: MonacoPosition,
          context: { includeDeclaration: boolean },
          token: MonacoCancellationToken,
        ): Promise<MonacoLocationLink[] | null> | MonacoLocationLink[] | null
      },
    ): { dispose(): void }
  }
  /** MarkerSeverity 数值常量(Error=8 / Warning=4 / Info=2 / Hint=1) */
  MarkerSeverity?: { Hint: number; Info: number; Warning: number; Error: number }
}

/** Monaco hover 返回结构(markdown 字符串数组) */
type MonacoHover = {
  contents: Array<{ value: string }>
  range?: MonacoRange
}

/** Monaco 通用 range(1-based) */
type MonacoRange = {
  startLineNumber: number
  startColumn: number
  endLineNumber: number
  endColumn: number
}

/** Monaco definition/references 跳转目标(uri + range) */
type MonacoLocationLink = {
  uri: { toString(): string }
  range: MonacoRange
}

/** 路径归一化(Windows 反斜杠 → '/',供 LSP 跨文件匹配) */
export function normPath(p: string): string {
  return p.replace(/\\/g, '/')
}

/** 落点文件与当前文件是否同一(一侧绝对路径、一侧仓库相对路径时按后缀匹配) */
export function sameRevealTarget(cur: string, target: string): boolean {
  if (!cur) return false
  return cur === target || cur.endsWith('/' + target) || target.endsWith('/' + cur)
}

/** LspLocation(后端 relpath + 1-based)→ Monaco range(同文件跳转) */
export function locToMonacoRange(loc: {
  line: number
  column: number
  endLine?: number
  endColumn?: number
}): MonacoRange {
  return {
    startLineNumber: loc.line,
    startColumn: loc.column,
    endLineNumber: loc.endLine ?? loc.line,
    endColumn: loc.endColumn ?? loc.column + 1,
  }
}

/** LSP severity 字符串(Error/Warning/Info/Hint)→ Monaco MarkerSeverity 数值 */
export function severityToMarker(
  sev: string,
  ms: { Hint: number; Info: number; Warning: number; Error: number } | undefined,
): number {
  switch (sev.toLowerCase()) {
    case 'error':
      return ms?.Error ?? 8
    case 'warning':
      return ms?.Warning ?? 4
    case 'info':
    case 'information':
      return ms?.Info ?? 2
    case 'hint':
      return ms?.Hint ?? 1
    default:
      return ms?.Warning ?? 4
  }
}

export type MonacoSelection = {
  startLineNumber: number
  startColumn: number
  endLineNumber: number
  endColumn: number
}

/** /ai/llm/fim 响应体(2026-09-07 升级,fetchApi 已解包 {code,message,data} 外层,失败静默降级) */
export interface FimCompletionData {
  completion?: string
  /** 后端实际使用的模型 id(auto 路由结果,用于按模型聚合接受率) */
  model?: string
}

/** 命令式入口(ref 暴露):把落点写入 pendingReveal,目标文件内容就绪后揭示到行 */
export interface CodeEditorHandle {
  /**
   * 揭示到 file 的 line/column(1-based)。
   * file 与当前打开文件同一(允许一侧为绝对路径)且内容已就绪时立即 setPosition + reveal,
   * 否则留在 pendingReveal,待 value/filePath effect 在内容加载后消费。
   */
  revealAt(file: string, line: number, column?: number): void
}

export interface CodeEditorProps {
  value: string
  language?: string
  /** 命令式入口(React 19 ref as prop) */
  ref?: React.Ref<CodeEditorHandle>
  onChange?: (value: string) => void
  onSelectionChange?: (selection: MonacoSelection, selectedText: string) => void
  onMount?: (editor: MonacoEditorInstance, monaco: MonacoNamespace) => void
  fontSize?: number
  className?: string
  /** 只读模式(默认 false) */
  readOnly?: boolean
  /** placeholder(显示在编辑器空白处,Monaco 无原生支持,实现为 overlay) */
  placeholder?: string
  /** 显示 minimap(默认 false,满足 AGENTS.md §4 compact 约束) */
  showMinimap?: boolean
  /** 文件路径(提供时启用断点 gutter:点击行号左侧槽位 toggle 断点,与调试面板共享 store) */
  filePath?: string
  /** 工作区根路径(0-4c:提供 filePath+workspacePath 时启用 LSP hover/definition/references/diagnostics) */
  workspacePath?: string
  /** LSP 跨文件跳转回调(definition 落在其他文件时由宿主打开;编辑器记录 pendingReveal 待内容加载后揭示) */
  onOpenLocation?: (loc: { file: string; line: number; column: number }) => void
  /**
   * 行级归因(逐行来源数组,索引 0 = 第 1 行):'ai' 行画蓝底、'ai-then-human' 行画琥珀底,
   * 'human' 不着色。数据来自 @ihui/shared/attribution,组件只负责渲染,不做任何归属推断。
   */
  attributionSources?: readonly AttributionSource[]
  /** 归因标记显隐开关(UI 可关闭;关闭时不产生任何 decoration) */
  attributionVisible?: boolean
  /** 行级归因提示文案(AI 写入未改) */
  attributionAiLabel?: string
  /** 行级归因提示文案(AI 写入后经人工改动) */
  attributionAiThenHumanLabel?: string
}

/** Monaco editor 组件的最小 props 类型(用于类型安全的渲染) */
interface MonacoEditorProps {
  height?: string | number
  language?: string
  value?: string
  theme?: string
  onChange?: (value: string | undefined) => void
  onMount?: (editor: unknown, monaco: unknown) => void
  loading?: React.ReactNode
  options?: Record<string, unknown>
}

/** 异步加载 @monaco-editor/react(SSR 安全) */
async function loadMonacoEditor(): Promise<React.ComponentType<MonacoEditorProps>> {
  const mod = await import('@monaco-editor/react')
  return mod.default as React.ComponentType<MonacoEditorProps>
}

export const MonacoEditor = dynamic(loadMonacoEditor, {
  ssr: false,
  loading: () => <div className="p-2 text-label text-muted-foreground">Loading editor...</div>,
})