// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Check } from 'lucide-react-native'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  STROKE_WIDTH,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { formatZhihui } from '@ihui/shared/utils/format'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

export interface CheckInCycleStripProps {
  /** 7 天循环各档奖励（整数智汇值，来自后端 cycleRewards） */
  rewards: number[]
  /** 当前处于周期第几天（从 1 开始；已签到时就是今天所在档位） */
  currentDay: number
  /** 今日是否已签到：已签到则当前档位显示对勾并填充 */
  signedIn: boolean
  colorScheme?: 'light' | 'dark'
  testID?: string
}

/**
 * 签到 7 天奖励周期条（跨端共享，单一真相源）。
 * 第 1–7 天按顺序排开，当前档位描边强调，已签到当前档位填充并打勾。
 */
export function CheckInCycleStrip({
  rewards,
  currentDay,
  signedIn,
  colorScheme = 'light',
  testID = 'checkin-cycle-strip',
}: CheckInCycleStripProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  if (rewards.length === 0) return null

  return (
    <View style={styles.row} testID={testID}>
      {rewards.map((reward, index) => {
        const day = index + 1
        const isCurrent = day === currentDay
        const isDone = signedIn && isCurrent
        return (
          <View
            key={day}
            style={[
              styles.cell,
              isCurrent && styles.cellCurrent,
              isDone && styles.cellDone,
            ]}
            testID={`${testID}-day-${day}`}
            accessibilityLabel={`${day} +${formatZhihui(reward)}`}
          >
            {isDone ? (
              <Check size={ICON_SIZES.xs} color={tk.surface.light} strokeWidth={3} />
            ) : (
              <Text style={[styles.day, isCurrent && styles.dayCurrent]}>{day}</Text>
            )}
            <Text
              style={[
                styles.reward,
                isCurrent && styles.rewardCurrent,
                isDone && styles.rewardDone,
              ]}
            >
              +{formatZhihui(reward)}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: rnSpacing['2xs'],
    },
    cell: {
      flex: 1,
      minWidth: 0,
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['2xs'],
      paddingVertical: rnSpacing.xs,
      paddingHorizontal: 1, // spacing-role-exempt: 7 天循环格极窄（数字/奖励仅 1-3 字），1dp 内呼吸防贴边，无更小档位可用
      borderRadius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.muted,
    },
    cellCurrent: {
      borderColor: tk.line.selected,
      backgroundColor: tk.surface.card,
    },
    cellDone: {
      borderColor: tk.line.selected,
      backgroundColor: tk.brand.cta,
    },
    day: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    dayCurrent: {
      color: tk.text.primary,
    },
    reward: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    rewardCurrent: {
      color: tk.text.primary,
    },
    rewardDone: {
      color: tk.surface.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
