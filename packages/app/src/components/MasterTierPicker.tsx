// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管模型档位选择器（跨端唯一实现，2026-12-18）。
 *
 * 为什么放这里：李总要求多端必须真正同一个组件，不允许 Web 一份、RN 再抄一份。
 * 本组件用 React Native 原语写一份，RN 原生渲染，Web 经 react-native-web 承载；
 * 两端只保留各自取主题与保存后 toast 的薄壳，界面、文案、开合、选中态全部同一份代码。
 * 规格全部取 `@ihui/shared/ui/master-composer-spec`，选项取 `@ihui/shared/master-persona-options`。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import type { ViewStyle } from 'react-native'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Gauge } from 'lucide-react-native'
import { rnCssDark, rnCssLight, getRnTokens, rnSpacing } from '@ihui/design-tokens'
import { AppModal, Tappable } from '@ihui/ui-native'
import { EmptyState } from './ScreenStates'
import {
  EMPTY_MASTER_TIER_MODEL_MAP,
  MODEL_TIER_OPTIONS,
  MODEL_TIER_PANEL_HINT,
  modelTierLabel,
  normalizeMasterTierModelMap,
  normalizeModelTier,
  type MasterModelTier,
  type MasterTierModelMap,
} from '@ihui/shared'
import { MASTER_COMPOSER_SPEC } from '@ihui/shared/ui/master-composer-spec'

export interface MasterTierModelChoice {
  value: string
  label: string
}

interface MasterTierPickerProps {
  value: MasterModelTier | null
  saving?: boolean
  disabled?: boolean
  colorScheme?: 'light' | 'dark'
  /** 选择结果始终为选项原值：auto / fast / strong；持久化时由宿主把 auto 映射成 null。 */
  onSelect: (next: MasterModelTier) => void | Promise<unknown>
  /** 各档位单独指定的模型；null/缺省跟随部署默认。 */
  tierModels?: MasterTierModelMap | null
  modelChoices?: ReadonlyArray<MasterTierModelChoice>
  onSelectTierModel?: (tier: MasterModelTier, model: string | null) => void | Promise<unknown>
  onRequestModels?: () => void
}

interface AnchorRect {
  x: number
  y: number
  width: number
  height: number
}

const SPEC = MASTER_COMPOSER_SPEC.tierPicker

