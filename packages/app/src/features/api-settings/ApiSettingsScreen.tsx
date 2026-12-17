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
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ApiSettingsConfig, ApiSettingsScreenProps, ApiSettingsTestState } from '../../types'
import { Check, Plug, X } from 'lucide-react-native'
import { PasswordField } from '../../components/PasswordField'
import { TextField } from '../../components/TextField'
import { ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button } from '@ihui/ui-native'
/** API 设置共享屏 — props 注入式跨端组件 */
export type { ApiSettingsConfig, ApiSettingsScreenProps, ApiSettingsTestState }

export function ApiSettingsScreen({
  t,
  config,
  showToken,
  saving,
  testing,
  testMsg,
  toast,
  loading,
  defaultBaseUrl,
  defaultTimeout,
  onConfigChange,
  onToggleShowToken,
  onSave,
  onReset,
  onTest,
  onBack,
  colorScheme = 'light',
}: ApiSettingsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  return (
    <PageShell
      title={t('apiSettings.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heroWrap}>
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI API"
            title={t('apiSettings.title')}
            subtitle={t('apiSettings.heroSubtitle')}
            icon={<Plug size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
            testID="api-settings-hero"
          />
        </View>
        <View style={styles.card} testID="api-settings-card">
          <Text style={styles.sectionTitle}>{t('apiSettings.capabilitiesTitle')}</Text>

          <Text style={styles.label}>{t('apiSettings.apiToken')}</Text>
          <PasswordField
            colorScheme={colorScheme}
            containerStyle={styles.inputRow}
            style={[styles.input, styles.inputFlex]}
            value={config.token}
            placeholder={t('apiSettings.tokenPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            onChangeText={(v) => onConfigChange({ token: v })}
            showLabel={t('a11y.showPassword')}
            hideLabel={t('a11y.hidePassword')}
            visible={showToken}
            onVisibleChange={() => onToggleShowToken()}
          />

          <Text style={styles.label}>{t('apiSettings.baseUrl')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={config.baseUrl}
            placeholder={defaultBaseUrl}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onChangeText={(v) => onConfigChange({ baseUrl: v })}
          />

          <Text style={styles.label}>{t('apiSettings.botId')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={config.botId}
            placeholder={t('apiSettings.botIdPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(v) => onConfigChange({ botId: v })}
          />

          <Text style={styles.label}>{t('apiSettings.timeout')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={String(config.timeout)}
            placeholder={String(defaultTimeout)}
            placeholderTextColor={tk.text.secondary}
            keyboardType="numeric"
            onChangeText={(v) => onConfigChange({ timeout: Number(v) || 0 })}
          />

          <Text style={styles.hint}>{t('apiSettings.tokenHint')}</Text>
        </View>

        <View style={styles.btnRow}>
          <Button
            style={{ flex: 1 }}
            onPress={onSave}
            disabled={saving}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            {saving ? t('common.loading') : t('apiSettings.save')}
          </Button>
          <Button
            variant="outline"
            size="lg"
            style={styles.btn}
            onPress={onReset}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <Text style={styles.btnTextGhost}>{t('apiSettings.reset')}</Text>
          </Button>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('apiSettings.diagnoseTitle')}</Text>
          <View style={styles.testRow}>
            <Text style={styles.testLabel}>{t('apiSettings.diagnose')}</Text>
            <Button
              variant="default"
              style={testing === 'testing' ? styles.testBtnRunning : undefined}
              onPress={onTest}
              disabled={testing === 'testing'}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Text style={styles.testBtnText}>
                {testing === 'testing' ? t('common.loading') : t('apiSettings.test')}
              </Text>
            </Button>
          </View>
          {testing === 'success' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Check size={ICON_SIZES.sm} color={tk.success.deepText} strokeWidth={2.5} />
              <Text style={styles.statusOk}>{testMsg || t('apiSettings.testSuccess')}</Text>
            </View>
          ) : null}
          {testing === 'failed' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <X size={ICON_SIZES.sm} color={tk.danger.deepText} strokeWidth={2.5} />
              <Text style={styles.statusErr}>{testMsg || t('apiSettings.testFailed')}</Text>
            </View>
          ) : null}
        </View>

        {toast ? <Text style={styles.toast}>{toast}</Text> : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    content: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroWrap: { marginBottom: rnSpacing.sm },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing['md-loose'],
      marginBottom: rnSpacing.md,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    input: {
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    inputRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    inputFlex: { flex: 1 },
    eyeText: { fontSize: rnType.title.size },
    hint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      marginTop: rnSpacing.md,
    },
    btnRow: { flexDirection: 'row', gap: rnSpacing.md, marginBottom: rnSpacing.md },
    btn: {
      flex: 1,
    },
    btnTextGhost: {
      color: tk.text.medium,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    testRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    testLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    testBtnRunning: { opacity: 0.6 },
    testBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    statusOk: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
      marginTop: rnSpacing.sm,
    },
    statusErr: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      marginTop: rnSpacing.sm,
    },
    toast: {
      fontSize: rnType.body.size,
      color: tk.success.deepText,
      textAlign: 'center',
      marginTop: rnSpacing.sm,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
