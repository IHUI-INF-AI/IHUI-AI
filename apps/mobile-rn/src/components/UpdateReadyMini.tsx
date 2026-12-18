// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端「一会再说」后的蓝色重启小钮（左侧抽屉底部，用户行正上方）。
 *
 * 2026-12-18 李总定稿：小蓝钮必须保留，Web 与 RN 统一放在左侧侧边栏底部；
 * 外观参数只从 UPDATE_PROMPT.mini 取，状态来自 Web/RN 共用的 update-mini-store。
 * 用绝对铺满的居中容器承载 RotateCw，彻底避免按钮内边距把图标挤偏。
 * 注意：不要给这个 Button 传 pressedStyle —— Button 收到 pressedStyle 会把 style 变成函数，
 * 与 NativeWind 注入的 className 数组叠加后静态 36×36 尺寸被丢弃，盒子会塌成 0 高、图标错位；
 * 按压反馈沿用 Button 基座的 active:opacity-60。
 */
import * as React from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { RotateCw } from 'lucide-react-native'
import { ICON_SIZES, rnSpacing, UPDATE_PROMPT } from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { useUpdateMini } from '@ihui/shared/stores'
import { useI18n } from '../i18n'

function MiniButton({
  onRestart,
  label,
}: {
  onRestart: () => void
  label: string
}): React.JSX.Element {
  const shineX = React.useRef(new Animated.Value(-16)).current

  React.useEffect(() => {
    const half = UPDATE_PROMPT.mini.shinePeriodMs / 2
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shineX, {
          toValue: UPDATE_PROMPT.mini.width + 14,
          duration: half,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(shineX, {
          toValue: -16,
          duration: half,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [shineX])

  return (
    <Button
      variant="ghost"
      size="regular"
      onPress={onRestart}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      style={styles.button}
      accessibilityLabel={label}
      testID="update-ready-mini"
    >
      <Svg
        width={UPDATE_PROMPT.mini.width}
        height={UPDATE_PROMPT.mini.height}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="updateMiniGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={UPDATE_PROMPT.mini.gradientFrom} />
            <Stop offset="0.52" stopColor={UPDATE_PROMPT.mini.blue} />
            <Stop offset="1" stopColor={UPDATE_PROMPT.mini.gradientTo} />
          </LinearGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width={UPDATE_PROMPT.mini.width}
          height={UPDATE_PROMPT.mini.height}
          rx={UPDATE_PROMPT.mini.radius}
          fill="url(#updateMiniGradient)"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth={1}
        />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[styles.shine, { transform: [{ translateX: shineX }, { skewX: '-18deg' }] }]}
      />
      <View pointerEvents="none" style={styles.iconCenter}>
        <RotateCw
          size={ICON_SIZES.md}
          color={UPDATE_PROMPT.mini.iconColor}
          strokeWidth={UPDATE_PROMPT.mini.iconStroke}
        />
      </View>
    </Button>
  )
}

export function UpdateReadyMini(): React.JSX.Element | null {
  const { t } = useI18n()
  const { visible, onRestart } = useUpdateMini()
  if (!visible || !onRestart) return null
  return (
    <View style={styles.row}>
      <MiniButton onRestart={onRestart} label={t('appUpdate.restartNow')} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: rnSpacing['sm-loose'],
    marginBottom: rnSpacing.xs,
  },
  // button-exempt: 更新重启迷你方钮：尺寸/蓝底/落影/圆角统一由 UPDATE_PROMPT.mini 跨端契约管控
  button: {
    width: UPDATE_PROMPT.mini.width,
    height: UPDATE_PROMPT.mini.height,
    padding: 0,
    paddingHorizontal: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: UPDATE_PROMPT.mini.radius,
    backgroundColor: UPDATE_PROMPT.mini.blue,
    overflow: 'hidden',
    // 柔和落影，不做外圈蓝环；外圈环会让它像通知角标。
    boxShadow: `0 2px 7px rgba(${UPDATE_PROMPT.mini.blueRgb}, 0.24)`,
  },
  shine: {
    position: 'absolute',
    top: -8,
    bottom: -8,
    left: 0,
    width: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  iconCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 不设按压态样式：Button 基座已带 active:opacity-60，避免函数式 style 导致盒高塌陷（见上注）。
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
