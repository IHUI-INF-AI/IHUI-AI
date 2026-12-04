// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"use client";

import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";
import { cn } from "../lib/utils";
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
} from "@ihui/shared/ui/switch-spec";

/**
 * Switch 组件 (2026-12-04 取消玻璃态)
 *
 * 设计语言:
 *   - 轨道/拇指: 两端都取 md(6px) 小方角,保持方形块;
 *   - 边框: 1px 中性描边,不再画白圈/内边光;
 *   - 底色: OFF 实底 muted,ON 实底品牌色;拇指实底,不再半透明;
 *   - 投影: 只用一层轻投影,不做玻璃高光/内胆。
 *
 * ON 配色: var(--color-brand-accent)
 * 状态色:
 *   - OFF: bg-muted + thumb bg-background
 *   - ON:  bg-brand-accent + thumb bg-background
 */
const TRACK_W_CLASS: Record<number, string> = {
  36: "w-9",
  44: "w-11",
  52: "w-[52px]",
};
const TRACK_H_CLASS: Record<number, string> = {
  20: "h-5",
  24: "h-6",
  28: "h-7",
};
const THUMB_SIZE_CLASS: Record<number, string> = {
  12: "h-3 w-3",
  16: "h-4 w-4",
  20: "h-5 w-5",
};
const THUMB_CHECKED_CLASS: Record<number, string> = {
  16: "data-[state=checked]:translate-x-[16px]",
  20: "data-[state=checked]:translate-x-[20px]",
  24: "data-[state=checked]:translate-x-[24px]",
};
const TRACK_RADIUS_CLASS: Record<typeof SWITCH_TRACK_RADIUS_TIER, string> = {
  md: "rounded-md",
};
const THUMB_RADIUS_CLASS: Record<typeof SWITCH_THUMB_RADIUS_TIER, string> = {
  md: "rounded-md", // SwitchPrimitives.Thumb：小方角，不做正圆
};
const BORDER_CLASS: Record<number, string> = { 1: "border" };
const PADDING_CLASS: Record<number, string> = { 3: "p-[3px]" };

/** 尺寸常量已全部来自 switch-spec,这里不再复制材质值。 */

type SwitchSize = SwitchSizeTier;

interface SwitchProps extends React.ComponentPropsWithoutRef<
  typeof SwitchPrimitives.Root
> {
  size?: SwitchSize;
}

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  SwitchProps
>(({ className, size = SWITCH_DEFAULT_SIZE, style, ...props }, ref) => {
  const w = SWITCH_TRACK_W_PX[size];
  const h = SWITCH_TRACK_H_PX[size];
  const thumb = SWITCH_THUMB_SIZE_PX[size];
  return (
    <SwitchPrimitives.Root
      className={cn(
        "peer group relative inline-flex shrink-0 cursor-pointer items-center",
        TRACK_RADIUS_CLASS[SWITCH_TRACK_RADIUS_TIER],
        PADDING_CLASS[SWITCH_TRACK_PADDING_PX],
        BORDER_CLASS[SWITCH_TRACK_BORDER_W_PX],
        "border-stroke-default bg-muted",
        "data-[state=checked]:border-transparent data-[state=checked]:bg-[var(--color-brand-accent)]",
        "transition-[background-color,border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        " focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "active:translate-y-[1px] active:scale-[0.98]",
        "motion-reduce:transition-none motion-reduce:active:translate-y-0 motion-reduce:active:scale-100",
        TRACK_W_CLASS[w],
        TRACK_H_CLASS[h],
        className,
      )}
      style={style}
      {...props}
      ref={ref}
    >
      <SwitchPrimitives.Thumb
        className={cn(
          // flex 是 tokens.css 中文垂直居中补偿的显式豁免标记:该规则只挑 `button > span`
          // 里非 flex 的裸文字 span 加 `translate: 0 0.3px`,会把本组件的 translate-x 位移整个覆盖掉。
          "pointer-events-none relative z-10 flex bg-background shadow-elevation-sm",
          "transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
          "data-[state=unchecked]:translate-x-0",
          "data-[state=checked]:bg-background",
          "motion-reduce:transition-none",
          THUMB_RADIUS_CLASS[SWITCH_THUMB_RADIUS_TIER],
          THUMB_SIZE_CLASS[thumb],
          THUMB_CHECKED_CLASS[SWITCH_THUMB_TRANSLATE_X_PX[size]],
        )}
      />
    </SwitchPrimitives.Root>
  );
});
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
