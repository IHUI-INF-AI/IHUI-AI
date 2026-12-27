// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FilePlus2, FileDiff, FileX2, FileText } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { type StreamStatus } from '@/components/chat/stream/stream-ui'
import { type ImagePreviewItem } from '@/components/media'
import type { InlineDiffInfo } from './types'
import type { DiffApplyStatus } from '@/stores/chat'
import { Loading, Button } from '@ihui/ui-react'

export interface ToolCallCardProps {
  toolName: string
  args: Record<string, unknown>
  result?: unknown
  status: 'running' | 'success' | 'error' | 'cancelled'
  duration?: number
  error?: string
  /** 多轮 tool loop 轮次(>1 时显示"第N轮"徽章) */
  iteration?: number
  /** edit_file/write_file 关联的 Inline Diff 信息(显式传入优先;否则从 args 推导) */
  diffInfo?: InlineDiffInfo
  /** Inline Diff Apply 工作流状态 */
  applyStatus?: DiffApplyStatus
  /** Apply 失败时的错误信息 */
  applyError?: string
  /** Accept 回调(由父组件绑定 messageId + toolCallId) */
  onApply?: () => void
  /** Reject 回调(由父组件绑定 messageId + toolCallId) */
  onReject?: () => void
  /** W5(2026-09-18 立):hunk 级部分应用回调,入参为已接受 hunk 重组后的最终内容 */
  onApplyPartial?: (newContent: string) => Promise<void>
  /** 后端重复调用检测命中时标记(渲染"已跳过"徽章) */
  repeated?: boolean
  /** P3 #30(2026-09-16 立):工具调用 id,随 diff 评审意见记录便于回溯哪次改动 */
  toolCallId?: string
  /** 工具瞬时失败自动重试次数(L5-8,>0 时显示"重试N次"徽章) */
  retryCount?: number
  /** D113:文件写类工具流中 diff 预览(tool-delta 帧;仅 running 态渲染) */
  partialDiff?: string
  /** 2026-11-05:工具入参逐分片渐进渲染的当前最好可用部分对象(仅 running 态渲染)。
   * 与 partialDiff 语义不同:后者是工具执行期 diff 正文,本字段是工具**入参**的构建过程;
   * argsComplete 到达或 tool-result 到达即清 undefined,正式 args 渲染一行不动。 */
  partialArgs?: Record<string, unknown>
  /** 2026-11-05:入参仍在流式构建中(部分参数预览块的开关)。 */
  argsStreaming?: boolean
  /** G-68 回退预判三态(D53 一并实施):本次工具调用回退时的文件影响面。
   *  不传时从 diffInfo 自动推导(新建文件→added,有 diff→modified);删除只能显式传入,
   *  diff 卡天然表达不了"文件将被删"。 */
  rollbackState?: RollbackPreviewState
  /** 失败错误分类(L5-8:timeout/connection/http_5xx/http_4xx/unknown,错误时显示徽章) */
  errorType?: string
  /** image_generation 工具返回的图片 URL(优先于 result 渲染) */
  imageUrl?: string
  /**
   * D64 ②(2026-09-25 补挂):同消息内的全部图片画廊,由宿主注入(本卡不自行收集附件,
   * 避免第二套聚合)。长度 > 1 且当前图确在画廊内 ⇒ ImageResultBlock 升级为统一图片画廊
   * (翻页 /「第 N·M 张」/ 缩放档位 / 保存与复制成败,判据全走 element-pack);
   * 不传、单图或当前图不在画廊内 ⇒ 渲染与改前逐字一致。
   */
  gallery?: readonly ImagePreviewItem[]
  /** 本工具调用的图片在 gallery 内的下标(0 基;不传由渲染件按 URL 定位) */
  galleryIndex?: number
  /** 翻页受控回报(宿主记账用;FilePreview 是受控组件,不回报则点了不动) */
  onGalleryIndexChange?: (index: number) => void
  /** music_generation 工具返回的音频 URL(优先于 result 渲染,渲染 <audio> 播放器) */
  audioUrl?: string
  /** video_generation 工具返回的视频 URL(优先于 result 渲染,渲染 <video> 播放器) */
  videoUrl?: string
  /** 异步长任务 task_id(2026-09-09 立):媒体工具提交成功但产物未就绪时,渲染"任务进行中" */
  taskId?: string
  /** g12(2026-11-15):read_image 缩略图 data URL(SSE tool-result 顶层)。
   * 仅 success 且非空时在结果 JSON 上方渲染;点击新窗看原图,不进媒体画廊。 */
  imagePreview?: string
  /** summarize_artifacts 工具返回的摘要数据(优先于 result 渲染) */
  summaryData?: {
    plans?: Array<{ id: string; title: string; status: string; steps?: string[] }>
    sources?: Array<{ type: string; ref: string; accessed_at?: string }>
    artifacts?: Array<{ type: string; path: string; created_at?: string }>
    tool_calls_summary?: { total: number; by_tool: Record<string, number> }
  }
  /** 2026-07-31 立,AI 对话可视化深度接入:工具来源标识
   *  - builtin: 内置工具(read_file/edit_file 等核心工具集)
   *  - plugin: 插件工具(browser_xxx/computer_xxx 等 PLUGIN_ID_TO_TOOLS 映射)
   *  - mcp: MCP server 注册的外部工具(serverId/serverName 必填) */
  serverSource?: 'builtin' | 'plugin' | 'mcp'
  /** MCP server ID(serverSource='mcp' 时显示,如 'context7' / 'filesystem' / 'github') */
  serverId?: string
  /** MCP server 显示名(serverSource='mcp' 时显示,如 'Context7 MCP') */
  serverName?: string
}

