import { Text, View } from 'react-native'
import { createNewsMonitorStyles } from './news-monitor-styles'

/** 新闻监控各面板共用的指标卡(值 + 说明)。 */
export function NewsMonitorMetric({
  value,
  label,
  styles,
}: {
  value: string
  label: string
  styles: ReturnType<typeof createNewsMonitorStyles>
}) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  )
}
