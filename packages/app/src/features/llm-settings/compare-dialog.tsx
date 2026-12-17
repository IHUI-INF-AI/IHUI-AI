// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 跨服务商模型对比 —— 三端共享的唯一实现(2026-12-08 立)。
 *
 * 立因:Web 侧 `CompareModelsDialog.tsx`(339 行)长期独占,RN 端完全缺失这项深度能力。
 * 收进本文件后,「比哪些维度」「谁算最优」「上限 4 个」这些判断只此一份。
 *
 * 版式取舍:原 Web 版是 `<table>` 转置表,窄屏必横向滚动且读不出列归属。
 * 这里改为「每个模型一张纵向卡片列」放进横向滚动容器,大字标题压在列顶,
 * 三端同一形态,窄屏也不用猜哪一格属于谁。
 */
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { OptionChip, Tappable } from '@ihui/ui-native'
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Circle,
  Crown,
  Sparkles,
  Star,
  X,
} from 'lucide-react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnSpacing,
  rnTokens,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { getTokens, type AppThemeMode } from '../../theme/tokens'
import { formatPrice } from '@ihui/shared/utils/format'
import { FormSurfaceShell, type LlmFormLayout } from './form-surface-shell'

export interface LlmCompareModelView {
  id: number | string
  modelId: string
  displayName?: string | null
  contextLength?: number | null
  inputPricePer1k?: string | number | null
  outputPricePer1k?: string | number | null
  usage30dTokens?: number | null
  usage30dCostCents?: number | null
  enabled?: boolean
  isDefault?: boolean
  defaultParams?: Record<string, unknown> | null
}

export interface LlmCompareProviderView {
  name: string
  providerCode?: string
  apiFormat?: string
  healthStatus?: string
}

export interface LlmCompareOption {
  model: LlmCompareModelView
  provider: LlmCompareProviderView
}

export interface LlmCompareDialogProps {
  visible: boolean
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: AppThemeMode
  options: LlmCompareOption[]
  initialSelectedIds?: Array<number | string>
  onClose: () => void
  layout?: LlmFormLayout
}

const MAX_COMPARE = 4

type BestKey = 'context' | 'inputCheap' | 'outputCheap'

function num(v: string | number | null | undefined): number {
  if (v === null || v === undefined) return Number.NaN
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : Number.NaN
}

function paramsSummary(
  params: Record<string, unknown> | null | undefined,
  t: LlmCompareDialogProps['t'],
) {
  const p = params ?? {}
  const items: string[] = []
  if (typeof p.temperature === 'number') items.push(`T=${p.temperature}`)
  if (typeof p.max_tokens === 'number') items.push(`max=${p.max_tokens}`)
  if (typeof p.top_p === 'number') items.push(`top_p=${p.top_p}`)
  if (p.system) items.push('sys')
  if (p.response_format) items.push('json')
  if (items.length === 0) return { text: t('llmSettings.v2.compareDialog.noParams'), mono: false }
  const extra = Object.keys(p).length - items.length
  return { text: items.join(' · ') + (extra > 0 ? ` +${extra}` : ''), mono: true }
}

