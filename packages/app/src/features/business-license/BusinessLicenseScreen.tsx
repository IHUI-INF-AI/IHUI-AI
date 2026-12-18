// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { COMPANY_LICENSE } from '@ihui/shared/constants/company-license'

import { useState, useMemo } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageLoadEventData,
  type NativeSyntheticEvent,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { BusinessLicenseScreenProps } from '../../types'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Tappable } from '@ihui/ui-native'
/** 营业执照/Props 类型 re-export(单一来源 @ihui/types) */
export type { BusinessLicenseScreenProps }

/**
 * 与小程序 pkg-about/about/business-license 同一组工商信息（标签走 i18n，值全部来自
 * @ihui/shared 的 COMPANY_LICENSE，与 Web 售卖页合规公示同源）。
 *
 * 2026-12-06：信用代码与登记机关此前是广州示例值（91440101MA9X0000X1 / 广州市市场监督管理局），
 * 与吉林主体不符，当时改回「—」占位待补录。
 * 2026-12-13：已按营业执照原件补录真实值（91220100MAE51LM0XE、长春市市场监督管理局长春新区分局），
 * 同时修正注册资本（原写 1000 万，执照为壹佰万元整）与成立日期（原写 2023-06-15，执照为 2024-12-02）。
 */
const LICENSE_VALUES = [
  COMPANY_LICENSE.creditCode,
  COMPANY_LICENSE.name,
  COMPANY_LICENSE.type,
  COMPANY_LICENSE.capital,
  COMPANY_LICENSE.established,
  COMPANY_LICENSE.businessTerm,
  COMPANY_LICENSE.authority,
]

/**
 * 营业执照共享屏 — 平台无关 UI 组件
 *
 * 平台无关:负责渲染 header(返回 + 标题) + 营业执照图片(支持 aspectRatio 自适应高度)。
 * 平台特定(导航/预览模态框)由 wrapper 通过 props 注入。
 */
export function BusinessLicenseScreen({
  t,
  title,
  onBack,
  imageSource,
  onPreviewVisibleChange,
  colorScheme = 'light',
}: BusinessLicenseScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [aspect, setAspect] = useState<number | undefined>(undefined)

  const handleImageLoad = (e: NativeSyntheticEvent<ImageLoadEventData>) => {
    const { width, height } = e.nativeEvent.source
    if (width > 0 && height > 0) {
      setAspect(width / height)
    }
  }

  return (
    <PageShell
      style={styles.container}
      title={title}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={title ?? ''}
        style={{ marginBottom: rnSpacing.sm }}
        testID="business-license-hero"
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Tappable
            onPress={() => onPreviewVisibleChange(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel={t('chat.imagePreviewA11y')}
          >
            <Image
              source={imageSource}
              style={[styles.imageBase, aspect ? { aspectRatio: aspect } : styles.imageFallback]}
              resizeMode="contain"
              onLoad={handleImageLoad}
            />
          </Tappable>
        </View>

        <View style={[styles.card, styles.tableCard]}>
          {LICENSE_VALUES.map((value, index) => (
            <View key={index} style={styles.row}>
              <Text style={styles.rowLabel}>{t(`businessLicense.label${index}`)}</Text>
              <Text style={styles.rowValue}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.scopeTitle}>{t('businessLicense.scopeTitle')}</Text>
          <Text style={styles.scopeText}>{t('businessLicense.scopeValue')}</Text>
        </View>

        <Text style={styles.footer}>{t('businessLicense.footer')}</Text>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    content: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    card: {
      ...cardSurface(tk),
      overflow: 'hidden',
      paddingVertical: rnSpacing.md,
    },
    tableCard: { paddingVertical: rnSpacing.sm },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.md,
      paddingVertical: rnSpacing.md,
    },
    rowLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
      flexShrink: 0,
    },
    rowValue: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      textAlign: 'right',
      flex: 1,
    },
    scopeTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    scopeText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.strong.lineHeight,
    },
    footer: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      lineHeight: rnType.body.lineHeight,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    imageBase: {
      width: '100%',
      borderRadius: rnRadiusFor.popover,
    },
    imageFallback: {
      height: 260,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
