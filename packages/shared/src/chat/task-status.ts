// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 任务进度状态条派生层 —— 跨端单一真相源(web / extension / miniapp-taro / mobile-rn / cli 共用)。
 *
 * 职责边界:这里只做"从原始事件数据 → 状态条视图模型"的纯函数推导,不含任何平台 API、
 * 不含文案(文案由各端 i18n 渲染)、不含样式。各端只写薄渲染层。
 *
 * 数据源:ai-service 的 `plan_updated` SSE 事件(packages/shared/src/utils/sse-parse.ts 解析)
 * 与消息级 toolCalls。
 */
import type { PlanStep, PlanStepStatus } from '@ihui/types/ai'
import type { ToolCall } from '@ihui/types/chat'

/** 会改动工作区文件的写类工具白名单(与后端 FILE_MODIFY_TOOLS 对齐) */
export const FILE_WRITE_TOOLS: ReadonlySet<string> = new Set([
  'write_file',
  'apply_diff',
  'edit_file',
  'file_edit',
  'create_file',
  'delete_file',
  'patch',
  'replace_in_file',
])

const PATH_ARG_KEYS = ['path', 'file_path', 'filePath', 'file', 'filename'] as const
const NEW_CONTENT_KEYS = ['newText', 'newContent', 'content'] as const
const OLD_CONTENT_KEYS = ['oldText', 'oldContent'] as const
const DIFF_RESULT_KEYS = ['diff', 'diff_text', 'unified_diff', 'patch'] as const

function readStringArg(args: Record<string, unknown> | undefined, keys: readonly string[]): string {
  if (!args) return ''
  for (const key of keys) {
    const value = args[key]
    if (typeof value === 'string') return value
  }
  return ''
}

/** 取工具调用参数里的文件路径(多键名兼容,trim 后非空才算命中) */
export function pickFilePath(args: Record<string, unknown> | undefined): string {
  return readStringArg(args, PATH_ARG_KEYS).trim()
}

/** 末段文件名(统一 Windows 反斜杠后再切,跨端展示用) */
export function fileBasename(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const slash = normalized.lastIndexOf('/')
  return slash === -1 ? normalized : normalized.slice(slash + 1)
}

/**
 * 所在目录(与 `fileBasename` 同一份归一:先统一正斜杠再切末段)。
 *
 * 返回空串的三种情形一致处理:空路径、无目录段的裸文件名、路径本身就是盘根/根。
 * "没有目录"和"目录是空"在调用方是同一种语义(不计入目录集合),所以不造 '/' 这种假值
 * —— 否则 `read_file("a.ts")` 会让目录数多算一个。
 */
export function fileDirname(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const slash = normalized.lastIndexOf('/')
  if (slash <= 0) return ''
  const dir = normalized.slice(0, slash)
  // 盘根写法(C:/、/x 只有一段)截到根就没有"目录"可言
  return /^[A-Za-z]:$/.test(dir) ? '' : dir
}

