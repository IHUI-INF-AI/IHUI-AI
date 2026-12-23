// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 上下文窗口档位选择条(移动端) —— 与网页端 reasoning-effort-axis 同视觉语言:
// 独立卡片、头行「标题 + 当前档位胶囊 + 折叠箭头」、蓝色电流滑轨 + 发光节点 + 白蓝滑块。
// 档位梯度与上限归一来自共享单一真相源,端内不另抄档位表。

import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronUp } from 'lucide-react-native'

import {
  contextWindowTiersForCapacity,
  normalizeContextLimitOverride,
} from '@ihui/shared/utils/context-window-tiers'
import { formatContextWindow } from '@ihui/shared/utils/format'
import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, Button, cardSurface } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { tokens } from '../theme/active-tokens'
import { ElectricSliderRail } from './ElectricSliderRail'

export interface ContextLimitAxisProps {
  /** 用户显式选择的上下文档位(token);undefined = 自动跟随模型容量 */
  value?: number
  /** 当前模型的最大上下文容量(token) */
  capacity: number
  onChange?: (next?: number) => void
  disabled?: boolean
}

export function ContextLimitAxis({
  value,
  capacity,
  onChange,
  disabled,
}: ContextLimitAxisProps): React.ReactElement {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(true)

  const tiers = useMemo(() => contextWindowTiersForCapacity(capacity), [capacity])
  const normalizedValue = normalizeContextLimitOverride(value, capacity)
  const selectedTier =
    normalizedValue !== undefined && tiers.includes(normalizedValue) ? normalizedValue : undefined
  const activeIndex = selectedTier !== undefined ? tiers.indexOf(selectedTier) : -1
  const outsideLevels = value !== undefined && normalizedValue === undefined
  const railDisabled = disabled === true || tiers.length === 0
  const showRail = expanded && tiers.length > 1
  const labelOf = (tier: number): string => formatContextWindow(tier)
  const handleChange = (next: number | undefined): void => {
    if (railDisabled) return
    onChange?.(next)
  }

  return (
    <View style={styles.card} testID="context-limit-axis">
      <View style={styles.headerRow}>
        <Text style={styles.title} numberOfLines={1}>
          {t('chat.contextLimitLabel')}
        </Text>
        <View
          style={[
            styles.badge,
            selectedTier !== undefined ? styles.badgeActive : styles.badgeMuted,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              selectedTier !== undefined ? styles.badgeTextActive : styles.badgeTextMuted,
            ]}
          >
            {selectedTier !== undefined
              ? formatContextWindow(selectedTier)
              : `${t('chat.contextLimitAuto')} ${formatContextWindow(capacity)}`}
          </Text>
        </View>
        <Button
          variant="icon-muted"
          size="icon-3xs"
          accessibilityRole="button"
          accessibilityLabel={t('chat.contextLimitLabel')}
          accessibilityState={{ expanded, disabled }}
          disabled={disabled}
          onPress={() => setExpanded((v) => !v)}
          testID="context-limit-toggle"
        >
          {expanded ? (
            <ChevronUp size={ICON_SIZES.md} color={tokens.text.secondary} />
          ) : (
            <ChevronDown size={ICON_SIZES.md} color={tokens.text.secondary} />
          )}
        </Button>
      </View>

      {showRail ? (
        <View style={styles.railWrap}>
          <ElectricSliderRail
            tiers={tiers}
            selectedValue={selectedTier}
            knobIndex={activeIndex >= 0 ? activeIndex : tiers.length - 1}
            disabled={railDisabled}
            labelOf={labelOf}
            onChange={handleChange}
            testID="context-limit-track"
            knobTestID="context-limit-knob"
            tierTestIDPrefix="context-limit-"
          />
        </View>
      ) : null}

      {tiers.length === 0 ? (
        <Text style={styles.hint}>{t('chat.contextLimitUnsupported')}</Text>
      ) : outsideLevels ? (
        <Text style={styles.hint}>{t('chat.contextLimitOutside')}</Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    ...cardSurface(tokens),
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing.sm,
    marginHorizontal: rnSpacing.sm,
    marginBottom: rnSpacingFor.cardGap,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
  },
  title: {
    flex: 1,
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.subtitle.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  badge: {
    ...badgeBox,
    alignSelf: 'center',
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  badgeActive: {
    backgroundColor: tokens.aiInputGlow.soft,
  },
  badgeMuted: {
    backgroundColor: tokens.surface.muted,
  },
  badgeText: {
    ...badgeTextStyle,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  badgeTextActive: {
    color: tokens.aiInputGlow.DEFAULT,
  },
  badgeTextMuted: {
    color: tokens.text.secondary,
  },
  railWrap: {
    marginTop: rnSpacing.sm,
  },
  hint: {
    marginTop: rnSpacing['xs-loose'],
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
})

export default ContextLimitAxis
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
