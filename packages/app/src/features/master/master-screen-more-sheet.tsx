// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的「⋯」溢出菜单（2026-12-10 O76 第三十二刀），从 master-screen-sheets 拆出。
 *
 * 页头收敛后的低频入口集合：智能体 / 任务 / 待确认 / 历史，底部抽屉形态。
 */
import { Text, View } from 'react-native'
import {
  Brain,
  ChevronRight,
  Clock,
  History,
  ListTodo,
  Network,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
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
  onOpenAgents,
  onOpenTasks,
  scheduleLabel = '定时任务',
  onOpenSchedule,
  onOpenApprovals,
  healthLabel = '体检',
  onOpenHealth,
  orgLabel = '组织',
  onOpenOrg,
  onOpenMemory,
  onOpenPersona,
  onOpenHistory,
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
  onOpenAgents?: () => void
  onOpenTasks?: () => void
  scheduleLabel?: string
  onOpenSchedule?: () => void
  onOpenApprovals?: () => void
  healthLabel?: string
  onOpenHealth?: () => void
  orgLabel?: string
  onOpenOrg?: () => void
  onOpenMemory?: () => void
  onOpenPersona?: () => void
  onOpenHistory?: () => void
}) {
  if (!open) return null
  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="关闭更多菜单"
      />
      <View style={styles.moreSheet}>
        <Text style={styles.moreSheetTitle}>更多</Text>
        {onOpenAgents ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenAgents()
            }}
            accessibilityRole="button"
            accessibilityLabel={agentsLabel}
          >
            <Sparkles size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{agentsLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenTasks ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenTasks()
            }}
            accessibilityRole="button"
            accessibilityLabel={tasksLabel}
          >
            <ListTodo size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{tasksLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenSchedule ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenSchedule()
            }}
            accessibilityRole="button"
            accessibilityLabel={scheduleLabel}
          >
            <Clock size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{scheduleLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenApprovals ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenApprovals()
            }}
            accessibilityRole="button"
            accessibilityLabel={
              approvalsCount > 0 ? `${approvalsLabel} ${approvalsCount}` : approvalsLabel
            }
          >
            <ShieldAlert
              size={ICON_SIZES.lg}
              color={approvalsCount > 0 ? tk.warning.amberText : tk.text.secondary}
            />
            <Text style={styles.moreRowText}>
              {approvalsCount > 0 ? `${approvalsLabel} ${approvalsCount}` : approvalsLabel}
            </Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenHealth ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenHealth()
            }}
            accessibilityRole="button"
            accessibilityLabel={healthLabel}
          >
            <Stethoscope size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{healthLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenOrg ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenOrg()
            }}
            accessibilityRole="button"
            accessibilityLabel={orgLabel}
          >
            <Network size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{orgLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenMemory ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenMemory()
            }}
            accessibilityRole="button"
            accessibilityLabel={memoryLabel}
          >
            <Brain size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{memoryLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenPersona ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenPersona()
            }}
            accessibilityRole="button"
            accessibilityLabel={personaLabel}
          >
            <SlidersHorizontal size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{personaLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
        {onOpenHistory ? (
          <Tappable
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenHistory()
            }}
            accessibilityRole="button"
            accessibilityLabel={historyLabel}
          >
            <History size={ICON_SIZES.lg} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{historyLabel}</Text>
            <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        ) : null}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
