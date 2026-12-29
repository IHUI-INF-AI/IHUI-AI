// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useRef } from 'react'
import { Animated } from './rn'
import { Tappable } from './tappable'
import { useAppColorScheme } from './color-scheme'
import { useReduceMotionEnabled } from './use-reduce-motion'
import {
  cn,
  rnMotion,
  rnDarkTokens,
  rnLightTokens,
  rnRadiusFor,
} from '@ihui/design-tokens'
import {
  SWITCH_DEFAULT_SIZE,
  SWITCH_THUMB_SIZE_PX,
  SWITCH_THUMB_TRANSLATE_X_PX,
  SWITCH_TRACK_BORDER_W_PX,
  SWITCH_TRACK_H_PX,
  SWITCH_TRACK_PADDING_PX,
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

export interface SwitchProps {
  checked?: boolean
  onCheckedChange?: (value: boolean) => void
  disabled?: boolean
  size?: SwitchSizeTier
  className?: string
  /** 无障碍读屏名称(小程序端没有外层 label 时由调用方补)。 */
  accessibilityLabel?: string
}

export function Switch({
  checked = false,
  onCheckedChange,
  disabled,
  size = SWITCH_DEFAULT_SIZE,
  className,
  accessibilityLabel,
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
    <Tappable
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      feedback={!disabled}
      onPress={() => onCheckedChange?.(!checked)}
      className={cn(className)}
      // 几何/边框/底色一律静态内联:小程序端的 Tailwind 只扫端内源码,
      // 共享组件的类名不会稳定生成(w-11 等命名档曾整条缺失),内联才能三端同形。
      // 按压态必须交 Tappable 持有,不能写函数式 style —— 会被 cssInterop 展开成 {} 吞掉全部样式。
      // 豁免类别:Neo-Brutalist 硬投影(与 web `shadow-[3px_3px_0_var(--color-foreground)]` 同源,零模糊、方向固定)
      style={{
        width: w,
        height: h,
        padding: SWITCH_TRACK_PADDING_PX,
        borderWidth: SWITCH_TRACK_BORDER_W_PX,
        borderColor: tk.line.containerStrong,
        borderRadius: rnRadiusFor.control,
        boxSizing: 'border-box',
        flexDirection: 'row',
        alignItems: 'center',
        opacity: disabled ? 0.5 : 1,
        shadowColor: foreground,
        shadowOffset: { width: 3, height: 3 },
        // 豁免类别:Neo-Brutalist 零模糊硬投影(与 web shadow-[3px_3px_0_var(--color-foreground)] 同源)
        shadowOpacity: 1,
        shadowRadius: 0,
        backgroundColor: checked ? accentDeep : tk.surface.bg,
      }}
    >
      <Animated.View
        style={{
          width: thumb,
          height: thumb,
          borderRadius: rnRadiusFor.control,
          backgroundColor: checked ? tk.surface.bg : tk.text.primary,
          transform: [{ translateX: translate }],
        }}
      />
    </Tappable>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
