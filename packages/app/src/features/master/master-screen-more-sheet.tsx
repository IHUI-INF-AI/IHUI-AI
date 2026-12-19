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
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Users,
} from 'lucide-react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'

import { Tappable } from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
export function MasterMoreSheet({
  open,
  onClose,
  styles,
  tk,
  agentsLabel,
  tasksLabel,
  approvalsLabel,
  approvalsCount,
  memoryLabel = '记忆',
  personaLabel = '沟通偏好',
  historyLabel,
  reportsLabel = '值班汇报',
  reportsUnreadCount = 0,
  reportsPendingCount = 0,
  onOpenAgents,
  onOpenTasks,
  onOpenReports,
  scheduleLabel = '定时任务',
  scheduleTodayCount = 0,
  scheduleTodayLabel = '今日',
  onOpenSchedule,
  onOpenApprovals,
  healthLabel = '体检',
  healthCriticalCount = null,
  onOpenHealth,
  orgLabel = '组织',
  onOpenOrg,
  ledgerLabel = '经营账本',
  onOpenLedger,
  expandLabel = '扩编',
  onOpenExpand,
  monetizeLabel = '变现',
  onOpenMonetize,
  teamsLabel = '协作团队',
  onOpenTeams,
  onOpenMemory,
  onOpenPersona,
  operationLogLabel = '操作记录',
  onOpenOperationLog,
  onOpenHistory,
  groupExecLabel = '执行',
  opsGroupLabel = '一人公司',
  groupReviewLabel = '审批与体检',
  groupObserveLabel = '观察与设置',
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
  if (!open) return null

  type MoreRow = {
    key: string
    label: string
    icon: ReactNode
    onPress: () => void
    badge?: number
    badgeSuffix?: '未读' | '待处理'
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
    badgeSuffix: '未读' | '待处理' = '未读',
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
        reportsLabel,
        <Inbox size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenReports,
        reportUnread > 0 ? reportUnread : reportPending,
        reportUnread > 0 ? '未读' : '待处理',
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
        ? `${scheduleLabel} · ${scheduleTodayLabel} ${scheduleTodayCount}`
        : scheduleLabel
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
        ledgerLabel,
        <BookOpen size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenLedger,
      ),
    )
  }
  if (onOpenExpand) {
    opsRows.push(
      row(
        'expand',
        expandLabel,
        <Users size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenExpand,
      ),
    )
  }
  if (onOpenMonetize) {
    opsRows.push(
      row(
        'monetize',
        monetizeLabel,
        <Coins size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenMonetize,
      ),
    )
  }
  if (onOpenTeams) {
    opsRows.push(
      row(
        'teams',
        teamsLabel,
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
    const healthText = healthAttention ? `${healthLabel} ${healthCriticalCount}` : healthLabel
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
      row('org', orgLabel, <Network size={ICON_SIZES.lg} color={tk.text.secondary} />, onOpenOrg),
    )
  }
  if (onOpenMemory) {
    observeRows.push(
      row(
        'memory',
        memoryLabel,
        <Brain size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenMemory,
      ),
    )
  }
  if (onOpenPersona) {
    observeRows.push(
      row(
        'persona',
        personaLabel,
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
        operationLogLabel,
        <ScrollText size={ICON_SIZES.lg} color={tk.text.secondary} />,
        onOpenOperationLog,
      ),
    )
  }

  const sections = [
    { key: 'exec', title: groupExecLabel, rows: execRows },
    { key: 'ops', title: opsGroupLabel, rows: opsRows },
    { key: 'review', title: groupReviewLabel, rows: reviewRows },
    { key: 'observe', title: groupObserveLabel, rows: observeRows },
  ].filter((section) => section.rows.length > 0)

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="关闭更多菜单"
      />
      <View style={styles.moreSheet}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.moreSheetScrollContent}
        >
          <Text style={styles.moreSheetTitle}>更多</Text>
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
                      ? `${item.label}，${item.badge} 条${item.badgeSuffix ?? '未读'}`
                      : item.label
                  }
                >
                  {item.icon}
                  <Text style={styles.moreRowText}>{item.label}</Text>
                  {item.badge && item.badge > 0 ? (
                    <View style={styles.moreRowBadge}>
                      <Text style={styles.moreRowBadgeText}>
                        {item.badge > 99 ? '99+' : String(item.badge)}
                      </Text>
                    </View>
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
