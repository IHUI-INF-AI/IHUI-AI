// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View } from "@tarojs/components";
import { cn } from "@ihui/design-tokens";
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
 * 开关组件 —— 无玻璃态实底版本，与 RN/Web 共用 switch-spec 的几何与位移。
 * 轨道与拇指只保留不透明底色、1px 描边和轻投影；玻璃渐变/高光/背景模糊全部取消。
 */

const TRACK_W_CLASS: Record<number, string> = {
  36: "w-9",
  44: "w-11",
  52: "w-[52px]",
};
const TRACK_H_CLASS: Record<number, string> = {
  20: "h-xl",
  24: "h-2xl",
  28: "h-7",
};
const THUMB_SIZE_CLASS: Record<number, string> = {
  12: "h-md w-md",
  16: "h-lg w-lg",
  20: "h-xl w-xl",
};
const TRACK_RADIUS_CLASS: Record<typeof SWITCH_TRACK_RADIUS_TIER, string> = {
  md: "rounded-md",
};
const THUMB_RADIUS_CLASS: Record<typeof SWITCH_THUMB_RADIUS_TIER, string> = {
  md: "rounded-md",
};
const BORDER_CLASS: Record<number, string> = { 1: "border" };
const PADDING_CLASS: Record<number, string> = { 3: "p-[3px]" };

const SWITCH_ANIM_MS = 200;
const toRpx = (px: number): string => `${px * 2}rpx`;

export interface SwitchProps {
  checked?: boolean;
  onCheckedChange?: (value: boolean) => void;
  disabled?: boolean;
  size?: SwitchSizeTier;
  className?: string;
}

export function Switch({
  checked = false,
  onCheckedChange,
  disabled,
  size = SWITCH_DEFAULT_SIZE,
  className,
}: SwitchProps) {
  const w = SWITCH_TRACK_W_PX[size];
  const h = SWITCH_TRACK_H_PX[size];
  const thumb = SWITCH_THUMB_SIZE_PX[size];

  return (
    <View
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      hoverClass={disabled ? "none" : "opacity-60"}
      onClick={() => {
        if (disabled) return;
        onCheckedChange?.(!checked);
      }}
      className={cn(
        "relative flex flex-row items-center",
        TRACK_W_CLASS[w],
        TRACK_H_CLASS[h],
        TRACK_RADIUS_CLASS[SWITCH_TRACK_RADIUS_TIER],
        PADDING_CLASS[SWITCH_TRACK_PADDING_PX],
        BORDER_CLASS[SWITCH_TRACK_BORDER_W_PX],
        disabled && "opacity-50",
        className,
      )}
      style={{
        borderColor: checked ? "transparent" : "var(--color-stroke-default)",
        backgroundColor: checked ? "var(--color-brand-accent)" : "var(--color-muted)",
        boxShadow: "0 1px 2px rgba(0, 0, 0, 0.10)",
        transition: `background-color ${SWITCH_ANIM_MS}ms ease, border-color ${SWITCH_ANIM_MS}ms ease`,
      }}
    >
      <View
        className={cn(
          "relative z-10",
          "bg-background",
          THUMB_SIZE_CLASS[thumb],
          THUMB_RADIUS_CLASS[SWITCH_THUMB_RADIUS_TIER],
        )}
        style={{
          transform: `translateX(${toRpx(checked ? SWITCH_THUMB_TRANSLATE_X_PX[size] : 0)})`,
          transition: `transform ${SWITCH_ANIM_MS}ms ease, background-color ${SWITCH_ANIM_MS}ms ease`,
          boxShadow: "0 1px 2px rgba(0, 0, 0, 0.12)",
        }}
      />
    </View>
  );
}

export default Switch;