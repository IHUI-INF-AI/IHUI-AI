// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  FileSearch,
  Globe,
  FilePen,
  Plus,
  Minus,
  Clock,
  Terminal,
  SquarePen,
  FolderTree,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { FoldableSection, formatDuration } from './foldable-section'
import { ShowMoreList } from './show-more-list'
import { ACTIVITY_VIRTUAL_THRESHOLD } from './activity-virtual-window'
import { ConnectorGroupSection } from './connector-group-section'
import { CATEGORY_STREAM_KIND, resolveToolCategory } from './tool-category'
import { streamKindIcon } from '@/components/chat/stream/stream-ui'
import { FILE_WRITE_TOOLS, fileDirname, pickFilePath, toolDisplayKey } from '@ihui/shared/chat'
import { useAnalytics } from '@/hooks/use-analytics'
import {
  aggregateCategoryRuns,
  summarizeCategoriesByTool,
  readFoldPolicyMode,
  resolveCategoryInitialOpen,
  FOLD_POLICY_EVENT,
  type CategoryRun,
  type FoldPolicyInput,
  type FoldPolicyMode,
} from '@/components/chat/message-list/fold-policy'
import type { ToolCallSummary } from '@ihui/types/ai'

/**
 * ToolCallSummaryCard — 工具调用汇总卡片(2026-07-31 立,AI 对话可视化深度接入)
 *
 * 用户痛点:"工具调用状态、搜索文件几个、搜索网页几个、改了多少代码、改了几个文件这种都要有提示显示"
 *
 * 数据来源:
 * - 优先用 SSE tool-summary 事件聚合结果(message.toolCallSummary,后端聚合)
 * - 缺失时降级从前端 toolCalls 数组本地聚合(deriveToolSummary)
 *
 * UI 设计:
 * - 折叠态:在消息气泡底部显示一行统计 chip(🔍 N / 🌐 N / ✏️ N / +N -N / ⏱ 1.2s)
 * - 展开态:完整 6 项统计 + 工具分类列表(toolsByCategory)
 * - inline 到 AI 回复末尾(不依赖 popover,提升信息可见性)
 */
interface ToolCallSummaryCardProps {
  /** SSE tool-summary 事件聚合结果(message.toolCallSummary)
   *  缺失时,可选传入 toolCalls 数组本地聚合 */
  summary?: ToolCallSummary
  /** 本地 toolCalls 数组(后端未发 tool-summary 时降级聚合)
   *  - 优先级低于 summary prop(summary 非空时直接用)
   *  - 仅当 summary 为 undefined 时才用本地聚合
   *  - status 可选:运行时携带工具状态(running/success/failed),用于 fingerprint
   *  - durationMs 可选:本地聚合总耗时(W11 起与后端 totalDurationMs 口径一致) */
  toolCalls?: Array<{
    toolName: string
    args?: Record<string, unknown>
    status?: string
    durationMs?: number
    /** 连接器来源(D81 ⑤ 分组用):仅 mcp / plugin 两类会进连接器分组段 */
    serverSource?: string
    serverId?: string
    serverName?: string
  }>
  /** 是否流式中(流式时折叠态显示 "统计中..." 提示,完成后显示数字) */
  isStreaming?: boolean
  'data-testid'?: string
}

// ─── 工具名分类常量(与后端 ai-service/app/routers/llm.py 的 _build_tool_summary 对齐) ──

const FILE_SEARCH_TOOLS = new Set(['read_file', 'search_codebase', 'file_search', 'list_dir'])
const WEB_SEARCH_TOOLS = new Set(['web_search', 'search_web', 'fetch_url'])
// edit_file/file_edit 双写:后端 llm.py 用 file_edit,前端历史用 edit_file,取并集对齐
const FILE_MODIFY_TOOLS = new Set([
  'edit_file',
  'file_edit',
  'write_file',
  'create_file',
  'delete_file',
])

// ─── 本地聚合降级实现(后端未发 tool-summary 时使用) ──

