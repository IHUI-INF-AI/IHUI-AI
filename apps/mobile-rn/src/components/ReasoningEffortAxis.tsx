// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 推理强度档位轴（移动端）—— 与 Web reasoning-effort-axis 同视觉语言与判据：
// 独立卡片、头行「模型名 + 当前档位胶囊 + 折叠 + 刷新模型列表」、贯通紫色滑轨 + 档位圆点 + 白色滑块。
// 档位值域与置灰判据只从 @ihui/types 的 REASONING_EFFORT_ORDER / reasoningEffortSelectable 取。

import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react-native'

import {
  REASONING_EFFORT_ORDER,
  reasoningEffortSelectable,
  type ReasoningEffort,
} from '@ihui/types'
import { FONT_WEIGHTS, ICON_SIZES, rnRadiusFor, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, Button, cardSurface } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { tokens } from '../theme/active-tokens'

export interface ReasoningEffortFallbackNotice {
  requested?: ReasoningEffort | null
  effective?: ReasoningEffort | null
  fallback: boolean
}

export interface ReasoningEffortAxisProps {
  value?: ReasoningEffort
  onChange?: (next?: ReasoningEffort) => void
  capabilities?: { reasoning?: boolean } | null
  notice?: ReasoningEffortFallbackNotice | null
  disabled?: boolean
  modelName?: string
  onRefreshModels?: () => void
  refreshingModels?: boolean
  efforts?: ReasoningEffort[]
}

const KNOB_SIZE = 18

const LABEL_KEY = {
  minimal: 'reasoningEffortMinimal',
  low: 'reasoningEffortLow',
  medium: 'reasoningEffortMedium',
  high: 'reasoningEffortHigh',
  xhigh: 'reasoningEffortXhigh',
  max: 'reasoningEffortMax',
  ultra: 'reasoningEffortUltra',
} as const satisfies Record<ReasoningEffort, string>

export function ReasoningEffortAxis({
  value,
  onChange,
  capabilities,
  notice,
  disabled,
  modelName,
  onRefreshModels,
  refreshingModels,
  efforts,
}: ReasoningEffortAxisProps): React.ReactElement {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(true)
  const selectable = reasoningEffortSelectable(capabilities)
  const tiers = useMemo<readonly ReasoningEffort[]>(
    () =>
      efforts === undefined
        ? REASONING_EFFORT_ORDER.slice(0, 4)
        : REASONING_EFFORT_ORDER.filter((tier) => efforts.includes(tier)),
    [efforts],
  )
  const activeIndex = value ? tiers.indexOf(value) : -1
  const outsideLevels = value !== undefined && activeIndex < 0
  const railDisabled = !selectable || tiers.length === 0
  const showRail = expanded && tiers.length > 1
  const percentOf = (index: number): number =>
    tiers.length > 1 ? (index / (tiers.length - 1)) * 100 : 100
  const labelOf = (effort: ReasoningEffort): string => t(`chat.${LABEL_KEY[effort]}`)
  const blocked = railDisabled || disabled === true

  return (
    <View style={styles.card} testID="reasoning-effort-axis">
      <View style={styles.headerRow}>
        <Text style={styles.title} numberOfLines={1}>
          {modelName ?? t('chat.reasoningEffortLabel')}
        </Text>
        <View style={[styles.badge, value ? styles.badgeActive : styles.badgeMuted]}>
          <Text style={[styles.badgeText, value ? styles.badgeTextActive : styles.badgeTextMuted]}>
            {value ? labelOf(value) : t('chat.reasoningEffortDefault')}
          </Text>
        </View>
        <Button
          variant="icon-muted"
          size="icon-3xs"
          accessibilityRole="button"
          accessibilityLabel={t('chat.reasoningEffortLabel')}
          accessibilityState={{ expanded, disabled }}
          disabled={disabled}
          onPress={() => setExpanded((v) => !v)}
          testID="reasoning-effort-toggle"
        >
          {expanded ? (
            <ChevronUp size={ICON_SIZES.sm} color={tokens.text.secondary} />
          ) : (
            <ChevronDown size={ICON_SIZES.sm} color={tokens.text.secondary} />
          )}
        </Button>
        {onRefreshModels ? (
          <Button
            variant="icon-muted"
            size="icon-3xs"
            accessibilityRole="button"
            accessibilityLabel={
              refreshingModels ? t('chat.modelRefreshRunning') : t('chat.modelRefresh')
            }
            disabled={disabled === true || refreshingModels === true}
            onPress={onRefreshModels}
            testID="reasoning-effort-refresh-models"
          >
            <RefreshCw
              size={ICON_SIZES.sm}
              color={tokens.text.secondary}
              opacity={refreshingModels ? 0.4 : 1}
            />
          </Button>
        ) : null}
      </View>

      {showRail ? (
        <View style={styles.railWrap}>
          <View style={styles.track}>
            <View pointerEvents="box-none" style={[styles.railInset, blocked ? styles.railDim : null]}>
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
              {activeIndex >= 0 ? (
                <View
                  pointerEvents="none"
                  style={[styles.knob, { left: `${percentOf(activeIndex)}%` }]}
                />
              ) : null}
              {tiers.map((tier, index) => {
                const active = value === tier
                return (
                  <Button
                    key={tier}
                    variant="ghost"
                    size="mini"
                    accessibilityRole="radio"
                    accessibilityLabel={labelOf(tier)}
                    accessibilityState={{ checked: active, disabled: blocked }}
                    disabled={blocked}
                    onPress={() => onChange?.(active ? undefined : tier)}
                    style={[styles.hitArea, { left: `${percentOf(index)}%` }]}
                    testID={`reasoning-effort-${tier}`}
                  />
                )
              })}
            </View>
          </View>
        </View>
      ) : null}

      {notice?.fallback ? (
        <Text style={styles.warnHint} testID="reasoning-effort-fallback">
          {t('chat.reasoningEffortFallback', {
            requested: notice.requested ?? '-',
            effective: notice.effective ?? '-',
          })}
        </Text>
      ) : railDisabled ? (
        <Text style={styles.hint} testID="reasoning-effort-unsupported">
          {t('chat.reasoningEffortUnsupported')}
        </Text>
      ) : outsideLevels ? (
        <Text style={styles.hint} testID="reasoning-effort-outside-levels">
          {t('chat.reasoningEffortFallback', {
            requested: value ? labelOf(value) : '-',
            effective: t('chat.reasoningEffortDefault'),
          })}
        </Text>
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
  railDim: {
    opacity: 0.6,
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
  warnHint: {
    marginTop: rnSpacing['2xs'],
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.warning.amberText,
  },
})

export default ReasoningEffortAxis
