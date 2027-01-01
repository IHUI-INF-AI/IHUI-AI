// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍​‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端 AI 流式执行过程工具卡片(计划「#12 小程序 AI 增强」核心交付之二)。
 *
 * 对齐 web 端 ai-side-panel 的 PlanStepsCard / SubAgentActivityFeed / 终端卡片,
 * 以及 mobile-rn 聊天工具卡,原生渲染三类卡片:
 *  1. 计划步骤(PlanStepsCard)— Codex 三状态(pending / in_progress / completed)
 *  2. 工具调用(ToolCallCard)— 名称 + 状态 + 耗时
 *  3. 终端输出(TerminalCard)— 命令 + 状态 + 输出(可复制)
 *
 * 视觉对齐项目 tokens(src/app.css):卡片底 --color-streamed-container-bg,
 * 边框 --color-line-container,状态色 --color-success / --color-warning / --color-danger,
 * 图标用 LineIcon(禁用 emoji / 原生 alert)。容器圆角用具体数值(禁 rounded-full)。
 */
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { formatDurationCompactMs } from '@ihui/shared/utils/format-duration'
import { useI18n, useTt } from '@/i18n'
import LineIcon from '@/components/LineIcon'
import type {
  ToolCallView,
  PlanStepView,
  TerminalTaskView,
  SteerNoticeView,
  SubagentTaskView,
} from '@/pkg-ai/ai/cards/types'
// D64④:八态卡视图判据的唯一派发点(shared element-pack);端内只做 tone→样式映射与取词。
import {
  backgroundTaskView,
  isBackgroundTaskState,
  ELEMENT_PACK_NAMESPACE,
} from '@ihui/shared/chat/element-pack'
import type { ElementPackTone, BackgroundTaskState } from '@ihui/shared/chat/element-pack'
import {
  formatToolMetric,
  localizeToolText,
  toolDelta,
  toolRowTitle,
  viewToolCall,
} from '@/pkg-ai/ai/cards/tool-line'
import type { ToolSubjectKind } from '@ihui/shared/chat'
import './ai-cards.css'
import { onToast } from '@/host/on-toast'
import { Tappable, Button } from '@ihui/ui-native'

/** 耗时格式化(ms / s,单位非中文,无需 i18n):零/负/非法值返回空串。 */
function formatDurationValue(ms?: number): string {
  return formatDurationCompactMs(ms, { empty: '', emptyOnZero: true, roundSubMs: true })
}

/** 对象等宽档:与 web stream-ui 的 STREAM_SUBJECT_MONO 同判据(路径 / URL / 命令用等宽体) */
const MONO_SUBJECT_KINDS: ReadonlySet<ToolSubjectKind> = new Set(['path', 'url', 'command'])

/** 工具来源角标文案 key(映射到 ai.cards.source.*) */
function sourceLabelKey(source?: ToolCallView['serverSource']): string | null {
  if (source === 'builtin') return 'ai.cards.source.builtin'
  if (source === 'plugin') return 'ai.cards.source.plugin'
  if (source === 'mcp') return 'ai.cards.source.mcp'
  return null
}

/* ===================== 计划步骤卡片 ===================== */
function PlanStepsCard({ steps }: { steps: PlanStepView[] }) {
  const { t } = useI18n()
  if (!steps.length) return null
  return (
    <View className="ai-card-section">
      <View className="ai-card-section-head">
        <LineIcon name="bar-chart-3" size={28} color="var(--color-primary)" />
        <Text className="ai-card-section-title">{t('ai.cards.plan.title')}</Text>
        <Text className="ai-card-section-count">{steps.length}</Text>
      </View>
      <View className="ai-card-plan-list">
        {steps.map((s, i) => {
          const statusClass =
            s.status === 'completed' ? 'done' : s.status === 'in_progress' ? 'running' : 'pending'
          const errClass = s.error ? ' error' : ''
          return (
            <View className="ai-card-plan-item" key={s.id || i}>
              <View className={`ai-card-plan-dot ${statusClass}${errClass}`}>
                {s.status === 'completed' ? (
                  <LineIcon name="check-success" size={22} color="var(--color-white)" />
                ) : s.status === 'in_progress' ? (
                  <View className="ai-card-spinner">
                    <View className="ai-card-spinner-dot" />
                    <View className="ai-card-spinner-dot" />
                    <View className="ai-card-spinner-dot" />
                  </View>
                ) : null}
              </View>
              <View className="ai-card-plan-body">
                <Text className={`ai-card-plan-text${errClass}`}>
                  {localizeToolText(s.step, t)}
                </Text>
                {s.explanation ? (
                  <Text className="ai-card-plan-explain">{localizeToolText(s.explanation, t)}</Text>
                ) : null}
                {s.status === 'completed' && formatDurationValue(s.durationMs) ? (
                  <Text className="ai-card-plan-duration">{formatDurationValue(s.durationMs)}</Text>
                ) : null}
              </View>
            </View>
          )
        })}
      </View>
    </View>
  )
}