/**
 * 按 Python str.splitlines() 口径切分行(W11 修复:对齐后端 llm.py 的算法,
 * 覆盖 \r\n / \r / \n / \v / \f / \u001c / \u001d / \u001e / \u0085 / \u2028 / \u2029,
 * 并去除末尾空行)。
 * G-415/A9 修复(2026-10-02):补 \u001c\u001d\u001e 三个行边界码位 —— Python 把
 * FS/GS/RS 当行边界而旧正则不认,实测 venv py 对 'a\x1cb' 得 2 行、本函数得 1 行。
 * 快照表钉在 __tests__/tool-call-summary-line-stats.test.tsx(Python 侧同表:
 * apps/ai-service/tests/test_splitlines_parity.py),一侧改动另一侧必红。
 */
export function pySplitLines(s: string): string[] {
  const parts = s.split(/\r\n|\r|\n|\u000B|\u000C|\u001C|\u001D|\u001E|\u0085|\u2028|\u2029/)
  if (parts.length > 0 && parts[parts.length - 1] === '') parts.pop()
  return parts
}

/**
 * 从单个 tool_call 的 args 提取新增行数(W11 修复:原降级路径恒写 0,
 * 现复刻后端 ai-service/app/routers/llm.py calculate_added_lines 的口径):
 * - diff 字符串:统计以 + 开头但非 +++ 的行(unified diff added 行)
 * - content 字符串:整体写入,全部算 added(write_file)
 * - new_string 字符串:统计行数(file_edit)
 */
export function calculateAddedLines(args: Record<string, unknown> | undefined): number {
  if (!args) return 0
  const diff = args['diff']
  if (typeof diff === 'string' && diff) {
    return pySplitLines(diff).filter((l) => l.startsWith('+') && !l.startsWith('+++')).length
  }
  const content = args['content']
  if (typeof content === 'string' && content) return pySplitLines(content).length
  const newString = args['new_string']
  if (typeof newString === 'string' && newString) return pySplitLines(newString).length
  return 0
}

/**
 * 从单个 tool_call 的 args 提取删除行数(复刻后端 calculate_deleted_lines 口径):
 * - diff 字符串:统计以 - 开头但非 --- 的行(unified diff deleted 行)
 * - old_string 字符串:统计行数(file_edit)
 * - content 整体写入无删除 → 0
 */
export function calculateDeletedLines(args: Record<string, unknown> | undefined): number {
  if (!args) return 0
  const diff = args['diff']
  if (typeof diff === 'string' && diff) {
    return pySplitLines(diff).filter((l) => l.startsWith('-') && !l.startsWith('---')).length
  }
  const oldString = args['old_string']
  if (typeof oldString === 'string' && oldString) return pySplitLines(oldString).length
  return 0
}

function deriveToolSummary(
  toolCalls: Array<{
    toolName: string
    args?: Record<string, unknown>
    status?: string
    durationMs?: number
  }>,
): ToolCallSummary {
  const toolsByCategory: Record<string, number> = {}
  let filesSearched = 0
  let webSearched = 0
  const modifiedFiles = new Set<string>()
  const touchedDirs = new Set<string>()
  let edits = 0
  let terminalCommands = 0
  let linesAdded = 0
  let linesDeleted = 0
  let totalDurationMs = 0

  for (const tc of toolCalls) {
    const name = tc.toolName
    toolsByCategory[name] = (toolsByCategory[name] ?? 0) + 1
    if (FILE_SEARCH_TOOLS.has(name)) filesSearched++
    if (WEB_SEARCH_TOOLS.has(name)) webSearched++
    // 新增三档(2026-10-29)全部接到**既有映射**,不另立工具名清单(§0.6):
    // - 编辑次数 = 共享层写类白名单 `FILE_WRITE_TOOLS` 的命中数(动作粒度),与下面
    //   `filesModified`(文件粒度,`FILE_MODIFY_TOOLS` 镜像后端 llm.py 口径)正交;
    //   两个集合是**包含关系**(本地 ⊂ 共享,漂移由 __tests__ 的包含断言钉住),
    //   不是两把各说各话的尺子;
    // - 命令数 = 类目表 `command` 档(`run_command` / `shell` / `exec` … 已在 EXACT_MAP 单点定义);
    // - 目录数 = 文件类调用取所在目录后的唯一集合(路径键归一复用共享层 `pickFilePath`)。
    const category = resolveToolCategory(name)
    if (FILE_WRITE_TOOLS.has(name)) edits++
    if (category === 'command') terminalCommands++
    if (category.startsWith('file_')) {
      const dir = fileDirname(pickFilePath(tc.args))
      if (dir) touchedDirs.add(dir)
    }
    if (FILE_MODIFY_TOOLS.has(name)) {
      const fp = tc.args?.['file_path'] ?? tc.args?.['path']
      if (typeof fp === 'string' && fp) modifiedFiles.add(fp)
      linesAdded += calculateAddedLines(tc.args)
      linesDeleted += calculateDeletedLines(tc.args)
    }
    totalDurationMs += tc.durationMs ?? 0
  }

  return {
    filesSearched,
    webSearched,
    filesModified: modifiedFiles.size,
    linesAdded,
    linesDeleted,
    toolsByCategory,
    totalCalls: toolCalls.length,
    totalDurationMs: totalDurationMs > 0 ? totalDurationMs : undefined,
    directories: touchedDirs.size,
    edits,
    terminalCommands,
  }
}

