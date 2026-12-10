// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的「⋯」溢出菜单（2026-12-10 O76 第三十二刀），从 master-screen-sheets 拆出。
 *
 * 页头收敛后的低频入口集合：智能体 / 任务 / 待确认 / 历史，底部抽屉形态。
 */
import { Text, TouchableOpacity, View } from 'react-native'
import {
  Brain,
  ChevronRight,
  History,
  ListTodo,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'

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
  onOpenApprovals,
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
  onOpenApprovals?: () => void
  onOpenMemory?: () => void
  onOpenPersona?: () => void
  onOpenHistory?: () => void
}) {
  if (!open) return null
  return (
    <>
      <TouchableOpacity
        activeOpacity={0.6}
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="关闭更多菜单"
      />
      <View style={styles.moreSheet}>
        <Text style={styles.moreSheetTitle}>更多</Text>
        {onOpenAgents ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenAgents()
            }}
            accessibilityRole="button"
            accessibilityLabel={agentsLabel}
          >
            <Sparkles size={18} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{agentsLabel}</Text>
            <ChevronRight size={16} color={tk.text.tertiary} />
          </TouchableOpacity>
        ) : null}
        {onOpenTasks ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenTasks()
            }}
            accessibilityRole="button"
            accessibilityLabel={tasksLabel}
          >
            <ListTodo size={18} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{tasksLabel}</Text>
            <ChevronRight size={16} color={tk.text.tertiary} />
          </TouchableOpacity>
        ) : null}
        {onOpenApprovals ? (
          <TouchableOpacity
            activeOpacity={0.6}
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
              size={18}
              color={approvalsCount > 0 ? tk.warning.amberText : tk.text.secondary}
            />
            <Text style={styles.moreRowText}>
              {approvalsCount > 0 ? `${approvalsLabel} ${approvalsCount}` : approvalsLabel}
            </Text>
            <ChevronRight size={16} color={tk.text.tertiary} />
          </TouchableOpacity>
        ) : null}
        {onOpenMemory ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenMemory()
            }}
            accessibilityRole="button"
            accessibilityLabel={memoryLabel}
          >
            <Brain size={18} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{memoryLabel}</Text>
            <ChevronRight size={16} color={tk.text.tertiary} />
          </TouchableOpacity>
        ) : null}
        {onOpenPersona ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenPersona()
            }}
            accessibilityRole="button"
            accessibilityLabel={personaLabel}
          >
            <SlidersHorizontal size={18} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{personaLabel}</Text>
            <ChevronRight size={16} color={tk.text.tertiary} />
          </TouchableOpacity>
        ) : null}
        {onOpenHistory ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.moreRow}
            onPress={() => {
              onClose()
              onOpenHistory()
            }}
            accessibilityRole="button"
            accessibilityLabel={historyLabel}
          >
            <History size={18} color={tk.text.secondary} />
            <Text style={styles.moreRowText}>{historyLabel}</Text>
            <ChevronRight size={16} color={tk.text.tertiary} />
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
