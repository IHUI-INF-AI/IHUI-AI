// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的「⋯」溢出菜单（2026-12-10 O76 第三十二刀），从 master-screen-sheets 拆出。
 *
 * 页头收敛后的低频入口集合：智能体 / 任务 / 待确认 / 历史，底部抽屉形态。
 * 2026-12-17：入口按「执行 / 审批与体检 / 观察与设置」分组，避免九项平铺难以扫读；
 * 待确认、体检红灯、今日定时只显示真实读数，0 或读不到不画数字。
 */
import type { ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import {
  Activity,
  BookOpen,
  Brain,
  ChevronRight,
  Clock,
  Coins,
  History,
  Inbox,
  ListTodo,
  Network,
  ScrollText,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Users,
  Workflow,
} from 'lucide-react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'

import {
  DIALOG_HEIGHT_RATIOS,
  Tappable,
  UnreadCountBadge,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { useMasterT } from './master-i18n'
export function MasterMoreSheet({
  open,
  onClose,
  styles,
  tk,
  agentsLabel,
  tasksLabel,
  approvalsLabel,
  approvalsCount,
  memoryLabel,
  personaLabel,
  historyLabel,
  reportsLabel,
  reportsUnreadCount = 0,
  reportsPendingCount = 0,
  onOpenAgents,
  onOpenTasks,
  onOpenReports,
  scheduleLabel,
  scheduleTodayCount = 0,
  scheduleTodayLabel,
  onOpenSchedule,
  onOpenApprovals,
  healthLabel,
  healthCriticalCount = null,
  onOpenHealth,
  orgLabel,
  onOpenOrg,
  ledgerLabel,
  onOpenLedger,
  expandLabel,
  onOpenExpand,
  monetizeLabel,
  onOpenMonetize,
  teamsLabel,
  onOpenTeams,
  // 2026-12-27 入口唯一性收敛：智能体运营四页（与 Web 总管「更多」同一组键名）
  subagentsLabel,
  onOpenSubagents,
  orchestrationLabel,
  onOpenOrchestration,
  agentRuntimeLabel,
  onOpenAgentRuntime,
  agentTimelineLabel,
  onOpenAgentTimeline,
  groupAgentOpsLabel,
  onOpenMemory,
  onOpenPersona,
  operationLogLabel,
  onOpenOperationLog,
  onOpenHistory,
  groupExecLabel,
  opsGroupLabel,
  groupReviewLabel,
  groupObserveLabel,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  agentsLabel: string
  tasksLabel: string
  approvalsLabel: string
  approvalsCount: number
  memoryLabel?: string
  personaLabel?: string
  historyLabel: string
  reportsLabel?: string
  reportsUnreadCount?: number
  reportsPendingCount?: number
  onOpenReports?: () => void
  onOpenAgents?: () => void
  onOpenTasks?: () => void
  scheduleLabel?: string
  scheduleTodayCount?: number
  scheduleTodayLabel?: string
  onOpenSchedule?: () => void
  onOpenApprovals?: () => void
  healthLabel?: string
  healthCriticalCount?: number | null
  onOpenHealth?: () => void
  orgLabel?: string
  onOpenOrg?: () => void
  ledgerLabel?: string
  onOpenLedger?: () => void
  expandLabel?: string
  onOpenExpand?: () => void
  monetizeLabel?: string
  onOpenMonetize?: () => void
  teamsLabel?: string
  onOpenTeams?: () => void
  subagentsLabel?: string
  onOpenSubagents?: () => void
  orchestrationLabel?: string
  onOpenOrchestration?: () => void
  agentRuntimeLabel?: string
  onOpenAgentRuntime?: () => void
  agentTimelineLabel?: string
  onOpenAgentTimeline?: () => void
  groupAgentOpsLabel?: string
  onOpenMemory?: () => void
  onOpenPersona?: () => void
  operationLogLabel?: string
  onOpenOperationLog?: () => void
  onOpenHistory?: () => void
  groupExecLabel?: string
  opsGroupLabel?: string
  groupReviewLabel?: string
  groupObserveLabel?: string
}) {
  const t = useMasterT()
  const sheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)
  if (!open) return null
  const r = {
    memoryLabel: memoryLabel ?? t('master.more.memory'),
    personaLabel: personaLabel ?? t('master.more.persona'),
    reportsLabel: reportsLabel ?? t('master.more.reports'),
    scheduleLabel: scheduleLabel ?? t('master.more.schedule'),
    scheduleTodayLabel: scheduleTodayLabel ?? t('master.more.scheduleToday'),
    healthLabel: healthLabel ?? t('master.more.health'),
    orgLabel: orgLabel ?? t('master.more.org'),
    ledgerLabel: ledgerLabel ?? t('master.more.ledger'),
    expandLabel: expandLabel ?? t('master.more.expand'),
    monetizeLabel: monetizeLabel ?? t('master.more.monetize'),
    teamsLabel: teamsLabel ?? t('master.more.teams'),
    subagentsLabel: subagentsLabel ?? t('master.more.subagents'),
    orchestrationLabel: orchestrationLabel ?? t('master.more.orchestration'),
    agentRuntimeLabel: agentRuntimeLabel ?? t('master.more.agentRuntime'),
    agentTimelineLabel: agentTimelineLabel ?? t('master.more.agentTimeline'),
    groupAgentOpsLabel: groupAgentOpsLabel ?? t('master.more.groupAgentOps'),
    operationLogLabel: operationLogLabel ?? t('master.more.operationLog'),
    groupExecLabel: groupExecLabel ?? t('master.more.groupExec'),
    opsGroupLabel: opsGroupLabel ?? t('master.more.groupOps'),
    groupReviewLabel: groupReviewLabel ?? t('master.more.groupReview'),
    groupObserveLabel: groupObserveLabel ?? t('master.more.groupObserve'),
  }

  type MoreRow = {
    key: string
    label: string
    icon: ReactNode
    onPress: () => void
    badge?: number
    badgeSuffix?: 'unread' | 'pending'
  }
  const press = (action: () => void) => () => {
    onClose()
    action()
  }
  const row = (
    key: string,
    label: string,
    icon: ReactNode,
    action: () => void,
    badge = 0,
    badgeSuffix: 'unread' | 'pending' = 'unread',
  ): MoreRow => ({
    key,
    label,
    icon,
    onPress: press(action),
    badge,
    badgeSuffix,
  })

  const execRows: MoreRow[] = []
  if (onOpenReports) {
    const reportUnread = Math.max(0, reportsUnreadCount)
    const reportPending = Math.max(0, reportsPendingCount)
    execRows.push(
      row(
        'reports',
        r.reportsLabel,
        <Inbox size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenReports,
        reportUnread > 0 ? reportUnread : reportPending,
        reportUnread > 0 ? 'unread' : 'pending',
      ),
    )
  }
  if (onOpenAgents) {
    execRows.push(
      row(
        'agents',
        agentsLabel,
        <Sparkles size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenAgents,
      ),
    )
  }
  if (onOpenTasks) {
    execRows.push(
      row(
        'tasks',
        tasksLabel,
        <ListTodo size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenTasks,
      ),
    )
  }
  if (onOpenSchedule) {
    const scheduleText =
      scheduleTodayCount > 0
        ? `${r.scheduleLabel} · ${r.scheduleTodayLabel} ${scheduleTodayCount}`
        : r.scheduleLabel
    execRows.push(
      row(
        'schedule',
        scheduleText,
        <Clock size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenSchedule,
      ),
    )
  }

  const opsRows: MoreRow[] = []
  if (onOpenLedger) {
    opsRows.push(
      row(
        'ledger',
        r.ledgerLabel,
        <BookOpen size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenLedger,
      ),
    )
  }
  if (onOpenExpand) {
    opsRows.push(
      row(
        'expand',
        r.expandLabel,
        <Users size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenExpand,
      ),
    )
  }
  if (onOpenMonetize) {
    opsRows.push(
      row(
        'monetize',
        r.monetizeLabel,
        <Coins size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenMonetize,
      ),
    )
  }
  if (onOpenTeams) {
    opsRows.push(
      row(
        'teams',
        r.teamsLabel,
        <Users size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenTeams,
      ),
    )
  }

  const reviewRows: MoreRow[] = []
  if (onOpenApprovals) {
    const approvalsText =
      approvalsCount > 0 ? `${approvalsLabel} ${approvalsCount}` : approvalsLabel
    reviewRows.push(
      row(
        'approvals',
        approvalsText,
        <ShieldAlert
          size={ICON_SIZES.lg}
          color={approvalsCount > 0 ? tk.warning.amberText : tk.text.secondary}
        />,
        onOpenApprovals,
      ),
    )
  }
  if (onOpenHealth) {
    const healthAttention = typeof healthCriticalCount === 'number' && healthCriticalCount > 0
    const healthText = healthAttention ? `${r.healthLabel} ${healthCriticalCount}` : r.healthLabel
    reviewRows.push(
      row(
        'health',
        healthText,
        <Stethoscope
          size={ICON_SIZES.lg}
          color={healthAttention ? tk.danger.deepText : tk.text.secondary}
        />,
        onOpenHealth,
      ),
    )
  }

  const observeRows: MoreRow[] = []
  if (onOpenOrg) {
    observeRows.push(
      row('org', r.orgLabel, <Network size={ICON_SIZES.lg} color={tk.text.secondary} />, onOpenOrg),
    )
  }
  if (onOpenMemory) {
    observeRows.push(
      row(
        'memory',
        r.memoryLabel,
        <Brain size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenMemory,
      ),
    )
  }
  if (onOpenPersona) {
    observeRows.push(
      row(
        'persona',
        r.personaLabel,
        <SlidersHorizontal size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenPersona,
      ),
    )
  }
  if (onOpenHistory) {
    observeRows.push(
      row(
        'history',
        historyLabel,
        <History size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenHistory,
      ),
    )
  }
  if (onOpenOperationLog) {
    observeRows.push(
      row(
        'operationLog',
        r.operationLogLabel,
        <ScrollText size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenOperationLog,
      ),
    )
  }

  const agentOpsRows: MoreRow[] = []
  if (onOpenSubagents) {
    agentOpsRows.push(
      row(
        'subagents',
        r.subagentsLabel,
        <Workflow size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenSubagents,
      ),
    )
  }
  if (onOpenOrchestration) {
    agentOpsRows.push(
      row(
        'orchestration',
        r.orchestrationLabel,
        <Server size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenOrchestration,
      ),
    )
  }
  if (onOpenAgentRuntime) {
    agentOpsRows.push(
      row(
        'agentRuntime',
        r.agentRuntimeLabel,
        <Activity size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenAgentRuntime,
      ),
    )
  }
  if (onOpenAgentTimeline) {
    agentOpsRows.push(
      row(
        'agentTimeline',
        r.agentTimelineLabel,
        <History size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenAgentTimeline,
      ),
    )
  }

  const sections = [
    { key: 'exec', title: r.groupExecLabel, rows: execRows },
    { key: 'ops', title: r.opsGroupLabel, rows: opsRows },
    { key: 'review', title: r.groupReviewLabel, rows: reviewRows },
    { key: 'agentOps', title: r.groupAgentOpsLabel, rows: agentOpsRows },
    { key: 'observe', title: r.groupObserveLabel, rows: observeRows },
  ].filter((section) => section.rows.length > 0)

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.more.closeA11y')}
      />
      <View style={[styles.moreSheet, sheetMaxStyle]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.moreSheetScrollContent}
        >
          <Text style={styles.moreSheetTitle}>{t('master.more.title')}</Text>
          {sections.map((section) => (
            <View key={section.key}>
              <Text style={styles.moreSectionTitle}>{section.title}</Text>
              {section.rows.map((item) => (
                <Tappable
                  key={item.key}
                  style={styles.moreRow}
                  onPress={item.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={
                    item.badge && item.badge > 0
                      ? t(
                          item.badgeSuffix === 'pending'
                            ? 'master.more.rowA11yPending'
                            : 'master.more.rowA11yUnread',
                          { label: item.label, count: item.badge },
                        )
                      : item.label
                  }
                >
                  {item.icon}
                  <Text style={styles.moreRowText}>{item.label}</Text>
                  {item.badge && item.badge > 0 ? (
                    item.badgeSuffix === 'unread' ? (
                      <UnreadCountBadge count={item.badge} />
                    ) : (
                      <View style={styles.moreRowBadge}>
                        <Text style={styles.moreRowBadgeText}>
                          {formatUnreadBadgeText(item.badge)}
                        </Text>
                      </View>
                    )
                  ) : null}
                  <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
                </Tappable>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