// ─── 统计项 chip 配置 ──

interface StatChipConfig {
  key: string
  Icon: React.ComponentType<{ className?: string }>
  value: number
  label: string
  /** 值为 0 时是否隐藏(默认隐藏,避免无意义展示) */
  hideOnZero?: boolean
  /**
   * 仅「数值」的语义色(增绿/减红这种有方向的语义),**不作用于图标**。
   * 2026-11-21 统一档:此前这里叫 colorClass 且作用在整个 chip 上,于是每个统计项
   * 各配一色(blue/cyan/amber/violet/orange/sky/emerald/rose)⇒ 同一行里图标颜色
   * 参差,与过程行「图标恒墨色、只有 error 才红」的标准直接冲突。装饰性配色一律撤销。
   */
  valueClass?: string
}

/** 单个统计 chip(折叠态一行显示) */
function StatChip({
  Icon,
  value,
  label,
  hideOnZero = true,
  valueClass,
  testId,
}: {
  Icon: React.ComponentType<{ className?: string }>
  value: number
  label: string
  hideOnZero?: boolean
  valueClass?: string
  testId: string
}) {
  if (hideOnZero && value === 0) return null
  return (
    <Tooltip content={label}>
      <span
        className="inline-flex h-4 min-w-4 shrink-0 items-center gap-1 rounded-md bg-muted/50 px-1 text-size-caption leading-none tabular-nums text-foreground"
        aria-label={label}
        data-testid={testId}
      >
        <Icon className="h-3 w-3 text-foreground" aria-hidden />
        <span className={cn('font-medium', valueClass)}>{value}</span>
      </span>
    </Tooltip>
  )
}

/**
 * ToolCallSummaryCard — 工具调用汇总卡片
 *
 * inline 到 AI 回复末尾,显示本轮工具调用统计:
 * - 折叠态:一行 chip 展示 5 项核心统计(文件搜索 / 网页搜索 / 文件修改 / +行 / -行 / 耗时)
 * - 展开态:完整 6 项 + 工具分类列表(toolsByCategory 按调用次数排序)
 */
// ─── D58 类目卡(单个类目 → 一张折叠卡,含折叠点击埋点) ──

type TFn = (key: string, values?: Record<string, string | number>) => string

interface CategoryCardProps {
  run: CategoryRun
  tStatus: TFn
  toolDisplayKeyFn: (toolName: string) => string | null
}