export function LlmCompareDialog({
  visible,
  t,
  colorScheme = 'light',
  options,
  initialSelectedIds,
  onClose,
  layout = 'sheet',
}: LlmCompareDialogProps) {
  const tone = getTokens(colorScheme)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (visible) setSelected(new Set((initialSelectedIds ?? []).map(String)))
  }, [visible, initialSelectedIds])

  const compared = useMemo(
    () => options.filter((o) => selected.has(String(o.model.id))),
    [options, selected],
  )

  const best = useMemo<Record<BestKey, string> | null>(() => {
    if (compared.length < 2) return null
    const pick = (
      key: 'contextLength' | 'inputPricePer1k' | 'outputPricePer1k',
      dir: 'max' | 'min',
    ) => {
      let winner = ''
      let bestVal = dir === 'max' ? -Infinity : Infinity
      for (const c of compared) {
        const v = num(c.model[key] as string | number | null | undefined)
        if (Number.isNaN(v)) continue
        if ((dir === 'max' && v > bestVal) || (dir === 'min' && v < bestVal)) {
          bestVal = v
          winner = String(c.model.id)
        }
      }
      return winner
    }
    return {
      context: pick('contextLength', 'max'),
      inputCheap: pick('inputPricePer1k', 'min'),
      outputCheap: pick('outputPricePer1k', 'min'),
    }
  }, [compared])

  const isBest = (id: number | string, key: BestKey) =>
    compared.length >= 2 && best?.[key] === String(id)

  const toggle = (id: number | string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      const k = String(id)
      if (next.has(k)) {
        next.delete(k)
      } else {
        if (next.size >= MAX_COMPARE) {
          const first = next.values().next().value
          if (typeof first === 'string') next.delete(first)
        }
        next.add(k)
      }
      return next
    })
  }

  const hiBg = tone.success.lighter
  const hiFg = tone.success.deepText

  const dimensionRows: Array<{
    key: string
    label: string
    render: (o: LlmCompareOption) => {
      text: string
      best?: boolean
      mono?: boolean
      /** 布尔维度用图标画,不拿 '✓'/'★' 字形充当 UI 图标(门 11h:图标一律图标库) */
      icon?: 'check' | 'star'
    }
  }> = [
    {
      key: 'rowProvider',
      label: t('llmSettings.v2.compareDialog.rowProvider'),
      render: (o) => ({ text: o.provider.providerCode || o.provider.name }),
    },
    {
      key: 'rowFormat',
      label: t('llmSettings.v2.compareDialog.rowFormat'),
      render: (o) => ({ text: o.provider.apiFormat || '—', mono: true }),
    },
    {
      key: 'rowContext',
      label: t('llmSettings.v2.compareDialog.rowContext'),
      render: (o) => ({
        text: Number.isFinite(num(o.model.contextLength))
          ? `${(num(o.model.contextLength) / 1000).toFixed(0)}K`
          : '—',
        best: isBest(o.model.id, 'context'),
      }),
    },
    {
      key: 'rowInputPrice',
      label: t('llmSettings.v2.compareDialog.rowInputPrice'),
      render: (o) => ({
        text: Number.isFinite(num(o.model.inputPricePer1k))
          ? `$${num(o.model.inputPricePer1k).toFixed(4)}/1K`
          : '—',
        best: isBest(o.model.id, 'inputCheap'),
        mono: true,
      }),
    },
    {
      key: 'rowOutputPrice',
      label: t('llmSettings.v2.compareDialog.rowOutputPrice'),
      render: (o) => ({
        text: Number.isFinite(num(o.model.outputPricePer1k))
          ? `$${num(o.model.outputPricePer1k).toFixed(4)}/1K`
          : '—',
        best: isBest(o.model.id, 'outputCheap'),
        mono: true,
      }),
    },
    {
      key: 'rowHealth',
      label: t('llmSettings.v2.compareDialog.rowHealth'),
      render: (o) => ({ text: o.provider.healthStatus || 'unknown' }),
    },
    {
      key: 'rowUsage30d',
      label: t('llmSettings.v2.compareDialog.rowUsage30d'),
      render: (o) => {
        const v = o.model.usage30dTokens ?? 0
        return { text: v > 0 ? `${(v / 1000).toFixed(1)}K tok` : '—', mono: true }
      },
    },
    {
      key: 'rowCost30d',
      label: t('llmSettings.v2.compareDialog.rowCost30d'),
      render: (o) => {
        const v = o.model.usage30dCostCents ?? 0
        return { text: v > 0 ? `$${formatPrice(v)}` : '—', mono: true }
      },
    },
    {
      key: 'rowEnabled',
      label: t('llmSettings.v2.compareDialog.rowEnabled'),
      render: (o) => (o.model.enabled ? { text: '', icon: 'check' as const } : { text: '—' }),
    },
    {
      key: 'rowDefault',
      label: t('llmSettings.v2.compareDialog.rowDefault'),
      render: (o) => (o.model.isDefault ? { text: '', icon: 'star' as const } : { text: '—' }),
    },
    {
      key: 'rowParams',
      label: t('llmSettings.v2.compareDialog.rowParams'),
      render: (o) => paramsSummary(o.model.defaultParams, t),
    },
  ]

  const body = (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: rnSpacing.md,
          paddingVertical: rnSpacing.sm,
          borderBottomWidth: STROKE_WIDTH.base,
          borderBottomColor: tone.stroke.default,
        }}
      >
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={t('a11y.close')}
          onPress={onClose}
          style={{ padding: rnSpacing.xs }}
          hitSlop={8}
        >
          <X size={ICON_SIZES.xl} color={tone.text.primary} />
        </Tappable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] }}>
          <ArrowLeftRight size={ICON_SIZES.md} color={tone.text.primary} />
          <Text
            style={{
              fontSize: rnType.title.size,
              lineHeight: rnType.title.lineHeight,
              fontWeight: FONT_WEIGHTS.semibold,
              color: tone.text.primary,
            }}
          >
            {t('llmSettings.v2.compareDialog.title')}
          </Text>
          {compared.length > 0 ? (
            <View
              style={{
                paddingHorizontal: rnSpacing['xs-loose'],
                paddingVertical: rnSpacing['2xs'],
                borderRadius: rnRadiusFor.tiny,
                backgroundColor: tone.surface.muted,
              }}
            >
              <Text
                style={{
                  fontSize: rnType.caption.size,
                  lineHeight: rnType.caption.lineHeight,
                  color: tone.text.secondary,
                }}
              >
                {t('llmSettings.v2.compareDialog.selectedCount', {
                  count: compared.length,
                  max: MAX_COMPARE,
                })}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: rnSpacing.md, paddingBottom: rnSpacing['3xl'] }}
      >
        <View
          style={{
            padding: rnSpacing.sm,
            borderRadius: rnRadiusFor.popover,
            borderWidth: STROKE_WIDTH.base,
            borderColor: tone.stroke.default,
            backgroundColor: tone.surface.muted,
            marginBottom: rnSpacing.sm,
          }}
        >
          <Text
            style={{
              fontSize: rnType.caption.size,
              lineHeight: rnType.caption.lineHeight,
              color: tone.text.tertiary,
              marginBottom: rnSpacing['2xs'],
            }}
          >
            {t('llmSettings.v2.compareDialog.pickHint', { max: MAX_COMPARE })}
          </Text>
          {options.length === 0 ? (
            <Text
              style={{
                fontSize: rnType.caption.size,
                lineHeight: rnType.caption.lineHeight,
                color: tone.text.tertiary,
              }}
            >
              {t('llmSettings.v2.compareDialog.noModels')}
            </Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {options.map((o) => {
                const checked = selected.has(String(o.model.id))
                return (
                  <OptionChip
                    key={String(o.model.id)}
                    selected={checked}
                    role="checkbox"
                    onPress={() => toggle(o.model.id)}
                    leading={
                      checked ? (
                        <CheckCircle2 size={ICON_SIZES.xs} color={tone.text.primary} />
                      ) : (
                        <Circle size={ICON_SIZES.xs} color={tone.text.tertiary} />
                      )
                    }
                    label={
                      <>
                        <Text
                          style={{
                            fontSize: rnType.caption.size,
                            lineHeight: rnType.caption.lineHeight,
                            color: tone.text.primary,
                          }}
                          numberOfLines={1}
                        >
                          {o.model.displayName || o.model.modelId}
                        </Text>
                        <Text
                          style={{
                            fontSize: rnType.caption.size,
                            lineHeight: rnType.caption.lineHeight,
                            color: tone.text.tertiary,
                          }}
                        >
                          · {o.provider.name}
                        </Text>
                        {/* 默认模型皇冠:金色走单一色源 rnTokens.warning.amberText(#f59e0b 亮/#fbbf24 暗),
                            此前是手抄 #f59e0b 字面量,跨端令牌对账判红。 */}
                        {o.model.isDefault ? (
                          <Crown size={ICON_SIZES.xs} color={rnTokens.warning.amberText} />
                        ) : null}
                      </>
                    }
                    variant="outline"
                    palette={{
                      activeBg: tone.surface.card,
                      activeBorder: tone.brand.cta,
                      activeText: tone.text.primary,
                      activeWeight: FONT_WEIGHTS.regular,
                      inactiveBg: 'transparent',
                      inactiveBorder: tone.stroke.default,
                      inactiveText: tone.text.primary,
                      inactiveWeight: FONT_WEIGHTS.regular,
                    }}
                    style={{
                      marginRight: rnSpacing['2xs'],
                      marginBottom: rnSpacing['2xs'],
                      paddingHorizontal: rnSpacing.xs,
                      paddingVertical: rnSpacing.xs,
                    }}
                  />
                )
              })}
            </View>
          )}
        </View>

        {compared.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: rnSpacing['3xl'] }}>
            <Sparkles size={ICON_SIZES['2xl']} color={tone.text.tertiary} />
            <Text
              style={{
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
                color: tone.text.tertiary,
                marginTop: rnSpacing.xs,
              }}
            >
              {t('llmSettings.v2.compareDialog.empty')}
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={{ gap: rnSpacing.sm }}
          >
            {compared.map((o) => (
              <View
                key={String(o.model.id)}
                style={{
                  width: 168,
                  borderRadius: rnRadiusFor.popover,
                  borderWidth: STROKE_WIDTH.base,
                  borderColor: tone.stroke.default,
                  backgroundColor: tone.surface.card,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    padding: rnSpacing.sm,
                    borderBottomWidth: STROKE_WIDTH.base,
                    borderBottomColor: tone.stroke.default,
                  }}
                >
                  <Text
                    numberOfLines={2}
                    style={{
                      fontSize: rnType.bodySm.size,
                      lineHeight: rnType.bodySm.lineHeight,
                      fontWeight: FONT_WEIGHTS.semibold,
                      color: tone.text.primary,
                    }}
                  >
                    {o.model.displayName || o.model.modelId}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: rnType.caption.size,
                      color: tone.text.tertiary,
                      marginTop: rnSpacing['2xs'],
                    }}
                  >
                    {o.provider.name}
                  </Text>
                  <Tappable
                    accessibilityRole="button"
                    onPress={() => toggle(o.model.id)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: rnSpacing.xs,
                      marginTop: rnSpacing.xs,
                    }}
                  >
                    <X size={ICON_SIZES.xs} color={tone.text.tertiary} />
                    <Text
                      style={{
                        fontSize: rnType.caption.size,
                        lineHeight: rnType.caption.lineHeight,
                        color: tone.text.tertiary,
                      }}
                    >
                      {t('llmSettings.v2.compareDialog.remove')}
                    </Text>
                  </Tappable>
                </View>
                {dimensionRows.map((row) => {
                  const v = row.render(o)
                  return (
                    <View
                      key={row.key}
                      style={{
                        paddingHorizontal: rnSpacing.sm,
                        paddingVertical: rnSpacing['xs-loose'],
                        borderBottomWidth: STROKE_WIDTH.base,
                        borderBottomColor: tone.stroke.default,
                        backgroundColor: v.best ? hiBg : 'transparent',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: rnType.caption.size,
                          lineHeight: rnType.caption.lineHeight,
                          color: tone.text.tertiary,
                        }}
                      >
                        {row.label}
                      </Text>
                      {v.icon ? (
                        <View
                          style={{
                            marginTop: rnSpacing['2xs'],
                            height: rnType.caption.lineHeight,
                            justifyContent: 'center',
                          }}
                        >
                          {v.icon === 'check' ? (
                            <Check
                              size={ICON_SIZES.sm}
                              color={tone.success.deepText}
                              strokeWidth={2.5}
                            />
                          ) : (
                            <Star size={ICON_SIZES.sm} color={tone.warning.amberText} />
                          )}
                        </View>
                      ) : (
                        <Text
                          numberOfLines={2}
                          style={{
                            fontSize: rnType.caption.size,
                            lineHeight: rnType.caption.lineHeight,
                            marginTop: rnSpacing['2xs'],
                            color: v.best ? hiFg : tone.text.primary,
                            fontWeight: v.best ? '600' : '400',
                            fontFamily: v.mono ? 'monospace' : undefined,
                          }}
                        >
                          {v.text}
                        </Text>
                      )}
                    </View>
                  )
                })}
              </View>
            ))}
          </ScrollView>
        )}
      </ScrollView>

      <View
        style={{
          paddingHorizontal: rnSpacing.md,
          paddingVertical: rnSpacing.sm,
          borderTopWidth: STROKE_WIDTH.base,
          borderTopColor: tone.stroke.default,
        }}
      >
        <Tappable
          accessibilityRole="button"
          onPress={onClose}
          style={{
            height: rnControlHeight.compact,
            borderRadius: rnRadiusFor.control,
            borderWidth: STROKE_WIDTH.base,
            borderColor: tone.stroke.strong,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontSize: rnType.bodySm.size,
              lineHeight: rnType.bodySm.lineHeight,
              color: tone.text.primary,
            }}
          >
            {t('llmSettings.v2.compareDialog.close')}
          </Text>
        </Tappable>
      </View>
    </>
  )

  return (
    <FormSurfaceShell
      visible={visible}
      onClose={onClose}
      layout={layout}
      tone={tone}
      maxWidth={900}
    >
      {body}
    </FormSurfaceShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
