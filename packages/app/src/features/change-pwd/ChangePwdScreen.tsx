// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ChangePwdScreenProps, TFunction } from '../../types'

import {
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { PasswordField } from '../../components/PasswordField'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Button, Tappable } from '@ihui/ui-native'
/** 修改密码/Props 类型 re-export(单一来源 @ihui/types) */
export type { ChangePwdScreenProps }

/**
 * 修改密码共享屏 — 平台无关 UI 组件
 *
 * 平台无关:负责渲染 header(返回 + 标题) + 3 个密码输入框(旧/新/确认) + 提交按钮。
 * 平台特定(导航/API 调用/Alert 提示)由 wrapper 通过 props 注入。
 */
export function ChangePwdScreen({
  t,
  onBack,
  oldPwd,
  newPwd,
  confirmPwd,
  showOld,
  showNew,
  showConfirm,
  submitting,
  onOldChange,
  onNewChange,
  onConfirmChange,
  onToggleOld,
  onToggleNew,
  onToggleConfirm,
  onSubmit,
  colorScheme = 'light',
  submitLabel,
  onForgotOld,
  forgotLabel,
  newPwdError,
  confirmPwdError,
  inputMaxLength,
  errorVisibility = 'on-change',
  onNavigate,
  onToast,
}: ChangePwdScreenProps) {
  assertRequiredPort('onNavigate', onNavigate)
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  // 错误显示时机:缺省 'on-change'(web/RN 与小程序原页都是这个语义);
  // 'on-submit' 只在首次点提交后放行,不靠宿主自己抹 props 猜时机。
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const showErrors = errorVisibility === 'on-change' || submitAttempted

  return (
    <PageShell
      style={styles.container}
      title={t('settings.changePassword') || '修改密码'}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('settings.changePassword') || '修改密码'}
        style={{ marginBottom: rnSpacing.sm }}
        testID="change-pwd-hero"
      />
      <View style={styles.body}>
        <PwdInput
          label={t('settings.oldPassword') || '旧密码'}
          value={oldPwd}
          onChange={onOldChange}
          show={showOld}
          onToggle={onToggleOld}
          tokens={tk}
          styles={styles}
          t={t}
          colorScheme={colorScheme}
          maxLength={inputMaxLength}
        />
        <PwdInput
          label={t('settings.newPassword') || '新密码'}
          value={newPwd}
          onChange={onNewChange}
          show={showNew}
          onToggle={onToggleNew}
          tokens={tk}
          styles={styles}
          t={t}
          colorScheme={colorScheme}
          maxLength={inputMaxLength}
          error={showErrors ? newPwdError : undefined}
        />
        <PwdInput
          label={t('settings.confirmPassword') || '确认新密码'}
          value={confirmPwd}
          onChange={onConfirmChange}
          show={showConfirm}
          onToggle={onToggleConfirm}
          tokens={tk}
          styles={styles}
          t={t}
          colorScheme={colorScheme}
          maxLength={inputMaxLength}
          error={showErrors ? confirmPwdError : undefined}
        />
        {onForgotOld ? (
          <Tappable style={styles.forgotRow} onPress={onForgotOld} accessibilityRole="button">
            <Text style={styles.forgotText}>{forgotLabel}</Text>
          </Tappable>
        ) : null}
        <Button
          variant="default"
          style={[styles.submitBtn, submitting && styles.submitDisabled]}
          disabled={submitting}
          onPress={() => {
            setSubmitAttempted(true)
            onSubmit()
          }}
        >
          <Text style={styles.submitText}>
            {submitting
              ? t('common.submitting') || '提交中...'
              : submitLabel || t('common.confirm') || '确定'}
          </Text>
        </Button>
      </View>
    </PageShell>
  )
}

interface PwdInputProps {
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  onToggle: () => void
  tokens: AppThemeTokens
  styles: ReturnType<typeof createStyles>
  t: TFunction
  colorScheme: 'light' | 'dark'
  /** 字段内联校验提示(缺省不渲染) */
  error?: string
  /** 输入框最大长度(缺省不限制,透传给原生 TextInput) */
  maxLength?: number
}

function PwdInput({
  label,
  value,
  onChange,
  show,
  onToggle,
  tokens,
  styles,
  t,
  colorScheme,
  error,
  maxLength,
}: PwdInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <PasswordField
        colorScheme={colorScheme}
        containerStyle={styles.inputBox}
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder={label}
        placeholderTextColor={tokens.text.secondary}
        showLabel={t('a11y.showPassword')}
        hideLabel={t('a11y.hidePassword')}
        visible={show}
        onVisibleChange={() => onToggle()}
        maxLength={maxLength}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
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
    field: { gap: rnSpacing['xs-loose'] },
    label: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.secondary,
    },
    inputBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tk.surface.inputBg,
      borderRadius: rnRadiusFor.panel,
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
    },
    input: {
      flex: 1,
      minHeight: rnControlHeight.touch,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    fieldError: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
    forgotRow: { alignItems: 'flex-end', paddingVertical: rnSpacing.xs },
    forgotText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brandAccent.deep,
    },
    submitBtn: {
      marginTop: rnSpacing.sm,
    },
    submitDisabled: { opacity: 0.6 },
    submitText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
