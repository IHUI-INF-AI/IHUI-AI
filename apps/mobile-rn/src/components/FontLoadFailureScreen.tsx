// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { useCallback, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  RN_FONT_FAMILIES,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnTypeFor,
} from '@ihui/design-tokens'
import { Loading } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { paletteFor } from '../theme/launch-palette'

type FontLoadFailureScreenProps = {
  /** 重试回调：重载应用重新走字体加载门，不允许带系统字体进入业务界面。 */
  onRetry: () => void
}

/**
 * 字体加载失败/超时页（2027-01-02 收紧字体门）。
 *
 * 取代原「6 秒后按系统字体继续启动」的静默降级：业务界面只在项目
 * HarmonyOS Sans SC 三档字重全部就绪后挂载；此页是唯一允许出现的
 * 显式异常态，用户可点重试重新加载，不再出现系统字体混排。
 */
export function FontLoadFailureScreen({ onRetry }: FontLoadFailureScreenProps) {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [retrying, setRetrying] = useState(false)
  const palette = paletteFor(resolvedTheme === 'dark')

  const handleRetry = useCallback(() => {
    if (retrying) return
    setRetrying(true)
    onRetry()
  }, [onRetry, retrying])

  return (
    <View
      style={[styles.root, { backgroundColor: palette.canvas }]}
      accessibilityViewIsModal
      accessibilityLabel={t('common.loadFailed')}
    >
      <Text style={[styles.title, { color: palette.wordmark }]}>{t('common.loadFailed')}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.retry')}
        disabled={retrying}
        onPress={handleRetry}
        style={({ pressed }) => [
          styles.retryButton,
          { backgroundColor: palette.wordmark, opacity: pressed || retrying ? 0.72 : 1 },
        ]}
      >
        {retrying ? (
          <Loading size={ICON_SIZES.xl} color={palette.canvas} />
        ) : (
          <Text style={[styles.retryText, { color: palette.canvas }]}>{t('common.retry')}</Text>
        )}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 40,
    elevation: 40,
    alignItems: 'center',
    justifyContent: 'center',
    padding: rnSpacing.xl,
  },
  title: {
    fontFamily: RN_FONT_FAMILIES.sans,
    ...rnTypeFor.pageTitle,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: rnSpacing.lg,
    minWidth: 120,
    minHeight: rnControlHeight.touch,
    borderRadius: rnRadiusFor.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.lg,
  },
  retryText: {
    fontFamily: RN_FONT_FAMILIES.sans,
    ...rnTypeFor.strong,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