/**
 * CategoryCard — D58 单个类目卡。
 * 沿用既有 FoldableSection(不新建折叠组件),仅在其 onOpenChange 上补折叠点击埋点:
 *   cardType / group_key / children_count 三字段,经既有 useAnalytics 通道上报。
 * 受控展开态由本组件内部 state 维护,用户显式展开/收起即更新,不被任何自动策略覆盖(D21 规则①)。
 *
 * 2026-10-29 接线修正(D58 与 D21 的联动此前是"判据在、消费者为 0"):
 * 原先初值写死 `run.expandStrategy === 'expand'`,于是 'auto' 档的 15 个类目一律按折叠开,
 * 用户在 FoldPolicyButton 里选"强制展开"对类目卡完全无效 —— `fold-policy.ts` 的
 * `resolveCategoryInitialOpen` 正是为这一格准备的正式接口,却全仓零消费。
 * 现改为经它解析,优先级:**用户折叠模式 > 类目档位 > 自适应**。
 * 用户一旦亲手点过,`userToggledRef` 立即接管、策略不再覆盖。
 */
function CategoryCard({ run, tStatus, toolDisplayKeyFn }: CategoryCardProps) {
  const { track } = useAnalytics()
  const tToolCall = useTranslations('ai.toolCall')
  // D21 用户配置:与 MessageItem 同源(readFoldPolicyMode),变更经 FOLD_POLICY_EVENT 广播
  const [foldPolicyMode, setFoldPolicyMode] = React.useState<FoldPolicyMode>(() =>
    readFoldPolicyMode(),
  )
  // 本卡的 D21 三维输入:只看自己这张卡的体量(不借用整条消息的读数,
  // 否则"这一卡很轻"会被消息级重任务拉成折叠)
  const categoryDims = React.useMemo<FoldPolicyInput>(
    () => ({
      contentChars: 0, // 类目卡无正文,字数维恒 0(不参与折叠决策)
      toolCallCount: run.totalCount,
      durationMs: 0, // 类目卡不聚合耗时(耗时归 ToolCallSummaryCard 的 chip 档)
      // 语义维(2026-10-29):把卡内工具名带下去,让"永不折叠例外集"能压过阈值。
      // 判据不在此处复制 —— resolveCategoryInitialOpen → hasNeverFoldTool → isNeverFoldTool 单源。
      toolNames: run.tools.map((tool) => tool.toolName),
    }),
    [run.totalCount, run.tools],
  )
  const userToggledRef = React.useRef(false)
  // 初值经 D21 联动出口解析(优先级:用户模式 > 类目档位 > 自适应)
  const initialOpen = React.useMemo(
    () => resolveCategoryInitialOpen(run.expandStrategy, categoryDims, foldPolicyMode),
    [run.expandStrategy, categoryDims, foldPolicyMode],
  )
  const [open, setOpen] = React.useState(initialOpen)

  // 配置变更广播 ⇒ 重读用户模式
  React.useEffect(() => {
    const sync = () => setFoldPolicyMode(readFoldPolicyMode())
    window.addEventListener(FOLD_POLICY_EVENT, sync)
    return () => window.removeEventListener(FOLD_POLICY_EVENT, sync)
  }, [])

  // 初值变化(用户切模式 / 流式追加把这张卡拉成重任务)时跟随;
  // 用户亲手点过就立即让位 —— 这是 D21 规则① 的机器表达。
  React.useEffect(() => {
    if (!userToggledRef.current) setOpen(initialOpen)
  }, [initialOpen])

  const handleOpenChange = (next: boolean) => {
    userToggledRef.current = true
    setOpen(next)
    // 折叠点击埋点(D58 验收):cardType / group_key / children_count,复用既有通道
    track({
      name: 'tool_category_toggle',
      category: 'ai',
      label: run.categoryKey,
      props: {
        cardType: 'tool_category',
        group_key: run.categoryKey,
        children_count: run.totalCount,
      },
    })
  }

  // 词包键缺失时(主会话统一入库前)回退到类目键,避免 next-intl 抛错中断渲染
  // 2026-11-30:类目标签在 ai.toolCall 下(catTaskMgmt/catOther...),此前用 ai.pane
  // 取词会命中缺失键,界面只剩「文案暂不可用」。
  let title: string
  try {
    title = tToolCall(run.labelKey)
  } catch {
    title = run.categoryKey
  }

  return (
    <FoldableSection
      title={title}
      count={run.countable ? run.totalCount : undefined}
      open={open}
      onOpenChange={handleOpenChange}
      defaultOpen={initialOpen}
      data-testid={`tool-call-category-${run.categoryKey}`}
    >
      <div className="space-y-0.5 rounded-md bg-muted/15 px-2 py-0.5 text-size-caption">
        {run.tools.map((tool, i) => {
          const dk = toolDisplayKeyFn(tool.toolName)
          return (
            <div
              key={`${tool.toolName}-${i}`}
              className="flex items-center justify-between gap-2 text-muted-foreground/70"
            >
              <span className="truncate">{dk ? tStatus(dk) : tool.toolName}</span>
              {tool.count > 1 && (
                <span className="shrink-0 tabular-nums text-muted-foreground/60">
                  ×{tool.count}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </FoldableSection>
  )
}

export const ToolCallSummaryCard = React.memo(function ToolCallSummaryCard({
  summary,
  toolCalls,
  isStreaming = false,
  'data-testid': testId,
}: ToolCallSummaryCardProps) {
  const t = useTranslations('ai.pane')
  const tStatus = useTranslations('taskStatus')

  // toolCalls fingerprint:基于内容(toolName + status)生成稳定字符串。
  // 父级每次 setMessages 会创建新数组引用(即使内容相同),直接依赖 toolCalls 引用
  // 会导致 useMemo 失效 & deriveToolSummary 在每个 token 上重算。改用 fingerprint 比较。
  const toolCallsFingerprint = React.useMemo(() => {
    if (!toolCalls || toolCalls.length === 0) return ''
    return toolCalls.map((tc) => `${tc.toolName}:${tc.status ?? ''}`).join('|')
  }, [toolCalls])

  // 优先用 summary prop,缺失时降级本地聚合。
  // 依赖 fingerprint 而非 toolCalls 引用:内容不变则跳过重算。
  //
  // 2026-10-29 补齐:后端 `_build_tool_summary` 目前只发既有 8 键,新三档
  // (directories / edits / terminalCommands)它不产。若这里直接用 summary,
  // 这三档在真实会话里**永远不出现**(判据接上了、生产面看不见 = 没装车)。
  // 故:两条来源都在时,**只补 summary 缺的键**,已有读数一律不覆盖(后端是权威)。
  // 只剩 summary、没有 toolCalls 时无法补 —— 那就如实不显示,不用 0 冒充。
  const effectiveSummary = React.useMemo<ToolCallSummary | null>(() => {
    const local = toolCalls && toolCalls.length > 0 ? deriveToolSummary(toolCalls) : null
    if (summary) {
      if (!local) return summary
      return {
        ...summary,
        directories: summary.directories ?? local.directories,
        edits: summary.edits ?? local.edits,
        terminalCommands: summary.terminalCommands ?? local.terminalCommands,
      }
    }
    return local
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 有意基于 fingerprint 比较,避免引用变化触发重算
  }, [summary, toolCallsFingerprint])

  // D58 工具类目聚合层(2026-09-23 · G-71/G-72):
  // 把工具调用按"类目"聚合(同类连续步骤合并成一张卡)。
  //  1. 优先用有序 toolCalls:保留时序,实现"同类连续 → 一卡 / 被中断 → 断卡"
  //  2. 仅在有聚合计数(toolsByCategory)而无 toolCalls 时,退化为每类目单一 run
  //     (无顺序信息,无法做连续判断)。
  // 必须无条件调用(Hook 规则);effectiveSummary 为 null 时返回空数组。
  const categoryRuns = React.useMemo<CategoryRun[]>(() => {
    if (toolCalls && toolCalls.length > 0) {
      return aggregateCategoryRuns(toolCalls.map((tc) => ({ toolName: tc.toolName, count: 1 })))
    }
    if (effectiveSummary?.toolsByCategory) {
      return summarizeCategoriesByTool(effectiveSummary.toolsByCategory)
    }
    return []
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 有意基于 effectiveSummary / fingerprint 比较
  }, [effectiveSummary, toolCallsFingerprint])

  // 流式中且无 summary 时,不渲染卡片(等首个 summary 到达再显示)
  if (!effectiveSummary) {
    if (isStreaming && toolCalls && toolCalls.length > 0) {
      // 流式中已有 toolCalls 但未到 summary 阶段:显示轻量"统计中..."提示
      return (
        <div
          className="mx-1.5 mt-1.5 rounded-md border border-stroke-subtle bg-muted/15 px-2 py-0.5"
          data-testid={testId ?? 'tool-call-summary-card'}
          data-state="streaming"
        >
          <span className="inline-flex items-center gap-1 text-size-caption text-muted-foreground/60">
            {/* 2026-11-21 定档:进行中只由文字扫光表达,图标颜色恒定(不再 opacity 呼吸) */}
            <Clock className="h-2.5 w-2.5" aria-hidden />
            <span className="text-sweep">{t('toolSummaryStreaming')}</span>
          </span>
        </div>
      )
    }
    return null
  }

  // 完全没有工具调用,不渲染卡片(避免无意义展示)
  if (effectiveSummary.totalCalls === 0) return null

  // 折叠态 summary 文本(供 FoldableSection 显示)
  const chips: StatChipConfig[] = [
    {
      key: 'filesSearched',
      Icon: FileSearch,
      value: effectiveSummary.filesSearched,
      label: t('toolSummaryFilesSearched'),
    },
    {
      key: 'webSearched',
      Icon: Globe,
      value: effectiveSummary.webSearched,
      label: t('toolSummaryWebSearched'),
    },
    {
      key: 'filesModified',
      Icon: FilePen,
      value: effectiveSummary.filesModified,
      label: t('toolSummaryFilesModified'),
    },
    // ── 2026-10-29 补齐的三档(遵循统一工程规范
    //    edits / terminalCommands)。插在"文件修改"之后、"行数"之前:语义上先"动了什么"
    //    再"改了多少行",与既有的 文件搜索 → 网页搜索 → 文件修改 顺序一致。
    //    取不到(undefined)的档不渲染 —— 后端 tool-summary 事件尚未携带这三键,
    //    用 `0` 冒充"没碰目录/没编辑"就是 §0.3 禁止的"没判写成判过"。
    ...(effectiveSummary.directories !== undefined
      ? [
          {
            key: 'directories',
            Icon: FolderTree,
            value: effectiveSummary.directories,
            label: t('toolSummaryDirectories'),
          },
        ]
      : []),
    ...(effectiveSummary.edits !== undefined
      ? [
          {
            key: 'edits',
            Icon: SquarePen,
            value: effectiveSummary.edits,
            label: t('toolSummaryEdits'),
          },
        ]
      : []),
    ...(effectiveSummary.terminalCommands !== undefined
      ? [
          {
            key: 'terminalCommands',
            Icon: Terminal,
            value: effectiveSummary.terminalCommands,
            label: t('toolSummaryTerminalCommands'),
          },
        ]
      : []),
    {
      key: 'linesAdded',
      Icon: Plus,
      value: effectiveSummary.linesAdded,
      label: t('toolSummaryLinesAdded'),
      valueClass: 'text-emerald-500',
    },
    {
      key: 'linesDeleted',
      Icon: Minus,
      value: effectiveSummary.linesDeleted,
      label: t('toolSummaryLinesDeleted'),
      valueClass: 'text-rose-500',
    },
  ]

  const visibleChips = chips.filter((c) => c.value > 0)
  // 折叠态摘要文本(2-3 项最关键的统计)
  const summaryText = visibleChips
    .slice(0, 3)
    .map((c) => `${c.label} ${c.value}`)
    .join(' · ')

  const title = t('toolSummaryTitle')
  const allChipsHidden = visibleChips.length === 0 && !effectiveSummary.totalDurationMs

  // 全部统计为 0 + 无耗时 + 无可渲染类目卡 → 不渲染卡片(避免无意义展示)。
  // D58 硬判据:thinking/end 等 countable=false 类目不产 chip,但其类目卡标题必须仍渲染
  // (7652a8847 登记的"旧早返回与 D58 互斥"即此:chip 判据不得吞掉类目聚合层)。
  if (allChipsHidden && categoryRuns.length === 0) return null

  return (
    <FoldableSection
      title={title}
      count={effectiveSummary.totalCalls}
      icon={streamKindIcon(CATEGORY_STREAM_KIND[categoryRuns[0]?.categoryKey ?? 'other'])}
      summary={summaryText || undefined}
      defaultOpen={false}
      data-testid={testId ?? 'tool-call-summary-card'}
    >
      <div className="space-y-1.5 px-2 pb-1.5 pt-1" data-state={isStreaming ? 'streaming' : 'done'}>
        {/* 折叠态 chip 行(展开态隐藏,避免重复) */}
        <div className="flex flex-wrap items-center gap-1" data-testid="tool-call-summary-chips">
          {visibleChips.map((c) => {
            const Icon = c.Icon
            return (
              <StatChip
                key={c.key}
                Icon={Icon}
                value={c.value}
                label={c.label}
                valueClass={c.valueClass}
                testId={`tool-call-summary-chip-${c.key}`}
              />
            )
          })}
          {effectiveSummary.totalDurationMs !== undefined &&
            effectiveSummary.totalDurationMs > 0 && (
              <Tooltip content={t('toolSummaryDuration')}>
                <span
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-muted/50 px-1 py-0.5 text-size-caption tabular-nums text-foreground"
                  aria-label={t('toolSummaryDuration')}
                  data-testid="tool-call-summary-chip-duration"
                >
                  <Clock className="h-3 w-3 text-foreground" aria-hidden />
                  <span className="font-medium">
                    {formatDuration(effectiveSummary.totalDurationMs)}
                  </span>
                </span>
              </Tooltip>
            )}
        </div>

        {/* D58 类目聚合层:按类目分组渲染(同类连续步骤聚合成一张卡) */}
        {categoryRuns.length > 0 && (
          <div className="space-y-1" data-testid="tool-call-summary-categories">
            <ShowMoreList
              items={categoryRuns}
              initialCount={6}
              testId="tool-call-summary-category-list"
              moreLabel={t('toolSummaryShowMore')}
              lessLabel={t('toolSummaryShowLess')}
              // 2026-10-29:展开后按几何挂载(不再"展开即全量")。阈值与行高档住在
              // `./activity-virtual-window`(判据单源),此处只给开关与稳定键。
              virtualizeThreshold={ACTIVITY_VIRTUAL_THRESHOLD}
              itemKeys={categoryRuns.map((run) => run.groupKey)}
              renderItem={(run) => (
                <CategoryCard
                  key={run.groupKey}
                  run={run}
                  tStatus={tStatus}
                  toolDisplayKeyFn={toolDisplayKey}
                />
              )}
            />
          </div>
        )}

        {/* D81 ⑤ 连接器读写分组(2026-10-29 接线):把带连接器来源(mcp/plugin)的工具卡
            按「连接器 × 读/写」分组加分组头。判据与分组逻辑全部来自共享层
            `groupToolActivitiesByConnector`,本处零名单;无来源调用不进本段(整段不出现)。 */}
        {toolCalls && toolCalls.length > 0 && <ConnectorGroupSection toolCalls={toolCalls} />}

        {/* 总览(展开态显示) */}
        <div
          className="flex items-center gap-3 text-size-caption text-muted-foreground/60"
          data-testid="tool-call-summary-overview"
        >
          <span>
            {t('toolSummaryTotalCalls')}: {effectiveSummary.totalCalls}
          </span>
          {effectiveSummary.totalDurationMs !== undefined &&
            effectiveSummary.totalDurationMs > 0 && (
              <span>
                {t('toolSummaryDuration')}: {formatDuration(effectiveSummary.totalDurationMs)}
              </span>
            )}
        </div>
      </div>
    </FoldableSection>
  )
})

export default ToolCallSummaryCard
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
