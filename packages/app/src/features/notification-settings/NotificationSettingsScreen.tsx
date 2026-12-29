// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Play, ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { NotificationSettingsScreenProps } from '../../types'

import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { PageShell } from '../../components/PageShell'

import {
  Input,
  OptionChip,
  cardSurface,
  Button,
  buttonForeground,
  Radio,
  Switch,
  Tappable,
} from '@ihui/ui-native'
/** 通知设置共享屏 — props 注入式跨端组件 */

export function NotificationSettingsScreen({
  t,
  items,
  loading,
  saving,
  error,
  success,
  onToggle,
  onSave,
  onBack,
  onRetry,
  showHeader = true,
  extraLinks,
  extraLinksTitle,
  colorScheme = 'light',
  ringtone,
  delivery,
}: NotificationSettingsScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  if (loading) {
    return (
      <PageShell
        style={styles.container}
        title={t('settings.notificationsTitle')}
        hideHeader={!showHeader}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <ScreenSkeleton variant="list" count={5} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error || items.length === 0) {
    return (
      <PageShell
        style={styles.container}
        title={t('settings.notificationsTitle')}
        hideHeader={!showHeader}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <ErrorState
          message={error || t('common.empty')}
          onRetry={onRetry}
          retryLabel={t('common.back')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('settings.notificationsTitle')}
      hideHeader={!showHeader}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={styles.desc}>{t('notificationSettings.desc')}</Text>
        </View>
        <View style={styles.card}>
          {items.map((row) => (
            <View key={row.key} style={styles.row}>
              <Text style={styles.label}>{row.label}</Text>
              <Switch checked={row.enabled} onCheckedChange={(v) => onToggle(row.key, v)} />
            </View>
          ))}
        </View>
        {delivery ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{delivery.labels.deliveryTitle}</Text>
            <View style={styles.row}>
              <View style={styles.deliveryText}>
                <Text style={styles.label}>{delivery.labels.quietHours}</Text>
                <Text style={styles.sectionDesc}>{delivery.labels.quietHoursDesc}</Text>
              </View>
              <Switch
                checked={delivery.quietHoursEnabled}
                onCheckedChange={delivery.onToggleQuietHours}
              />
            </View>
            {delivery.quietHoursEnabled ? (
              <View style={styles.deliveryGrid}>
                <View style={styles.deliveryField}>
                  <Text style={styles.fieldLabel}>{delivery.labels.quietHoursStart}</Text>
                  <Input
                    value={delivery.quietHoursStart}
                    onChangeText={delivery.onChangeQuietHoursStart}
                    placeholder="22:00"
                  />
                </View>
                <View style={styles.deliveryField}>
                  <Text style={styles.fieldLabel}>{delivery.labels.quietHoursEnd}</Text>
                  <Input
                    value={delivery.quietHoursEnd}
                    onChangeText={delivery.onChangeQuietHoursEnd}
                    placeholder="07:00"
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.deliverySection}>
              <Text style={styles.label}>{delivery.labels.rateLimit}</Text>
              <Text style={styles.sectionDesc}>{delivery.labels.rateLimitDesc}</Text>
              <View style={styles.deliveryGrid}>
                <View style={styles.deliveryField}>
                  <Text style={styles.fieldLabel}>{delivery.labels.maxPerHour}</Text>
                  <Input
                    value={delivery.maxPerHour}
                    onChangeText={delivery.onChangeMaxPerHour}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.deliveryField}>
                  <Text style={styles.fieldLabel}>{delivery.labels.maxPerDay}</Text>
                  <Input
                    value={delivery.maxPerDay}
                    onChangeText={delivery.onChangeMaxPerDay}
                    keyboardType="number-pad"
                  />
                </View>
              </View>
            </View>

            <View style={styles.deliverySection}>
              <Text style={styles.label}>{delivery.labels.typesTitle}</Text>
              <Text style={styles.sectionDesc}>{delivery.labels.typesDesc}</Text>
              <View style={styles.typeChips}>
                {delivery.typeKeys.map((key) => {
                  const active = delivery.types.includes(key)
                  return (
                    <OptionChip
                      key={key}
                      role="checkbox"
                      selected={active}
                      inactiveSurface="muted"
                      label={delivery.typeLabels[key] ?? key}
                      onPress={() => delivery.onToggleType(key)}
                    />
                  )
                })}
              </View>
            </View>
          </View>
        ) : null}
        {ringtone ? (
          <>
            <View style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.label}>{ringtone.soundToggleLabel}</Text>
                <Switch checked={ringtone.soundEnabled} onCheckedChange={ringtone.onToggleSound} />
              </View>
            </View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{ringtone.title}</Text>
              <Text style={styles.sectionDesc}>{ringtone.desc}</Text>
              {ringtone.ringtoneIds.map((id) => (
                <RingtoneRow
                  key={id}
                  name={ringtone.ringtoneNames[id] || id}
                  selected={ringtone.ringtoneId === id}
                  onSelect={() => ringtone.onSelectRingtone(id)}
                  onPreview={() => ringtone.onPreviewRingtone(id)}
                  previewLabel={ringtone.previewLabel}
                  colorScheme={colorScheme}
                />
              ))}
            </View>
          </>
        ) : null}
        <ErrorToast message={error} />
        {success ? <Text style={styles.successText}>{success}</Text> : null}
        {extraLinks && extraLinks.length > 0 ? (
          <View>
            {extraLinksTitle ? <Text style={styles.sectionTitle}>{extraLinksTitle}</Text> : null}
            <View style={styles.card}>
              {extraLinks.map((link) => (
                <Tappable
                  key={link.key}
                  style={styles.linkRow}
                  onPress={link.onPress}
                  accessibilityRole="button"
                >
                  <View style={styles.linkText}>
                    <Text style={styles.label}>{link.label}</Text>
                    {link.desc ? <Text style={styles.linkDesc}>{link.desc}</Text> : null}
                  </View>
                  <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
                </Tappable>
              ))}
            </View>
          </View>
        ) : null}
        <Button variant="default" style={styles.saveBtn} onPress={onSave} disabled={saving}>
          <Text style={styles.saveBtnText}>
            {saving ? t('notificationSettings.saving') : t('notificationSettings.save')}
          </Text>
        </Button>
      </View>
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
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacingFor.cardGap,
    },
    desc: { ...rnType.body, color: tk.text.secondary },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.md,
    },
    label: { ...rnType.body, color: tk.text.medium },
    sectionTitle: {
      ...rnType.label,
      color: tk.text.secondary,
      marginBottom: rnSpacing.xs,
    },
    sectionDesc: { ...rnType.caption, color: tk.text.medium, marginBottom: rnSpacing.sm },
    ringtoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    ringtoneName: { flex: 1 },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.md,
    },
    linkText: { flex: 1, marginRight: rnSpacing.md },
    linkDesc: { ...rnType.caption, color: tk.text.secondary, marginTop: rnSpacing.xs },
    deliveryText: { flex: 1, marginRight: rnSpacing.md },
    deliverySection: { marginTop: rnSpacing.md },
    deliveryGrid: { flexDirection: 'row', gap: rnSpacing.md, marginTop: rnSpacing.sm },
    deliveryField: { flex: 1 },
    fieldLabel: { ...rnType.caption, color: tk.text.secondary, marginBottom: rnSpacing.xs },
    typeChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    successText: { ...rnType.body, color: tk.success.deepText, marginBottom: rnSpacing.sm },
    saveBtn: {
      marginTop: rnSpacing.sm,
    },
    saveBtnText: { color: buttonForeground(tk, 'primary'), ...rnType.title },
  })
}

interface RingtoneRowProps {
  name: string
  selected: boolean
  previewLabel: string
  colorScheme: 'light' | 'dark'
  onSelect: () => void
  onPreview: () => void
}

/** 单个铃声选项:整行可选中(radio 语义),右侧独立试听按钮,选中态有读屏等价标签。 */
function RingtoneRow({
  name,
  selected,
  previewLabel,
  colorScheme,
  onSelect,
  onPreview,
}: RingtoneRowProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  return (
    <Tappable
      style={styles.ringtoneRow}
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={name}
    >
      <Text style={[styles.label, styles.ringtoneName]}>{name}</Text>
      <Button
        variant="icon-muted"
        size="icon-sm"
        onPress={onPreview}

        accessibilityLabel={previewLabel}
        hitSlop={{
          top: rnSpacing.sm,
          bottom: rnSpacing.sm,
          left: rnSpacing.sm,
          right: rnSpacing.sm,
        }}
      >
        <Play size={ICON_SIZES.md} color={tk.text.medium} />
      </Button>
      <Radio checked={selected} />
    </Tappable>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