function countLines(text: string): number {
  if (!text) return 0
  // 文件末尾换行不构成额外一行,否则 "+4 行" 会把 3 行文件报成 4 行
  return (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n').length
}

function extractDiffText(result: unknown): string {
  if (typeof result === 'string') return result
  if (result && typeof result === 'object') {
    return readStringArg(result as Record<string, unknown>, DIFF_RESULT_KEYS)
  }
  return ''
}

/** 单个文件的变更统计;added/removed 为 -1 表示拿不到行数(渲染层应显示占位而非 0) */
interface FileChangeStat {
  path: string
  name: string
  added: number
  removed: number
}

/**
 * 单个工具调用的文件增删统计;非写类工具或取不到路径时返回 null。
 * 供 computeFileChanges 与跨端"工具行"展示共用,避免两套行数口径。
 * 拿不到行数时仍产出条目(added/removed = -1),否则"改了哪些文件"的计数会被低估。
 */
export function fileChangeForCall(
  toolName: string,
  args: Record<string, unknown> | undefined,
  result: unknown,
): FileChangeStat | null {
  if (!FILE_WRITE_TOOLS.has(toolName)) return null
  const path = pickFilePath(args)
  if (!path) return null
  const name = fileBasename(path)
  const newContent = readStringArg(args, NEW_CONTENT_KEYS)
  const oldContent = readStringArg(args, OLD_CONTENT_KEYS)
  if (newContent !== '' || oldContent !== '') {
    return { path, name, added: countLines(newContent), removed: countLines(oldContent) }
  }
  const diff = extractDiffText(result)
  // 排除 +++ / --- 文件头,只数真实增删行
  const added = diff ? (diff.match(/^\+(?!\+\+)/gm) ?? []).length : 0
  const removed = diff ? (diff.match(/^-(?!--)/gm) ?? []).length : 0
  if (added + removed > 0) return { path, name, added, removed }
  return { path, name, added: -1, removed: -1 }
}

/**
 * 从工具调用列表折叠出"本轮改了哪些文件、各多少行"。
 * 同一文件多次写入只保留首次命中(与消息级时间顺序一致)。
 */
export function computeFileChanges(toolCalls: readonly ToolCall[] | undefined): FileChangeStat[] {
  const out: FileChangeStat[] = []
  if (!toolCalls) return out
  const seen = new Set<string>()
  for (const call of toolCalls) {
    // 历史落库的号池 toolCalls 只有 name/args(JSON 串)/isError、没有 status:
    // 走与步骤同一条状态口径,并把工具名/参数归一后再折叠文件变更。
    if (toolCallStepStatus(call) !== 'completed' || call.error) continue
    const change = fileChangeForCall(toolCallName(call), toolCallArgs(call), call.result)
    if (!change || seen.has(change.path)) continue
    seen.add(change.path)
    out.push(change)
  }
  return out
}

/**
 * 从"已知新旧内容"的 diff 条目折叠文件变更统计。
 * SSE 的 changes 事件直接携带 old_content/new_content,比工具入参可靠,
 * 各端拿到即可用本函数得到真实的 +x/-y。
 */
interface DiffEntry {
  path: string
  oldContent: string
  newContent: string
}

export function computeFileChangesFromDiff(entries: readonly DiffEntry[]): FileChangeStat[] {
  const seen = new Set<string>()
  const out: FileChangeStat[] = []
  for (const entry of entries) {
    if (!entry.path || seen.has(entry.path)) continue
    seen.add(entry.path)
    out.push({
      path: entry.path,
      name: fileBasename(entry.path),
      added: countLines(entry.newContent),
      removed: countLines(entry.oldContent),
    })
  }
  return out
}

/** 文件变更聚合摘要;linesKnown=false 时增删行数不可信(部分工具不回传内容) */
interface FileChangeSummary {
  files: number
  added: number
  removed: number
  linesKnown: boolean
}

export function summarizeFileChanges(changes: readonly FileChangeStat[]): FileChangeSummary {
  let added = 0
  let removed = 0
  let linesKnown = false
  for (const change of changes) {
    if (change.added >= 0) {
      added += change.added
      linesKnown = true
    }
    if (change.removed >= 0) removed += change.removed
  }
  return { files: changes.length, added, removed, linesKnown }
}

/** 状态条整体态势(partial = 收尾时还有步骤被跳过/没跑完,不能冒充 completed) */
export type TaskStatusKind = 'running' | 'completed' | 'partial' | 'failed' | 'interrupted' | 'idle'

/**
 * 步骤清单展开后可见的行数上限(全端同一档:Web 192px / RN 220dp / 小程序 360rpx / 扩展 160px)。
 * 超过它的清单会在内部滚动 —— 各端据此决定是否显示「滚动查看全部」提示,避免各端各写一个数字。
 */
export const TASK_STATUS_STEPS_VISIBLE_ROWS = 8

/** 步骤标签里取"关键参数摘要"的入参键顺序(与 ai-service `_build_plan_snapshot` 逐字同序) */
const STEP_LABEL_ARG_KEYS = ['command', 'query', 'path', 'file', 'url', 'pattern', 'name'] as const

function toolCallStepLabel(toolName: string, args: Record<string, unknown> | undefined): string {
  if (!toolName) return ''
  if (args) {
    for (const key of STEP_LABEL_ARG_KEYS) {
      const value = args[key]
      if (typeof value === 'string' && value.trim() !== '') {
        return `${toolName}: ${value.trim().slice(0, 80)}`
      }
    }
  }
  return toolName
}

/**
 * toolCall 的工具码名归一(2027-01-02 历史回看修复):
 * 实时 SSE 形状是 `toolName`;号池落库/历史 metadata 的形状只有 `name`(无 toolName)。
 * 两者都认,取不到返回空串 —— 调用方据此跳过脏条目,绝不让 undefined 溜进渲染层标题。
 */
function toolCallName(call: ToolCall): string {
  const raw = call as unknown as { toolName?: unknown; name?: unknown }
  if (typeof raw.toolName === 'string' && raw.toolName.trim()) return raw.toolName.trim()
  if (typeof raw.name === 'string' && raw.name.trim()) return raw.name.trim()
  return ''
}

/**
 * toolCall 的参数归一(2027-01-02):实时形状 args 是对象;号池落库形状 args 是 JSON 字符串
 * (如 `'{"query":"长沙今天天气 气温"}'`)。字符串尝试 JSON.parse,失败按无结构参数处理、不抛错。
 */
function toolCallArgs(call: ToolCall): Record<string, unknown> | undefined {
  const raw = (call as unknown as { args?: unknown }).args
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      // 非 JSON 的历史串:按无结构参数处理
    }
  }
  return undefined
}

