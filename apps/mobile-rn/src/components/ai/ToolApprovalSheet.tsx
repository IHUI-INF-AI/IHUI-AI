// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// P

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { AppModal } from '../common/AppModal'
import { appAlert } from '../BottomPops'
import { ShieldAlert, ShieldCheck } from 'lucide-react-native'
import type {
  ToolApprovalEvent,
  ToolApprovalOperationScope,
  ToolApprovalReasonCode,
} from '@ihui/api-client'
import { postToolApprovalResponse } from '@ihui/api-client'
import { ICON_SIZES, FONT_WEIGHTS, rnType, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import type { ToolApprovalScope } from '@ihui/types'
import { TextField } from '@ihui/rn-app'
import { currentRnTheme, tokens } from '../../theme/active-tokens'
import { useI18n } from '../../i18n'
import { rpx } from '../../utils/rpx'
import { cardSurface, Button, KeyboardAware, Tappable } from '@ihui/ui-native'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import { useDialogMaxHeightStyle } from '../../lib/use-dialog-height'

/**
 * D136(2026-10-01 立,承 V4 #94 / D84):RN 端工具审批。
 *
 * 立因:`tool-approval` 帧早在契约里(`packages/shared/src/sse/contract.ts` 的
 * `SSE_EVENTS.TOOL_APPROVAL`),web 有 `apps/web/src/components/ai/tool-approval-dialog.tsx`,
 * 而 `git grep 'tool-approval|toolApproval' HEAD -- apps/mobile-rn/src` 零命中 ⇒ 手机上
 * agent 发起高危工具调用时**屏幕上什么都没有**,用户不知道发生过一次决定,任务就那么挂着。
 *
 * 三条不可漂的写法(每条都对应本仓记过的一次事故):
 *  1. **解析不在端内重写** —— 本组件收的是 `streamChat` 已经解析好的
 *     `ToolApprovalEvent`(`packages/api-client/src/client.ts` 的 `tryParseToolApproval`,
 *     它与 `@ihui/shared` 的 `parseToolApprovalEvent` 共用同一份
 *     `projectToolApprovalEnvFacts` 投影)。端内再写一份"挑字段"的收窄解析,就是那两个
 *     "两侧契约/服务端/组件/用例全在,而解析面不递 ⇒ 界面永远字段缺席=整块不渲染"
 *     的解析面之一。要新字段请改共享出口 + 加用例。
 *  2. **三档与 web 逐档同值** —— `once / session / always`,默认 `once`(最小特权),
 *     作用域**仅在批准时携带**(拒绝不落任何授权);与 web `handleDecision` 同形。
 *     刻意不给移动端"只留两档"的降级:档位少一档,后端授权面就会按缺省放大。
 *  3. **关闭 ≠ 决策,拒绝 ≠ 永久禁止**(AGENTS §30)—— 硬件返回/遮罩关闭只是把面板收起,
 *     **绝不**回传任何 decision,条目留在待决队列并由常驻胶囊给出"打开审批"的人工放行入口;
 *     拒绝后那条记录仍可见(写明"同类操作下次仍会询问你"),因为引擎侧的 approval id
 *     一旦被回答即出账(`postToolApprovalResponse` 对已失效条目走
 *     `assertAiServiceAccepted` 抛错),所以放行入口只能在"下一次询问"与"未答复的待决项"
 *     这两条真存在的路上,造第三个按钮就是对用户撒谎。
 *
 * 平台特有:依赖 react-native Modal / lucide-react-native,不适合共享层。
 *
 * G-978066(2026-10-10 补):web 审批门上的**原因输入**与 **grantRule 规则编辑器**搬到本面板。
 * 规则编辑器只出现在这里,不出现在 `ChatDisclosure.ToolApprovalRow` —— 那条行走
 * `sendToolApprovalResponse`(网关 /ai/agent/approval-response),其 schema 会静默丢弃
 * `grant_rule`(web 侧同一判据,见 tool-approval-dialog.tsx 的 showGrantRule),
 * 在那儿摆一个开关就是"看起来有、其实没装车"。本面板走 chat-stream 端点,字段有人接。
 */

/** 一条审批在端内的两种终局:待决(pending)/ 已回答(answered)。 */
interface ApprovalEntry {
  event: ToolApprovalEvent
  /** 已发出的决策(null = 仍待用户判断) */
  decided: 'approve' | 'reject' | null
}

export interface UseToolApprovalQueueResult {
  /** 直接挂进 streamChat 的 options.onToolApproval */
  onToolApproval: (event: ToolApprovalEvent) => void
  /** 必须渲染在屏内:面板 + 常驻待审批胶囊 */
  host: ReactNode
  /**
   * G-171a:是否有待决审批(pending 非空)。队列交互许可门(awaitingApproval 拒因)的
   * 本端真实来源,与 web useToolApprovalPending / ext pendingApproval 同一档事实。
   */
  awaitingApproval: boolean
}

/** 三档作用域(与 @ihui/types 的 ToolApprovalScope 同一联合,顺序与 web 一致)。 */
const SCOPE_OPTIONS: ReadonlyArray<{ value: ToolApprovalScope; labelKey: string }> = [
  { value: 'once', labelKey: 'toolApproval.scopeOnce' },
  { value: 'session', labelKey: 'toolApproval.scopeSession' },
  { value: 'always', labelKey: 'toolApproval.scopeAlways' },
]

/** 第四档上送的固定口径:按 argv 前 2 个 token 落前缀规则(与 web/后端预填同值)。 */
const GRANT_RULE_TOKENS = 2

/** 高危命令片段最小表:命令全文命中任一片段 ⇒ 勾选第四档时先二次确认(与 web 同表)。 */
const DANGEROUS_COMMAND_PATTERNS: readonly string[] = [
  'rm -rf',
  'rm -fr',
  'mkfs',
  'dd if=',
  'shutdown',
  'reboot',
  'halt',
  'del /f',
  'rd /s',
  ':(){',
]

/** 原因输入上限(与 web textarea 的 maxLength 同值)。 */
const REASON_MAX_LENGTH = 500

/**
 * 批次 2(2026-11-06):结构化审批决策信息的标签映射(键与 mobile-rn messages
 * `toolApproval.*` 对齐)。封闭集外的值在解析层已被丢弃,这里不兜底造词。
 */
const REASON_LABEL_KEYS: Record<ToolApprovalReasonCode, string> = {
  dangerous_command: 'toolApproval.reasonDangerousCommand',
  destructive_operation: 'toolApproval.reasonDestructiveOperation',
  writes_files: 'toolApproval.reasonWritesFiles',
  deletes_files: 'toolApproval.reasonDeletesFiles',
  executes_command: 'toolApproval.reasonExecutesCommand',
  network_access: 'toolApproval.reasonNetworkAccess',
  database_write: 'toolApproval.reasonDatabaseWrite',
  high_risk_tool: 'toolApproval.reasonHighRiskTool',
  requires_confirmation: 'toolApproval.reasonRequiresConfirmation',
}

const SCOPE_LABEL_KEYS: Record<ToolApprovalOperationScope, string> = {
  fs_read: 'toolApproval.scopeFsRead',
  fs_write: 'toolApproval.scopeFsWrite',
  fs_delete: 'toolApproval.scopeFsDelete',
  exec: 'toolApproval.scopeExec',
  network: 'toolApproval.scopeNetwork',
  db: 'toolApproval.scopeDb',
  other: 'toolApproval.scopeOther',
}

const RISK_LABEL_KEYS: Record<'low' | 'medium' | 'high', string> = {
  low: 'toolApproval.riskLow',
  medium: 'toolApproval.riskMedium',
  high: 'toolApproval.riskHigh',
}

/** 从 argsPreview(JSON,可能被 200 字符截断)尽力还原 run_command 的 argv。 */
function extractRunCommandArgv(argsPreview: string): string[] {
  try {
    const parsed: unknown = JSON.parse(argsPreview)
    if (parsed && typeof parsed === 'object') {
      const argv = (parsed as { argv?: unknown }).argv
      if (Array.isArray(argv)) {
        const argvTokens = argv.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
        if (argvTokens.length > 0) return argvTokens
      }
      const command = (parsed as { command?: unknown }).command
      if (typeof command === 'string' && command.trim() !== '') {
        return command.trim().split(/\s+/)
      }
    }
  } catch {
    // 截断的 JSON 落到这里,退回原文按空白切词兜底
  }
  const text = argsPreview.trim()
  return text === '' ? [] : text.split(/\s+/)
}

function isDangerousCommand(argv: readonly string[]): boolean {
  const cmdline = argv.join(' ').toLowerCase()
  return DANGEROUS_COMMAND_PATTERNS.some((p) => cmdline.includes(p))
}

export function useToolApprovalQueue(): UseToolApprovalQueueResult {
  const { t } = useI18n()
  // 整卡限高原为 85% 百分比,Fabric 下百分比不给子节点确定测量边界 ⇒
  // 改用 lib/dialog-geometry 数值档 extraTall(0.85,与原比例同值)。
  const cardMaxHeightStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.extraTall)
  const [entries, setEntries] = useState<ApprovalEntry[]>([])
  const [panelOpen, setPanelOpen] = useState(false)
  const [scope, setScope] = useState<ToolApprovalScope>('once')
  const [reason, setReason] = useState('')
  const [grantRule, setGrantRule] = useState(false)
  const [sending, setSending] = useState(false)
  /** 上一条决策回传失败的 approval id:必须显式挂在面板上,不得静默当"已处理"。 */
  const [failedId, setFailedId] = useState<string | null>(null)
  /** sendingRef:回调里读 state 会拿到闭包旧值,所以决策闸门用 ref 判重。 */
  const sendingRef = useRef(false)

  /** 入队去重按 approvalId(与 web enqueue 同口径);已回答的条目不再被同 id 覆盖。 */
  const enqueue = useCallback((event: ToolApprovalEvent) => {
    const approvalId = event?.approvalId
    if (!approvalId) return
    setEntries((prev) =>
      prev.some((e) => e.event.approvalId === approvalId)
        ? prev
        : [...prev, { event, decided: null }],
    )
    setPanelOpen(true)
  }, [])

  const onToolApproval = useCallback(
    (event: ToolApprovalEvent) => {
      enqueue(event)
    },
    [enqueue],
  )

  const pending = useMemo(() => entries.filter((e) => e.decided === null), [entries])
  const answered = useMemo(() => entries.filter((e) => e.decided !== null), [entries])
  const current = pending[0] ?? null

  // 新请求入栈时重置作用域/原因/规则勾选,避免上一条的授权范围串到下一条(与 web 同一条 effect 语义)。
  const currentId = current?.event.approvalId ?? null
  useEffect(() => {
    if (currentId !== null) {
      setScope('once')
      setReason('')
      setGrantRule(false)
    }
  }, [currentId])

  const decide = useCallback(
    async (decision: 'approve' | 'reject', withGrantRule = false) => {
      const target = current
      if (!target || sendingRef.current) return
      const approvalId = target.event.approvalId
      const trimmedReason = reason.trim()
      sendingRef.current = true
      setSending(true)
      try {
        await postToolApprovalResponse({
          // sessionId 缺失时回传必然失败:走 catch 标"未送达",后端按超时兜底(与 web 同)。
          sessionId: target.event.sessionId ?? '',
          approvalId,
          decision,
          // 作用域仅批准时有意义;once 显式传,防后端缺省意外放大(照抄 web 那条注释的理由)
          ...(decision === 'approve' ? { scope } : {}),
          // 空原因不携带键:「没说原因」与「说了个空原因」是两件事(与 web 同)
          ...(trimmedReason !== '' ? { reason: trimmedReason } : {}),
          // 第四档随 approve 一并上送,与三档 scope 正交;拒绝永不携带
          ...(decision === 'approve' && withGrantRule
            ? { grantRule: { kind: 'exec_prefix' as const, tokens: GRANT_RULE_TOKENS } }
            : {}),
        })
        setEntries((prev) =>
          prev.map((e) => (e.event.approvalId === approvalId ? { ...e, decided: decision } : e)),
        )
      } catch {
        // 失败必须响:不回退成"看起来已处理"。条目留在待决队列,面板上点名发送失败。
        setFailedId(approvalId)
      } finally {
        sendingRef.current = false
        setSending(false)
      }
    },
    [current, scope, reason],
  )

  // 规则编辑器只在 run_command 上出现(与前缀展示同源:argv 从 argsPreview 尽力还原)。
  const grantArgv = useMemo(
    // 批次 2:结构化 argv(完整,不受 argsPreview 200 字符截断)优先;缺席退回解析
    // argsPreview(老生产者)。授权规则前缀因此不再因预览截断而少 token。
    () =>
      current?.event.argv && current.event.argv.length > 0
        ? current.event.argv
        : extractRunCommandArgv(current?.event.argsPreview ?? ''),
    [current?.event.argsPreview, current?.event.argv],
  )
  const grantPrefix = grantArgv.slice(0, GRANT_RULE_TOKENS).join(' ')
  const showGrantRule = current?.event.toolName === 'run_command'
  const grantDangerous = isDangerousCommand(grantArgv)

  // 批次 2:结构化审批决策信息(全部可选;缺席 ⇒ 整块不渲染,退回 argsPreview)。
  const reasonLabel = current?.event.reasonCode
    ? t(REASON_LABEL_KEYS[current.event.reasonCode])
    : undefined
  const scopeLabel = current?.event.scope ? t(SCOPE_LABEL_KEYS[current.event.scope]) : undefined
  const riskLabel = current?.event.riskLevel
    ? t(RISK_LABEL_KEYS[current.event.riskLevel])
    : undefined
  const structuredArgv = current?.event.argv ?? []
  const structuredPaths = current?.event.affectedPaths ?? []
  const hasStructuredDetail = !!(
    reasonLabel ||
    scopeLabel ||
    riskLabel ||
    current?.event.summary ||
    current?.event.cwd ||
    structuredArgv.length > 0 ||
    structuredPaths.length > 0
  )

  const requestApprove = useCallback(() => {
    if (showGrantRule && grantRule && grantDangerous) {
      appAlert(
        t('toolApproval.grantRuleConfirmTitle'),
        t('toolApproval.grantRuleConfirmContent', { prefix: grantPrefix }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('toolApproval.approve'), onPress: () => void decide('approve', true) },
        ],
      )
      return
    }
    void decide('approve', showGrantRule && grantRule)
  }, [showGrantRule, grantRule, grantDangerous, grantPrefix, decide, t])

  const dismissAnswered = useCallback(() => {
    setEntries((prev) => prev.filter((e) => e.decided === null))
  }, [])

  const host = (
    <>
      {/* 常驻入口:面板被收起(含硬件返回)后,待审批数必须仍可看见并可点开 ——
          这就是 AGENTS §30 说的"人工放行入口",关闭从不等于拒绝。 */}
      {pending.length > 0 && !panelOpen ? (
        <Button
          variant="default"
          testID="tool-approval-open"
          style={styles.openPill}
          onPress={() => setPanelOpen(true)}
        >
          <ShieldAlert size={ICON_SIZES.sm} color={tokens.brand.ctaForeground} />
          <Text style={styles.openPillText}>
            {t('toolApproval.openPanel', { count: pending.length })}
          </Text>
        </Button>
      ) : null}

      {/* 关闭只收起面板:不发任何 decision,条目留在待决队列(见文件头第 3 条)。 */}
      <AppModal
        visible={panelOpen && current !== null}
        variant="fade"
        statusBarTranslucent={false}
        onRequestClose={() => setPanelOpen(false)}
      >
        <KeyboardAware style={styles.backdrop}>
          <ScrollView
            style={[styles.card, cardMaxHeightStyle]}
            contentContainerStyle={styles.cardContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>{t('toolApproval.title')}</Text>
            <Text style={styles.description}>{t('toolApproval.description')}</Text>
            {pending.length > 1 ? (
              <Text style={styles.meta}>
                {t('toolApproval.pendingCount', { count: pending.length - 1 })}
              </Text>
            ) : null}
            {current ? (
              <>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>{t('toolApproval.argsPreview')}</Text>
                  <Text style={styles.toolName} numberOfLines={2}>
                    {current.event.toolName || '—'}
                  </Text>
                  <Text style={styles.preview} numberOfLines={6}>
                    {current.event.argsPreview || '—'}
                  </Text>
                  <Text style={styles.meta}>
                    {t('toolApproval.dangerLevel', { level: current.event.dangerLevel })}
                  </Text>
                </View>
                {hasStructuredDetail ? (
                  <View testID="tool-approval-structured" style={styles.field}>
                    <Text style={styles.fieldLabel}>{t('toolApproval.decisionDetail')}</Text>
                    {current.event.summary ? (
                      <Text style={styles.summaryText}>{current.event.summary}</Text>
                    ) : null}
                    {reasonLabel ? (
                      <Text style={styles.meta}>
                        {`${t('toolApproval.decisionDetailReason')}: ${reasonLabel}`}
                      </Text>
                    ) : null}
                    {riskLabel ? (
                      <Text style={styles.meta}>
                        {`${t('toolApproval.decisionDetailRisk')}: ${riskLabel}`}
                      </Text>
                    ) : null}
                    {scopeLabel ? (
                      <Text style={styles.meta}>
                        {`${t('toolApproval.decisionDetailScope')}: ${scopeLabel}`}
                      </Text>
                    ) : null}
                    {current.event.cwd ? (
                      <Text style={styles.meta} numberOfLines={2}>
                        {`${t('toolApproval.decisionDetailCwd')}: ${current.event.cwd}`}
                      </Text>
                    ) : null}
                    {structuredPaths.length > 0 ? (
                      <Text style={styles.meta} numberOfLines={4}>
                        {`${t('toolApproval.decisionDetailPaths')}: ${structuredPaths.join('、')}`}
                      </Text>
                    ) : null}
                    {structuredArgv.length > 0 ? (
                      <Text style={styles.preview} numberOfLines={4}>
                        {`${t('toolApproval.decisionDetailCommand')}: ${structuredArgv.join(' ')}`}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                <EnvironmentFacts event={current.event} t={t} />
                {failedId === current.event.approvalId ? (
                  <Text testID="tool-approval-send-failed" style={styles.error}>
                    {t('toolApproval.sendFailed')}
                  </Text>
                ) : null}
                {current.event.sessionId ? null : (
                  <Text testID="tool-approval-no-session" style={styles.error}>
                    {t('toolApproval.noSession')}
                  </Text>
                )}
                <View style={styles.scopeRow}>
                  <Text style={styles.fieldLabel}>{t('toolApproval.scopeLabel')}</Text>
                  <View style={styles.scopeGroup}>
                    {SCOPE_OPTIONS.map((opt) => {
                      const active = scope === opt.value
                      return (
                        <Tappable
                          key={opt.value}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          testID={`tool-approval-scope-${opt.value}`}
                          style={active ? styles.scopeOptionActive : styles.scopeOption}
                          onPress={() => setScope(opt.value)}
                        >
                          <Text style={active ? styles.scopeTextActive : styles.scopeText}>
                            {t(opt.labelKey)}
                          </Text>
                        </Tappable>
                      )
                    })}
                  </View>
                </View>
                {showGrantRule ? (
                  <View style={styles.field}>
                    <Tappable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: grantRule }}
                      testID="tool-approval-grant-rule"
                      style={[
                        grantRule ? styles.scopeOptionActive : styles.scopeOption,
                        styles.chipRow,
                      ]}
                      onPress={() => setGrantRule((v) => !v)}
                    >
                      <ShieldCheck
                        size={ICON_SIZES.sm}
                        color={grantRule ? tokens.text.primary : tokens.text.secondary}
                      />
                      <Text style={grantRule ? styles.scopeTextActive : styles.scopeText}>
                        {t('toolApproval.grantRuleToggle')}
                      </Text>
                    </Tappable>
                    <Text style={styles.meta}>
                      {t('toolApproval.grantRuleDesc', { prefix: grantPrefix })}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>{t('editor.toolApproval.reasonLabel')}</Text>
                  <TextField
                    testID="tool-approval-reason"
                    accessibilityLabel={t('editor.toolApproval.reasonLabel')}
                    colorScheme={currentRnTheme()}
                    multiline
                    maxLength={REASON_MAX_LENGTH}
                    value={reason}
                    onChangeText={setReason}
                    placeholder={t('editor.toolApproval.reasonPlaceholder')}
                    placeholderTextColor={tokens.text.secondary}
                    style={styles.reasonInput}
                  />
                </View>
                <View style={styles.actions}>
                  <Tappable
                    accessibilityRole="button"
                    testID="tool-approval-reject"
                    disabled={sending}
                    style={styles.rejectBtn}
                    onPress={() => void decide('reject')}
                  >
                    <Text style={styles.rejectText}>{t('toolApproval.reject')}</Text>
                  </Tappable>
                  <Tappable
                    accessibilityRole="button"
                    testID="tool-approval-approve"
                    disabled={sending}
                    style={styles.approveBtn}
                    onPress={requestApprove}
                  >
                    <Text style={styles.approveText}>{t('toolApproval.approve')}</Text>
                  </Tappable>
                </View>
              </>
            ) : (
              <Text style={styles.meta}>{t('toolApproval.empty')}</Text>
            )}
          </ScrollView>
        </KeyboardAware>
      </AppModal>

      {/* 已处理记录常驻在面板**外**:面板会随"无待决项"自动收起,把记录留在面板里就等于
          拒绝之后屏幕上什么都不剩 —— 用户照样不知道"发生过一次决定"(本票立因)。
          这条记录写的是「已拒绝 + 同类操作下次仍会询问你」,不是「完成」(AGENTS §30)。 */}
      {answered.length > 0 ? (
        <View style={styles.trayCard}>
          <Text style={styles.trayTitle}>{t('toolApproval.trayTitle')}</Text>
          {answered.map((e) => (
            <Text key={e.event.approvalId} style={styles.trayRow}>
              {`${e.event.toolName} · ${
                e.decided === 'approve'
                  ? t('toolApproval.approve')
                  : t('toolApproval.rejectedBadge')
              }`}
              {e.decided === 'reject' ? ` — ${t('toolApproval.rejectedNextNote')}` : ''}
            </Text>
          ))}
          <Tappable
            accessibilityRole="button"
            testID="tool-approval-clear-history"
            onPress={dismissAnswered}
          >
            <Text style={styles.meta}>{t('toolApproval.clearHistory')}</Text>
          </Tappable>
        </View>
      ) : null}
    </>
  )

  return { onToolApproval, host, awaitingApproval: pending.length > 0 }
}

/**
 * 逐请求环境事实(D159 的三个可选字段)。
 *
 * 三态绝不并桶:`execEnvironment` 整字段缺席 = 后端回退了上报开关 ⇒ 整块不渲染;
 * 在位但 `available === false` = 上报了但读不到 ⇒ 必须喊"未上报",不得静默。
 * 把两态折叠成一个,就等于把"没判"写成"判过了"。
 */
function EnvironmentFacts({
  event,
  t,
}: {
  event: ToolApprovalEvent
  t: (key: string, values?: Record<string, string | number>) => string
}) {
  const env = event.execEnvironment
  if (!env) return null
  const network = event.networkTarget
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{t('toolApproval.envLabel')}</Text>
      {env.available === false ? (
        <Text testID="tool-approval-env-unknown" style={styles.envValue}>
          {t('toolApproval.envUnknown')}
        </Text>
      ) : (
        <>
          <Text style={styles.envValue}>
            {env.inSandbox ? t('toolApproval.envInSandbox') : t('toolApproval.envOutsideSandbox')}
          </Text>
          {env.backend ? (
            <Text style={styles.envValue}>
              {t('toolApproval.envBackend', { backend: env.backend })}
            </Text>
          ) : null}
          {env.degraded ? (
            <Text style={styles.envValue}>{t('toolApproval.envDegraded')}</Text>
          ) : null}
        </>
      )}
      <Text style={styles.envValue}>
        {network ? t('toolApproval.envNetworkOpen') : t('toolApproval.envNetworkOff')}
      </Text>
      {network ? (
        <Text style={styles.envValue}>{`${network.protocol}://${network.display}`}</Text>
      ) : null}
      {event.blockedNetworkTargets && event.blockedNetworkTargets.length > 0 ? (
        <>
          <Text style={styles.envValue}>{t('toolApproval.envNetworkBlocked')}</Text>
          {event.blockedNetworkTargets.map((target) => (
            <Text key={`${target.host}:${target.port}`} style={styles.envValue}>
              {t('toolApproval.envNetworkBlockedOne', {
                host: target.host,
                port: target.port,
                reason: target.reason ?? '—',
              })}
            </Text>
          ))}
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  openPill: {
    position: 'absolute',
    top: rpx(180),
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rpx(12),
    backgroundColor: tokens.brand.cta,
    borderRadius: rnRadiusFor.chip,
  },
  openPillText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.brand.ctaForeground,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: rnSpacing['2xl'],
    // 遮罩走 overlay.modal 单一源(亮 0.4 / 暗 0.6 随主题)
    backgroundColor: tokens.overlay.modal,
  },
  card: {
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadiusFor.panel,
    // 高度不写百分比上限(RN 0.86 Fabric 下百分比不给子节点确定测量边界):
    // 保留 maxHeight 键(undefined)供门 217 识别 bounded 容器,真正数值由
    // useDialogMaxHeightStyle(extraTall) 在调用处叠加(见 lib/dialog-geometry.ts)。
    maxHeight: undefined,
    // 小屏/多工具参数时整卡滚动,按钮与原因输入不会被挤出屏幕
    overflow: 'hidden',
  },
  cardContent: {
    padding: rpx(32),
    gap: rpx(16),
  },
  title: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  description: {
    fontSize: rnType.bodySm.size,
    color: tokens.text.secondary,
  },
  meta: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  },
  field: {
    gap: rpx(6),
  },
  fieldLabel: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.medium,
  },
  toolName: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  // 批次 2:结构化审批摘要(压在 argsPreview 之上,用户先读人话再看原始参数)。
  summaryText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  preview: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
  envValue: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
  },
  error: {
    fontSize: rnType.label.size,
    color: tokens.danger.deepText,
  },
  scopeRow: {
    gap: rpx(8),
  },
  scopeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rpx(8),
  },
  scopeOption: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rpx(10),
    borderRadius: rnRadiusFor.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.default,
    backgroundColor: tokens.surface.card,
  },
  scopeOptionActive: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rpx(10),
    borderRadius: rnRadiusFor.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.default,
    backgroundColor: tokens.surface.muted,
  },
  scopeText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
  scopeTextActive: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  // 规则开关复用档位 chip 的半径/描边,只加行内排布(不另立一份控件档圆角)
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: rpx(8),
  },
  // 输入控件档 = rnRadiusFor.control;常态描边取 border.light(墨档只允许出现在聚焦态,
  // 而聚焦态由 @ihui/rn-app 的 TextField 内部给出,端内不再手写第二份聚焦状态)
  reasonInput: {
    minHeight: rpx(88),
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rpx(10),
    borderRadius: rnRadiusFor.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.default,
    backgroundColor: tokens.surface.inputBg,
    color: tokens.text.primary,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: rpx(16),
    marginTop: rpx(8),
  },
  rejectBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rpx(22),
    borderRadius: rnRadiusFor.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.default,
  },
  rejectText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.secondary,
  },
  // 主实底与其上文字必须成对(brand.cta / brand.ctaForeground),跨档错配即隐形。
  approveBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rpx(22),
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.brand.cta,
  },
  approveText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.brand.ctaForeground,
  },
  // 常驻在面板外的那张记录卡:card 角色 ⇒ rnRadiusFor.card(守门 150 的档名即角色)
  trayCard: {
    ...cardSurface(tokens),
    borderWidth: StyleSheet.hairlineWidth,
    padding: rpx(24),
    gap: rpx(6),
  },
  trayTitle: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.secondary,
  },
  trayRow: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
