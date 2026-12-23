// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 上下文窗口档位选择条(移动端) —— 与网页端 reasoning-effort-axis 同视觉语言:
// 独立卡片、头行「标题 + 当前档位胶囊 + 折叠箭头」、贯通紫色滑轨 + 档位圆点 + 白色滑块。
// 档位梯度与上限归一来自共享单一真相源,端内不另抄档位表。

import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronUp } from 'lucide-react-native'

import {
  contextWindowTiersForCapacity,
  normalizeContextLimitOverride,
} from '@ihui/shared/utils/context-window-tiers'
import { formatContextWindow } from '@ihui/shared/utils/format'
import { FONT_WEIGHTS, ICON_SIZES, rnRadiusFor, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, Button, cardSurface } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { tokens } from '../theme/active-tokens'

export interface ContextLimitAxisProps {
  /** 用户显式选择的上下文档位(token);undefined = 自动跟随模型容量 */
  value?: number
  /** 当前模型的最大上下文容量(token) */
  capacity: number
  onChange?: (next?: number) => void
  disabled?: boolean
}

const KNOB_SIZE = 18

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
  const percentOf = (index: number) => (tiers.length > 1 ? (index / (tiers.length - 1)) * 100 : 100)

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
            <ChevronUp size={ICON_SIZES.sm} color={tokens.text.secondary} />
          ) : (
            <ChevronDown size={ICON_SIZES.sm} color={tokens.text.secondary} />
          )}
        </Button>
      </View>

      {showRail ? (
        <View style={styles.railWrap}>
          <View style={styles.track}>
            <View pointerEvents="box-none" style={styles.railInset}>
              <View style={styles.rail} />
              {tiers.map((tier, index) =>
                index === 0 || index === tiers.length - 1 ? null : (
                  <View
                    key={`dot-${tier}`}
                    pointerEvents="none"
                    style={[styles.dot, { left: `${percentOf(index)}%` }]}
                  />
                ),
              )}
              <View
                pointerEvents="none"
                style={[
                  styles.knob,
                  {
                    left: `${percentOf(activeIndex >= 0 ? activeIndex : tiers.length - 1)}%`,
                  },
                ]}
              />
              {tiers.map((tier, index) => {
                const active = selectedTier === tier
                const blocked = railDisabled
                return (
                  <Button
                    key={tier}
                    variant="ghost"
                    size="mini"
                    accessibilityRole="radio"
                    accessibilityLabel={formatContextWindow(tier)}
                    accessibilityState={{ checked: active, disabled: blocked }}
                    disabled={blocked}
                    onPress={() => onChange?.(active ? undefined : tier)}
                    style={[styles.hitArea, { left: `${percentOf(index)}%` }]}
                    testID={`context-limit-${tier}`}
                  />
                )
              })}
            </View>
          </View>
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
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    marginHorizontal: rnSpacing.sm,
    marginBottom: rnSpacingFor.cardGap,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
  },
  title: {
    flex: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  badge: {
    ...badgeBox,
    alignSelf: 'center',
  },
  badgeActive: {
    backgroundColor: tokens.aiInputGlow.soft,
  },
  badgeMuted: {
    backgroundColor: tokens.surface.muted,
  },
  badgeText: {
    ...badgeTextStyle,
  },
  badgeTextActive: {
    color: tokens.aiInputGlow.DEFAULT,
  },
  badgeTextMuted: {
    color: tokens.text.secondary,
  },
  railWrap: {
    marginTop: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
  },
  track: {
    height: 20,
    justifyContent: 'center',
  },
  railInset: {
    position: 'absolute',
    left: KNOB_SIZE / 2,
    right: KNOB_SIZE / 2,
    top: 0,
    bottom: 0,
  },
  rail: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 2,
    bottom: 2,
    borderRadius: rnRadiusFor.chip,
    backgroundColor: tokens.aiInputGlow.DEFAULT,
  },
  dot: {
    position: 'absolute',
    top: 6,
    width: 8,
    height: 8,
    marginLeft: -rnSpacing.xs,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  knob: {
    position: 'absolute',
    top: 1,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    marginLeft: -KNOB_SIZE / 2,
    borderRadius: rnRadiusFor.chip,
    backgroundColor: tokens.surface.light,
    borderWidth: 1,
    borderColor: tokens.line.container,
  },
  hitArea: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 20,
    marginLeft: -rnSpacing['md-loose'],
  },
  hint: {
    marginTop: rnSpacing['2xs'],
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
})

export default ContextLimitAxis
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
