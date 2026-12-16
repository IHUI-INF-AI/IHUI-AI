// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { LiveQuickActionsProps } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'

import { Button } from '@ihui/ui-native'
/** 直播列表快捷动作条 — 平台无关;开播 / 直播日历 / 我的订阅 */
export type { LiveQuickActionsProps, LiveQuickActionsLabels } from '@ihui/types'

/**
 * 三个入口的等宽动作条。
 * - `onPressCalendar` 缺失时不渲染日历按钮(无直播日历对应实现的一端不传,避免用发布日历冒充)。
 * - 仅依赖 react-native 原语与主题 token,无任何平台 API,可被 RN / 小程序 / web 直接消费。
 */
export function LiveQuickActions({
  labels,
  onPressHost,
  onPressCalendar,
  onPressSubscriptions,
  colorScheme = 'light',
}: LiveQuickActionsProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const showCalendar = typeof onPressCalendar === 'function'

  return (
    <View style={styles.container}>
      <Button
        variant="default"
        accessibilityLabel={labels.host}
        onPress={onPressHost}
        style={styles.hostBtn}
      >
        <Text style={[styles.label, styles.actionPrimaryText]} numberOfLines={1}>
          {labels.host}
        </Text>
      </Button>

      {showCalendar ? (
        <Button
          className="h-auto px-0 bg-transparent"
          accessibilityLabel={labels.calendar}
          onPress={onPressCalendar}
          style={[styles.action, styles.actionSecondary]}
        >
          <Text style={styles.label} numberOfLines={1}>
            {labels.calendar}
          </Text>
        </Button>
      ) : null}

      <Button
        className="h-auto px-0 bg-transparent"
        accessibilityLabel={labels.subscriptions}
        onPress={onPressSubscriptions}
        style={[styles.action, styles.actionSecondary]}
      >
        <Text style={styles.label} numberOfLines={1}>
          {labels.subscriptions}
        </Text>
      </Button>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      // 宿主 LiveListScreen 用 PageShell,水平留白已由骨架 gutter 统一承担,本层不再写
      paddingBottom: rnSpacing.sm,
    },
    hostBtn: { flex: 1 },
    action: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    actionPrimary: {
      backgroundColor: tk.brand.cta,
      borderColor: tk.brand.cta,
    },
    actionSecondary: {
      backgroundColor: tk.surface.card,
      borderColor: tk.stroke.default,
    },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    actionPrimaryText: {
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
