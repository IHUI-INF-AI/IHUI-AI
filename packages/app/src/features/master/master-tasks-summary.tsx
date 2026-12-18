// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 任务屏的两条「横条」（2026-12-10 O76 第三十五刀），从 MasterTasksScreen 抽出：
 * 页头（返回 + 标题 + 刷新）与状态统计行。
 *
 * 两者都是"只在列表上面占一条"的东西，跟取数、分区、搜索没有关系；
 * 屏里留着它们会把主逻辑挤到 250 行之外。
 */
import { Text, View, type ViewStyle } from 'react-native'
import { Button } from '@ihui/ui-native'
import { RefreshCw } from 'lucide-react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { createTaskStyles } from './master-tasks-styles'
import { ICON_SIZES } from '@ihui/design-tokens'

type TaskStyles = ReturnType<typeof createTaskStyles>

export interface MasterTasksHeaderProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  tk: AppThemeTokens
  styles: TaskStyles
  title?: string
  onBack?: () => void
  onRefresh?: () => void
}

export function MasterTasksHeader({
  t,
  colorScheme,
  tk,
  styles,
  title,
  onBack,
  onRefresh,
}: MasterTasksHeaderProps) {
  return (
    <View style={styles.header}>
      {onBack ? <BackChevron colorScheme={colorScheme} onPress={onBack} /> : null}
      <Text style={styles.headerTitle}>{title ?? t('masterTasks.title')}</Text>
      {onRefresh ? (
        <Button
          variant="outline"
          size="mini"
          onPress={onRefresh}
          style={styles.headerAction as ViewStyle}
          accessibilityLabel={t('masterTasks.refresh')}
        >
          <RefreshCw size={ICON_SIZES.sm} color={tk.text.secondary} />
          <Text style={styles.headerActionText}>{t('masterTasks.refresh')}</Text>
        </Button>
      ) : null}
    </View>
  )
}

export interface MasterTasksStatsProps {
  t: (key: string, values?: Record<string, unknown>) => string
  styles: TaskStyles
  stats: {
    running: number
    blocked: number
    succeeded: number
    failed: number
    endedOther: number
    total: number
  }
}

/**
 * 状态统计行：五档 + 合计。0 的档位照样出（"0 失败"本身是信息），
 * 「其它已结束」只在确实有时才出现，避免列出一长串 0。
 */
export function MasterTasksStats({ t, styles, stats }: MasterTasksStatsProps) {
  return (
    <View style={styles.statsRow}>
      <Text style={styles.statItem}>
        {t('masterTasks.statsRunning')} {stats.running}
      </Text>
      <Text style={styles.statItem}>
        {t('masterTasks.statsBlocked')} {stats.blocked}
      </Text>
      <Text style={styles.statItem}>
        {t('masterTasks.statsSucceeded')} {stats.succeeded}
      </Text>
      {/* error-presentation-exempt: 总管任务统计中的失败任务计数，属于统计数值而非请求提示 */}
      <Text style={styles.statItem}>
        {t('masterTasks.statsFailed')} {stats.failed}
      </Text>
      {stats.endedOther > 0 ? (
        <Text style={styles.statItem}>
          {t('masterTasks.statsEndedOther')} {stats.endedOther}
        </Text>
      ) : null}
      <Text style={styles.statTotal}>
        {t('masterTasks.statsTotal')} {stats.total}
      </Text>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
