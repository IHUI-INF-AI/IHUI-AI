// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * InputDock — AI 对话页输入卡的统一底部停靠层（2026-12-07）。
 *
 * 首页的输入卡看起来“嵌在底栏里”，对话页却像“飘在页面底色上”，差别不在 InputArea，
 * 而在停靠层：首页有 TabBar + 玻璃停靠区，对话页此前只有一张白卡直接贴底。
 *
 * 本组件把“对话页”这一侧的停靠契约收成一处：
 * - 顶部 4 的呼吸位；
 * - 键盘收起时兜住系统底部安全区（最大 12），键盘升起时归 0（否则会叠在键盘上）；
 * - 页面底色实底 + zIndex，滚动的消息/下层内容不会从卡片四周透出来；
 * - 水平内距仍交给 InputArea 自己（10），本层不重复造第二份。
 *
 * 首页不套本组件：它的停靠区还要承载 TabBar 与玻璃底，属于另一套容器契约；
 * 但卡片本体（InputArea）与这里完全同源。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Keyboard, Platform, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../theme/active-tokens'
import { rpx } from '../utils/rpx'

/**
 * 键盘顶到停靠层时还差多少像素(px)。
 *
 * Android edge-to-edge 下 adjustResize 只让出键盘键区,IME 候选词条是悬浮层;
 * KAV 自算高度也会漏掉它。用停靠层真实底边减键盘顶边,得到仍然重叠的高度,
 * 由停靠层自己做位移补齐。已让开(overlap<=0)时不位移,避免双重上抬。
 */
export function computeKeyboardLift(dockBottom: number, keyboardTop: number | null): number {
  if (keyboardTop === null || keyboardTop === undefined || !Number.isFinite(keyboardTop)) return 0
  const overlap = Math.round(dockBottom - keyboardTop)
  return overlap > 0 ? overlap : 0
}

export function InputDock({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const dockRef = useRef<View>(null)
  const [keyboardVisible, setKeyboardVisible] = useState(false)
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null)
  const [lift, setLift] = useState(0)

  useEffect(() => {
    // iOS 用 willShow/Hide 才能跟键盘动画同帧,用 didShow 会慢半拍(卡先被键盘顶起再跳)。
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'
    const show = Keyboard.addListener(showEvent, (e) => {
      setKeyboardVisible(true)
      setKeyboardTop(e.endCoordinates.screenY)
    })
    const hide = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false)
      setKeyboardTop(null)
      setLift(0)
    })
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  useEffect(() => {
    if (keyboardTop === null) {
      setLift(0)
      return
    }
    // didShow 时键盘动画已结束,下一帧量到的就是最终位置;量不到位就保持 0。
    const frame = requestAnimationFrame(() => {
      dockRef.current?.measureInWindow?.((_x, y, _width, height) => {
        setLift(computeKeyboardLift(y + height, keyboardTop))
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [keyboardTop])

  return (
    <View
      ref={dockRef}
      style={[
        styles.dock,
        { paddingBottom: keyboardVisible ? 0 : Math.max(insets.bottom, rpx(12)) },
        lift > 0 ? { transform: [{ translateY: -lift }] } : null,
      ]}
    >
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  dock: {
    position: 'relative',
    zIndex: 10,
    paddingTop: rpx(4),
    backgroundColor: tokens.surface.bg,
  },
})