/** 工具调用状态 → 步骤状态(与 plan_updated 的三态口径一致) */
function toolCallStepStatus(call: ToolCall): PlanStepStatus {
  switch (call.status) {
    case 'running':
      return 'in_progress'
    case 'success':
      return 'completed'
    case 'error':
      return 'failed'
    case 'cancelled':
      return 'skipped'
    // 历史回放的号池 toolCalls 没带 status(落库形只有 id/name/args/result/isError):
    // 有结果即已跑完,isError 判失败 —— 不能当 pending 永远挂着。
    default:
      return call.isError ? 'failed' : 'completed'
  }
}

/**
 * 消息级 toolCalls → 步骤清单(PlanStep[])。
 *
 * 号池通道(api 的 pool-chat-stream)只发 tool-call-start / tool-result,不发 plan_updated,
 * 只认 planSteps 会让步骤区永远是空的。这里把每次工具调用折成一步,标题与 ai-service
 * `_build_plan_snapshot` 逐字同形(`工具码名: 关键参数摘要`),渲染层既有 `humanizeToolText`
 * 会把码名换成各端本地化功能名 —— 不另造第二套措辞、也不新增文案键。
 *
 * planSteps 非空时由调用方优先用权威快照(本函数只在无 plan_updated 的链路兜底)。
 */
export function planStepsFromToolCalls(toolCalls: readonly ToolCall[] | undefined): PlanStep[] {
  if (!toolCalls || toolCalls.length === 0) return []
  const out: PlanStep[] = []
  toolCalls.forEach((call, index) => {
    // 工具名/参数先归一:兼容号池落库的历史形状(name + args JSON 串),缺工具名的脏条目直接跳过
    const label = toolCallStepLabel(toolCallName(call), toolCallArgs(call))
    if (!label) return
    const step: PlanStep = {
      id: call.id || `step-${index}`,
      step: label,
      status: toolCallStepStatus(call),
    }
    if (call.status === 'error' || call.isError) step.error = true
    if (typeof call.durationMs === 'number' && call.durationMs >= 0) {
      step.durationMs = call.durationMs
    }
    out.push(step)
  })
  return out
}

/** 状态条里的单个步骤视图项 */
export interface TaskStatusStepView {
  id: string
  title: string
  status: PlanStepStatus
  /** 序号(1 起),用于 "步骤 {n}: {step}" 这类 aria 文案 */
  index: number
  /** 该步骤耗时(毫秒);未知时不带此字段(渲染层不占位、不显示 0) */
  durationMs?: number
}

interface TaskStatusBarInput {
  /** plan_updated 权威快照(消息级或会话级均可,调用方决定取哪一份) */
  planSteps: readonly PlanStep[]
  /** 已折叠好的文件变更;不传则由 toolCalls 现场折叠 */
  fileChanges?: readonly FileChangeStat[]
  toolCalls?: readonly ToolCall[]
  isStreaming: boolean
  /** 端侧已推导出的"当前在做什么"(如 "调用 web_search" / "子代理 validator"),优先作为标题 */
  currentTaskLabel?: string
  /** 会话态势(来自 overview.status),用于区分完成/失败/中断 */
  overviewStatus?: TaskStatusKind
}

/** 状态条视图模型 —— 渲染层只读这些字段,不再自行推导 */
export interface TaskStatusBarViewModel {
  kind: TaskStatusKind
  /** 主标题:此刻最该被看到的一句话 */
  headline: string
  /** 当前步骤序号(1 起;0 表示尚未开始或无步骤) */
  stepCurrent: number
  /**
   * 当前任务序号(1 起;0 表示没有当前任务 —— 无步骤,或步骤已全部跑完只剩收尾输出)。
   * 与 stepCurrent 的分工:stepCurrent 是「已完成数兜底」的进度口径(CLI 进度条用);
   * currentStepIndex 只认 in_progress / pending,供界面摘要行报「第 N / M 个任务」。
   */
  currentStepIndex: number
  /** 当前任务标题(原始步骤文本,渲染层过 humanizeToolText);没有当前任务时为空串 */
  currentStepTitle: string
  stepTotal: number
  /** 已完成步骤数(供 "步骤 {{completed}} / {{total}}" 这类完成度文案用,与 percent 同源) */
  stepCompleted: number
  /** 已完成占比 0-100 */
  percent: number
  changedFiles: number
  addedLines: number
  removedLines: number
  linesKnown: boolean
  steps: TaskStatusStepView[]
  /** 是否有可展开明细(步骤或文件变更任一非空) */
  hasDetail: boolean
  /** 是否处于活动态(渲染 spinner / 高亮) */
  active: boolean
}

