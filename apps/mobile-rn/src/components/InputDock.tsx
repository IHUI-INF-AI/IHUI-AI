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
import { rnSpacing } from '@ihui/design-tokens'
import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, Platform, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../theme/active-tokens'

export function InputDock({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const [keyboardVisible, setKeyboardVisible] = useState(false)

  useEffect(() => {
    // iOS 用 willShow/Hide 才能跟键盘动画同帧,用 didShow 会慢半拍(卡先被键盘顶起再跳)。
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'
    const show = Keyboard.addListener(showEvent, () => setKeyboardVisible(true))
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  return (
    <View
      style={[
        styles.dock,
        { paddingBottom: keyboardVisible ? 0 : Math.max(insets.bottom, rnSpacing['xs-loose']) },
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
    paddingTop: rnSpacing['2xs'],
    backgroundColor: tokens.surface.bg,
  },
})
