// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, ScrollView, Modal, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AccountCancelScreenProps } from '../../types'

import {
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnCssLight,
  rnControlHeight,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { TextField } from '../../components/TextField'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** AccountCancelScreen props re-export(单一来源 @ihui/types) */
export type { AccountCancelScreenProps }

export function AccountCancelScreen({
  t,
  phone,
  confirmText,
  smsCode,
  countdown,
  showConfirmModal,
  confirmCountdown,
  submitting,
  consequences = [],
  phoneReadOnly = false,
  onPhoneChange,
  onConfirmTextChange,
  onSmsCodeChange,
  onSendSms,
  onSubmit,
  onCloseModal,
  onBack,
  colorScheme = 'light',
}: AccountCancelScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 页级倒计时只在"端内不用弹窗"时生效(小程序);RN 走 Modal,主按钮不受此闸影响。
  // 计时器留在端内页,本屏只消费 confirmCountdown 读数。
  const pageCountdown = !showConfirmModal && confirmCountdown > 0
  const submitDisabled = submitting || pageCountdown

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('settings.accountDeletionTitle')}</Text>
        </GlassHeader>
      }
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.desc}>{t('settings.accountDeletionWarning')}</Text>

        {consequences.length > 0 && (
          <View style={styles.consequenceBox}>
            <Text style={styles.consequenceTitle}>
              {t('settings.accountDeletionConsequenceTitle')}
            </Text>
            {consequences.map((item, index) => (
              <Text key={`${index}-${item}`} style={styles.consequenceItem}>
                {`${index + 1}. ${item}`}
              </Text>
            ))}
          </View>
        )}

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('settings.accountDeletionPhoneLabel')}</Text>
          {phoneReadOnly ? (
            <View style={[styles.input, styles.readonlyBox]}>
              <Text style={styles.readonlyText}>
                {phone || t('settings.accountDeletionPhonePlaceholder')}
              </Text>
            </View>
          ) : (
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={phone}
              onChangeText={onPhoneChange}
              placeholder={t('settings.accountDeletionPhonePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="phone-pad"
              maxLength={11}
            />
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('settings.accountDeletionCodeLabel')}</Text>
          <View style={styles.smsRow}>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.smsInput]}
              value={smsCode}
              onChangeText={onSmsCodeChange}
              placeholder={t('settings.accountDeletionCodePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="number-pad"
              maxLength={6}
            />
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.smsBtn, countdown > 0 && styles.smsBtnDisabled]}
              onPress={onSendSms}
              disabled={countdown > 0}
            >
              <Text style={[styles.smsBtnText, countdown > 0 && styles.smsBtnTextDisabled]}>
                {countdown > 0 ? `${countdown}s` : t('settings.accountDeletionSendCode')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('settings.accountDeletionConfirmLabel')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={confirmText}
            onChangeText={onConfirmTextChange}
            placeholder={t('settings.accountDeletionConfirm')}
            placeholderTextColor={tk.text.secondary}
          />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.submitBtn, submitDisabled && styles.btnDisabled]}
          onPress={onSubmit}
          disabled={submitDisabled}
        >
          <Text style={styles.submitBtnText}>
            {pageCountdown
              ? `${confirmCountdown}s`
              : submitting
                ? t('settings.accountDeletionSubmitting')
                : t('settings.accountDeletionSubmit')}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 安卓返回键与"取消"按钮同语义关窗(缺 onRequestClose 时返回键会穿透弹"确认退出应用") */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={onCloseModal}
      >
        <View
          style={styles.modalOverlay}
          accessibilityViewIsModal
          onAccessibilityEscape={onCloseModal}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('settings.accountDeletionConfirmTitle')}</Text>
            <Text style={styles.modalBody}>{t('settings.accountDeletionWarning')}</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.modalCancel}
                onPress={onCloseModal}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.modalConfirm, confirmCountdown > 0 && styles.modalConfirmDisabled]}
                onPress={onSubmit}
                disabled={confirmCountdown > 0}
              >
                <Text style={styles.modalConfirmText}>
                  {confirmCountdown > 0
                    ? `${confirmCountdown}s`
                    : t('settings.accountDeletionSubmit')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.lg,
      paddingBottom: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: { ...rnType.heading, color: tk.text.primary },
    scrollContent: {
      padding: rnSpacing.lg,
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.lg,
    },
    desc: {
      ...rnType.body,
      color: tk.text.secondary,
      backgroundColor: tk.surface.light,
      padding: rnSpacing.md,
      borderRadius: rnRadius.xl,
    },
    consequenceBox: {
      gap: rnSpacing.xs,
      backgroundColor: tk.surface.light,
      padding: rnSpacing.md,
      borderRadius: rnRadius.xl,
    },
    consequenceTitle: {
      ...rnType.title,
      color: tk.text.primary,
    },
    consequenceItem: {
      ...rnType.body,
      color: tk.text.secondary,
    },
    readonlyBox: {
      justifyContent: 'center',
    },
    readonlyText: {
      fontSize: rnType.title.size,
      color: tk.text.secondary,
    },
    fieldGroup: {
      gap: rnSpacing.sm,
    },
    label: {
      ...rnType.title,
      color: tk.text.primary,
    },
    input: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.touch,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    smsRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      alignItems: 'center',
    },
    smsInput: {
      flex: 1,
    },
    smsBtn: {
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    smsBtnDisabled: {
      backgroundColor: tk.surface.muted,
    },
    smsBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    smsBtnTextDisabled: {
      color: tk.text.medium,
    },
    submitBtn: {
      height: rnControlHeight.touch,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.danger.DEFAULT,
      alignItems: 'center',
      marginTop: rnSpacing.sm,
    },
    btnDisabled: {
      opacity: 0.6,
    },
    submitBtnText: {
      ...rnType.subtitle,
      color: tk.surface.onBrand,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: rnCssLight.black50,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing['2xl'],
    },
    modalContent: {
      width: '100%',
      backgroundColor: tk.surface.light,
      borderRadius: rnRadius['2xl'],
      padding: rnSpacing['2xl'],
      gap: rnSpacing.md,
    },
    modalTitle: {
      fontSize: rnType.heading.size,
      color: tk.text.primary,
      textAlign: 'center',
    },
    modalBody: {
      fontSize: rnType.title.size,
      color: tk.text.secondary,
      textAlign: 'center',
      lineHeight: rnType.body.lineHeight,
    },
    modalActions: {
      flexDirection: 'row',
      gap: rnSpacing.md,
    },
    modalCancel: {
      flex: 1,
      height: 44,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
    },
    modalCancelText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    modalConfirm: {
      flex: 1,
      height: 44,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.danger.DEFAULT,
      alignItems: 'center',
    },
    modalConfirmDisabled: {
      backgroundColor: tk.surface.muted,
    },
    modalConfirmText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
