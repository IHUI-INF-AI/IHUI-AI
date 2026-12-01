// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端“一会再说”后的蓝色重启小钮。
 *
 * 位置由 NavBar 的左侧菜单槽决定（菜单钮右侧）；本组件不自己绝对定位，
 * 这样换屏幕/旋转时不会和标题抢位置。36×36 圆角方钮和菜单钮同高，
 * 用纵向蓝渐变 + 1 像素细白边，和桌面同一套按钮语言；
 * 只留重启图标，不再塞小字；来回扫光 2.2s 一轮，和桌面同一组参数。
 */
import * as React from 'react'
import { Animated, Easing, Platform, StatusBar, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { RotateCw } from 'lucide-react-native'
import { rnSpacing, UPDATE_PROMPT } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import { useI18n } from '../i18n'
import { useUpdateMini } from '../lib/update-mini'
import { rnAuthStore } from '../stores/auth-store'

function MiniButton({ onRestart }: { onRestart: () => void }): React.JSX.Element {
  const { t } = useI18n()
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
    <Tappable
      onPress={onRestart}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      style={styles.button}
      pressedStyle={styles.pressed}
      accessibilityRole="button"
      accessibilityLabel={t('appUpdate.restartNow')}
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
      <RotateCw
        size={UPDATE_PROMPT.mini.iconSize}
        color="#FFFFFF"
        strokeWidth={UPDATE_PROMPT.mini.iconStroke}
      />
    </Tappable>
  )
}

export function UpdateReadyMini(): React.JSX.Element | null {
  const { visible, onRestart } = useUpdateMini()
  if (!visible || !onRestart) return null
  return <MiniButton onRestart={onRestart} />
}

/** 兜底小钮的顶部安全距：不依赖 SafeAreaProvider，登录页/冷启动也能算。 */
const GLOBAL_TOP =
  (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : Platform.OS === 'ios' ? 47 : 0) + 8

/**
 * 无 NavBar 页面（登录/启动过渡）的兜底入口。
 *
 * 真机验收发现：更新卡挂在 App 根层，登录页也会出现；点“一会再说”后
 * NavBar 不存在，蓝色重启小钮无处可挂，用户就失去了重启入口。
 * 已登录时 NavBar 自己渲染 UpdateReadyMini，这里不重复画；未登录时
 * 贴在安全区右上角，保证任何页面缩卡后都还有一个可点的重启入口。
 */
export function UpdateReadyMiniGlobal(): React.JSX.Element | null {
  const { visible, onRestart } = useUpdateMini()
  const isAuthenticated = Boolean(rnAuthStore.getState().token)
  if (!visible || !onRestart || isAuthenticated) return null
  return (
    <View pointerEvents="box-none" style={[styles.global, { top: GLOBAL_TOP }]}>
      <MiniButton onRestart={onRestart} />
    </View>
  )
}

const styles = StyleSheet.create({
  button: {
    width: UPDATE_PROMPT.mini.width,
    height: UPDATE_PROMPT.mini.height,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: UPDATE_PROMPT.mini.radius,
    backgroundColor: UPDATE_PROMPT.mini.blue,
    overflow: 'hidden',
    // 菜单槽的 gap 是 4；再补 2，让方钮和菜单钮之间留 6。
    marginLeft: rnSpacing['2xs'],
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
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.95 }],
  },
  global: {
    position: 'absolute',
    right: 12,
    zIndex: 30,
    alignItems: 'flex-end',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