/* ===================== 工具调用卡片 ===================== */
function ToolCallCard({ calls }: { calls: ToolCallView[] }) {
  const { t } = useI18n()
  if (!calls.length) return null
  return (
    <View className="ai-card-section">
      <View className="ai-card-section-head">
        <LineIcon name="flask-conical" size={28} color="var(--color-primary)" />
        <Text className="ai-card-section-title">{t('ai.cards.tool.title')}</Text>
        <Text className="ai-card-section-count">{calls.length}</Text>
      </View>
      <View className="ai-card-tool-list">
        {calls.map((c, i) => {
          const key = c.id || `tool_${i}`
          const labelKey =
            c.status === 'running'
              ? 'ai.cards.status.running'
              : c.status === 'error'
                ? 'ai.cards.status.failed'
                : 'ai.cards.status.done'
          const srcKey = sourceLabelKey(c.serverSource)
          // 一行话的素材来自共享层:功能名 + 对象 + 结果度量 + 写类 ± 行数(端内不再自行挖 args/result)
          const view = viewToolCall(c)
          const metric = formatToolMetric(view.metricKind, view.metricValue, t)
          const delta = view.writesFile ? toolDelta(view, t) : { added: null, removed: null }
          const elapsed = formatDurationValue(c.durationMs)
          return (
            <View className={`ai-card-tool-item${c.status === 'error' ? ' error' : ''}`} key={key}>
              <View className="ai-card-tool-icon">
                {c.status === 'running' ? (
                  <View className="ai-card-spinner">
                    <View className="ai-card-spinner-dot" />
                    <View className="ai-card-spinner-dot" />
                    <View className="ai-card-spinner-dot" />
                  </View>
                ) : c.status === 'error' ? (
                  <LineIcon name="triangle-alert" size={28} color="var(--color-danger)" />
                ) : (
                  <LineIcon name="check-success" size={28} color="var(--color-success)" />
                )}
              </View>
              <View className="ai-card-tool-body">
                <View className="ai-card-tool-row">
                  <Text className="ai-card-tool-name">{toolRowTitle(c, t)}</Text>
                  {view.subject ? (
                    <Text
                      className={`ai-card-tool-subject${
                        MONO_SUBJECT_KINDS.has(view.subjectKind) ? ' mono' : ''
                      }`}
                    >
                      {view.subject}
                    </Text>
                  ) : (
                    <View className="ai-card-tool-subject-spacer" />
                  )}
                  {srcKey ? <Text className="ai-card-tool-source">{t(srcKey)}</Text> : null}
                </View>
                <View className="ai-card-tool-row">
                  <Text
                    className={`ai-card-tool-status ${c.status === 'error' ? 'error' : c.status === 'running' ? 'running' : 'done'}`}
                  >
                    {t(labelKey)}
                  </Text>
                  {metric ? <Text className="ai-card-tool-metric">{metric}</Text> : null}
                  {delta.added || delta.removed ? (
                    <Text className="ai-card-tool-lines">
                      {delta.added ? (
                        <Text className="ai-card-tool-lines-added">{delta.added}</Text>
                      ) : null}
                      {delta.removed ? (
                        <Text className="ai-card-tool-lines-removed">{delta.removed}</Text>
                      ) : null}
                    </Text>
                  ) : null}
                  {elapsed ? <Text className="ai-card-tool-duration">{elapsed}</Text> : null}
                </View>
                {/* D113:工具流中 diff 预览(tool-delta 增量帧按 seq 收敛后的累计文本)。仅 running 态且非空才渲染
                    —— tool-result 到达时 partialDiff 已被清,最终 diff 由 result 的 ± 行接管;
                    与 web tool-call-card / RN 聊天工具卡同一条件,不新增文案标签。 */}
                {c.status === 'running' && c.partialDiff ? (
                  <View className="ai-card-tool-partial-diff">
                    <Text className="ai-card-tool-partial-diff-text">{c.partialDiff}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          )
        })}
      </View>
    </View>
  )
}

/* ===================== 终端输出卡片 ===================== */
function TerminalTaskItem({
  task,
  t,
}: {
  task: TerminalTaskView
  t: (k: string, p?: Record<string, string | number>) => string
}) {
  const [copied, setCopied] = useState(false)
  const copyOutput = () => {
    if (!task.output) return
    Taro.setClipboardData({
      data: task.output,
      success: () => {
        setCopied(true)
        onToast(t('ai.cards.terminal.copied'), { kind: 'info' })
        setTimeout(() => setCopied(false), 1500)
      },
    })
  }
  const statusKey =
    task.status === 'running'
      ? 'ai.cards.status.running'
      : task.status === 'failed'
        ? 'ai.cards.status.failed'
        : 'ai.cards.status.done'
  return (
    <View className={`ai-card-term-item${task.status === 'failed' ? ' error' : ''}`}>
      {task.status === 'running' && task.waitingInput ? (
        // D151(2026-09-29 立):命令停在"等键盘输入"。本端**只交代、不代答** —— 手机键盘
        // 送不进 ai-service 那条进程,给一个按了没反应的输入框是假 affordance,比不给更坏。
        // 两行都是既有词包键(shared 命名空间 chat.terminal.*),零新字面量、零新色值。
        <View className="ai-card-term-waiting">
          <Text className="ai-card-section-note">{t('chat.terminal.waitingInput')}</Text>
          <Text className="ai-card-section-note">{t('chat.terminal.mobileUnsupported')}</Text>
        </View>
      ) : null}
      <View className="ai-card-term-head">
        <View className="ai-card-term-cmd">
          <Text className="ai-card-term-prompt">$</Text>
          <Text className="ai-card-term-command">{task.command}</Text>
        </View>
        <View className="ai-card-term-meta">
          <Text
            className={`ai-card-term-status ${task.status === 'failed' ? 'error' : task.status === 'running' ? 'running' : 'done'}`}
          >
            {t(statusKey)}
          </Text>
          {formatDurationValue(task.durationMs) ? (
            <Text className="ai-card-term-duration">{formatDurationValue(task.durationMs)}</Text>
          ) : null}
        </View>
      </View>
      {task.output ? (
        <View className="ai-card-term-output-wrap">
          <Text className="ai-card-term-output">{task.output}</Text>
          <Button
            size="icon-xs"
            variant="secondary"
            className="ai-card-term-copy"
            onClick={copyOutput}
            hoverClass="opacity-60"
            ariaRole="button"
            ariaLabel={copied ? t('ai.cards.terminal.copied') : t('ai.cards.terminal.copy')}
          >
            <LineIcon
              name={copied ? 'check-success' : 'copy'}
              size={36}
              color="var(--color-muted-foreground)"
            />
          </Button>
        </View>
      ) : null}
      {/* 后端只下发截断后的文本,复制按钮拿到的也只是这段 → 必须交代原始长度。
          G-647(2026-09-29 立):披露只认 shown<total,布尔 truncated 不作判据 ——
          totalChars 缺席时拿 output.length 充 total,等于喊"共 N 字"而 N 就是屏上这段,宁可不念。 */}
      {(task.output?.length ?? 0) < (task.totalChars ?? 0) ? (
        <Text className="ai-card-term-truncated">
          {t('ai.cards.terminal.truncated', { total: task.totalChars ?? 0 })}
        </Text>
      ) : null}
      {task.status === 'failed' ? (
        <Text className="ai-card-term-error">
          {t('ai.cards.terminal.exitCode', { code: task.exitCode ?? 1 })}
        </Text>
      ) : null}
    </View>
  )
}

function TerminalCard({ tasks }: { tasks: TerminalTaskView[] }) {
  const { t } = useI18n()
  if (!tasks.length) return null
  return (
    <View className="ai-card-section">
      <View className="ai-card-section-head">
        <LineIcon name="message-square" size={28} color="var(--color-primary)" />
        <Text className="ai-card-section-title">{t('ai.cards.terminal.title')}</Text>
        <Text className="ai-card-section-count">{tasks.length}</Text>
      </View>
      {/* 与 web terminal-section 同一句真值(os_sandbox allow_network 默认 False),措辞逐字同源于语言包 */}
      <Text className="ai-card-section-note">{t('ai.cards.terminal.isolation')}</Text>
      {tasks.map((task, i) => (
        <TerminalTaskItem task={task} t={t} key={task.id || `term_${i}`} />
      ))}
    </View>
  )
}

/* ===================== D34:本轮上下文注入交代 ===================== */

/** 与 apps/ai-service `llm.py` 的 injection_frames 同源(改 kind 必须两端同时改) */
const INJECTION_KIND_KEYS: Record<string, string> = {
  developer_instructions: 'ai.cards.injection.kind.developer',
  workspace_memory: 'ai.cards.injection.kind.workspace',
  repo_wiki: 'ai.cards.injection.kind.repoWiki',
  auto_context: 'ai.cards.injection.kind.autoContext',
}

interface InjectionRowData {
  kind: string
  collapsed: string
  fullText?: string
  count?: number
}

function InjectionRow({
  item,
  t,
}: {
  item: InjectionRowData
  t: (k: string, p?: Record<string, string | number>) => string
}) {
  const [open, setOpen] = useState(false)
  const kindKey = INJECTION_KIND_KEYS[item.kind]
  return (
    <View className="ai-card-term-item">
      <View className="ai-card-term-cmd">
        {/* 界面文本出自本端词表,后端中文 collapsed 仅在未知 kind 时兜底 */}
        <Text className="ai-card-term-command">{kindKey ? t(kindKey) : item.collapsed}</Text>
      </View>
      <View className="ai-card-term-meta">
        {typeof item.count === 'number' ? (
          <Text className="ai-card-term-duration">{item.count}</Text>
        ) : null}
        {item.fullText ? (
                    <Button
            size="xs"
            variant="ghost"
            className="ml-[var(--spacing-xs)]"
            hoverClass="opacity-60"
            onClick={() => setOpen((v) => !v)}
          >{open ? t('ai.cards.injection.collapse') : t('ai.cards.injection.expand')}</Button>
        ) : null}
      </View>
      {item.fullText && open ? <Text className="ai-card-term-output">{item.fullText}</Text> : null}
    </View>
  )
}

function InjectionCard({ items }: { items: readonly InjectionRowData[] }) {
  const { t } = useI18n()
  if (!items.length) return null
  return (
    <View className="ai-card-section">
      <View className="ai-card-section-head">
        <LineIcon name="flask-conical" size={28} color="var(--color-primary)" />
        <Text className="ai-card-section-title">{t('ai.cards.injection.title')}</Text>
        <Text className="ai-card-section-count">{items.length}</Text>
      </View>
      {items.map((item, i) => (
        <InjectionRow item={item} t={t} key={`${item.kind}_${i}`} />
      ))}
    </View>
  )
}

/* ===================== #11:引用溯源(答案带了哪些知识来源) ===================== */
function CitationCard({
  items,
}: {
  items: readonly { source: string; label: string; url?: string }[]
}) {
  const { t } = useI18n()
  if (!items.length) return null
  return (
    <View className="ai-card-section">
      <View className="ai-card-section-head">
        <LineIcon name="book-open" size={28} color="var(--color-primary)" />
        <Text className="ai-card-section-title">{t('ai.cards.citation.title')}</Text>
        <Text className="ai-card-section-count">{items.length}</Text>
      </View>
      {items.map((item, i) => (
        <View className="ai-card-term-item" key={`${item.source}_${i}`}>
          <View className="ai-card-term-cmd">
            <Text className="ai-card-term-prompt">·</Text>
            <Text className="ai-card-term-command">{item.label}</Text>
          </View>
          <View className="ai-card-term-meta">
            <Text className="ai-card-term-duration">{item.source}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

/* ===================== D106:引导已生效(Steer 中途引导交代) ===================== */

/** 单条引导文本的展示截断长度(原文 ≤4000 字符已入 LLM 上下文,徽章侧只做预览;与 web steer-notice-bar 同口径) */
const STEER_NOTICE_PREVIEW_LIMIT = 120

/**
 * SteerNoticeCard — 消息级「已引导」轻量提示(参照 web SteerNoticeBar 的 badge 语义)。
 * 链路:SSE steer 事件 → onSteer → aiCards.steerNotices → 本组件;空列表不渲染。
 */
export function SteerNoticeCard({ notices }: { notices: readonly SteerNoticeView[] }) {
  const { t } = useI18n()
  if (!notices.length) return null
  return (
    <View className="ai-card-section">
      <View className="ai-card-section-head">
        <LineIcon name="zap" size={28} color="var(--color-warning)" />
        <Text className="ai-card-section-title">
          {t('ai.cards.steer.title', { count: notices.length })}
        </Text>
        <Text className="ai-card-section-count">{notices.length}</Text>
      </View>
      {notices.slice(0, 3).map((n, i) => (
        <Text className="ai-card-steer-item" key={`${n.timestamp ?? ''}_${i}`}>
          {n.text.length > STEER_NOTICE_PREVIEW_LIMIT
            ? `${n.text.slice(0, STEER_NOTICE_PREVIEW_LIMIT)}…`
            : n.text}
        </Text>
      ))}
      {notices.length > 3 ? (
        <Text className="ai-card-steer-more">
          {t('ai.cards.steer.more', { count: notices.length - 3 })}
        </Text>
      ) : null}
    </View>
  )
}

/* ===================== D64④:后台子任务(subagent)八态卡 ===================== */

/**
 * tone → CSS 修饰类(唯一一份映射;色值全走 design token,深浅色自动适配)。
 * 与 RN 9becc88f4 的对齐关系:RN 把徽章色档收敛到 backgroundTaskView(status).tone,
 * 本端同样只认 tone 五档,状态词汇/语义判据零自写。
 */
const TONE_MODIFIER: Record<ElementPackTone, string> = {
  neutral: 'is-neutral',
  info: 'is-info',
  success: 'is-success',
  warning: 'is-warning',
  danger: 'is-danger',
}

/** progress 阶段 → 取词键 + 端内兜底文案(键尚未入词包,tt 缺键回落 fb,不白屏;上包后 fb 自然退位) */
const PHASE_VIEWS: Record<string, { key: string; fb: string }> = {
  thinking: { key: 'ai.cards.subagent.phase.thinking', fb: '思考中' },
  tool_call: { key: 'ai.cards.subagent.phase.toolCall', fb: '调用工具' },
  tool_result: { key: 'ai.cards.subagent.phase.toolResult', fb: '工具返回' },
  output_ready: { key: 'ai.cards.subagent.phase.outputReady', fb: '输出就绪' },
}

/**
 * 八态标题的端内兜底(词包键 `elementPack.backgroundTask.state.*` 五语言在位,fb 仅缺包时显)。
 * 与 BACKGROUND_TASK_STATES 同序同名,漏一态补不齐 ⇒ 编译期 Record 收窄拦截。
 */
const STATE_TITLE_FALLBACK: Record<BackgroundTaskState, string> = {
  pending: '等待启动',
  running: '运行中',
  stopping: '正在停止',
  stopFailed: '停止失败',
  completed: '已完成',
  failed: '执行失败',
  cancelled: '已取消',
  timeout: '已超时',
  stub: '模拟未完成',
}

function titleFallback(titleKey: string): string {
  return STATE_TITLE_FALLBACK[titleKey.replace('state.', '') as BackgroundTaskState] ?? titleKey
}

/**
 * SubagentCard — subagent 三帧聚合的八态卡。
 * 状态徽章 tone / 标题键 / 补充说明 / busy 判据全部来自共享 backgroundTaskView:
 *  - busy 态 spinner + running 标题;terminal 态静态图标(tone 色)
 *  - hintKey 非空才渲染说明行(如 stopFailed 的 hint.stopFailed)
 *  - 运行时坏数据(历史行手工造的非法状态)经 isBackgroundTaskState 拦下,不猜语义,
 *    整行降级为中性标题直显原值 —— 与 RN 的 OFF_SOURCE_LABELS 同一条"非八态不并"纪律。
 *  区标题/阶段词走端词包 ai.cards.subagent.*(暂缺,tt 回落 fb);八态 state/hint 走
 *  shared 词包 ai.pane.elementPack.backgroundTask.*(五语言在位)。
 */
function SubagentCard({ tasks }: { tasks: readonly SubagentTaskView[] }) {
  const tt = useTt()
  if (!tasks.length) return null
  return (
    <View className="ai-card-section">
      <View className="ai-card-section-head">
        <LineIcon name="message-square" size={28} color="var(--color-primary)" />
        <Text className="ai-card-section-title">{tt('ai.cards.subagent.title', '子任务')}</Text>
        <Text className="ai-card-section-count">{tasks.length}</Text>
      </View>
      {tasks.map((task, i) => {
        const key = task.id || `subagent_${i}`
        const valid = isBackgroundTaskState(task.status)
        const view = valid ? backgroundTaskView(task.status) : null
        const tone = view?.tone ?? 'neutral'
        const title = view
          ? tt(
              `${ELEMENT_PACK_NAMESPACE}.backgroundTask.${view.titleKey}`,
              titleFallback(view.titleKey),
            )
          : task.status
        const hint = view?.hintKey
          ? tt(`${ELEMENT_PACK_NAMESPACE}.backgroundTask.${view.hintKey}`, '')
          : null
        const phase = task.currentPhase ? PHASE_VIEWS[task.currentPhase] : null
        return (
          <View className={`ai-card-subagent-item ${TONE_MODIFIER[tone]}`} key={key}>
            <View className="ai-card-subagent-icon">
              {view?.busy ? (
                <View className="ai-card-spinner">
                  <View className="ai-card-spinner-dot" />
                  <View className="ai-card-spinner-dot" />
                  <View className="ai-card-spinner-dot" />
                </View>
              ) : (
                <LineIcon
                  name={
                    tone === 'success' ? 'check-success' : tone === 'danger' ? 'x-error' : 'circle'
                  }
                  size={28}
                  color={
                    tone === 'success'
                      ? 'var(--color-success)'
                      : tone === 'danger'
                        ? 'var(--color-danger)'
                        : 'var(--color-muted-foreground)'
                  }
                />
              )}
            </View>
            <View className="ai-card-subagent-body">
              <View className="ai-card-tool-row">
                <Text className="ai-card-subagent-role">{task.role}</Text>
                <Text className={`ai-card-subagent-status ${TONE_MODIFIER[tone]}`}>{title}</Text>
              </View>
              {task.task ? <Text className="ai-card-subagent-task">{task.task}</Text> : null}
              {view?.busy && (phase || task.currentPhase) ? (
                <Text className="ai-card-subagent-phase">
                  {phase ? tt(phase.key, phase.fb) : task.currentPhase}
                </Text>
              ) : null}
              {hint ? <Text className="ai-card-subagent-hint">{hint}</Text> : null}
              {task.status === 'failed' && task.failureReason ? (
                <Text className="ai-card-subagent-hint is-danger">{task.failureReason}</Text>
              ) : null}
            </View>
          </View>
        )
      })}
    </View>
  )
}

/* ===================== 容器:折叠 / 三类卡片汇总 ===================== */
interface StreamActivityCardsProps {
  planSteps: PlanStepView[]
  toolCalls: ToolCallView[]
  terminalTasks: TerminalTaskView[]
  injections: readonly InjectionRowData[]
  citations: readonly { source: string; label: string; url?: string }[]
  /** D64④:subagent 八态卡(旧历史消息无此字段,运行时可能为 undefined) */
  subagentTasks?: readonly SubagentTaskView[]
  expanded: boolean
  onToggleExpand: () => void
}

export function StreamActivityCards({
  planSteps,
  toolCalls,
  terminalTasks,
  injections,
  citations,
  subagentTasks,
  expanded,
  onToggleExpand,
}: StreamActivityCardsProps) {
  const { t } = useI18n()
  const total =
    planSteps.length +
    toolCalls.length +
    terminalTasks.length +
    injections.length +
    citations.length +
    (subagentTasks?.length ?? 0)
  if (total === 0) return null
  return (
    <View className="ai-card-root">
      <Tappable
        className="ai-card-root-head"
        onClick={onToggleExpand}
        hoverClass="opacity-60"
      >
        <LineIcon name="flask-conical" size={28} color="var(--color-muted-foreground)" />
        <Text className="ai-card-root-title">
          {t('ai.stream.title')} ({total})
        </Text>
        <LineIcon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={28}
          color="var(--color-muted-foreground)"
          className="ai-card-root-chevron"
        />
      </Tappable>
      {expanded ? (
        <View className="ai-card-root-body">
          <PlanStepsCard steps={planSteps} />
          <ToolCallCard calls={toolCalls} />
          <TerminalCard tasks={terminalTasks} />
          <SubagentCard tasks={subagentTasks ?? []} />
          <InjectionCard items={injections} />
          <CitationCard items={citations} />
        </View>
      ) : null}
    </View>
  )
}