export function MasterTierPicker({
  value,
  saving = false,
  disabled = false,
  colorScheme = 'light',
  onSelect,
  tierModels,
  modelChoices = [],
  onSelectTierModel,
  onRequestModels,
}: MasterTierPickerProps) {
  const [open, setOpen] = useState(false)
  const [pickingTier, setPickingTier] = useState<MasterModelTier | null>(null)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const [triggerHovered, setTriggerHovered] = useState(false)
  const [triggerFocused, setTriggerFocused] = useState(false)
  const [hoveredTier, setHoveredTier] = useState<MasterModelTier | null>(null)
  const triggerRef = useRef<View>(null)
  const onRequestModelsRef = useRef(onRequestModels)
  onRequestModelsRef.current = onRequestModels
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions()
  const palette = colorScheme === 'dark' ? rnCssDark : rnCssLight
  const tk = getRnTokens(colorScheme)
  const tier = normalizeModelTier(value)
  const blocked = disabled || saving
  const normalizedTierModels = useMemo(
    () => normalizeMasterTierModelMap(tierModels ?? EMPTY_MASTER_TIER_MODEL_MAP),
    [tierModels],
  )
  const pickingOption = pickingTier
    ? MODEL_TIER_OPTIONS.find((option) => option.value === pickingTier)
    : undefined
  const pickedModel = pickingTier ? normalizedTierModels[pickingTier] : null

  const close = () => {
    setOpen(false)
    setPickingTier(null)
  }
  const modelLabelOf = (tierKey: MasterModelTier): string => {
    const selected = normalizedTierModels[tierKey]
    if (!selected) return '跟随部署默认'
    return modelChoices.find((choice) => choice.value === selected)?.label ?? selected
  }

  useEffect(() => {
    if (!open) {
      setAnchor(null)
      return
    }
    const node = triggerRef.current
    if (!node || typeof node.measureInWindow !== 'function') return
    node.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height })
    })
  }, [open])

  // 打开档位面板即预取模型目录，已指定的档位直接显示可读模型名。
  useEffect(() => {
    if (open) onRequestModelsRef.current?.()
  }, [open])

  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof document === 'undefined') return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const choose = (next: MasterModelTier): void => {
    close()
    if (blocked || next === tier) return
    void onSelect(next)
  }

  const chooseModel = (model: string | null): void => {
    if (!pickingTier || blocked) return
    void onSelectTierModel?.(pickingTier, model)
    setPickingTier(null)
  }

  const vw = viewportWidth || 1024
  const vh = viewportHeight || 768
  // NativeWind 的 css-interop 会把旧写法 `<Pressable style={函数}>` 的整份内联样式吃成空对象
  // （布局退化成一列，2026-12-18 真机复现）；统一走 `Tappable` + 数组 style，按压/悬停/聚焦
  // 状态由本地 state 驱动，Web 与 RN 同一份。
  const triggerStyle: ViewStyle[] = [
    styles.trigger,
    {
      backgroundColor: triggerHovered && !blocked ? palette.masterSoft : palette.masterSurface,
      borderWidth: SPEC.trigger.borderWidth,
      borderColor: triggerFocused ? tk.line.focus : tk.line.divider,
      opacity: blocked ? 0.5 : 1,
    },
  ]
  if (triggerFocused && Platform.OS === 'web') {
    triggerStyle.push({
      outlineStyle: 'solid',
      outlineWidth: 2,
      outlineOffset: 0,
      outlineColor: tk.line.focus,
    } as ViewStyle)
  }
  const panelLeft = anchor
    ? Math.max(
        SPEC.panel.edge,
        Math.min(
          anchor.x + anchor.width / 2 - SPEC.panel.width / 2,
          vw - SPEC.panel.width - SPEC.panel.edge,
        ),
      )
    : Math.max(SPEC.panel.edge, (vw - SPEC.panel.width) / 2)
  const panelBottom = anchor ? Math.max(SPEC.panel.edge, vh - anchor.y + SPEC.panel.offset) : 0

  return (
    <>
      <Tappable
        ref={triggerRef}
        testID="master-tier-picker-trigger"
        role="button"
        disabled={blocked}
        accessibilityLabel={`模型档位：${modelTierLabel(tier)}，点击切换`}
        accessibilityState={{ selected: tier !== 'auto', disabled: blocked }}
        onPress={() => {
          if (!blocked) setOpen((current) => !current)
        }}
        onHoverIn={() => setTriggerHovered(true)}
        onHoverOut={() => setTriggerHovered(false)}
        onFocus={() => setTriggerFocused(true)}
        onBlur={() => setTriggerFocused(false)}
        style={triggerStyle}
      >
        <Gauge size={SPEC.trigger.icon} color={palette.masterGold} />
        <Text style={[styles.triggerText, { color: palette.masterInkMuted }]} numberOfLines={1}>
          {modelTierLabel(tier)}
        </Text>
        <View style={open ? styles.chevronOpen : undefined}>
          <ChevronDown size={SPEC.trigger.chevron} color={palette.masterInkFaint} />
        </View>
      </Tappable>

      <AppModal visible={open} variant="none" onRequestClose={close} statusBarTranslucent>
        <View style={styles.modalRoot}>
          <Tappable
            feedback={false}
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="关闭模型档位选择"
          />
          <View
            testID="master-tier-picker"
            style={[
              styles.panel,
              {
                left: panelLeft,
                bottom: panelBottom,
                opacity: anchor ? 1 : 0,
                backgroundColor: palette.masterSurface,
                borderWidth: SPEC.panel.borderWidth,
                borderColor: tk.line.divider,
                boxShadow: SPEC.panel.shadow,
              },
            ]}
          >
            <Text style={[styles.panelHint, { color: palette.masterInkFaint }]}>
              {MODEL_TIER_PANEL_HINT}
            </Text>
            {pickingTier ? (
              <View style={styles.optionList}>
                <Tappable
                  onPress={() => setPickingTier(null)}
                  style={styles.modelBackRow}
                  accessibilityLabel="返回模型档位"
                >
                  <ChevronLeft size={SPEC.trigger.chevron} color={palette.masterInkMuted} />
                  <Text style={[styles.optionHint, { color: palette.masterInkMuted }]}>
                    返回模型档位 · 选择{pickingOption?.label ?? ''}模型
                  </Text>
                </Tappable>
                <ScrollView style={styles.modelList} nestedScrollEnabled>
                  <Tappable
                    role="option"
                    aria-selected={!pickedModel}
                    onPress={() => chooseModel(null)}
                    style={[
                      styles.option,
                      {
                        backgroundColor: !pickedModel
                          ? palette.masterGoldSoft
                          : palette.masterSurface,
                        borderWidth: SPEC.option.borderWidth,
                        borderColor: !pickedModel ? tk.line.selected : tk.line.divider,
                      },
                    ]}
                  >
                    <View style={styles.optionTitleRow}>
                      <Text style={[styles.optionTitle, { color: palette.masterInk }]}>
                        跟随部署默认
                      </Text>
                      {!pickedModel ? (
                        <Check size={SPEC.option.check} color={palette.masterGold} />
                      ) : null}
                    </View>
                    <Text style={[styles.optionHint, { color: palette.masterInkSubtle }]}>
                      不单独指定，沿用部署默认模型
                    </Text>
                  </Tappable>
                  {modelChoices.map((choice) => {
                    const active = pickedModel === choice.value
                    return (
                      <Tappable
                        key={choice.value}
                        role="option"
                        aria-selected={active}
                        onPress={() => chooseModel(choice.value)}
                        style={[
                          styles.option,
                          {
                            backgroundColor: active
                              ? palette.masterGoldSoft
                              : palette.masterSurface,
                            borderWidth: SPEC.option.borderWidth,
                            borderColor: active ? tk.line.selected : tk.line.divider,
                          },
                        ]}
                      >
                        <View style={styles.optionTitleRow}>
                          <Text
                            numberOfLines={1}
                            style={[styles.optionTitle, { color: palette.masterInk, flex: 1 }]}
                          >
                            {choice.label}
                          </Text>
                          {active ? (
                            <Check size={SPEC.option.check} color={palette.masterGold} />
                          ) : null}
                        </View>
                      </Tappable>
                    )
                  })}
                  {modelChoices.length === 0 ? (
                    <EmptyState
                      dense
                      colorScheme={colorScheme}
                      title="暂无可用模型，请稍后再试"
                      aiPrompt="当前没有可用模型，请帮我检查模型目录或推荐可用模型"
                    />
                  ) : null}
                </ScrollView>
              </View>
            ) : (
              <View style={styles.optionList}>
                {MODEL_TIER_OPTIONS.map((option) => {
                  const active = tier === option.value
                  const hovered = hoveredTier === option.value
                  return (
                    <View
                      key={option.value}
                      style={[
                        styles.optionCard,
                        {
                          backgroundColor: hovered
                            ? palette.masterSoft
                            : active
                              ? palette.masterGoldSoft
                              : palette.masterSurface,
                          borderWidth: SPEC.option.borderWidth,
                          borderColor: active ? tk.line.selected : tk.line.divider,
                        },
                      ]}
                    >
                      <Tappable
                        role="option"
                        aria-selected={active}
                        onPress={() => choose(option.value)}
                        onHoverIn={() => setHoveredTier(option.value)}
                        onHoverOut={() =>
                          setHoveredTier((current) => (current === option.value ? null : current))
                        }
                        style={styles.option}
                      >
                        <View style={styles.optionTitleRow}>
                          <Text
                            style={[
                              styles.optionTitle,
                              { color: active ? palette.masterInk : palette.masterInkMuted },
                            ]}
                          >
                            {option.label}
                          </Text>
                          {active ? (
                            <Check size={SPEC.option.check} color={palette.masterGold} />
                          ) : null}
                        </View>
                        <Text style={[styles.optionHint, { color: palette.masterInkSubtle }]}>
                          {option.hint}
                        </Text>
                      </Tappable>
                      {onSelectTierModel ? (
                        <Tappable
                          onPress={() => {
                            setPickingTier(option.value)
                            onRequestModels?.()
                          }}
                          accessibilityLabel={`选择${option.label}模型`}
                          style={styles.optionModelRow}
                        >
                          <Text
                            numberOfLines={1}
                            style={[styles.optionHint, { color: palette.masterInkMuted, flex: 1 }]}
                          >
                            模型：{modelLabelOf(option.value)}
                          </Text>
                          <ChevronRight
                            size={SPEC.trigger.chevron}
                            color={palette.masterInkFaint}
                          />
                        </Tappable>
                      ) : null}
                    </View>
                  )
                })}
              </View>
            )}
          </View>
        </View>
      </AppModal>
    </>
  )
}

