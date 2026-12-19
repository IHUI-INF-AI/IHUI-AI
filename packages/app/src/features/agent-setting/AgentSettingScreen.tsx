// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AgentSettingScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Button, buttonForeground, Switch } from '@ihui/ui-native'
/** Agent 设置共享屏 — props 注入式跨端组件(表单,状态由 wrapper 管理) */
export type { AgentSettingScreenProps }

export function AgentSettingScreen({
  t,
  setting,
  loading,
  saving,
  error,
  toast,
  onChange,
  onSave,
  onBack,
  onRetry,
  colorScheme = 'light',
}: AgentSettingScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const hero = (
    <BrandHero
      colorScheme={colorScheme}
      eyebrow="IHUI AI"
      title={t('agentSetting.title')}
      style={{ marginBottom: rnSpacing.sm }}
      testID="agent-setting-hero"
    />
  )

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (!setting) {
    return (
      <PageShell
        title={t('agentSetting.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        {hero}
        <View style={styles.body}>
          <ErrorState
            message={error || t('agentSetting.loadFailed')}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
            dense
          />
        </View>
      </PageShell>
    )
  }

  return (
    <PageShell
      title={t('agentSetting.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {hero}
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.body}>
          <Text style={styles.label}>{t('agentSetting.name')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={setting.name}
            onChangeText={(v) => onChange({ name: v })}
            placeholderTextColor={tk.text.secondary}
          />
          <Text style={styles.label}>{t('agentSetting.model')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={setting.model}
            onChangeText={(v) => onChange({ model: v })}
            placeholderTextColor={tk.text.secondary}
          />
          <Text style={styles.label}>
            {t('agentSetting.temperature')}: {setting.temperature.toFixed(2)}
          </Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            keyboardType="numeric"
            value={String(setting.temperature)}
            onChangeText={(v) => onChange({ temperature: Number(v) || 0 })}
            placeholderTextColor={tk.text.secondary}
          />
          <View style={styles.switchRow}>
            <Text style={styles.label}>{t('agentSetting.enabled')}</Text>
            <Switch checked={setting.enabled} onCheckedChange={(v) => onChange({ enabled: v })} />
          </View>
          <ErrorToast message={error} />
          {toast ? <Text style={styles.toast}>{toast}</Text> : null}
          <Button
            variant="default"
            style={[styles.saveBtn, saving ? styles.saveBtnDisabled : null]}
            onPress={onSave}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>
              {saving ? t('common.loading') : t('agentSetting.save')}
            </Text>
          </Button>
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    label: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      marginTop: rnSpacing.sm,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    switchRow: {
      marginTop: rnSpacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    toast: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.DEFAULT,
    },
    saveBtn: {
      marginTop: rnSpacing.lg,
    },
    saveBtnDisabled: { opacity: 0.5 },
    saveBtnText: {
      color: buttonForeground(tk, 'primary'),
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.lg,
      backgroundColor: tk.surface.bg,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