function firstStepInStatus(steps: readonly PlanStep[], status: PlanStepStatus): number {
  return steps.findIndex((step) => step.status === status)
}

/**
 * 推导状态条视图模型。
 *
 * 返回 null 的语义是"这一帧没有任何值得占位显示的信息":无步骤、无文件变更、且不在流式
 * 执行中。渲染层据此整体不挂载节点,保证空闲时输入框上方零视觉噪音。
 */
export function deriveTaskStatusBar(input: TaskStatusBarInput): TaskStatusBarViewModel | null {
  // 步骤来源:plan_updated 权威快照优先;没有快照的链路(号池通道只有 tool-call-start /
  // tool-result)从本轮工具调用折算步骤 —— 两种链路都能长出 Qoder 式「步骤 x / y」。
  const steps: readonly PlanStep[] =
    input.planSteps.length > 0 ? input.planSteps : planStepsFromToolCalls(input.toolCalls)
  const fileChanges = input.fileChanges ?? computeFileChanges(input.toolCalls)
  const summary = summarizeFileChanges(fileChanges)
  const total = steps.length
  const completed = steps.filter((step) => step.status === 'completed').length
  const hasFailed =
    steps.some((step) => step.status === 'failed') || steps.some((step) => step.error === true)
  const hasRunningStep = firstStepInStatus(steps, 'in_progress') >= 0

  const streaming = input.isStreaming
  if (!streaming && total === 0 && summary.files === 0) return null

  // 态势优先级:实时流 > 会话终态 > 步骤级推断。
  // 会话被中断/失败时步骤可能仍残留 in_progress,若让步骤级推断优先,状态条会永久
  // 转圈显示"运行中",这是最误导人的一种错法。
  const sessionTerminal =
    input.overviewStatus && input.overviewStatus !== 'idle' && input.overviewStatus !== 'running'
      ? input.overviewStatus
      : null
  let kind: TaskStatusKind
  if (streaming) kind = 'running'
  else if (sessionTerminal) kind = sessionTerminal
  else if (hasRunningStep) kind = 'running'
  // 2027-01-02 深修(李总定规:步骤级失败由后台自动恢复,不许把可恢复的中间失败放大成整轮「执行失败」):
  // 只要已经有跑完的步骤,就按 completed / partial 如实报进度;只有一步都没成且确有失败时才算 failed。
  else if (total > 0 && completed === total) kind = 'completed'
  else if (total > 0 && completed > 0) kind = 'partial'
  else if (hasFailed) kind = 'failed'
  else kind = 'idle'

  const inProgressIdx = firstStepInStatus(steps, 'in_progress')
  const stepCurrent = inProgressIdx >= 0 ? inProgressIdx + 1 : completed
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0
  // 当前任务(2027-01-02:「计划了 10 个任务,怎么知道 AI 进行到第几个、任务名是啥」):
  // 有正在做的步就取它;没有就取下一步待开始的(pending);全部做完或无步骤 → 0/空。
  const currentIdx =
    inProgressIdx >= 0 ? inProgressIdx : steps.findIndex((step) => step.status === 'pending')
  const currentStepIndex = currentIdx >= 0 ? currentIdx + 1 : 0
  const currentStepTitle = currentIdx >= 0 ? (steps[currentIdx]?.step ?? '') : ''

  const runningStep = inProgressIdx >= 0 ? steps[inProgressIdx] : undefined
  const headline =
    (streaming && input.currentTaskLabel) ||
    runningStep?.step ||
    steps.find((step) => step.status === 'pending')?.step ||
    steps[total - 1]?.step ||
    ''

  return {
    kind,
    headline,
    stepCurrent,
    currentStepIndex,
    currentStepTitle,
    stepTotal: total,
    stepCompleted: completed,
    percent,
    changedFiles: summary.files,
    addedLines: summary.added,
    removedLines: summary.removed,
    linesKnown: summary.linesKnown,
    hasDetail: total > 0 || summary.files > 0,
    active: kind === 'running',
    steps: steps.map((step, idx) => {
      const view: TaskStatusStepView = {
        id: step.id ?? `step-${idx}`,
        title: step.step,
        status: step.status,
        index: idx + 1,
      }
      // 耗时透传(2027-01-02 细化):有就显示、没有就不带 —— 渲染层据此决定是否出耗时列
      if (typeof step.durationMs === 'number' && step.durationMs >= 0) {
        view.durationMs = step.durationMs
      }
      return view
    }),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
