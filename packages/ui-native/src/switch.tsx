// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, useColorScheme } from "./rn";
import { rnDarkTokens, rnLightTokens, rnRadiusFor } from "@ihui/design-tokens";
import {
  SWITCH_DEFAULT_SIZE,
  SWITCH_THUMB_SIZE_PX,
  SWITCH_THUMB_TRANSLATE_X_PX,
  SWITCH_TRACK_BORDER_W_PX,
  SWITCH_TRACK_H_PX,
  SWITCH_TRACK_PADDING_PX,
  SWITCH_TRACK_W_PX,
  type SwitchSizeTier,
} from "@ihui/shared/ui/switch-spec";

/**
 * RN Switch —— 无玻璃态实底开关。
 *
 * 几何/尺寸/圆角/位移仍与 web 共用 switch-spec；视觉只保留实底、描边与轻投影，
 * 不再绘制玻璃渐变、内胆高光或半透明轨道。顶部/底部标签栏是唯一保留玻璃的面。
 */

const TRACK_RADIUS = rnRadiusFor.control;
const THUMB_RADIUS = rnRadiusFor.control;

export interface SwitchProps {
  checked?: boolean;
  onCheckedChange?: (value: boolean) => void;
  disabled?: boolean;
  size?: SwitchSizeTier;
}

export function Switch({
  checked = false,
  onCheckedChange,
  disabled,
  size = SWITCH_DEFAULT_SIZE,
}: SwitchProps) {
  const colorScheme = useColorScheme();
  const [pressed, setPressed] = useState(false);
  const tk = colorScheme === "dark" ? rnDarkTokens : rnLightTokens;
  const trackBg = checked ? tk.brandAccent.DEFAULT : tk.surface.muted;
  const thumbBg = tk.surface.bg;
  const translate = useRef(
    new Animated.Value(checked ? SWITCH_THUMB_TRANSLATE_X_PX[size] : 0),
  ).current;

  useEffect(() => {
    Animated.timing(translate, {
      toValue: checked ? SWITCH_THUMB_TRANSLATE_X_PX[size] : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [checked, size, translate]);

  const w = SWITCH_TRACK_W_PX[size];
  const h = SWITCH_TRACK_H_PX[size];
  const thumb = SWITCH_THUMB_SIZE_PX[size];

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onCheckedChange?.(!checked)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        width: w,
        height: h,
        borderRadius: TRACK_RADIUS,
        borderWidth: SWITCH_TRACK_BORDER_W_PX,
        borderColor: checked ? "transparent" : tk.border.light,
        backgroundColor: trackBg,
        padding: SWITCH_TRACK_PADDING_PX,
        opacity: disabled ? 0.5 : 1,
        transform: [
          { translateY: pressed ? 1 : 0 },
          { scale: pressed ? 0.98 : 1 },
        ],
      }}
    >
      <Animated.View
        style={{
          width: thumb,
          height: thumb,
          borderRadius: THUMB_RADIUS,
          backgroundColor: thumbBg,
          shadowColor: "#000000",
          shadowOpacity: 0.14,
          shadowRadius: 2,
          shadowOffset: { width: 0, height: 1 },
          elevation: 2,
          transform: [{ translateX: translate }],
        }}
      />
    </Pressable>
  );
}