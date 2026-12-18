// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { ErrorState } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { SlidersHorizontal } from 'lucide-react-native'

import { cardSurface, Loading, Switch } from '@ihui/ui-native'
/**
 * 通用开关偏好屏 —— 开关型设置页(developer/notifications、developer/settings、
 * settings/preferences 等)的规模化杠杆:键值开关列表驱动,薄壳只配 items 与 GET/PUT。
 * 平台侧注入:取数、onToggle 副作用(PUT);本屏纯 UI,token 档直书。
 */
export interface SwitchPrefItem {
  key: string
  label: string
  desc?: string
}

export interface SwitchPrefsScreenProps {
  t: (key: string) => string
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  title: string
  items: SwitchPrefItem[]
  values: Record<string, boolean>
  loading: boolean
  error: string | null
  pendingKey?: string | null
  onToggle: (key: string, next: boolean) => void
  onRetry: () => void
}

export function SwitchPrefsScreen({
  t,
  colorScheme = 'light',
  onBack,
  title,
  items,
  values,
  loading,
  error,
  pendingKey,
  onToggle,
  onRetry,
}: SwitchPrefsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={title}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.heroWrap}>
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI PREFERENCES"
            title={title}
            subtitle={t('switchPrefs.heroSubtitle')}
            metric={{ value: String(items.length), label: t('switchPrefs.heroCountLabel') }}
            icon={<SlidersHorizontal size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
            testID="switch-prefs-hero"
          />
        </View>
        {loading ? (
          <View style={styles.center}>
            <Loading size={ICON_SIZES.xl} color={tk.brand.cta} />
          </View>
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : (
          <View style={styles.card} testID="switch-prefs-card">
            {items.map((it) => (
              <View key={it.key} style={styles.row} testID={`switch-pref-row-${it.key}`}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>{it.label}</Text>
                  {it.desc ? <Text style={styles.rowDesc}>{it.desc}</Text> : null}
                </View>
                <Switch
                  checked={values[it.key] ?? false}
                  onCheckedChange={(v) => onToggle(it.key, v)}
                  disabled={pendingKey === it.key}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: { ...rnType.heading, color: tk.text.primary },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    heroWrap: { marginBottom: rnSpacing.sm },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: rnSpacing['3xl'] },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    rowText: { flex: 1, gap: rnSpacing.xs },
    rowLabel: { ...rnType.body, color: tk.text.primary },
    rowDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
