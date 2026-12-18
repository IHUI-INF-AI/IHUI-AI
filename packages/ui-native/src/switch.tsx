// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useRef } from 'react'
import { Animated, Pressable } from './rn'
import { useAppColorScheme } from './color-scheme'
import { useReduceMotionEnabled } from './use-reduce-motion'
import { cn, rnMotion, rnDarkTokens, rnLightTokens } from '@ihui/design-tokens'
import {
  SWITCH_DEFAULT_SIZE,
  SWITCH_THUMB_RADIUS_TIER,
  SWITCH_THUMB_SIZE_PX,
  SWITCH_THUMB_TRANSLATE_X_PX,
  SWITCH_TRACK_BORDER_W_PX,
  SWITCH_TRACK_H_PX,
  SWITCH_TRACK_PADDING_PX,
  SWITCH_TRACK_RADIUS_TIER,
  SWITCH_TRACK_W_PX,
  type SwitchSizeTier,
} from '@ihui/shared/ui/switch-spec'

/**
 * RN Switch —— 对齐 web 的 Neo-Brutalist 开关(2026-10-27 阶段1:从 RN 原生 Switch 薄包改为自绘,
 * 几何/尺寸/圆角/位移全部取自 @ihui/shared/ui/switch-spec,与 web 逐像素对齐)。
 * 平台承载差异(规则6,逐条登记):
 *  - 硬投影:web 走 `shadow-[3px_3px_0_var(--color-foreground)]` 类;本端走 style.shadowColor/Offset/Opacity
 *    (RN 无 box-shadow 类通道),色取 foreground(明暗自适应);
 *  - ON 底色:web `bg-[var(--color-brand-accent-deep)]`;本端 `bg-brand-accent-deep`(nativewind 主题色;浅蓝档已退役);
 *  - 位移:web `data-[state=checked]:translate-x-[Npx]`;本端 Animated translateX(spec 同值驱动);
 *  - 按下位移:web `active:` 伪类;本端无伪类通道,本实现省略(仅保留 ON 位移动画)。
 */

const TRACK_W_CLASS: Record<number, string> = { 36: 'w-9', 44: 'w-11', 52: 'w-[52px]' }
const TRACK_H_CLASS: Record<number, string> = { 20: 'h-xl', 24: 'h-2xl', 28: 'h-7' }
const THUMB_SIZE_CLASS: Record<number, string> = {
  12: 'h-md w-md',
  16: 'h-lg w-lg',
  20: 'h-xl w-xl',
}
const TRACK_RADIUS_CLASS: Record<typeof SWITCH_TRACK_RADIUS_TIER, string> = { md: 'rounded-md' }
const THUMB_RADIUS_CLASS: Record<typeof SWITCH_THUMB_RADIUS_TIER, string> = { sm: 'rounded-md' }
const BORDER_CLASS: Record<number, string> = { 1: 'border' }
const PADDING_CLASS: Record<number, string> = { 4: 'p-1' } // p-1 在 tailwind.config.cjs 映射到 SPACING_STEPS.xs

export interface SwitchProps {
  checked?: boolean
  onCheckedChange?: (value: boolean) => void
  disabled?: boolean
  size?: SwitchSizeTier
  className?: string
}

export function Switch({
  checked = false,
  onCheckedChange,
  disabled,
  size = SWITCH_DEFAULT_SIZE,
  className,
}: SwitchProps) {
  const colorScheme = useAppColorScheme()
  const tk = colorScheme === 'dark' ? rnDarkTokens : rnLightTokens
  // 硬投影与边框同取前景墨档(text.primary = --color-foreground #0A0A0A / #FAFAFA),
  // 与 Web `border-foreground` / `bg-foreground` 同源;原 #000/#fff 与 token 差一档。
  const foreground = tk.text.primary
  // 2026-12-15:「开」态底色此前挂 bg-brand-accent-deep,该 class 在 nativewind 下
  // 从未生成过样式,真机只剩白底白滑块。改为直接取 token 走内联,不再赌类名解析;
  // 值同源 rnLightTokens/rnDarkTokens.brandAccent.deep(#456f88 / #a3c4d6)。
  const accentDeep = tk.brandAccent.deep
  const translate = useRef(
    new Animated.Value(checked ? SWITCH_THUMB_TRANSLATE_X_PX[size] : 0),
  ).current
  // 系统开了「减弱动态效果」:滑块直接落位,不播滑动补间
  const reduceMotion = useReduceMotionEnabled()
  useEffect(() => {
    const target = checked ? SWITCH_THUMB_TRANSLATE_X_PX[size] : 0
    if (reduceMotion) {
      translate.setValue(target)
      return
    }
    Animated.timing(translate, {
      toValue: target,
      duration: rnMotion.fast,
      useNativeDriver: true,
    }).start()
  }, [checked, size, translate, reduceMotion])

  const w = SWITCH_TRACK_W_PX[size]
  const h = SWITCH_TRACK_H_PX[size]
  const thumb = SWITCH_THUMB_SIZE_PX[size]

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onCheckedChange?.(!checked)}
      className={cn(
        'flex-row items-center border-line-container-strong',
        TRACK_W_CLASS[w],
        TRACK_H_CLASS[h],
        TRACK_RADIUS_CLASS[SWITCH_TRACK_RADIUS_TIER],
        PADDING_CLASS[SWITCH_TRACK_PADDING_PX],
        BORDER_CLASS[SWITCH_TRACK_BORDER_W_PX],
        // 2026-12-15:原写 bg-brand-accent-deep,该名字在 nativewind 里始终没生成出样式
        // (真机「开」态只剩白底白滑块,像坏掉的空胶囊)。底色改走内联 accentDeep。
        checked ? null : 'bg-background',
        'active:opacity-60',
        disabled && 'opacity-50',
        className,
      )}
      // 豁免类别:Neo-Brutalist 硬投影(与 web `shadow-[3px_3px_0_var(--color-foreground)]` 同源,零模糊、方向固定)
      style={{
        shadowColor: foreground,
        shadowOffset: { width: 3, height: 3 },
        shadowOpacity: 1,
        shadowRadius: 0,
        backgroundColor: checked ? accentDeep : undefined,
      }}
    >
      <Animated.View
        className={cn(
          'bg-foreground',
          THUMB_SIZE_CLASS[thumb],
          THUMB_RADIUS_CLASS[SWITCH_THUMB_RADIUS_TIER],
          checked && 'bg-background',
        )}
        style={{ transform: [{ translateX: translate }] }}
      />
    </Pressable>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