/** 工具原始状态 → 活动行统一状态词汇(全消息流只有这五种) */

export const STREAM_STATUS: Record<ToolCallCardProps['status'], StreamStatus> = {
  running: 'running',
  success: 'success',
  error: 'error',
  cancelled: 'skipped',
}

/** 失败分类 → taskStatus 里的本地化文案键。此前直接把 timeout/http_4xx 甩在界面上 */
export const ERROR_TYPE_KEYS: Record<string, string> = {
  timeout: 'errorTimeout',
  http_4xx: 'errorHttp4xx',
  http_5xx: 'errorHttp5xx',
  connection: 'errorConnection',
  cancelled: 'errorCancelled',
}

/** edit_file / write_file 工具名命中即渲染 InlineDiffCard */
export const DIFF_TOOL_NAMES = new Set(['edit_file', 'write_file'])

/** image_generation / image_edit 工具名命中即渲染 <img>(2026-09-09 改图产物同走图片渲染) */
export const IMAGE_TOOL_NAMES = new Set(['image_generation', 'image_edit'])

/** music_generation / voice_tts 工具名命中即渲染 <audio> 播放器(edge-tts,2026-09-08) */
export const AUDIO_TOOL_NAMES = new Set(['music_generation', 'voice_tts'])

/** video_generation 工具名命中即渲染 <video> 播放器,2026-09-08 */
export const VIDEO_TOOL_NAMES = new Set(['video_generation'])

/** summarize_artifacts 工具名命中即渲染聚合视图 */
export const SUMMARY_TOOL_NAMES = new Set(['summarize_artifacts'])

/**
 * D134(2026-09-29)命令族名单 —— 工具名判定依据(HEAD 面取证):
 *  - run_command:注册面真实工具(apps/ai-service mcp_server MCPTool,input_schema required ["command"]);
 *  - execute_command:llm.py 别名归一(execute_command → run_command)的历史名,旧流/日志仍可见;
 *  - run_shell / shell_command:llm.py `_TERMINAL_TOOL_NAMES` 引擎侧终端等价名。
 * 摘要只认 args.command 字符串(注册面唯一命令形参),取不到则回退 JSON 展示。
 */
export const COMMAND_TOOL_NAMES: ReadonlySet<string> = new Set([
  'run_command',
  'execute_command',
  'run_shell',
  'shell_command',
])

/**
 * D134(2026-09-29)删除族名单 —— 工具名判定依据(HEAD 面取证):
 *  - delete_file:ai-service llm.py 高危档 + `_DELEGATE_ONLY_TOOLS` 名单;shared 层
 *    FILE_WRITE_TOOLS 同收该名;args 形状 {path, recursive}(guardian_review / deliverables 用例一致);
 *  - rm/mv 等删除动作在 run_command 白名单中禁行,git_operations 属 git 族,均不入删除族。
 */
export const DELETE_TOOL_NAMES: ReadonlySet<string> = new Set(['delete_file'])

