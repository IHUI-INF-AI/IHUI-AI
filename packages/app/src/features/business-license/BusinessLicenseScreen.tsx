// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'

import { useState, useMemo } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ImageLoadEventData,
  type NativeSyntheticEvent,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { BusinessLicenseScreenProps } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** 营业执照/Props 类型 re-export(单一来源 @ihui/types) */
export type { BusinessLicenseScreenProps }

/** 与小程序 pkg-about/about/business-license 同一组工商信息(值按可核事实对齐,标签走 i18n) */
const LICENSE_VALUES = [
  '91440101MA9X0000X1',
  '吉林省爱智汇人工智能科技有限公司',
  '有限责任公司',
  '1000万元人民币',
  '2023-06-15',
  '2023-06-15 至 长期',
  '广州市市场监督管理局',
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
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{title}</Text>
        </GlassHeader>
      }
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <TouchableOpacity
            activeOpacity={0.9}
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
          </TouchableOpacity>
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
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.muted },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    content: { padding: rnSpacing.md, paddingBottom: rnSpacing['2xl'], gap: rnSpacing.md },
    card: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.lg,
      overflow: 'hidden',
      padding: rnSpacing.md,
    },
    tableCard: { paddingVertical: rnSpacing.sm },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.md,
      paddingVertical: rnSpacing.md,
    },
    rowLabel: { fontSize: rnType.body.size, color: tk.text.medium, flexShrink: 0 },
    rowValue: { fontSize: rnType.body.size, color: tk.text.primary, textAlign: 'right', flex: 1 },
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
      borderRadius: rnRadius.md,
    },
    imageFallback: {
      height: 260,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
