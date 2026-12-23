// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全站唯一分页条（RN 共享层）—— 可选首/末页 + 上一页 / 第 x / y 页 / 下一页；仅 totalPages>1 时渲染。
 * 样式统一取 getTokens(colorScheme)，不再由各屏传样式表；文案默认走 studentPage.* 五语键。
 */
import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import type { ViewStyle } from 'react-native'
import { Button } from '@ihui/ui-native'
import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens, type AppThemeMode } from '../theme/tokens'
import type { TFunction } from '../types'

export interface ListPagerProps {
  t: TFunction
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  colorScheme?: AppThemeMode
  pageInfo?: string
  /** 是否显示「首页 / 末页」两端跳转按钮（供需要四按钮分页的屏复用） */
  showBounds?: boolean
  firstLabel?: string
  lastLabel?: string
  /** 请求进行中时禁用所有翻页按钮，避免重复翻页 */
  disabled?: boolean
  style?: ViewStyle
  testID?: string
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      paddingTop: rnSpacing.xs,
    },
    btn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    btnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    btnTextDisabled: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    pageInfo: {
      flexShrink: 1,
      textAlign: 'center',
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
  })
}

export function ListPager({
  t,
  page,
  totalPages,
  onPageChange,
  colorScheme = 'light',
  pageInfo,
  showBounds = false,
  firstLabel,
  lastLabel,
  disabled = false,
  style,
  testID,
}: ListPagerProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const safeTotalPages = Math.max(1, totalPages)
  if (safeTotalPages <= 1) return null
  const prevDisabled = disabled || page <= 1
  const nextDisabled = disabled || page >= safeTotalPages
  const btnSize = showBounds ? 'mini' : 'regular'
  return (
    <View style={[styles.row, style]} testID={testID}>
      {showBounds ? (
        <Button
          variant="secondary"
          size={btnSize}
          style={styles.btn}
          disabled={prevDisabled}
          accessibilityLabel={firstLabel ?? t('studentPage.prev')}
          onPress={() => onPageChange(1)}
        >
          <Text style={prevDisabled ? styles.btnTextDisabled : styles.btnText}>
            {firstLabel ?? t('studentPage.prev')}
          </Text>
        </Button>
      ) : null}
      <Button
        variant="secondary"
        size={btnSize}
        style={styles.btn}
        disabled={prevDisabled}
        accessibilityLabel={t('studentPage.prev')}
        onPress={() => onPageChange(Math.max(1, page - 1))}
      >
        <ChevronLeft
          size={showBounds ? ICON_SIZES.sm : ICON_SIZES.md}
          color={prevDisabled ? tk.text.medium : tk.text.primary}
          strokeWidth={2}
        />
        <Text style={prevDisabled ? styles.btnTextDisabled : styles.btnText}>
          {t('studentPage.prev')}
        </Text>
      </Button>
      <Text style={styles.pageInfo}>{pageInfo ?? t('studentPage.pageInfo', { page, total: safeTotalPages })}</Text>
      <Button
        variant="secondary"
        size={btnSize}
        style={styles.btn}
        disabled={nextDisabled}
        accessibilityLabel={t('studentPage.next')}
        onPress={() => onPageChange(Math.min(safeTotalPages, page + 1))}
      >
        <Text style={nextDisabled ? styles.btnTextDisabled : styles.btnText}>
          {t('studentPage.next')}
        </Text>
        <ChevronRight
          size={showBounds ? ICON_SIZES.sm : ICON_SIZES.md}
          color={nextDisabled ? tk.text.medium : tk.text.primary}
          strokeWidth={2}
        />
      </Button>
      {showBounds ? (
        <Button
          variant="secondary"
          size={btnSize}
          style={styles.btn}
          disabled={nextDisabled}
          accessibilityLabel={lastLabel ?? t('studentPage.next')}
          onPress={() => onPageChange(safeTotalPages)}
        >
          <Text style={nextDisabled ? styles.btnTextDisabled : styles.btnText}>
            {lastLabel ?? t('studentPage.next')}
          </Text>
        </Button>
      ) : null}
    </View>
  )
}
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