/** 删除族目标路径取材键(多键名兼容,与 shared pickFilePath 同思路) */
export const DELETE_PATH_KEYS = ['path', 'file_path', 'filePath', 'target'] as const

/** 引用溯源标签展示上限(防止 hits 过多时刷屏) */
export const MAX_CITATIONS = 8

/**
 * G-68 回退预判三态(D53 一并实施,2026-09-23 立)。
 * added=将被添加 / modified=将修改 / deleted=将删除。
 * 文案键(ai.toolCall.rollbackAdded/rollbackModified/rollbackDeleted)由主 agent 统一入词表,
 * 本任务只引用不建键(见交付物词表键清单)。
 */
type RollbackPreviewState = 'added' | 'modified' | 'deleted'

/** 回退态归一:显式传入优先;否则有 diff 时新建文件→added、有旧内容→modified;无 diff 返回 null(不渲染)。 */
export function resolveRollbackPreviewState(args: {
  rollbackState?: RollbackPreviewState
  isNewFile?: boolean
  hasDiff: boolean
}): RollbackPreviewState | null {
  if (args.rollbackState) return args.rollbackState
  if (!args.hasDiff) return null
  return args.isNewFile ? 'added' : 'modified'
}

const ROLLBACK_BADGE_STYLE: Record<
  RollbackPreviewState,
  { chip: string; key: 'rollbackAdded' | 'rollbackModified' | 'rollbackDeleted'; testId: string }
> = {
  added: {
    chip: 'bg-green-500/10 text-green-700 dark:text-green-400',
    key: 'rollbackAdded',
    testId: 'rollback-badge-added',
  },
  modified: {
    chip: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    key: 'rollbackModified',
    testId: 'rollback-badge-modified',
  },
  deleted: {
    chip: 'bg-red-500/10 text-red-700 dark:text-red-400',
    key: 'rollbackDeleted',
    testId: 'rollback-badge-deleted',
  },
}

const ROLLBACK_BADGE_ICON: Record<RollbackPreviewState, typeof FilePlus2> = {
  added: FilePlus2,
  modified: FileDiff,
  deleted: FileX2,
}

/** G-68 回退三态徽章:图标(lucide)+ 文案,色调按 added/modified/deleted 区分。 */
export function RollbackPreviewBadge({ state }: { state: RollbackPreviewState }) {
  const t = useTranslations('ai.toolCall')
  const style = ROLLBACK_BADGE_STYLE[state]
  const Icon = ROLLBACK_BADGE_ICON[state]
  return (
    <span
      data-testid={style.testId}

      className={`inline-flex h-5 items-center gap-1 rounded-md border border-line-container px-1.5 pt-[calc(var(--spacing-2xs)_-_1px)] text-size-badge font-medium leading-none ${style.chip}`}
    >
      <Icon className="h-3 w-3" />
      <span>{t(style.key)}</span>
    </span>
  )
}

/** 从工具结果中提取引用溯源列表(citations)。
 *  兼容两种后端结构:
 *   1) 结果对象顶层直接含 citations: string[](如 MCP 工具返回结构化对象)
 *   2) 结果对象含 hits: Array<{ citations?: string[] }>(knowledge_lookup 聚合格式)
 *  result 为字符串时先尝试 JSON.parse,失败视为无引用。
 *  返回去重保序后的非空字符串列表(无引用返回空数组,不影响现有渲染)。 */
