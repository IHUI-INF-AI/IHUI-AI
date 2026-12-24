// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { toUserFriendlyMessage } from '@ihui/shared/utils'

import { toast } from '@/components/common'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'
import type { ChatStore } from '@/stores/chat-pane-context'
import { useGoalStore } from '@/stores/goal'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { emitAgentHook } from '@/stores/agent-hooks'
import { runCommand } from '@ihui/api-client'
// D152(2026-09-29 立):`/goal` 的上行出口(与 runCommand 同包,不端内自拼 fetch —— §3 共享层优先)
import { postSessionGoal } from '@ihui/api-client'
import { isFullAccessConfirmSuppressed } from '@/components/ai/full-access-confirm-dialog'
import { fetchApi } from '@/lib/api'
// D152:目标上行是 fire-and-forget,失败必须**可查**(静默吞掉 = 界面停在"设好了"的假象上,
// 而这一票要修的正是"换浏览器/换端看不见目标")。走端内唯一 logger,不裸 console。
import { logger } from '@/lib/logger'
import { runBestOfN } from '@/api/best-of-api'
import { loadDesktopCustomInstructionsDirective } from '@/lib/desktop-custom-instructions'
import { useBestOfStore } from '@/stores/best-of'
import type { SlashCommandData, SlashCommandResult } from './types'
import type { WorkspacePermissionMode } from '@ihui/api-client/endpoints/workspace'
import { collectSessionFileChanges } from '@ihui/shared/chat/session-file-changes'
import {
  getModelContextCapacity,
  formatTokenCount,
  formatContextWindow,
} from '@/lib/model-context-capacity'
import { runManualCompact } from './manual-compact'
import { useSessionDiffStore } from '@/stores/session-diff'

// 斜杠命令 → 自媒体 skill 直调映射(避免走 LLM chat 流,直接调 skill API)
// /wechat-article <title>  → POST /api/self-media/wechat/generate {title, dryRun:true}
// /koubo-script <MMDD>     → POST /api/self-media/koubo/generate {date, dryRun:true}
// /auto-task <taskId> <HH:MM> [titleTemplate]  → POST /api/self-media/automation/tasks/:taskId/config
//   taskId: wechat_daily | koubo_daily(仅这 2 个内置任务可配置)
//   时间格式: HH:MM(24 小时制),默认 09:00
//   titleTemplate: 可选,仅 wechat_daily 用,支持 {date} 占位符
const SELF_MEDIA_SLASH_MAP = {
  '/wechat-article': {
    endpoint: '/api/self-media/wechat/generate', // method: POST
    parseArgs: (rest: string) => ({ title: rest || '今日公众号文章' }),
    format: (r: SlashCommandResult) => {
      if (!r.success) return `❌ 公众号文章生成失败: ${r.error || '未知错误'}`
      const d: SlashCommandData = r.data || {}
      const ok = d.ok ?? false
      const lines = [
        `### 公众号文章生成 ${ok ? '✅' : '⚠️'}`,
        `- 标题: ${d.title || ''}`,
        `- md 路径: ${d.mdPath || '(无)'}`,
        `- 耗时: ${d.duration_ms ?? 0} ms`,
      ]
      if (d.error) lines.push(`- 错误: ${d.error}`)
      if (d.stdout) lines.push('\n```\n' + String(d.stdout).slice(0, 2000) + '\n```')
      return lines.join('\n')
    },
  },
  '/koubo-script': {
    endpoint: '/api/self-media/koubo/generate', // method: POST
    parseArgs: (rest: string) => {
      // rest 可能是 "MMDD" 或 "MMDD 选题方向"
      const [date, ...topicParts] = rest.split(/\s+/)
      return { date: date || '0720', topic: topicParts.join(' ') }
    },
    format: (r: SlashCommandResult) => {
      if (!r.success) return `❌ 口播稿生成失败: ${r.error || '未知错误'}`
      const d: SlashCommandData = r.data || {}
      const ok = d.ok ?? false
      const lines = [
        `### 口播稿生成 ${ok ? '✅' : '⚠️'}`,
        `- 日期: ${d.date || ''}`,
        `- 篇数: ${d.articlesCount ?? 0}`,
        `- 输出: ${d.outputPath || '(无)'}`,
        `- 耗时: ${d.duration_ms ?? 0} ms`,
      ]
      if (d.error) lines.push(`- 错误: ${d.error}`)
      const articles: Array<Record<string, unknown>> = d.articles || []
      if (articles.length) {
        lines.push('\n---')
        for (const a of articles.slice(0, 8)) {
          lines.push(`\n#### 第 ${a.index} 篇\n\n${a.content || ''}`)
        }
      }
      return lines.join('\n')
    },
  },
} as const

/** /auto-task 斜杠命令:配置自媒体自动化定时任务(2026-07-22 新增)
 *  格式:/auto-task <taskId> <HH:MM> [titleTemplate]
 *  示例:/auto-task wechat_daily 09:00
 *        /auto-task koubo_daily 08:00
 *  说明:直接调 /api/self-media/automation/tasks/:taskId/config,不走 LLM chat 流 */
