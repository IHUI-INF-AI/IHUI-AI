// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AppPermissionScreenProps } from '../../types'
import { cardSurface, cardSurfaceRaised, Button, Tappable } from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

export type { AppPermissionScreenProps }

const PERMISSION_COUNT = 8
const REQUIRED_FLAGS = [true, false, true, false, false, true, false, false]

export function AppPermissionScreen({
  t,
  onBack,
  statusByIndex,
  onOpenSettings,
  colorScheme = 'light',
}: AppPermissionScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const items = Array.from({ length: PERMISSION_COUNT }, (_, index) => ({
    name: t(`appPermission.name${index}`),
    desc: t(`appPermission.desc${index}`),
    required: REQUIRED_FLAGS[index] ?? false,
    status: statusByIndex?.[index],
  }))

  const statusLabel = (status: 'granted' | 'denied' | 'unknown') =>
    status === 'granted'
      ? t('appPermission.granted')
      : status === 'denied'
        ? t('appPermission.denied')
        : t('appPermission.unknown')

  return (
    <PageShell
      style={styles.container}
      title={t('appPermission.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('appPermission.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="app-permission-hero"
      />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>{t('appPermission.intro')}</Text>
        {items.map((item, index) => (
          <View key={index} style={styles.card}>
            <View style={styles.rowTop}>
              <View style={styles.rowMain}>
                <View style={styles.nameRow}>
                  <Text style={styles.permName}>{item.name}</Text>
                  <Text style={item.required ? styles.tagRequired : styles.tagOptional}>
                    {item.required ? t('appPermission.required') : t('appPermission.optional')}
                  </Text>
                  {item.status ? (
                    <Text
                      style={[
                        styles.tagStatus,
                        item.status === 'granted'
                          ? styles.statusGranted
                          : item.status === 'denied'
                            ? styles.statusDenied
                            : styles.statusUnknown,
                      ]}
                    >
                      {statusLabel(item.status)}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.permDesc}>{item.desc}</Text>
              </View>
              {onOpenSettings ? (
                <Button onPress={onOpenSettings} style={styles.settingButton}>
                  <Text style={styles.settingText}>{t('appPermission.goSetting')}</Text>
                </Button>
              ) : null}
            </View>
          </View>
        ))}

        {onOpenSettings ? (
          <Tappable onPress={onOpenSettings} style={styles.openAll}>
            <Text style={styles.openAllText}>{t('appPermission.openAllSetting')}</Text>
          </Tappable>
        ) : null}

        <Text style={styles.footer}>{t('appPermission.footer')}</Text>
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
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    intro: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.strong.lineHeight,
      paddingVertical: rnSpacing.xs,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.md },
    rowMain: { flex: 1 },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    permName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    tagRequired: {
      fontSize: rnType.caption.size,
      color: tk.error.onBg,
      backgroundColor: tk.error.bg,
      borderRadius: rnRadiusFor.tiny,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      overflow: 'hidden',
    },
    tagOptional: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadiusFor.tiny,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      overflow: 'hidden',
    },
    tagStatus: {
      fontSize: rnType.caption.size,
      borderRadius: rnRadiusFor.tiny,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      overflow: 'hidden',
    },
    statusGranted: { color: tk.brandAccent.deep, backgroundColor: tk.surface.muted },
    statusDenied: { color: tk.error.onBg, backgroundColor: tk.error.bg },
    statusUnknown: { color: tk.text.medium, backgroundColor: tk.surface.muted },
    settingButton: { flexShrink: 0 },
    settingText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.ctaForeground,
    },
    openAll: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing['md-loose'],
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    openAllText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    footer: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      textAlign: 'center',
      paddingVertical: rnSpacing.sm,
    },
    permDesc: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.strong.lineHeight,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
