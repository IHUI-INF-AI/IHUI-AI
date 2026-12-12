// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SideMenu 通用侧边菜单组件 (mobile-rn 端)
 * 从右侧滑出的简单菜单列表,用于 NavBar 右上角 ☰ 按钮触发的分类切换。
 * 与 AI 对话社区专用的 Drawer 区分:Drawer 是完整功能抽屉(用户区+历史对话+主菜单),
 * SideMenu 是轻量级菜单列表(仅 key+label+icon)。
 * 平台特有:依赖 react-native Modal + Animated,不适合共享层。
 */
import { FONT_WEIGHTS, rnSpacing, rnType, rnCssLight } from '@ihui/design-tokens'
import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { AppModal } from './common/AppModal'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens as tk } from '../theme/active-tokens'
import type { AppIcon } from '@ihui/types'
import { Tappable } from '@ihui/ui-native'

export interface SideMenuItem {
  key: string
  label: string
  icon?: AppIcon | string
}

export interface SideMenuProps {
  visible: boolean
  onClose: () => void
  items: SideMenuItem[]
  onSelect: (key: string) => void
  activeKey?: string
  title?: string
}

export default function SideMenu({
  visible,
  onClose,
  items,
  onSelect,
  activeKey,
  title,
}: SideMenuProps) {
  const insets = useSafeAreaInsets()
  const slideAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start()
    } else {
      slideAnim.setValue(0)
    }
  }, [visible, slideAnim])

  const handleSelect = (key: string) => {
    onSelect(key)
    onClose()
  }

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [220, 0],
  })

  return (
    <AppModal visible={visible} variant="none" statusBarTranslucent={false} onRequestClose={onClose}>
      <Tappable style={styles.overlay} onPress={onClose}>
        <Animated.View
          style={[
            styles.container,
            {
              paddingTop: insets.top + 8,
              transform: [{ translateX }],
            },
          ]}
        >
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {items.map((item) => {
            const isActive = item.key === activeKey
            return (
              // 按压态不得写成「函数形态 style」挂在 Pressable 上:Pressable 注册过 cssInterop,
              // interop 对非数组声明执行「展开函数」得到空对象 ⇒ 整份内联 style 静默消失(守门 131
              // 那一型)。外框拿盒与排布声明,面层只拿 pressed;横排与 gap 逐字搬到面层。
              <Tappable
                key={item.key}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => handleSelect(item.key)}
                style={styles.item}
              >
                {({ pressed }) => (
                  <View style={[styles.itemFace, pressed ? { opacity: 0.6 } : null]}>
                    {typeof item.icon === 'string' ? (
                      <Text style={styles.icon}>{item.icon}</Text>
                    ) : item.icon ? (
                      <item.icon size={18} color={tk.text.primary} />
                    ) : null}
                    <Text
                      style={[styles.label, isActive ? styles.labelActive : styles.labelInactive]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </View>
                )}
              </Tappable>
            )
          })}
        </Animated.View>
      </Tappable>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    backgroundColor: rnCssLight.black50,
  },
  container: {
    width: 220,
    backgroundColor: tk.surface.card,
    borderLeftWidth: 0,
    paddingHorizontal: rnSpacing.md,
    paddingBottom: rnSpacing.lg,
  },
  title: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tk.text.medium,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rnSpacing.md,
    paddingHorizontal: rnSpacing.md,
    gap: rnSpacing.md,
  },
  // 面层:撑满外框内容盒,横排与间距逐字承接 item 的声明,按压态只落在这一层。
  itemFace: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.md,
  },
  icon: {
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.body.lineHeight,
  },
  label: {
    fontSize: rnType.title.size,
    flex: 1,
  },
  labelActive: {
    color: tk.brand.DEFAULT,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  labelInactive: {
    color: tk.text.primary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
