// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native'
import { ChevronLeft, ChevronRight, Mail, Phone, Wallet } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ELEVATION_STEPS, rnMotion, rnRadius } from '@ihui/design-tokens'
import {
  FLOAT_BOX_ACTION_ICON_SIZE_PX,
  FLOAT_BOX_BOTTOM_OFFSET_PX,
  FLOAT_BOX_COLLAPSED_TRANSLATE_X_PX,
  FLOAT_BOX_CONTENT_PADDING_Y_PX,
  FLOAT_BOX_ICON_SIZE_PX,
  FLOAT_BOX_ITEM_MARGIN_Y_PX,
  FLOAT_BOX_MIN_HEIGHT_PX,
  FLOAT_BOX_RIGHT_OFFSET_PX,
  FLOAT_BOX_WIDTH_PX,
} from '@ihui/shared/ui/float-box-spec'
import { Button } from '@ihui/ui-native'
import { tokens } from '../theme/active-tokens'
import { t as tStatic, useI18n } from '../i18n'
import { selectIsAuthenticated, useAuthStore } from '../stores/auth-store'

/**
 * GlobalFloatBox 全局浮窗(mobile-rn 端)
 *
 * 与小程序 GlobalFloatBox 共用同一视觉契约与几何唯一源 @ihui/shared/ui/float-box-spec:
 * - 靠右白色圆角容器,展开/收起通过 translateX 平移(对齐小程序 right 动画)
 * - 三枚纯图标按钮竖排:赚米 / 客服 / 反馈(无文字标签,图标 36dp)
 * - 箭头在容器左侧,展开朝左、收起朝右(与小程序同向)
 */
export interface GlobalFloatBoxProps {
  /** 首次渲染是否展开(默认 false 初始收起) */
  defaultOpen?: boolean
  /** 赚米按钮回调(分享/推广) */
  onPromote?: () => void
  /** 客服按钮回调 */
  onConsult?: () => void
  /** 反馈按钮回调 */
  onFeedback?: () => void
}

export function GlobalFloatBox({
  defaultOpen = false,
  onPromote,
  onConsult,
  onFeedback,
}: GlobalFloatBoxProps) {
  const { t } = useI18n()
  const insets = useSafeAreaInsets()
  /**
   * 登录页不挂浮窗:2× 字号下展开面板会压住「登录 / 微信登录」按钮右缘,文字竖排截断
   * (2026-12-01 真机复现)。未登录时三个入口本就只会跳登录页,隐藏后不损失任何可达路径。
   */
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const [isOpen, setIsOpen] = useState(defaultOpen)
  // 收起时面板已完全滑出屏幕右缘,初始即收起态,避免刷新瞬间闪出
  const translateX = useRef(
    new Animated.Value(defaultOpen ? 0 : FLOAT_BOX_COLLAPSED_TRANSLATE_X_PX),
  ).current

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: isOpen ? 0 : FLOAT_BOX_COLLAPSED_TRANSLATE_X_PX,
      duration: rnMotion.slow,
      useNativeDriver: true,
    }).start()
  }, [isOpen, translateX])

  const toggleBox = useCallback(() => {
    setIsOpen((prev) => !prev)
  }, [])

  const handlePromote = useCallback(() => {
    onPromote?.()
  }, [onPromote])

  const handleConsult = useCallback(() => {
    onConsult?.()
  }, [onConsult])

  const handleFeedback = useCallback(() => {
    onFeedback?.()
  }, [onFeedback])

  if (!isAuthenticated) return null

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.root,
        { bottom: FLOAT_BOX_BOTTOM_OFFSET_PX + insets.bottom, transform: [{ translateX }] },
      ]}
    >
      <Button
        variant="ghost"
        size="icon-xl"
        style={styles.arrow}
        onPress={toggleBox}
        accessibilityLabel={isOpen ? t('globalBox.collapse') : t('globalBox.expand')}
      >
        {isOpen ? (
          <ChevronLeft
            size={FLOAT_BOX_ICON_SIZE_PX}
            strokeWidth={2}
            color={tokens.text.primary}
          />
        ) : (
          <ChevronRight
            size={FLOAT_BOX_ICON_SIZE_PX}
            strokeWidth={2}
            color={tokens.text.primary}
          />
        )}
      </Button>

      <View style={styles.floatBox}>
        <Button
          variant="ghost"
          size="icon-xl"
          style={styles.item}
          onPress={handlePromote}
          accessibilityLabel={t('globalBox.earn')}
        >
          <Wallet
            size={FLOAT_BOX_ACTION_ICON_SIZE_PX}
            strokeWidth={2}
            color={tokens.danger.DEFAULT}
          />
        </Button>
        <Button
          variant="ghost"
          size="icon-xl"
          style={styles.item}
          onPress={handleConsult}
          accessibilityLabel={t('globalBox.support')}
        >
          <Phone
            size={FLOAT_BOX_ACTION_ICON_SIZE_PX}
            strokeWidth={2}
            color={tokens.text.primary}
          />
        </Button>
        <Button
          variant="ghost"
          size="icon-xl"
          style={styles.item}
          onPress={handleFeedback}
          accessibilityLabel={t('globalBox.feedback')}
        >
          <Mail
            size={FLOAT_BOX_ACTION_ICON_SIZE_PX}
            strokeWidth={2}
            color={tokens.text.tertiary}
          />
        </Button>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    right: FLOAT_BOX_RIGHT_OFFSET_PX,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1000,
  } as ViewStyle,
  // 箭头槽位紧随容器左侧;mini 用 left 偏移把箭头贴在同一个左缘
  arrow: {
    zIndex: 1,
  } as ViewStyle,
  floatBox: {
    width: FLOAT_BOX_WIDTH_PX,
    minHeight: FLOAT_BOX_MIN_HEIGHT_PX,
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius['2xl'],
    paddingVertical: FLOAT_BOX_CONTENT_PADDING_Y_PX,
    alignItems: 'center',
    justifyContent: 'center',
    ...ELEVATION_STEPS.sm,
  } as ViewStyle,
  item: {
    marginVertical: FLOAT_BOX_ITEM_MARGIN_Y_PX,
  } as ViewStyle,
})