async function tryHandleAutoTaskSlash(
  text: string,
  onResult: (assistantContent: string) => void,
): Promise<boolean> {
  const trimmed = text.trim()
  if (
    trimmed !== '/auto-task' &&
    !trimmed.startsWith('/auto-task ') &&
    !trimmed.startsWith('/auto-task\n')
  ) {
    return false
  }
  const rest = trimmed.slice('/auto-task'.length).trim()
  const [taskIdRaw, timeRaw, ...titleParts] = rest.split(/\s+/)
  const taskId = taskIdRaw === 'koubo_daily' ? 'koubo_daily' : 'wechat_daily'
  const [h, m] = (timeRaw || '09:00').split(':').map(Number)
  const hour = typeof h === 'number' && Number.isFinite(h) && h >= 0 && h <= 23 ? h : 9
  const minute = typeof m === 'number' && Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0
  const titleTemplate = titleParts.join(' ') || undefined
  try {
    const r = await fetchApi<{
      ok: boolean
      message?: string
      error?: string
      config?: { dry_run?: boolean; enabled?: boolean }
    }>(`/api/self-media/automation/tasks/${encodeURIComponent(taskId)}/config`, {
      method: 'POST',
      body: JSON.stringify({
        hour,
        minute,
        dry_run: true,
        enabled: true,
        ...(titleTemplate ? { title_template: titleTemplate } : {}),
      }),
    })
    if (!r.success) {
      onResult(`❌ 自动化任务配置失败: ${r.error}`)
      return true
    }
    const d = r.data
    if (!d.ok) {
      onResult(`❌ 自动化任务配置失败: ${d.message || d.error || '未知错误'}`)
      return true
    }
    const cfg = d.config || {}
    const lines = [
      `### 自动化任务配置 ✅`,
      `- 任务 ID: ${taskId}`,
      `- 执行时间: 每天 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      `- dry-run: ${cfg.dry_run ? '是' : '否'}`,
      `- 已启用: ${cfg.enabled ? '是' : '否'}`,
    ]
    if (titleTemplate) lines.push(`- 标题模板: ${titleTemplate}`)
    lines.push(`\n请在「定时自动化 → 自媒体定时任务」中查看详情,点击"立即触发"可测试运行。`)
    onResult(lines.join('\n'))
  } catch (e: unknown) {
    onResult(`❌ /auto-task 调用失败: ${toUserFriendlyMessage(e)}`)
  }
  return true
}

// 2026-11-16 用户定档:ChatMode 手动切换全部移除(/plan /act /ask /build /review /spec
// 不再作为模式开关)。此前两条 tryHandle*ChatModeSlash 处理器的职责随之取消:
// 模式不再由用户选择,发送链固定全工具开放,由 AI 自主决定是否使用工具。

// =============================================================================
// D06 审查对象选择器:/review uncommitted | branch <ref> | commit <sha>
// =============================================================================
// 现状(2026-10-24 核):ChatMode=review 与三档审查 prompt、SSE review-finding 帧
// 均已在库(D115/G-229,ai-service 侧);web 侧 `/review` 此前只是"切模式后吞掉整行",
// 用户点名的具体对象(未提交 diff / 指定分支 / 指定 commit)无处可选 —— 本段补的就是
// 这一格:**前端只读地收集目标变更**,把 diff 内联进本轮消息,格式判定仍归服务端
// review prompt(不在前端抄第二份三档规则)。
// 纪律:
//   ① 只跑只读 git(`mode: 'read-only'`),不写工作区、不提交;
//   ② 目标识别失败一律**不吞输入** —— 返回 null 让原链路(纯切模式)接管;
//   ③ 收集失败 / diff 为空要**明说**(交给模型转述),不静默发一轮空审查。

/** 审查目标:未提交改动 / 指定分支对比 HEAD / 指定 commit。 */
type ReviewTargetKind = 'uncommitted' | 'branch' | 'commit'

interface ReviewTargetSpec {
  kind: ReviewTargetKind
  /** branch 为分支名,commit 为 SHA;uncommitted 恒为 null */
  ref: string | null
}

/** 单轮内联 diff 的字符上限;超出截断并在提示里点名截掉多少(不静默截断)。 */
export const REVIEW_DIFF_LIMIT = 12000

// 分支名:不允许以 `-` 开头(防被 git 当成选项),也不允许空白/`~`/`^`/`:`。
const REVIEW_BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,200}$/
const REVIEW_SHA_RE = /^[0-9a-fA-F]{4,40}$/

/** 解析 `/review` 之后的参数;认不出(含纯自由文本)返回 null = 不接管。 */
export function parseReviewTargetArgs(rest: string): ReviewTargetSpec | null {
  const arg = rest.trim()
  if (!arg) return null
  const head = arg.toLowerCase()
  if (head === 'uncommitted' || head === 'working' || head === 'worktree') {
    return { kind: 'uncommitted', ref: null }
  }
  const m = /^(branch|commit)\s+(\S+)$/i.exec(arg)
  if (!m) return null
  const ref = m[2]!
  if (m[1]!.toLowerCase() === 'branch') {
    return REVIEW_BRANCH_RE.test(ref) ? { kind: 'branch', ref } : null
  }
  return REVIEW_SHA_RE.test(ref) ? { kind: 'commit', ref } : null
}

/** 目标 → 只读 git 命令(入参必经 parseReviewTargetArgs 校验)。 */
export function buildReviewTargetCommand(spec: ReviewTargetSpec): string {
  if (spec.kind === 'branch' && spec.ref) return `git diff ${spec.ref}...HEAD`
  if (spec.kind === 'commit' && spec.ref) return `git show --no-color --stat --patch ${spec.ref}`
  return 'git diff HEAD'
}

function reviewTargetLabel(spec: ReviewTargetSpec): string {
  if (spec.kind === 'branch') return `branch ${spec.ref} vs HEAD`
  if (spec.kind === 'commit') return `commit ${spec.ref}`
  return 'uncommitted changes'
}

/** 本轮发给模型的消息:成功收集时内联 diff;失败/为空时把原因写明让模型转述。 */
export function buildReviewTargetPrompt(
  spec: ReviewTargetSpec,
  rawDiff: string,
  failureReason?: string,
): string {
  const label = reviewTargetLabel(spec)
  if (failureReason) {
    return (
      `The user asked to review ${label}, but the change set could not be collected: ${failureReason}. ` +
      'Tell the user what happened, and list the supported forms: ' +
      '/review uncommitted, /review branch <name>, /review commit <sha>.'
    )
  }
  const diff = rawDiff.trim()
  if (!diff) {
    return (
      `The user asked to review ${label}, but the diff is empty ` +
      '(untracked files and unchanged content are not included). ' +
      'Tell the user that and ask for another target if needed.'
    )
  }
  const clipped = diff.length > REVIEW_DIFF_LIMIT
  const body = clipped ? diff.slice(0, REVIEW_DIFF_LIMIT) : diff
  return [
    `Review the ${label} below. Report findings with path:line anchors.`,
    ...(clipped
      ? [
          `[diff truncated at ${REVIEW_DIFF_LIMIT} characters; ` +
            `${diff.length - REVIEW_DIFF_LIMIT} characters omitted]`,
        ]
      : []),
    '',
    '```diff',
    body,
    '```',
  ].join('\n')
}

/**
 * `/review <target>` 拦截:命中返回**发给 LLM 的文本**(含 diff),未命中返回 null。
 * 2026-11-16:不再切换任何 ChatMode(模式入口已全部移除),只把审查目标内联进本轮消息。
 */
export async function tryHandleReviewTargetSlash(
  text: string,
  _t: (key: string, vars?: Record<string, string>) => string,
): Promise<string | null> {
  const m = /^\/review\s+([\s\S]+)$/.exec(text.trim())
  if (!m) return null
  const spec = parseReviewTargetArgs(m[1] ?? '')
  if (!spec) return null
  const workspacePath = useIDEWorkspace.getState().workspacePath
  if (!workspacePath) {
    return buildReviewTargetPrompt(spec, '', 'no workspace is open')
  }
  const res = await runCommand({
    command: buildReviewTargetCommand(spec),
    workspacePath,
    mode: 'read-only',
  })
  if (!res.success) {
    return buildReviewTargetPrompt(spec, '', res.error || 'the git command failed')
  }
  const stdout = res.data.stdout ?? ''
  if (!stdout.trim()) {
    return buildReviewTargetPrompt(spec, '', (res.data.stderr ?? '').trim() || undefined)
  }
  return buildReviewTargetPrompt(spec, stdout)
}

/** /permission ask|auto|full 动作型斜杠命令(2026-07-25 深化,深度遵循统一工程规范)
 * - /permission ask:切换到 default 模式(请求批准,默认)
 * - /permission auto:切换到 accept-edits 模式(自动接受编辑)
 * - /permission full:切换到 bypass-permissions 模式(完全访问,高风险)
 * - 必须以 /permission 开头,后接 ask/auto/full + 空白或行尾(避免误伤 /permissioned 等)
 * - 命中即清空输入框 + 走 switchPermissionMode 切换模式
 * - 纯 UI 状态切换,不需要登录,不调用 LLM,不需要创建会话
 * - 切换失败时回滚 + toast 报错
 * - 切到 full → 5s 撤销 toast(与 PermissionModePopover 一致体验)
 * - 首次切到 full + 未在 localStorage 静默 → 走 store.pendingFullAccess,
 *   由 message-input 渲染 FullAccessConfirmDialog,确认后切模式 */
export async function tryHandlePermissionSlash(
  text: string,
  t: (key: string, vars?: Record<string, string>) => string,
): Promise<boolean> {
  const trimmed = text.trimStart()
  // 必须以 /permission 开头,后接 ask/auto/full + 空白或行尾
  const m = /^\/permission\s+(ask|auto|full)\b\s*$/.exec(trimmed)
  if (!m) return false
  const target = m[1] as 'ask' | 'auto' | 'full'
  // 翻译函数由 useChat 调用方传入,保持模块级函数不违反 Hooks 规则。
  const { switchPermissionMode } = await import('@/components/ai/permission-mode-popover')
  const modeMap: Record<'ask' | 'auto' | 'full', WorkspacePermissionMode> = {
    ask: 'default',
    auto: 'accept-edits',
    full: 'bypass-permissions',
  }
  const targetMode = modeMap[target]
  // 已是目标模式:不重复切换,仅 toast 提示
  // 2026-08-31:未绑定工作区时读暂存模式,避免 /permission 已激活误判
  const st = useAiPanelStore.getState()
  const currentMode = st.activeWorkspace?.mode ?? st.pendingPermissionMode
  const labelKey =
    target === 'ask'
      ? 'permissionLabelAsk'
      : target === 'auto'
        ? 'permissionLabelAuto'
        : 'permissionLabelFull'
  const label = t(labelKey)
  if (currentMode === targetMode) {
    toast.info(t('permissionAlreadyActive', { mode: label }))
    return true
  }
  // 切到 full + 首次启用 + 未静默 → 弹确认弹窗(2026-07-25 深化,深度遵循统一工程规范)
  // 由 message-input 的 FullAccessConfirmBridge 监听 store.pendingFullAccess 渲染 Dialog
  if (target === 'full' && !isFullAccessConfirmSuppressed()) {
    useAiPanelStore.getState().setPendingFullAccess(true)
    return true
  }
  // 切换模式(乐观更新 + 落库 + 失败回滚)
  const result = await switchPermissionMode(targetMode)
  if (!result.ok) {
    toast.error(t('permissionSwitchFailed', { error: result.error ?? t('permissionUnknownError') }))
    return true
  }
  // 切完模式 → 把刚被 message-input useEffect 占位为 'popover' 的最新一条记录
  // source 改为 'slash'(2026-07-25 深化,来源精细化)
  try {
    const { updateLatestRecordSource } = await import('@/lib/permission-mode-history')
    updateLatestRecordSource('slash', (e) => e.mode === targetMode)
  } catch {
    // permission-mode-history 模块不可用时静默(避免 slash 命令主流程受阻)
  }
  // 切到 full → 5s 撤销 toast(与 PermissionModePopover 一致体验)
  if (target === 'full' && result.previousMode) {
    toast(t('permissionSwitchedFullTitle'), {
      description: t('permissionSwitchedFullDesc', { previous: result.previousMode }),
      duration: 5000,
      action: {
        label: t('permissionUndoLabel'),
        onClick: async () => {
          await switchPermissionMode(result.previousMode!)
        },
      },
    })
  } else if (target === 'auto') {
    toast.success(t('permissionSwitchedAutoTitle'), {
      description: t('permissionSwitchedAutoDesc'),
      duration: 3000,
    })
  } else if (target === 'ask' && result.previousMode === 'bypass-permissions') {
    toast.success(t('permissionSwitchedAskTitle'), {
      description: t('permissionSwitchedAskDesc'),
      duration: 3000,
    })
  }
  return true
}

/** /goal 会话目标斜杠命令(W24,2026-09-14 立,对齐 AGENTS.md §8 goal 模式工作流)
 * - /goal <目标>:设定 / 更新当前会话目标(goal store 状态机置 active)
 * - /goal:查看当前目标(无目标时提示用法)
 * - /goal done:标记当前目标完成;/goal clear:清除目标
 * - 命中即返回 true,不发送给 LLM,清空输入框;GoalCard 在工具面板「目标」tab 推进
 * - t: next-intl 'chat' 翻译函数(与 tryHandleChatModeSlash 一致)
 *
 * D152(2026-09-29 立,拍板「服务化,但存会话元数据、不建新表」):本命令从"只改这台浏览器"
 * 升成 **乐观更新 + 上行写主副本** —— 先落本地缓存(界面立刻有反馈,不等网络),再打
 * `POST /llm/sessions/{session_id}/goal`。下行 `goal_updated` 帧由 send-message.ts 的
 * onGoalUpdate 覆盖回来(含别的端在同一会话上写的目标)。
 * 三条刻意:
 *  ① 拿不到 conversationId 就**不发**(不猜地址)—— 表现退回纯本地态,与改前逐字同形;
 *  ② `accepted:false` 不弹错(服务端对"没这条会话"与"不是你的"刻意同形回包,
 *     弹错等于把存在性差异送给调用方),只留一行日志;
 *  ③ `done` 档**不上行**:端点只有 set/pause/resume/clear 四个动作,没有把状态写成
 *     done 的口(服务端那一半本轮不得改),所以 done 今天仍是本机态 —— 已登记为敞口。
 */
export function tryHandleGoalSlash(
  text: string,
  t: (key: string, vars?: Record<string, string>) => string,
  // 票60 步序四:会话域按 store 实例寻址(默认单例 = 既有行为逐字节等价;
  // 窗格场景由 send-message 传 pane 实例,`/goal clear` 的上行会话取自该窗格)。
  chatStore: ChatStore = useChatStore,
): boolean {
  const trimmed = text.trim()
  if (trimmed !== '/goal' && !trimmed.startsWith('/goal ') && !trimmed.startsWith('/goal\n')) {
    return false
  }
  const rest = trimmed.slice('/goal'.length).trim()
  const goalStore = useGoalStore.getState()
  // 无参数:查看当前目标
  if (!rest) {
    const g = goalStore.goal
    if (!g) {
      toast.info(t('goalNone'))
    } else {
      toast.info(t('goalCurrent', { goal: g.text, progress: String(g.progress) }))
    }
    return true
  }
  // 操作子命令:done / clear
  if (rest === 'done') {
    if (goalStore.goal) {
      goalStore.setStatus('done')
      toast.success(t('goalDone'))
    } else {
      toast.info(t('goalNone'))
    }
    return true
  }
  if (rest === 'clear') {
    goalStore.clear()
    pushGoalToServer('clear', undefined, chatStore)
    toast.success(t('goalCleared'))
    return true
  }
  // 设定 / 更新目标文本
  goalStore.setGoal(rest)
  pushGoalToServer('set', rest, chatStore)
  toast.success(t('goalSet'))
  return true
}

/**
 * D152:`/goal` 的上行出口(唯一一处)。
 *
 * 会话 id 取 chat store 的 `conversationId` —— 它就是端点路径里的 `{session_id}`
 * (服务端按 `metadata.conversationId` 反查引擎线程行,见 llm.py 的
 * `resolve_thread_id_for_conversation`)。缺它就不发:猜一个地址发出去,表现是
 * "点了什么都没发生且不报错"(D151 那一课的同一型)。
 *
 * fire-and-forget 是本票的选择,不是疏忽:`/goal` 命中即吞掉这条输入、不进 LLM 流,
 * 把它 await 成"发送前的一跳"会让一次网络抖动变成目标设不上;而下行帧会把它追平,
 * 所以写失败的真相面是"日志 + 下一帧没来",不是"界面卡住"。
 */
function pushGoalToServer(
  action: 'set' | 'pause' | 'resume' | 'clear',
  objective?: string,
  // 票60 步序四:conversationId 取调用方传入的 store 实例(默认单例,零回归)
  chatStore: ChatStore = useChatStore,
): void {
  const conversationId = chatStore.getState().conversationId
  if (!conversationId) {
    logger.info(`[goal] 本轮还没有会话 id,目标只落本机缓存,未上行(action=${action})`)
    return
  }
  void postSessionGoal(conversationId, {
    action,
    ...(typeof objective === 'string' && objective ? { objective } : {}),
  })
    .then((ack) => {
      // 未 accepted = 服务端没有这个会话的主副本(或不属于本主体)——两种同形,不区分、不弹错
      if (!ack.accepted) {
        logger.info(
          `[goal] 服务端未接收该会话的目标写入(action=${action}, session=${conversationId})`,
        )
      }
    })
    .catch((e: unknown) => {
      logger.warn(`[goal] 目标上行失败(action=${action}): ${toUserFriendlyMessage(e) ?? e}`)
    })
}

/** /btw 临时侧聊斜杠命令(W24,2026-09-14 立,遵循统一工程规范)
 * - /btw <问题>:直调 REST 单副本问答(复用 /api/best-of-n/run N=1 通道),
 *   回答作为 assistant 消息写入本地消息流,但携带 meta.sidechat 标记:
 *   1) LLM 主线历史构建时过滤(send-message.ts buildHistory)
 *   2) 持久化预填充(partialize recentMessages)过滤
 *   3) 不调 persistMessageSafe —— 服务端会话历史不含侧聊
 * - 回答正文以引用块前缀标注「侧聊」,随 markdown 渲染与主消息区分
 * - t: next-intl 'chat' 翻译函数 */
export async function tryHandleBtwSlash(
  text: string,
  t: (key: string, vars?: Record<string, string>) => string,
  // 票60 步序四:侧聊回显写调用方的 store 实例(默认单例,零回归)——
  // 窗格里 /btw 的回答落在该窗格,不再串到根单例。
  chatStore: ChatStore = useChatStore,
): Promise<boolean> {
  const trimmed = text.trim()
  if (trimmed !== '/btw' && !trimmed.startsWith('/btw ') && !trimmed.startsWith('/btw\n')) {
    return false
  }
  const rest = trimmed.slice('/btw'.length).trim()
  if (!rest) {
    toast.info(t('btwUsage'))
    return true
  }
  try {
    // 单副本直调:不走 LLM chat 流,不写主线历史
    const d = await runBestOfN(rest, 1)
    const c = d.candidates[0]
    const answer = c?.content || t('btwNoAnswer')
    const store = chatStore.getState()
    store.addMessage({
      role: 'assistant',
      content: `> 💬 **${t('btwBadge')}** · ${rest}\n\n${answer}`,
      model: c?.model ?? store.currentModel,
      meta: { sidechat: true },
    })
    toast.info(t('btwNotSaved'))
  } catch (e: unknown) {
    toast.error(t('btwFailed', { error: toUserFriendlyMessage(e) }))
  }
  return true
}

/** D28 快速侧问 · 即答执行器(2026-09-20 立,/btw 的「可排队」升级):
 * - 对单条侧问执行即答,内部与 tryHandleBtwSlash 完全同构:
 *   直调 REST runBestOfN(question, 1) 单副本问答,回答以 assistant 消息写入
 *   本地消息流,携带 meta.sidechat 标记(1) LLM 主线历史构建时过滤
 *   (send-message.ts buildHistory)(2) 持久化预填充过滤(3) 不调 persistMessageSafe,
 *   服务端会话历史不含侧问回答;
 * - badge 用独立 key sideBadge(不复用 btwBadge),便于在消息流中区分 /side 与 /btw 来源;
 * - 与 /btw 的差异:本函数**不吞错**——失败原样抛给调用方
 *   (submit 空闲路径恢复输入框供重试 / 流结束补答路径 toast sideAnswerFailed),
 *   由调用方决定失败兜底;成功后不弹 toast(回答立即可见,入队路径已提示过 sideEnqueued)。
 * - t: next-intl 'chat' 翻译函数 */
/** D75 生命周期挂点(2026-11-01 装腿):调用方把手交给即答执行器,由它写状态、端内不再判过期。
 *  - `conversationId`:落在哪个会话的侧问桶(缺省 ⇒ 本条不落任何生命周期记录,行为同装腿前);
 *  - `itemId`:桶里已存在的条目(补答路径);即答路径没有条目 ⇒ 留空,流末另登记一枚。 */
interface SideAnswerLifecycleHandle {
  conversationId?: string
  itemId?: string
}

export async function answerSideQuestion(
  question: string,
  t: (key: string, vars?: Record<string, string>) => string,
  // 票60 步序四:侧问回答写调用方的 store 实例(默认单例,零回归)
  chatStore: ChatStore = useChatStore,
  lifecycle?: SideAnswerLifecycleHandle,
): Promise<void> {
  const conversationId = lifecycle?.conversationId
  const itemId = lifecycle?.itemId
  const store = chatStore.getState()
  // 瞬间②「补答起答」:显式重申 running(幂等)。此刻答案尚未落地,写 running 后
  // 即便这次请求失败,条目仍留在桶里等下一轮流末重试 —— 不会被当成"已产出待取走"误清。
  if (conversationId && itemId) store.setSideTaskState(conversationId, itemId, 'running')
  // 单副本直调:不走 LLM chat 流,不写主线历史
  const d = await runBestOfN(question, 1)
  const c = d.candidates[0]
  const answer = c?.content || t('btwNoAnswer')
  const after = chatStore.getState()
  after.addMessage({
    role: 'assistant',
    content: `> 💬 **${t('sideBadge')}** · ${question}\n\n${answer}`,
    model: c?.model ?? after.currentModel,
    meta: { sidechat: true },
  })
  // 瞬间③「流末答案落地」:上面这条 sidechat 消息就是该侧问任务的全部产物,
  // 自此进入 completed —— 共享判据只对 completed 起算保留窗口(running 永不过期)。
  // 补答路径就地翻态;即答路径(无 itemId)登记一枚 completed 条目承载后续交代。
  if (conversationId) {
    if (itemId) after.setSideTaskState(conversationId, itemId, 'completed')
    else after.recordSideTaskAnswer(conversationId, question)
  }
}

/** D28 快速侧问 · /side 前缀识别(2026-09-20 立,纯解析无副作用):
 * - 识别 '/side'、'/side '、'/side\n' 三种前缀形态(与 /btw 前缀判定同构);
 * - 命中且带参数:返回 { handled: true, question },由调用方(use-message-submit /
 *   message-input 流结束 effect)按流式/空闲分流(入队暂存 / 即答),本函数不发送不弹提示;
 * - 命中但空参数:返回 { handled: true, question: null },调用方提示 sideUsage 用法;
 * - 未命中:返回 { handled: false, question: null },调用方继续走原有命令/发送链路。
 * - _t: 预留翻译函数(签名与 tryHandleBtwSlash 等兄弟函数保持一致,当前解析无需翻译) */
export function tryHandleSideSlash(
  text: string,
  _t: (key: string, vars?: Record<string, string>) => string,
): { handled: boolean; question: string | null } {
  const trimmed = text.trim()
  if (trimmed !== '/side' && !trimmed.startsWith('/side ') && !trimmed.startsWith('/side\n')) {
    return { handled: false, question: null }
  }
  const rest = trimmed.slice('/side'.length).trim()
  if (!rest) {
    return { handled: true, question: null }
  }
  return { handled: true, question: rest }
}

/** W28 Smart Commit(2026-09-14 立,对齐 CodeBuddy AI 提交):
 * - /commit [补充说明]:AI 生成提交信息并自动 git add + commit
 * - 流程:commit.before 钩子 → git status 检查变更 → git diff 拿变更内容
 *   → runBestOfN(N=1) 让 LLM 生成 Conventional Commits 信息
 *   → git add -A + git commit → commit.after 钩子 → 侧聊消息回显结果
 * - 无工作区 / 无变更时提前终止并提示
 * - t: next-intl 'chat' 翻译函数 */
function escapeCommitMessage(msg: string): string {
  return msg.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

export async function tryHandleCommitSlash(
  text: string,
  t: (key: string, vars?: Record<string, string>) => string,
  // 票60 步序四:commit 回显写调用方的 store 实例(默认单例,零回归)
  chatStore: ChatStore = useChatStore,
): Promise<boolean> {
  const trimmed = text.trim()
  if (
    trimmed !== '/commit' &&
    !trimmed.startsWith('/commit ') &&
    !trimmed.startsWith('/commit\n')
  ) {
    return false
  }
  const hint = trimmed.slice('/commit'.length).trim()
  const workspacePath = useIDEWorkspace.getState().workspacePath
  if (!workspacePath) {
    toast.warning(t('commitNoWorkspace'))
    return true
  }
  try {
    // commit.before 钩子
    emitAgentHook('commit.before', { summary: hint || 'auto' })
    // 1. 检查是否有变更
    const statusRes = await runCommand({
      command: 'git status --porcelain',
      workspacePath,
      mode: 'read-only',
    })
    if (!statusRes.success) {
      toast.error(t('commitStatusFailed', { error: statusRes.error ?? '' }))
      return true
    }
    const statusOut = statusRes.data.stdout.trim()
    if (!statusOut) {
      toast.info(t('commitNothing'))
      return true
    }
    // 2. 拿变更内容(暂存 + 未暂存,截断到 6000 字符防 prompt 爆炸)
    const diffRes = await runCommand({
      command: 'git diff HEAD --stat',
      workspacePath,
      mode: 'read-only',
    })
    const diffStat = diffRes.success ? diffRes.data.stdout.slice(0, 3000) : statusOut
    // 3. LLM 生成提交信息(单副本直调,复用 /api/best-of-n/run 通道)
    const prompt = [
      'You are a git commit message generator. Output ONLY one line in Conventional Commits format',
      '(type(scope): subject), max 72 chars. Reply in the primary language of the changes,',
      'no explanations, no quotes, no markdown.',
      hint ? `User hint: ${hint}` : '',
      `Changed files:\n${diffStat.slice(0, 3000)}`,
    ]
      .filter(Boolean)
      .join('\n')
    const d = await runBestOfN(prompt, 1)
    const c = d.candidates[0]
    let message = (c?.content ?? '').trim().split('\n')[0]?.slice(0, 72) ?? ''
    if (!message) message = 'chore: update workspace files'
    // 4. 暂存 + 提交
    const addRes = await runCommand({
      command: 'git add -A',
      workspacePath,
      mode: 'workspace-write',
    })
    if (!addRes.success) {
      toast.error(t('commitAddFailed', { error: addRes.error ?? '' }))
      return true
    }
    const commitRes = await runCommand({
      command: `git commit -m "${escapeCommitMessage(message)}"`,
      workspacePath,
      mode: 'workspace-write',
    })
    const ok = commitRes.success
    // 5. 刷新源码管理面板(git log / diff / staged)
    if (ok) {
      void useIDEWorkspace.getState().fetchGitLog()
      void useIDEWorkspace.getState().fetchDiffFiles()
    }
    // commit.after 钩子
    emitAgentHook('commit.after', { summary: `${ok ? 'ok' : 'failed'}: ${message}` })
    // 侧聊消息回显结果(不污染主线历史,同 /btw 模式)
    const store = chatStore.getState()
    store.addMessage({
      role: 'assistant',
      content: [
        `> 🔧 **${t('commitBadge')}**`,
        '',
        `- ${t('commitResult', { ok: ok ? '✅' : '❌' })}`,
        `- ${t('commitMessageLabel')}: \`${message}\``,
        `- ${t('commitFilesLabel')}: ${statusOut.split('\n').length}`,
        ...(ok ? [] : [`- ${t('commitErrorLabel')}: ${commitRes.error ?? ''}`]),
      ].join('\n'),
      model: store.currentModel,
      meta: { sidechat: true },
    })
  } catch (e: unknown) {
    toast.error(t('commitFailed', { error: toUserFriendlyMessage(e) }))
  }
  return true
}

/** /bestof 斜杠命令:同任务 N 副本并行执行 + LLM 评审自动择优(2026-09-07 立,遵循统一工程规范)
 *  格式:/bestof <任务描述> [#N]  N=副本数 1-5,默认 3
 *  直调 POST /api/best-of-n/run(经 web 代理 → ai-service 8803),不走 LLM chat 流。
 *  耗时可达分钟级(N 副本同步执行 + 评审),timeoutMs 放大到 180s。 */
async function tryHandleBestOfSlash(
  text: string,
  // P3 #36(2026-09-16 立):onResult 增加可选 extra —— bestOfRunId 写入 assistant 消息
  // meta,消息流内按 runId 渲染并排对比卡(数据源 best-of store.results 映射)
  onResult: (assistantContent: string, extra?: { bestOfRunId?: string }) => void,
): Promise<boolean> {
  const trimmed = text.trim()
  if (
    trimmed !== '/bestof' &&
    !trimmed.startsWith('/bestof ') &&
    !trimmed.startsWith('/bestof\n')
  ) {
    return false
  }
  let rest = trimmed.slice('/bestof'.length).trim()
  // 可选 #N 尾缀控制副本数(1-5)
  let n = 3
  const nMatch = rest.match(/\s#(\d+)\s*$/)
  if (nMatch) {
    n = Math.min(5, Math.max(1, Number(nMatch[1]) || 3))
    rest = rest.slice(0, nMatch.index).trim()
  }
  if (!rest) {
    onResult('用法: /bestof <任务描述> [#N]。例如 /bestof 用一句话介绍量子计算 #3(N=副本数,默认 3)')
    return true
  }
  try {
    // W23(2026-09-14):直调 REST 后把完整结果写入 best-of store,工具面板 BestOfCompare 并排对比
    const d = await runBestOfN(rest, n)
    useBestOfStore.getState().setResult(rest, d)
    const lines = [
      `### 🏆 Best-of-N 择优(N=${d.nRequested},${d.evaluatorFallback ? '评审兜底' : `评审 ${d.evaluatorModel}`},总成本 $${d.totalCostUsd.toFixed(4)})`,
      '',
      d.winner.content || '(空回复)',
      '',
      '| 副本 | 评分 | 模型 | 耗时 | 状态 |',
      '| --- | --- | --- | --- | --- |',
      ...d.candidates.map(
        (c) =>
          `| #${c.candidate_id} | ${c.score ?? '—'} | ${c.model} | ${c.latency_ms}ms | ${c.ok ? '✅' : `❌ ${c.error.slice(0, 40)}`} |`,
      ),
    ]
    if (d.rationale) lines.push('', `📌 评审理由: ${d.rationale}`)
    onResult(lines.join('\n'), { bestOfRunId: d.runId })
  } catch (e: unknown) {
    onResult(`❌ /bestof 调用失败: ${toUserFriendlyMessage(e)}`)
  }
  return true
}

export async function tryHandleSelfMediaSlash(
  text: string,
  // P3 #36(2026-09-16 立):转发 tryHandleBestOfSlash 的 extra(含 bestOfRunId)给宿主
  onResult: (assistantContent: string, extra?: { bestOfRunId?: string }) => void,
): Promise<boolean> {
  // 返回 true 表示命中斜杠命令(已调 skill),false 表示走原 chat 流程
  // 优先检查 /bestof(直调 REST 择优,2026-09-07)与 /auto-task(独立处理,因 endpoint 含路径参数)
  if (await tryHandleBestOfSlash(text, onResult)) return true
  if (await tryHandleAutoTaskSlash(text, onResult)) return true
  const trimmed = text.trim()
  const matched = Object.keys(SELF_MEDIA_SLASH_MAP).find(
    (cmd) => trimmed === cmd || trimmed.startsWith(cmd + ' ') || trimmed.startsWith(cmd + '\n'),
  )
  if (!matched) return false
  const cfg = SELF_MEDIA_SLASH_MAP[matched as keyof typeof SELF_MEDIA_SLASH_MAP]
  const rest = trimmed.slice(matched.length).trim()
  const body = cfg.parseArgs(rest)
  const systemPrompt = await loadDesktopCustomInstructionsDirective()
  try {
    const r = await fetchApi<SlashCommandData>(cfg.endpoint, {
      method: 'POST',
      body: JSON.stringify({
        ...body,
        dryRun: true,
        ...(systemPrompt ? { system_prompt: systemPrompt } : {}),
      }),
    })
    onResult(cfg.format(r))
  } catch (e: unknown) {
    onResult(`❌ ${matched} 调用失败: ${toUserFriendlyMessage(e)}`)
  }
  return true
}

// ============================================================================
// D117 工具型斜杠命令(G-231,2026-09-27 立,遵循统一工程规范)
// ============================================================================

/** /status 会话状态报告的纯组装(无副作用,可单测)。
 *  上下文占用口径:最后一条成功 assistant 消息的 provider promptTokens / 模型窗口容量
 *  —— 与 context-usage-ring 的「总量校准」同源(服务端装配后的真实 prompt 占用),
 *  不在浏览器端复刻归因分解(那是 ring 弹窗的职责)。 */
interface SessionStatusInput {
  model: string
  conversationId: string | null
  permissionMode: string | null
  contextCapacityTokens: number
  lastAssistantPromptTokens: number | null
  sessionCompletionTokens: number
  sessionCostUsd: number | null
  messageCount: number
}

export function buildSessionStatusReport(
  input: SessionStatusInput,
  t: (key: string, vars?: Record<string, string>) => string,
): string {
  const lines: string[] = [`### ${t('slashCmd.statusReportTitle')}`, '']
  lines.push(`- ${t('slashCmd.statusModel')}: \`${input.model || '-'}\``)
  lines.push(`- ${t('slashCmd.statusConversation')}: \`${input.conversationId ?? '-'}\``)
  if (input.permissionMode) {
    lines.push(`- ${t('slashCmd.statusPermission')}: ${input.permissionMode}`)
  }
  if (input.lastAssistantPromptTokens !== null && input.contextCapacityTokens > 0) {
    const pct = Math.min(
      100,
      Math.round((input.lastAssistantPromptTokens / input.contextCapacityTokens) * 100),
    )
    lines.push(
      `- ${t('slashCmd.statusContext', {
        used: formatTokenCount(input.lastAssistantPromptTokens),
        capacity: formatContextWindow(input.contextCapacityTokens),
        pct: String(pct),
      })}`,
    )
  }
  if (input.sessionCompletionTokens > 0) {
    lines.push(
      `- ${t('slashCmd.statusTokens', { tokens: formatTokenCount(input.sessionCompletionTokens) })}`,
    )
  }
  if (input.sessionCostUsd !== null && input.sessionCostUsd > 0) {
    lines.push(`- ${t('slashCmd.statusCost', { cost: input.sessionCostUsd.toFixed(4) })}`)
  }
  lines.push(`- ${t('slashCmd.statusMessages', { count: String(input.messageCount) })}`)
  return lines.join('\n')
}

/** D117 工具型斜杠命令统一入口:/diff /status /model /mcp /compact。
 *  - 命中任一即返回 true(不发送给 LLM,调用方清空输入框);
 *  - 均为纯前端动作/直调 REST,不创建会话、不进主线历史(status 经 sidechat 消息回显);
 *  - id 清单唯一登记处:lib/command-registry.ts 的 CHAT_TOOL_COMMANDS。 */
export async function tryHandleToolSlash(
  text: string,
  t: (key: string, vars?: Record<string, string>) => string,
  // 票60 步序四:diff/status/compact 读写调用方的 store 实例(默认单例,零回归)——
  // 窗格里 /diff 收集的是该窗格的消息、/status 读的是该窗格的用量、/compact 守卫与
  // 重拉写回都落在该窗格,不再串到根单例。
  chatStore: ChatStore = useChatStore,
  navigate?: (href: string) => void,
): Promise<boolean> {
  const trimmed = text.trim()
  const m = /^\/(diff|status|model|mcp|compact)\b\s*$/.exec(trimmed)
  if (!m) return false
  const cmd = m[1]!
  const store = chatStore.getState()

  if (cmd === 'diff') {
    const changes = collectSessionFileChanges(store.messages)
    if (changes.length === 0) {
      toast.info(t('slashCmd.diffEmpty'))
      return true
    }
    useSessionDiffStore.getState().openWith(changes)
    return true
  }

  if (cmd === 'status') {
    const usageByMessageId = store.usageByMessageId
    const lastAssistant = [...store.messages]
      .reverse()
      .find((msg) => msg.role === 'assistant' && !msg.error && msg.content)
    const lastUsage = lastAssistant ? usageByMessageId[lastAssistant.id] : undefined
    let sessionCompletionTokens = 0
    let sessionCostUsd: number | null = null
    for (const u of Object.values(usageByMessageId)) {
      sessionCompletionTokens += u.completionTokens ?? 0
      if (typeof u.costUsd === 'number') {
        sessionCostUsd = (sessionCostUsd ?? 0) + u.costUsd
      }
    }
    const panel = useAiPanelStore.getState()
    const permissionMode = panel.activeWorkspace?.mode ?? panel.pendingPermissionMode
    const report = buildSessionStatusReport(
      {
        model: store.currentModel,
        conversationId: store.conversationId,
        permissionMode: permissionMode ?? null,
        contextCapacityTokens: getModelContextCapacity(store.currentModel),
        lastAssistantPromptTokens: lastUsage?.promptTokens ?? null,
        sessionCompletionTokens,
        sessionCostUsd,
        messageCount: store.messages.filter(
          (msg) => !msg.error && (msg.role === 'user' || msg.role === 'assistant') && msg.content,
        ).length,
      },
      t,
    )
    store.addMessage({
      role: 'assistant',
      content: `> **${t('slashCmd.statusBadge')}**\n\n${report}`,
      model: store.currentModel,
      meta: { sidechat: true },
    })
    return true
  }

  if (cmd === 'model') {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ihui:model-selector:open'))
    }
    return true
  }

  if (cmd === 'mcp') {
    if (navigate) navigate('/mcp-store')
    else if (typeof window !== 'undefined') window.location.assign('/mcp-store')
    return true
  }

  // cmd === 'compact'
  await runManualCompact(store.conversationId, t, chatStore)
  return true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
