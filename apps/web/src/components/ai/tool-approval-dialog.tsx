// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loading, Button, Textarea, StatusPill } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { AlertTriangle, Check, Globe, ShieldAlert, ShieldCheck } from 'lucide-react'
import {
  postToolApprovalResponse,
  refreshAccessTokenOnce,
  sendToolApprovalResponse,
} from '@ihui/api-client'
import type { ToolApprovalRequest, ToolApprovalScope } from '@ihui/types'
import { AGENT_TASK_EVENTS, parseToolApprovalEvent } from '@ihui/shared/sse/agent-events'
import { Modal, confirmDialog } from '@/components/feedback'
import { cn } from '@/lib/utils'
import {
  TOOL_APPROVAL_EVENT,
  NETWORK_DENIAL_REASON_UNKNOWN,
  REASON_LABEL_KEYS,
  OPERATION_SCOPE_LABEL_KEYS,
  RISK_LABEL_KEYS,
  GRANT_RULE_TOKENS,
  extractRunCommandArgv,
  isDangerousCommand,
  deriveApprovalCardState,
  DECISION_STATE_LABEL_KEYS,
  deriveWhyNow,
  deriveWhyYou,
  deriveAfterDecision,
  INITIAL_STATE,
  publishToolApprovalPending,
} from './tool-approval-helpers'
import type {
  ToolApprovalExecEnvironment,
  ChatStreamToolApprovalRequest,
  ReversibilityRead,
  ApprovalDialogState,
} from './tool-approval-helpers'
export {
  TOOL_APPROVAL_EVENT,
  NETWORK_DENIAL_REASON_UNKNOWN,
  dispatchToolApprovalRequest,
  deriveApprovalCardState,
  deriveWhyNow,
  deriveWhyYou,
  deriveAfterDecision,
  subscribeToolApprovalPending,
  getToolApprovalPending,
  useToolApprovalPending,
} from './tool-approval-helpers'
export type {
  ToolApprovalExecEnvironment,
  ToolApprovalNetworkTarget,
  ChatStreamToolApprovalRequest,
  ApprovalRequestView,
  ApprovalCardState,
} from './tool-approval-helpers'

/**
 * 工具调用审批弹窗(2026-08-30 立,遵循统一工程规范)。
 *
 * 高危工具(写文件/执行命令/删除/写库)执行前,agent_loop_v2 审批门通过 hook_engine
 * 发 tool.approval 事件 → ai-service SSE 转发为 tool-approval → 本组件弹窗请求用户决策。
 *
 * 事件来源(两条通道,任一命中即弹窗):
 * 1. EventSource 订阅 /api/agents/tasks/stream(全局广播,接收所有会话的审批请求)
 * 2. window 自定义事件 'ihui:tool-approval'(供 executeAgentStream 等消费方回调注入)
 *
 * 用户批准/拒绝 → sendToolApprovalResponse → api 层代理 → ai-service 审批注册表,
 * 唤醒阻塞中的工具协程;拒绝/超时的工具不执行,结果以 error 回填 LLM。
 */

