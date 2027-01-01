// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管状态行（2026-12-17 立）：独立承载运行三态，不占用页头副标题，也不塞回页头动作槽。
 * 加载中 / 刷新中 / 空闲 / 部分未取到 / 未同步 分别给出明确文案；整行可点按重试刷新。
 */
import { StyleSheet, Text, View } from 'react-native'
import { useMasterT } from './master-i18n'
import { RefreshCw, ChevronRight } from 'lucide-react-native'
import type { MasterPulseCounts } from '@ihui/shared'
import { ICON_SIZES, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button, Tappable } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { describeMasterPulseStatus, type MasterPulseStatusTone } from './master-screen-chrome'
import type { MasterPulseMeta } from './use-master-pulse'

interface MasterPulseStatusRowProps {
  tk: AppThemeTokens
  pulse: MasterPulseCounts & Partial<MasterPulseMeta>
  onPress?: () => void
  /** Y1-Q2-03：传入即把整行升级为活动流入口（点开在跑 / 待确认 / 24h 失败明细）。 */
  onOpenActivity?: () => void
}

function toneColor(tk: AppThemeTokens, tone: MasterPulseStatusTone): string {
  switch (tone) {
    case 'success':
      return tk.success.deepText
    case 'warning':
      return tk.warning.amberText
    case 'danger':
      return tk.danger.deepText
    case 'info':
    case 'muted':
      return tk.text.secondary
  }
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
      marginBottom: rnSpacing.xs,
    },
    wrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: rnSpacing.xs,
    },
    mainRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
    },
    refreshButton: {
      marginLeft: rnSpacing['2xs'],
    },
    dot: {
      width: rnSpacing['xs-loose'],
      height: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.tiny,
    },
    text: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
  })
}

export function MasterPulseStatusRow({
  tk,
  pulse,
  onPress,
  onOpenActivity,
}: MasterPulseStatusRowProps) {
  const t = useMasterT()
  const status = describeMasterPulseStatus(pulse, t)
  const styles = createStyles(tk)
  const color = toneColor(tk, status.tone)
  if (onOpenActivity) {
    return (
      <View style={styles.wrapper} testID="master-pulse-status">
        <Tappable
          style={styles.mainRow}
          onPress={onOpenActivity}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('master.pulse.activityOpenA11y')}
        >
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={[styles.text, { color }]} numberOfLines={2}>
            {status.text}
          </Text>
          <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
        </Tappable>
        {onPress ? (
          <Button
            variant="icon-muted"
            size="icon-xs"
            onPress={onPress}
            accessibilityLabel={t('master.pulse.refreshA11y')}
            style={styles.refreshButton}
          >
            <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} />
          </Button>
        ) : null}
      </View>
    )
  }
  const content = (
    <>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]} numberOfLines={2}>
        {status.text}
      </Text>
      {onPress ? <RefreshCw size={ICON_SIZES.sm} color={tk.text.secondary} /> : null}
    </>
  )
  if (!onPress) {
    return (
      <View style={styles.row} testID="master-pulse-status">
        {content}
      </View>
    )
  }
  return (
    <Tappable
      style={styles.row}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('master.pulse.refreshA11y')}
      testID="master-pulse-status"
    >
      {content}
    </Tappable>
  )
}

export default MasterPulseStatusRow
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