export function extractCitations(result: unknown): string[] {
  let data: unknown = result
  if (typeof result === 'string') {
    try {
      data = JSON.parse(result)
    } catch {
      return []
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return []

  const obj = data as Record<string, unknown>
  const out: string[] = []

  // 顶层 citations
  if (Array.isArray(obj.citations)) {
    for (const c of obj.citations) {
      if (typeof c === 'string' && c.trim()) out.push(c.trim())
    }
  }

  // hits 数组逐项收集 citations(knowledge_lookup 聚合格式)
  if (Array.isArray(obj.hits)) {
    for (const hit of obj.hits) {
      if (!hit || typeof hit !== 'object' || Array.isArray(hit)) continue
      const citations = (hit as Record<string, unknown>).citations
      if (!Array.isArray(citations)) continue
      for (const c of citations) {
        if (typeof c === 'string' && c.trim()) out.push(c.trim())
      }
    }
  }

  // 上限此前硬切在这里(截断即丢,D81 第④项点名的那一型):
  // 现在返回全量去重结果,折叠由 CitationsBlock 用「来源」按钮负责展开,完整内容可达。
  return Array.from(new Set(out))
}

/** 提取图表 Artifact 路径(generate_chart 等返回本地 .html 产物)。
 *  仅接受以 .html 结尾的 file_path(单文件 ECharts HTML)。
 *  P1-1(2026-09-01):优先读取 relative_path(相对项目根,如 tmp/charts/xxx.html),
 *  用于换取签名 token 走 iframe 预览;仅在命中白名单目录前缀且 .html 时返回。
 *  返回 { filePath, fileName, relativePath? },不匹配时返回 null。 */
export function extractChartArtifact(
  result: unknown,
): { filePath: string; fileName: string; relativePath?: string } | null {
  let data: unknown = result
  if (typeof result === 'string') {
    try {
      data = JSON.parse(result)
    } catch {
      return null
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null

  const obj = data as Record<string, unknown>
  const filePath = obj.file_path
  if (typeof filePath !== 'string' || !filePath.trim()) return null
  if (!filePath.trim().toLowerCase().endsWith('.html')) return null

  const fileName = filePath.trim().split(/[\\/]/).pop() || filePath.trim()

  // P1-1:relative_path 仅在白名单目录(tmp/charts、tmp/artifacts)内才可用,
  // 后端签名 token 对白名单外相对路径返回 400,前端直接降级为路径卡片。
  const rawRelative = obj.relative_path
  let relativePath: string | undefined
  if (typeof rawRelative === 'string' && rawRelative.trim().toLowerCase().endsWith('.html')) {
    const norm = rawRelative.trim().replace(/\\/g, '/')
    if (norm.startsWith('tmp/charts/') || norm.startsWith('tmp/artifacts/')) {
      relativePath = norm
    }
  }

  return { filePath: filePath.trim(), fileName, relativePath }
}

/** 提取工具输出工件指针(2026-11-20,对标 WorkBuddy 的 artifact 挂载面)。
 *
 *  后端 `tool_output_artifacts.maybe_spill_tool_output` 在输出被裁剪时把完整正文落为
 *  工件,并在 result 里带 `artifactId`(32 位小写 hex)与 `originalChars`。前端据此
 *  按需换一条 10 分钟签名链接,让"模型只看到头尾"的输出仍可被人完整查看。
 *  形状不符一律返回 null —— 不猜、不拼路径(工件 id 命中不了就当作没有)。 */
export function extractToolArtifact(
  result: unknown,
): { artifactId: string; originalChars?: number } | null {
  let data: unknown = result
  if (typeof result === 'string') {
    try {
      data = JSON.parse(result)
    } catch {
      return null
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const obj = data as Record<string, unknown>
  const id = obj.artifactId
  if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) return null
  const rawChars = obj.originalChars
  return {
    artifactId: id,
    originalChars: typeof rawChars === 'number' && rawChars > 0 ? rawChars : undefined,
  }
}

/** 工具输出工件挂载块:卡片内直接预览 + 外链兜底(点击时才换 token,不做逐卡预取)。
 *
 *  预览走 `f/{token}?format=json` 分页(与 text 分支同一个读页原语),只追加不重取;
 *  换链接/换页失败(未登录 / 已过期 / 工件被清)统一降级为"打开失败",不静默当成功;
 *  外链带 noopener/noreferrer,避免工件页拿到本站 window.opener。 */
export function ToolArtifactMountBlock({
  artifactId,
  originalChars,
}: {
  artifactId: string
  originalChars?: number
}) {
  const t = useTranslations('ai.toolCall')
  const [tokenPath, setTokenPath] = React.useState<string | null>(null)
  const [preview, setPreview] = React.useState('')
  const [nextOffset, setNextOffset] = React.useState<number>(0)
  const [busy, setBusy] = React.useState<'idle' | 'loading' | 'fetching'>('idle')
  const [failed, setFailed] = React.useState(false)

  const ensureToken = React.useCallback(async (): Promise<string | null> => {
    if (tokenPath) return tokenPath
    const res = await fetchApi<{ token: string; url: string; expires_in: number }>(
      `/api/artifacts/tool/token?artifact_id=${encodeURIComponent(artifactId)}`,
    )
    if (!res.success || !res.data?.url) return null
    setTokenPath(res.data.url)
    return res.data.url
  }, [artifactId, tokenPath])

  const loadPage = React.useCallback(async (path: string, offset: number) => {
    const res = await fetchApi<{
      content: string
      next: number
      complete: boolean
      totalChars: number
    }>(`${path}?offset=${offset}&format=json`)
    if (!res.success || !res.data) return false
    setPreview((prev) => (prev ? `${prev}\n${res.data!.content}` : res.data!.content))
    setNextOffset(res.data!.next)
    return true
  }, [])

  const handlePreview = React.useCallback(() => {
    setFailed(false)
    setBusy('loading')
    void ensureToken().then(async (path) => {
      if (!path) {
        setBusy('idle')
        setFailed(true)
        return
      }
      setBusy('fetching')
      const ok = await loadPage(path, 0)
      setBusy('idle')
      if (!ok) setFailed(true)
    })
  }, [ensureToken, loadPage])

  const handleMore = React.useCallback(() => {
    if (!tokenPath) return
    setBusy('fetching')
    void loadPage(tokenPath, nextOffset).then((ok) => {
      setBusy('idle')
      if (!ok) setFailed(true)
    })
  }, [tokenPath, nextOffset, loadPage])

  const handleOpen = React.useCallback(() => {
    setFailed(false)
    void ensureToken().then((path) => {
      if (!path) {
        setFailed(true)
        return
      }
      window.open(path, '_blank', 'noopener,noreferrer')
    })
  }, [ensureToken])

  const expanded = preview.length > 0

  return (
    <div className="rounded-md bg-muted/20 px-2 py-1.5">
      <div className="flex items-center gap-1.5">
        <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="text-size-badge font-medium text-muted-foreground">
          {t('toolOutputArtifact')}
          {originalChars ? ` · ${originalChars} chars` : ''}
        </span>
        <Button
          variant="ghost"
          size="xs"
          data-testid="tool-artifact-preview"
          disabled={busy !== 'idle'}
          onClick={handlePreview}
          className="ml-auto h-auto gap-1 px-1.5 py-0.5 text-size-badge font-medium text-primary hover:bg-primary/5 hover:text-primary [&_svg]:size-3"
        >
          {busy === 'loading' ? (
            <Loading iconOnly size="md" className="h-3 w-3" />
          ) : (
            <FileText className="h-3 w-3" />
          )}
          {t('toolOutputPreview')}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          data-testid="tool-artifact-open"
          disabled={busy !== 'idle'}
          onClick={handleOpen}
          className="h-auto gap-1 px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground hover:bg-primary/5 hover:text-muted-foreground [&_svg]:size-3"
        >
          <ExternalLink className="h-3 w-3" />
          {t('toolOutputOpen')}
        </Button>
      </div>
      {expanded && (
        <pre
          data-testid="tool-artifact-preview-body"
          className="mt-1 max-h-[320px] overflow-auto rounded-md bg-background p-2 text-size-caption leading-relaxed whitespace-pre-wrap break-all"
        >
          {preview}
        </pre>
      )}
      {(expanded || failed) && (
        <div className="mt-1 flex items-center gap-2">
          {expanded && nextOffset > 0 && (
            <Button
              variant="ghost"
              size="xs"
              data-testid="tool-artifact-more"
              disabled={busy !== 'idle'}
              onClick={handleMore}
              className="h-auto gap-1 px-1.5 py-0.5 text-size-badge font-medium text-primary hover:bg-primary/5 hover:text-primary [&_svg]:size-3"
            >
              {busy === 'fetching' ? <Loading iconOnly size="md" className="h-3 w-3" /> : null}
              {t('toolOutputMore')}
            </Button>
          )}
          <p className="text-size-badge text-muted-foreground/70">
            {failed
              ? t('toolOutputOpenFailed')
              : nextOffset > 0
                ? t('toolOutputHint')
                : t('toolOutputEnd')}
          </p>
        </div>
      )}
    </div>
  )
}

/** W13(2026-09-13 立):从引用文本中提取首个 http(s) URL。
 *  knowledge_lookup 等后端 citations 是纯字符串(如 "知识卡片: 标题 https://..."),
 *  提取后该条渲染为可点击外链(target=_blank + rel),无 URL 时维持纯文本 chip。 */