export function ToolApprovalDialog() {
  const t = useTranslations('editor.toolApproval')
  const [state, setState] = React.useState<ApprovalDialogState>(INITIAL_STATE)
  const stateRef = React.useRef(state)
  stateRef.current = state
  /** 续期成功后重建 EventSource 的扳机(bump ⇒ 本 effect 重跑,cleanup 先关掉死流) */
  const [approvalStreamNonce, setApprovalStreamNonce] = React.useState(0)
  /** 「本次挂载已用过那唯一一次续期」的账(跨 effect 重跑存活,组件卸载即作废) */
  const approvalStreamRetryRef = React.useRef(false)

  // 把"现在正等谁决策"发布给同页订阅者(D71 徽章的 waitingConfirm)。
  // 卸载时必须清一次:弹窗被路由切换摘掉而审批还没答完时,留着旧值会让徽章永远显示
  // "等你确认" —— 那比"看不见"更糟,因为它是个假事实。
  React.useEffect(() => {
    publishToolApprovalPending(state.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 依赖刻意取 state.current(值本身),把整个 ref 对象列进依赖等于每渲染一次就重发一次
  }, [state.current])
  React.useEffect(
    () => () => {
      publishToolApprovalPending(null)
    },
    [],
  )

  const enqueue = React.useCallback((req: ToolApprovalRequest) => {
    if (!req?.approvalId) return
    setState((prev) => {
      if (prev.current) {
        // 已有展示中的请求,新请求排队(同一 approval_id 去重)
        if (prev.current.approvalId === req.approvalId) return prev
        if (prev.queue.some((r) => r.approvalId === req.approvalId)) return prev
        return { ...prev, queue: [...prev.queue, req] }
      }
      return { ...prev, current: req }
    })
  }, [])

  const handleDecision = React.useCallback(
    async (
      decision: 'approve' | 'reject',
      scope: ToolApprovalScope,
      reason: string,
      withGrantRule = false,
    ) => {
      const current = stateRef.current.current
      if (!current || stateRef.current.sending) return
      setState((prev) => ({ ...prev, sending: true }))
      try {
        // V3 #58(2026-09-26 立):按 channel 分流决策回传端点(见类型注释)。
        if ((current as ChatStreamToolApprovalRequest).channel === 'chat-stream') {
          // 主对话流:直连 ai-service 流级审批端点(与 postToolResult 同族通道)。
          // sessionId 缺失时回传必然失败 —— 走 catch 关闭弹窗,后端按超时兜底,
          // 与"响应失败不阻塞后续"的既有策略一致。
          await postToolApprovalResponse({
            sessionId: current.sessionId ?? '',
            approvalId: current.approvalId,
            decision,
            // 作用域仅在批准时有意义(拒绝不落任何授权);once 显式传,防后端缺省意外放大
            ...(decision === 'approve' ? { scope } : {}),
            // 空原因不携带(与后端"空值不写 key"语义一致)
            ...(reason.trim() !== '' ? { reason: reason.trim() } : {}),
            // D158:第四档「批准并把这类命令加入放行」随 approve 一并上送
            // (scope 的正交扩展;拒绝路径永不携带)
            ...(decision === 'approve' && withGrantRule
              ? { grantRule: { kind: 'exec_prefix' as const, tokens: GRANT_RULE_TOKENS } }
              : {}),
          })
        } else {
          // agent 任务流:既有通道(网关 /agent/approval-response → ai-service 注册表)
          await sendToolApprovalResponse({
            approvalId: current.approvalId,
            decision,
            // 作用域仅在批准时有意义(拒绝不落任何授权);once 显式传,防旧默认(session)意外放大授权
            ...(decision === 'approve' ? { scope } : {}),
            // 空原因不携带(与后端"空值不写 key"语义一致)
            ...(reason.trim() !== '' ? { reason: reason.trim() } : {}),
          })
        }
      } catch (e) {
        // 响应失败不阻塞后续:关闭当前审批,让后端按超时处理(安全兜底)
        console.error('[tool-approval] 审批响应失败', e)
      } finally {
        setState((prev) => {
          const queue = [...prev.queue]
          const next = queue.shift() ?? null
          return { current: next, queue, sending: false }
        })
      }
    },
    [],
  )

  // 通道 1:EventSource 订阅 /api/agents/tasks/stream(tool-approval SSE 事件)
  //
  // 2026-10-26 修「审批流静默死透」:EventSource 只靠同源 cookie 鉴权,而 cookie 里是
  // 同一枚 15 分钟 JWT。onerror 有两种互斥成因,旧实现一律"交给内置重连":
  //   - CONNECTING ⇒ 瞬态抖动,浏览器**正在**自动重连 ⇒ 不许续期、不许报错;
  //   - CLOSED     ⇒ 致命失败(401/403/410、内容类型不符),浏览器**不再**重连。
  // 旧代码把第二档当第一档处理 ⇒ 高危审批事件从此不再送达,而界面一句错都不报(比报错更危险:
  // 用户以为"没人发起审批")。致命档 ⇒ 续期一次(cookie 随之重写)并重建一次;
  // 续期失败或重建仍致命 ⇒ 大声记一行并停手(绝不无限重建,那等于拿同一枚死凭据刷握手)。
  // 同一条分档口径另见 use-admin-insights-stream.ts / use-agent-runtime.ts / useAgentSSE.ts。
  React.useEffect(() => {
    if (typeof window === 'undefined' || !('EventSource' in window)) return
    const es = new EventSource('/api/agents/tasks/stream')
    // BUG-11:真正连上(onopen)才复位「唯一一次续期」账。旧实现只在挂载初始为 false,
    // 首次续期成功后永久为 true,审批流第二次致命断流后再也不重建且界面零提示。
    es.onopen = () => {
      approvalStreamRetryRef.current = false
    }
    // t4(2026-09-19):wire 解析迁移至共享 parseToolApprovalEvent(type 守卫 + session_id
    // 顶层优先/payload 内兜底 + danger_level 缺省 high),此处仅保留入队去重职责。
    const onApproval = (e: MessageEvent) => {
      const evt = parseToolApprovalEvent(e.data)
      if (!evt) return
      // 视图形态字段与 @ihui/types ToolApprovalRequest 一一对应,仅 dangerLevel 收窄
      enqueue({ ...evt, dangerLevel: evt.dangerLevel as ToolApprovalRequest['dangerLevel'] })
    }
    es.addEventListener(AGENT_TASK_EVENTS.TOOL_APPROVAL, onApproval)
    es.onerror = () => {
      if (es.readyState !== EventSource.CLOSED) return
      void (async () => {
        if (approvalStreamRetryRef.current) {
          console.error(
            '[tool-approval] approval stream dead: unauthorized-after-refresh (no more approvals will arrive)',
          )
          return
        }
        approvalStreamRetryRef.current = true
        const fresh = await refreshAccessTokenOnce()
        if (fresh) {
          setApprovalStreamNonce((n) => n + 1)
          return
        }
        console.error(
          '[tool-approval] approval stream dead: refresh-failed (no more approvals will arrive)',
        )
      })()
    }
    return () => {
      es.close()
    }
  }, [enqueue, approvalStreamNonce])

  // 通道 2:window 自定义事件(executeAgentStream 等消费方桥接)
  React.useEffect(() => {
    const onLocal = (e: Event) => {
      enqueue((e as CustomEvent<ToolApprovalRequest>).detail)
    }
    window.addEventListener(TOOL_APPROVAL_EVENT, onLocal as EventListener)
    return () => window.removeEventListener(TOOL_APPROVAL_EVENT, onLocal as EventListener)
  }, [enqueue])

  const current = state.current
  const pendingCount = state.queue.length

  // D84:作用域选择(批准时生效,默认"允许一次"=最小特权)与原因输入;
  // 新请求入栈时重置,避免上一条的授权范围/原因串到下一条。
  // D158:第四档(顺带生成放行规则)是独立 state,与 scope 正交,同样随请求重置。
  const [scope, setScope] = React.useState<ToolApprovalScope>('once')
  const [reason, setReason] = React.useState('')
  const [grantRule, setGrantRule] = React.useState(false)
  React.useEffect(() => {
    setScope('once')
    setReason('')
    setGrantRule(false)
  }, [current?.approvalId])

  const SCOPE_OPTIONS: ReadonlyArray<{ value: ToolApprovalScope; labelKey: string }> = [
    { value: 'once', labelKey: 'scopeOnce' },
    { value: 'session', labelKey: 'scopeSession' },
    { value: 'always', labelKey: 'scopeAlways' },
  ]

  // D159(2026-09-30 立):这一条审批**带网络目标**时,同样三档的措辞要换成"允许该目标"
  // —— 用户点下的不是"这个工具以后都别问我",而是"这个 host:port 可以"。档位值
  // (once/session/always)一字不改,改的只有标签:回传端点与授权落点都按
  // 条目上记着的那个目标走(见 llm.py `_persist_network_grant`),客户端传不了目标。
  const networkTarget = current?.networkTarget
  const SCOPE_LABEL_KEYS: ReadonlyArray<string> = networkTarget
    ? ['envAllowTargetOnce', 'envAllowTargetSession', 'envAllowTargetAlways']
    : SCOPE_OPTIONS.map((opt) => opt.labelKey)

  // D159:执行环境区块是否渲染。**判据是"服务端有没有上报",不是"档位看起来像什么"**:
  // 三个字段全缺席 = 回退开关 IHUI_APPROVAL_ENV_REPORT=0 ⇒ 整块不渲染;
  // 而在位但 available=false ⇒ 必须渲染那一行"未上报",绝不因为"这档通常是沙箱"
  // 就替它写一个值(票第 8 栏:显示"沙箱内"而实际 plain = 误导用户放行)。
  const envReportPresent =
    !!current &&
    (current.execEnvironment !== undefined ||
      current.networkTarget !== undefined ||
      current.blockedNetworkTargets !== undefined)
  const execEnv: ToolApprovalExecEnvironment | undefined = current?.execEnvironment

  // D158:第四档仅在 chat-stream 通道 + run_command 时展示(见上方判据注释);
  // 前缀展示与高危判定都从 argsPreview 尽力还原(argv / command 双形态兜底)。
  const isChatStream = (current as ChatStreamToolApprovalRequest | null)?.channel === 'chat-stream'
  const showGrantRule = isChatStream && current?.toolName === 'run_command'
  const runCommandArgv = current
    ? current.argv && current.argv.length > 0
      ? current.argv
      : extractRunCommandArgv(current.argsPreview)
    : []
  const grantPrefix = runCommandArgv.slice(0, GRANT_RULE_TOKENS).join(' ')
  const grantDangerous = isDangerousCommand(runCommandArgv)

  // 批次 2:结构化决策信息(全部可选;缺席 ⇒ 下面整块不渲染,退回裸 JSON)。
  const reasonLabel = current?.reasonCode ? t(REASON_LABEL_KEYS[current.reasonCode]) : undefined
  const scopeLabel = current?.scope ? t(OPERATION_SCOPE_LABEL_KEYS[current.scope]) : undefined
  const structuredRisk = current?.riskLevel
  const riskLabel = structuredRisk ? t(RISK_LABEL_KEYS[structuredRisk]) : undefined
  const structuredArgv = current?.argv ?? []
  const structuredPaths = current?.affectedPaths ?? []
  const hasStructuredDetail =
    !!current &&
    !!(
      reasonLabel ||
      scopeLabel ||
      riskLabel ||
      current.summary ||
      current.cwd ||
      structuredArgv.length > 0 ||
      structuredPaths.length > 0
    )

  // D161:四字段推导(同步三字段纯函数;可逆性是异步通道,见下方 effect)。
  const whyNow = current ? deriveWhyNow(current) : undefined
  const whyYou = current ? deriveWhyYou(current) : undefined
  const afterDecision = current ? deriveAfterDecision(current) : undefined

  // D161:可逆性**真读**检查点可用性(apps/ai-service 的 /api/checkpoints 列表端点,
  // 前端单源是 @/api/checkpoint-api::listCheckpoints)。动态 import 是刻意的:静态 import
  // 会把 @/lib/api 的模块图拖进每一个部分 mock 了 @ihui/api-client 的测试(36 个文件),
  // 它们的 factory 没有 setTokenProvider ⇒ 模块图初始化即崩;动态加载 + 全 catch 让
  // "读不到通道"在任何环境下都退化为无值不渲染,而不是把测试面炸掉。
  const [reversibility, setReversibility] = React.useState<ReversibilityRead>({ kind: 'idle' })
  const reversibilitySessionId =
    typeof current?.sessionId === 'string' ? current.sessionId.trim() : ''
  React.useEffect(() => {
    if (reversibilitySessionId === '') {
      setReversibility({ kind: 'idle' })
      return
    }
    let cancelled = false
    setReversibility({ kind: 'loading' })
    import('@/api/checkpoint-api')
      .then((m) => m.listCheckpoints(reversibilitySessionId))
      .then((r) => {
        if (cancelled) return
        const count = typeof r.total === 'number' ? r.total : (r.checkpoints?.length ?? 0)
        setReversibility({ kind: 'value', checkpointCount: count })
      })
      .catch(() => {
        // 通道读失败 ⇒ 无值不渲染(绝不伪造"可回退/不可回退"的结论)
        if (!cancelled) setReversibility({ kind: 'novalue' })
      })
    return () => {
      cancelled = true
    }
  }, [reversibilitySessionId, current?.approvalId])

  // D161:区块渲染判据 —— 有任一行 ⇒ 行;零行且未在读取中 ⇒ 块级空态(仍不出任何字段行);
  // 零行且读取中 ⇒ 等读数落地再定(不把"没读完"说成"没有")。
  const reversibilityRow = reversibility.kind === 'value' ? reversibility : undefined
  const decisionRowCount =
    (whyNow ? 1 : 0) + (whyYou ? 1 : 0) + (afterDecision ? 1 : 0) + (reversibilityRow ? 1 : 0)
  const showDecisionBlock = !!current && (decisionRowCount > 0 || reversibility.kind !== 'loading')
  // 当前展示中的这条恒为 waitingForMe;blocking/requested 只对排队条目可分、overdue 需
  // 引擎侧截止通道 —— 两者的推导入参今天都不可达(见 deriveApprovalCardState 注),不伪造。
  const approvalState = deriveApprovalCardState({
    isCurrent: true,
    belongsToOpenConversation: false,
    overdue: false,
  })

  const handleApproveClick = React.useCallback(() => {
    void (async () => {
      // D158:高危命令选第四档必须二次确认(原生 confirm 禁用,走项目自有确认框)
      if (showGrantRule && grantRule && grantDangerous) {
        const ok = await confirmDialog({
          title: t('grantRuleConfirmTitle'),
          content: t('grantRuleConfirmContent', { prefix: grantPrefix }),
          variant: 'danger',
          confirmText: t('approve'),
          cancelText: t('grantRuleConfirmCancel'),
        })
        if (!ok) return
      }
      await handleDecision('approve', scope, reason, showGrantRule && grantRule)
    })()
  }, [showGrantRule, grantRule, grantDangerous, grantPrefix, scope, reason, t, handleDecision])

  return (
    <Modal
      open={!!current}
      // 审批不能被"关闭"绕过(用户必须决策;直接点批准/拒绝即可)
      onClose={() => {}}
      size="md"
      title={
        <span className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-500" />
          {t('title')}
        </span>
      }
      description={t('description')}
      footer={
        <>
          <Button
            variant="bare"
            size="default"
            type="button"
            onClick={() => void handleDecision('reject', scope, reason)}
            disabled={state.sending}
            data-testid="tool-approval-reject"
            className={cn(
              '', // 与 ui-react Button default 定稿同档(/px-4/rounded-md);门的 panel 类别来自
              // "模态文件"的容器推断而非元素本身,逐档裁决见 PROJECT_PLAN 圆角线条目。
              'inline-flex items-center gap-1.5 rounded-md border border-line-container bg-background px-4 text-body font-medium transition-colors hover:bg-accent disabled:opacity-50',
            )}
          >
            <AlertTriangle className="h-4 w-4" />
            {t('reject')}
          </Button>
          <Button
            type="button"
            onClick={handleApproveClick}
            disabled={state.sending}
            data-testid="tool-approval-approve"
            className={
              // 同上:主按钮实底 + 前景已成对(bg-cta / text-cta-foreground,守门 83 R5 认这套),
              // 半径取控件档,门的 panel 类别来自"模态文件"的容器推断而非元素本身。
              // 高度走 Button 默认 size 档(h-9),不再用 className 覆盖。
              'inline-flex items-center gap-1.5 rounded-md bg-cta px-4 text-body font-medium text-cta-foreground transition-colors hover:bg-cta/90 disabled:opacity-50'
            }
          >
            {state.sending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {t('approve')}
          </Button>
        </>
      }
    >
      {current && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-md bg-amber-50 px-3 py-2 dark:bg-amber-950/30">
            <span className="truncate font-mono text-body font-medium">{current.toolName}</span>
            <StatusPill className="shrink-0 rounded-md bg-amber-500/15 px-2 py-0.5 text-label font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
              {current.dangerLevel}
            </StatusPill>
          </div>
          {/* 批次 2(2026-11-06):结构化审批决策信息。审批面给"执行什么、在哪执行、
              会碰哪些文件、为什么弹窗",而不是让用户读一段被截断的裸 JSON。 */}
          {hasStructuredDetail && (
            <div data-testid="tool-approval-structured" className="rounded-md bg-muted/30 p-2.5">
              <div className="mb-1.5 text-label font-medium text-muted-foreground">
                {t('decisionDetail')}
              </div>
              {current.summary && (
                <p
                  data-testid="tool-approval-summary"
                  className="mb-2 break-all text-body font-medium leading-relaxed"
                >
                  {current.summary}
                </p>
              )}
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-label leading-relaxed">
                {reasonLabel && (
                  <>
                    <dt className="text-muted-foreground">{t('decisionDetailReason')}</dt>
                    <dd>{reasonLabel}</dd>
                  </>
                )}
                {riskLabel && (
                  <>
                    <dt className="text-muted-foreground">{t('decisionDetailRisk')}</dt>
                    <dd>{riskLabel}</dd>
                  </>
                )}
                {scopeLabel && (
                  <>
                    <dt className="text-muted-foreground">{t('decisionDetailScope')}</dt>
                    <dd>{scopeLabel}</dd>
                  </>
                )}
                {current.cwd && (
                  <>
                    <dt className="text-muted-foreground">{t('decisionDetailCwd')}</dt>
                    <dd className="break-all font-mono">{current.cwd}</dd>
                  </>
                )}
                {structuredPaths.length > 0 && (
                  <>
                    <dt className="text-muted-foreground">{t('decisionDetailPaths')}</dt>
                    <dd className="break-all font-mono">
                      {structuredPaths.map((path) => (
                        <div key={path}>{path}</div>
                      ))}
                    </dd>
                  </>
                )}
                {structuredArgv.length > 0 && (
                  <>
                    <dt className="text-muted-foreground">{t('decisionDetailCommand')}</dt>
                    <dd className="break-all font-mono">{structuredArgv.join(' ')}</dd>
                  </>
                )}
              </dl>
            </div>
          )}
          {/* 结构化信息在位时,裸 JSON 只作可展开的原始参数(不再占据主视线);
              缺席时保留旧行为(老生产者/描述失败的兜底)。 */}
          {hasStructuredDetail ? (
            <details className="rounded-md border border-line-container">
              <summary className="cursor-pointer px-2.5 py-1.5 text-label text-muted-foreground">
                {t('rawArgs')}
              </summary>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all bg-muted/40 p-2.5 font-mono text-label leading-relaxed">
                {current.argsPreview || '{}'}
              </pre>
            </details>
          ) : (
            <div>
              <div className="mb-1 text-label font-medium text-muted-foreground">
                {t('argsPreview')}
              </div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-md border border-line-container bg-muted/40 p-2.5 font-mono text-label leading-relaxed">
                {current.argsPreview || '{}'}
              </pre>
            </div>
          )}
          {/* D161(2026-09-29 立):决策信息四字段 —— 把审批从"风险标签"升级为"决策依据"。
              信息源红线:全部由引擎侧既有事实推导(危险档/会话归属/检查点通道),读不到 ⇒
              整行不渲染(不得显示空标签或"—");零行 ⇒ 块级空态;准入声明恒在块头。
              状态四档词表(阻塞中/等待处理/等我判断/已过期)经 deriveApprovalCardState 挂接。 */}
          {showDecisionBlock && (
            <div className="rounded-md bg-muted/30 p-2.5" data-testid="tool-approval-decision">
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="text-label font-medium text-muted-foreground">
                  {t('decisionLabel')}
                </div>
                <span
                  data-testid="tool-approval-state"
                  className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-size-badge font-medium text-primary"
                >
                  {t(DECISION_STATE_LABEL_KEYS[approvalState])}
                </span>
              </div>
              <p className="mb-1.5 text-label leading-relaxed text-muted-foreground/80">
                {t('decisionAdmission')}
              </p>
              {decisionRowCount === 0 ? (
                <div
                  className="text-label leading-relaxed"
                  data-testid="tool-approval-decision-empty"
                >
                  <p className="font-medium">{t('decisionEmptyTitle')}</p>
                  <p className="text-muted-foreground">{t('decisionEmptyDescription')}</p>
                </div>
              ) : (
                <div className="space-y-1 text-label leading-relaxed">
                  {whyNow && (
                    <div className="flex gap-1.5" data-testid="tool-approval-why-now">
                      <span className="shrink-0 font-medium text-muted-foreground">
                        {t('decisionWhyNow')}
                      </span>
                      <span>{t('decisionWhyNowValue', whyNow)}</span>
                    </div>
                  )}
                  {whyYou && (
                    <div className="flex gap-1.5" data-testid="tool-approval-why-you">
                      <span className="shrink-0 font-medium text-muted-foreground">
                        {t('decisionWhyYou')}
                      </span>
                      <span className="break-all">{t('decisionWhyYouValue', whyYou)}</span>
                    </div>
                  )}
                  {reversibilityRow && (
                    <div className="flex gap-1.5" data-testid="tool-approval-reversibility">
                      <span className="shrink-0 font-medium text-muted-foreground">
                        {t('decisionReversibility')}
                      </span>
                      <span>
                        {reversibilityRow.checkpointCount > 0
                          ? t('decisionReversible', { count: reversibilityRow.checkpointCount })
                          : t('decisionIrreversible')}
                      </span>
                    </div>
                  )}
                  {afterDecision && (
                    <div className="flex gap-1.5" data-testid="tool-approval-after-decision">
                      <span className="shrink-0 font-medium text-muted-foreground">
                        {t('decisionAfterDecision')}
                      </span>
                      <span>{t('decisionAfterDecisionValue', afterDecision)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {/* D159(2026-09-30 立):执行环境与网络目标 —— 点"允许"之前要能读出
              "这次在哪儿跑 / 网络通不通 / 哪个目标被拦",读不到就明写"未上报"。
              整块缺席(三个字段都没有)= 服务端回退开关关档 ⇒ 一行都不渲染。 */}
          {envReportPresent && (
            <div className="rounded-md bg-muted/30 p-2.5" data-testid="tool-approval-environment">
              <div className="mb-1 text-label font-medium text-muted-foreground">
                {t('envLabel')}
              </div>
              {!execEnv || execEnv.available === false ? (
                <p
                  className="text-label leading-relaxed text-amber-700 dark:text-amber-400"
                  data-testid="tool-approval-env-unknown"
                >
                  {t('envUnknown')}
                </p>
              ) : (
                <div className="space-y-1 text-label leading-relaxed">
                  <div
                    className="flex items-center gap-1.5"
                    data-testid="tool-approval-env-sandbox"
                  >
                    {/* degraded ⇒ **不得**再宣称"在沙箱中运行":降级链意味着隔离实际没生效,
                        此时喊沙箱就是把用户往"放行"那一侧推(票第 8 栏爆炸半径)。 */}
                    {execEnv.inSandbox === true && execEnv.degraded !== true ? (
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    )}
                    <span>
                      {execEnv.inSandbox === true && execEnv.degraded !== true
                        ? t('envInSandbox')
                        : t('envOutsideSandbox')}
                      {execEnv.backend ? ` · ${t('envBackend', { backend: execEnv.backend })}` : ''}
                    </span>
                  </div>
                  {execEnv.degraded === true && (
                    <p
                      className="text-amber-700 dark:text-amber-400"
                      data-testid="tool-approval-env-degraded"
                    >
                      {execEnv.degradeNote || t('envDegraded')}
                    </p>
                  )}
                  {execEnv.networkIsolated === true && (
                    <p data-testid="tool-approval-env-network-off">{t('envNetworkOff')}</p>
                  )}
                  {execEnv.networkIsolated === false && (
                    <div
                      className="flex items-center gap-1.5"
                      data-testid="tool-approval-env-network-open"
                    >
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                      <span>{t('envNetworkOpen')}</span>
                    </div>
                  )}
                </div>
              )}
              {networkTarget && (
                <div className="mt-1.5" data-testid="tool-approval-network-target">
                  <div className="text-label font-medium text-muted-foreground">
                    {t('envNetworkSection')}
                  </div>
                  <code
                    className="mt-0.5 block truncate font-mono text-label"
                    data-testid="tool-approval-network-target-display"
                  >
                    {networkTarget.display}
                  </code>
                </div>
              )}
              {current?.blockedNetworkTargets && current.blockedNetworkTargets.length > 0 && (
                <div className="mt-1.5" data-testid="tool-approval-network-blocked">
                  <div className="text-label font-medium text-muted-foreground">
                    {t('envNetworkBlocked')}
                  </div>
                  <ul className="mt-0.5 space-y-0.5">
                    {current.blockedNetworkTargets.map((target) => (
                      <li
                        key={`${target.host}:${target.port}:${target.protocol}`}
                        className="truncate font-mono text-label text-amber-700 dark:text-amber-400"
                        data-testid={`tool-approval-network-blocked-${target.host}`}
                      >
                        {t('envNetworkBlockedOne', {
                          host: target.host,
                          port: target.port,
                          reason: target.reason || NETWORK_DENIAL_REASON_UNKNOWN,
                        })}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {/* D84:审批作用域(批准时生效;授权按 工具+参数 精确匹配,不放大到全局) */}
          <div>
            <div className="mb-1 text-label font-medium text-muted-foreground">
              {t('scopeLabel')}
            </div>
            <div
              className="flex gap-1"
              role="radiogroup"
              aria-label={t('scopeLabel')}
              data-testid="tool-approval-scope"
            >
              {SCOPE_OPTIONS.map((opt, index) => (
                <Button
                  variant="bare"
                  size="auto"
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={scope === opt.value}
                  onClick={() => setScope(opt.value)}
                  data-testid={`tool-approval-scope-${opt.value}`}
                  className={`inline-flex h-7 items-center rounded-md border border-line-container px-2.5 text-label font-medium transition-colors ${
                    scope === opt.value
                      ? 'border-line-selected bg-primary/10 text-primary'
                      : 'border-line-container bg-background text-muted-foreground hover:bg-accent'
                  }`}
                >
                  {t(SCOPE_LABEL_KEYS[index] ?? opt.labelKey)}
                </Button>
              ))}
            </div>
          </div>
          {/* D158:第四档「批准并把这类命令加入放行」(scope 的正交扩展,独立 state;
              仅 chat-stream + run_command 展示,见上方判据注释) */}
          {showGrantRule && (
            <div>
              <Button
                variant="bare"
                size="auto"
                type="button"
                role="checkbox"
                aria-checked={grantRule}
                onClick={() => setGrantRule((v) => !v)}
                data-testid="tool-approval-grant-rule"
                className={`inline-flex h-7 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-label font-medium transition-colors ${
                  grantRule
                    ? 'border-line-selected bg-primary/10 text-primary'
                    : 'border-line-container bg-background text-muted-foreground hover:bg-accent'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('grantRuleToggle')}
              </Button>
              <p className="mt-1 text-label leading-relaxed text-muted-foreground">
                {t('grantRuleDesc', { prefix: grantPrefix })}
              </p>
            </div>
          )}
          {/* D84:原因输入(可选,拒绝理由为主;随决策透传审计) */}
          <div>
            <label
              htmlFor="tool-approval-reason"
              className="mb-1 block text-label font-medium text-muted-foreground"
            >
              {t('reasonLabel')}
            </label>
            <Textarea
              id="tool-approval-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('reasonPlaceholder')}
              maxLength={500}
              rows={2}
              data-testid="tool-approval-reason"
              className="w-full resize-none rounded-md border border-line-container bg-background px-2.5 py-1.5 text-body placeholder:text-muted-foreground/60 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
            />
          </div>
          {pendingCount > 0 && (
            <div className="text-label text-muted-foreground" data-testid="tool-approval-pending">
              {t('pendingCount', { count: pendingCount })}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

export default ToolApprovalDialog
