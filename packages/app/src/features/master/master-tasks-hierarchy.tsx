// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { Tappable } from '@ihui/ui-native'

/**
 * 「我的任务」的总管派发层级（2026-12-10 O76 第三十一刀），从屏内原样抽出。
 *
 * 一张父牌 + N 条子任务：父牌是「总管派出去的那件事」，子牌是它拆出来的每条。
 * 只画，不取数；清除按钮的忙碌态由宿主给。
 */
import { GitBranchPlus } from 'lucide-react-native'
import { Text, View, type ViewStyle } from 'react-native'
import {
  isMasterRunActive,
  masterStatusLabel,
  masterStatusTone,
  type MasterHierarchyView,
} from '@ihui/shared'
import type { AppThemeTokens } from '../../theme/tokens'
import { runAgentName, shortTime, taskTitle, toneBg, toneColor } from './master-tasks-meta'
import type { createTaskStyles } from './master-tasks-styles'
import { ICON_SIZES } from '@ihui/design-tokens'

/**
 * 一条子任务都没拆出来时说什么（2026-12-15）。
 *
 * 病灶：父牌早已跑完，底下还挂着「等待拆出任务…」，读起来像卡住了。
 * 已结束的父牌要如实说「没拆」，成功的那次补一句「自己干完了」。
 */
export function emptyChildrenText(status: string, t: (key: string) => string): string {
  if (isMasterRunActive(status)) return t('masterTasks.hierarchyWaiting')
  return t(
    status === 'succeeded' ? 'masterTasks.hierarchySelfDone' : 'masterTasks.hierarchyNoChildren',
  )
}

export function MasterTaskHierarchy({
  hierarchy,
  t,
  tk,
  styles,
  locale,
  clearBusy,
  onClearHierarchy,
}: {
  hierarchy: MasterHierarchyView
  t: (key: string, values?: Record<string, unknown>) => string
  tk: AppThemeTokens
  styles: ReturnType<typeof createTaskStyles>
  locale: string
  clearBusy: boolean
  onClearHierarchy?: () => void
}) {
  const { parent, children } = hierarchy
  const tone = masterStatusTone(parent.status)
  return (
    <View style={styles.hierarchy}>
      <View style={styles.hierarchyHead}>
        <GitBranchPlus size={ICON_SIZES.sm} color={tk.text.secondary} />
        <Text style={styles.hierarchyTitle}>{t('masterTasks.hierarchyTitle')}</Text>
        <Text style={styles.hierarchyMeta}>
          {t('masterTasks.taskCount', { count: children.length })}
        </Text>
        {onClearHierarchy ? (
          <Tappable
            onPress={onClearHierarchy}
            disabled={clearBusy}
            style={styles.hierarchyClear as ViewStyle}
            accessibilityRole="button"
          >
            <Text style={styles.hierarchyClearText}>
              {clearBusy ? t('masterTasks.clearBusy') : t('masterTasks.hierarchyClear')}
            </Text>
          </Tappable>
        ) : null}
      </View>

      <View style={styles.hierarchyParent}>
        <View style={[styles.badge, { backgroundColor: toneBg(tk, tone) }]}>
          <View style={[styles.dot, { backgroundColor: toneColor(tk, tone) }]} />
          <Text style={[styles.badgeText, { color: toneColor(tk, tone) }]}>
            {masterStatusLabel(parent.status)}
          </Text>
        </View>
        <Text style={styles.hierarchyParentGoal} numberOfLines={2}>
          {taskTitle(parent.goal, parent.definitionName)}
        </Text>
        <Text style={styles.time}>{shortTime(parent.createdAt, locale)}</Text>
      </View>

      {children.length === 0 ? (
        <Text style={styles.hierarchyWaiting}>{emptyChildrenText(parent.status, t)}</Text>
      ) : (
        children.map((child, index) => (
          <View key={child.run.id} style={styles.hierarchyChild}>
            <Text style={styles.hierarchyIndex}>
              {child.run.metadata?.conversationTaskIndex ?? index + 1}
            </Text>
            <View style={styles.hierarchyChildBody}>
              <Text style={styles.hierarchyChildTitle} numberOfLines={1}>
                {taskTitle(child.run.goal, child.run.definitionName)}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaItem}>
                  {runAgentName(child.run, t('masterTasks.agentFallback'))}
                </Text>
                {child.steps.length > 0 ? (
                  <Text style={styles.metaItem}>
                    {t('masterTasks.stepCount', { count: child.steps.length })}
                  </Text>
                ) : child.stepsError ? (
                  /* error-presentation-exempt: 总管任务层级中单个子任务步骤加载失败的行内摘要，属于树节点数据状态而非请求提示 */
                  <Text style={styles.metaItem}>{child.stepsError}</Text>
                ) : null}
                <Text
                  style={[
                    styles.metaItem,
                    { color: toneColor(tk, masterStatusTone(child.run.status)) },
                  ]}
                >
                  {masterStatusLabel(child.run.status)}
                </Text>
              </View>
            </View>
          </View>
        ))
      )}
    </View>
  )
}