const styles = StyleSheet.create({
  trigger: {
    height: SPEC.trigger.height,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPEC.trigger.gap,
    paddingHorizontal: SPEC.trigger.padX,
    borderRadius: SPEC.trigger.radius,
  },
  triggerText: {
    fontSize: SPEC.trigger.fontSize,
    lineHeight: SPEC.trigger.lineHeight,
  },
  chevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  modalRoot: {
    flex: 1,
  },
  panel: {
    position: 'absolute',
    width: SPEC.panel.width,
    borderRadius: SPEC.panel.radius,
    padding: SPEC.panel.pad,
  },
  panelHint: {
    fontSize: SPEC.hint.fontSize,
    lineHeight: SPEC.hint.lineHeight,
    paddingHorizontal: SPEC.hint.padX,
    paddingTop: SPEC.hint.padTop,
    paddingBottom: SPEC.hint.padBottom,
  },
  optionList: {
    gap: SPEC.panel.gap,
  },
  optionCard: {
    borderRadius: SPEC.option.radius,
    overflow: 'hidden',
  },
  option: {
    paddingHorizontal: SPEC.option.padX,
    paddingVertical: SPEC.option.padY,
    borderRadius: SPEC.option.radius,
  },
  optionModelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
    paddingHorizontal: SPEC.option.padX,
    paddingBottom: SPEC.option.padY,
  },
  modelBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
    paddingHorizontal: SPEC.option.padX,
    paddingVertical: rnSpacing['2xs'],
  },
  modelList: {
    maxHeight: SPEC.modelList.maxHeight,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPEC.option.titleGap,
  },
  optionTitle: {
    fontSize: SPEC.option.titleSize,
    lineHeight: SPEC.option.titleLineHeight,
  },
  optionHint: {
    marginTop: rnSpacing['2xs'],
    fontSize: SPEC.option.hintSize,
    lineHeight: SPEC.option.hintLineHeight,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
