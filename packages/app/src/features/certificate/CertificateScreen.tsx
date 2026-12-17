// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { Award } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CertificateItem, CertificateScreenProps, CertificateStatus } from '../../types'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, Refreshable } from '@ihui/ui-native'
/** 证书状态/列表项/Props 类型 re-export(单一来源 @ihui/types) */
export type { CertificateItem, CertificateScreenProps, CertificateStatus }

/**
 * 证书列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:只负责渲染列表 UI + 下拉刷新 + 状态徽章。
 * 平台特定(导航/API 调用)由 wrapper 通过 props 注入。
 */
export function CertificateScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  colorScheme = 'light',
}: CertificateScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const statusColor = (status: CertificateStatus): string => {
    switch (status) {
      case 'issued':
        return tk.success.deepText
      case 'expired':
        return tk.warning.amberText
      case 'revoked':
        return tk.danger.DEFAULT
      default:
        return tk.gray[400]
    }
  }

  const statusLabel = (status: CertificateStatus): string => {
    switch (status) {
      case 'issued':
        return t('certificate.detail.statusValid')
      case 'expired':
        return t('certificate.status.expired')
      case 'revoked':
        return t('certificate.detail.statusRevoked')
      default:
        return status
    }
  }

  return (
    <PageShell
      style={styles.container}
      title={t('certificate.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('certificate.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="certificate-hero"
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {items.length === 0 ? (
            <EmptyState
              icon={<Award size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
              title={t('certificate.download.noCertificates')}
              colorScheme={colorScheme}
            />
          ) : (
            items.map((item: CertificateItem) => (
              <PressableCard
                key={item.id}
                style={styles.card}
                onPress={() => onPressItem(item)}
                colorScheme={colorScheme}
              >
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor(item.status) }]}>
                    <Text style={styles.statusText}>{statusLabel(item.status)}</Text>
                  </View>
                </View>
                <Text style={styles.cardCourse} numberOfLines={1}>
                  {item.courseName}
                </Text>
                <Text style={styles.cardDate}>
                  {t('certificate.detail.issueDate')}: {item.issueDate}
                </Text>
                {item.expiryDate ? (
                  <Text style={styles.cardDate}>
                    {t('certificate.expiryDate')}: {item.expiryDate}
                  </Text>
                ) : null}
              </PressableCard>
            ))
          )}
        </ScrollView>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    card: {
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.subtle,
      marginBottom: rnSpacing.sm,
    },
    titleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardCourse: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
    },
    cardDate: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      marginTop: rnSpacing.sm,
    },
    statusBadge: {
      ...badgeBox,
      marginLeft: rnSpacing.sm,
      overflow: 'hidden',
    },
    statusText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.surface.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
