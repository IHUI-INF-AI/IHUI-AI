// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { RegisterScreenProps } from '../../types'

import {
  FONT_WEIGHTS,
  rnGeometry,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'
import { Check } from 'lucide-react-native'
import { BackChevron } from '../../components/BackChevron'
import { PasswordField } from '../../components/PasswordField'
import { TextField } from '../../components/TextField'
import { assertRequiredPort } from '../../host/ports'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** 注册共享屏 — props 注入式跨端组件(wrapper 负责 register API 调用 + 自动登录) */
export type { RegisterScreenProps }

/**
 * 注册验证码可选注入 props(接入点):
 * 共享层只负责 UI + 60s 倒计时,发送短信的真实 API 由 wrapper 通过 onSendCode 注入。
 * 建议实现:`onSendCode: () => sendSmsCode(account, 'register')`(@ihui/api-client)。
 * 未注入 onSendCode 时发送按钮禁用,避免伪造接口调用。
 * 注册提交时验证码需由 wrapper 传给 register()(api-client register 有 code 参数)。
 */
export interface RegisterCodeOptions {
  /** 验证码值(受控;未注入时组件内部维护) */
  code?: string
  /** 验证码变更回调(受控) */
  onCodeChange?: (text: string) => void
  /** 发送验证码回调(发送成功后组件启动 60s 倒计时) */
  onSendCode?: () => Promise<void>
  /** 发送倒计时秒数(受控;未注入时组件内部维护) */
  countdown?: number
  /** 发送中标志(受控) */
  sendingCode?: boolean
  /** 手机号区号文本(与 renderPhonePrefix 二选一;有则渲染在手机号输入框之前) */
  phonePrefix?: string
  /** 密码可见性(受控;未注入 onTogglePasswordVisible 时不渲染切换按钮) */
  passwordVisible?: boolean
  /** 切换密码可见性回调(受控真回路,须可来回;未注入则不渲染切换按钮) */
  onTogglePasswordVisible?: () => void
}

export function RegisterScreen({
  t,
  account,
  password,
  confirmPassword,
  loading,
  error,
  onAccountChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onRegister,
  onBack,
  colorScheme = 'light',
  enableAgreement = false,
  agreed = false,
  onAgreedChange,
  showAgreeErr = false,
  onOpenTerms,
  onOpenPrivacy,
  renderPhonePrefix,
  phonePrefix,
  passwordVisible = false,
  onTogglePasswordVisible,
  codeSendError: codeSendErrorProp,
  // ===== 注册验证码(可选注入,未注入时组件内部维护) =====
  code: codeProp,
  onCodeChange,
  onSendCode,
  countdown: countdownProp,
  sendingCode: sendingCodeProp,
  onToast,
}: RegisterScreenProps & RegisterCodeOptions) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const onBrandText = tk.text.primary

  // ===== 验证码内部兜底状态(外部注入 prop 时优先使用注入值) =====
  const [codeState, setCodeState] = useState('')
  const [countdownState, setCountdownState] = useState(0)
  const [sendingState, setSendingState] = useState(false)
  const [codeSendError, setCodeSendError] = useState('')

  const code = codeProp ?? codeState
  const handleCodeChange = onCodeChange ?? setCodeState
  const countdown = countdownProp ?? countdownState
  const sending = sendingCodeProp ?? sendingState

  // 内部 60s 倒计时(仅外部未注入 countdown 时,由发送成功后启动)
  useEffect(() => {
    if (countdownProp !== undefined || countdownState <= 0) return
    const timer = setTimeout(() => setCountdownState((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdownProp, countdownState])

  const handleSendCode = async () => {
    if (!onSendCode || countdown > 0 || sending) return
    setCodeSendError('')
    setSendingState(true)
    try {
      await onSendCode()
      if (countdownProp === undefined) setCountdownState(60)
    } catch {
      setCodeSendError(t('register.sendCodeFailed'))
    } finally {
      setSendingState(false)
    }
  }

  return (
    <GlassScreen
      header={
        <GlassHeader inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('register.title')}</Text>
        </GlassHeader>
      }
    >
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.label}>{t('register.phone')}</Text>
          {renderPhonePrefix || phonePrefix ? (
            <View style={styles.phoneRow}>
              {renderPhonePrefix ? (
                renderPhonePrefix()
              ) : (
                <Text style={styles.phonePrefixText}>{phonePrefix}</Text>
              )}
              <TextField
                colorScheme={colorScheme}
                style={[styles.input, styles.phoneInput]}
                value={account}
                onChangeText={onAccountChange}
                placeholder={t('register.phonePlaceholder')}
                placeholderTextColor={tk.text.secondary}
                autoCapitalize="none"
              />
            </View>
          ) : (
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={account}
              onChangeText={onAccountChange}
              placeholder={t('register.phonePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              autoCapitalize="none"
            />
          )}
          <Text style={styles.label}>{t('register.code')}</Text>
          <View style={styles.codeRow}>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.codeInput]}
              value={code}
              onChangeText={handleCodeChange}
              placeholder={t('register.codePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="number-pad"
              maxLength={6}
              autoCapitalize="none"
            />
            <TouchableOpacity
              accessibilityRole="button"
              style={[
                styles.codeBtn,
                (countdown > 0 || sending || !onSendCode) && styles.codeBtnDisabled,
              ]}
              onPress={() => void handleSendCode()}
              disabled={countdown > 0 || sending || !onSendCode}
            >
              <Text style={styles.codeBtnText}>
                {countdown > 0 ? t('register.resendIn', { countdown }) : t('register.sendCode')}
              </Text>
            </TouchableOpacity>
          </View>
          {codeSendErrorProp || codeSendError ? (
            <Text style={styles.error}>{codeSendErrorProp || codeSendError}</Text>
          ) : null}
          <Text style={styles.label}>{t('register.password')}</Text>
          <PasswordField
            colorScheme={colorScheme}
            style={styles.input}
            value={password}
            onChangeText={onPasswordChange}
            placeholder={t('register.passwordPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            showLabel={t('a11y.showPassword')}
            hideLabel={t('a11y.hidePassword')}
            visible={onTogglePasswordVisible ? passwordVisible : undefined}
            onVisibleChange={onTogglePasswordVisible ? () => onTogglePasswordVisible() : undefined}
            textContentType="newPassword"
          />
          <Text style={styles.label}>{t('register.confirmPassword')}</Text>
          <PasswordField
            colorScheme={colorScheme}
            style={styles.input}
            value={confirmPassword}
            onChangeText={onConfirmPasswordChange}
            placeholder={t('register.confirmPasswordPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            showLabel={t('a11y.showPassword')}
            hideLabel={t('a11y.hidePassword')}
            textContentType="newPassword"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {enableAgreement ? (
            <View style={styles.agreementRow}>
              <View style={styles.agreementRowMain}>
                <TouchableOpacity
                  hitSlop={14}
                  style={[
                    styles.checkbox,
                    agreed ? styles.checkboxChecked : styles.checkboxUnchecked,
                    showAgreeErr && !agreed ? styles.checkboxError : null,
                  ]}
                  onPress={() => onAgreedChange?.(!agreed)}
                  activeOpacity={0.7}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: agreed }}
                  accessibilityLabel={t('auth.agreePrefix')}
                >
                  {agreed ? <Check size={rnGeometry.controlGlyph} color={onBrandText} /> : null}
                </TouchableOpacity>
                <Text style={styles.agreementText}>
                  {t('auth.agreePrefix')}
                  <Text
                    style={styles.agreementLink}
                    onPress={onOpenTerms}
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.termsOfService')}
                  >
                    {t('auth.termsOfService')}
                  </Text>
                  {t('auth.and')}
                  <Text
                    style={styles.agreementLink}
                    onPress={onOpenPrivacy}
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.privacyPolicy')}
                  >
                    {t('auth.privacyPolicy')}
                  </Text>
                </Text>
              </View>
              {showAgreeErr && !agreed ? (
                <Text style={styles.agreementErrorText}>{t('auth.agreeRequired')}</Text>
              ) : null}
            </View>
          ) : null}
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.submitBtn, loading && styles.btnDisabled]}
            onPress={onRegister}
            disabled={loading}
          >
            <Text style={styles.submitText}>
              {loading ? t('register.registering') : t('register.submit')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: rnSpacing.sm,
      marginBottom: rnSpacing.md,
    },
    title: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    card: {
      padding: rnSpacing['md-loose'],
      backgroundColor: tk.surface.light,
      borderRadius: rnRadius.lg,
    },
    label: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
      marginTop: rnSpacing.md,
    },
    input: {
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.touch,
      backgroundColor: tk.surface.muted,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    phoneRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    phonePrefixText: { fontSize: rnType.title.size, color: tk.text.primary },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    passwordToggle: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      marginTop: rnSpacing.md,
    },
    phoneInput: { flex: 1 },
    codeRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    codeInput: { flex: 1 },
    codeBtn: {
      height: rnControlHeight.touch,
      paddingHorizontal: rnSpacing['md-loose'],
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.surface.light,
    },
    codeBtnDisabled: { opacity: 0.5 },
    codeBtnText: {
      color: tk.brand.DEFAULT,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    error: { fontSize: rnType.body.size, color: tk.danger.deepText, marginTop: rnSpacing.md },
    // ===== 协议同意行(对齐 LoginScreen AgreementRow 样式) =====
    agreementRow: { marginTop: rnSpacing.lg },
    agreementRowMain: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.sm },
    checkbox: {
      width: 16,
      height: 16,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      marginTop: rnSpacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxUnchecked: {
      borderColor: tk.border.light,
      backgroundColor: tk.surface.light,
    },
    checkboxChecked: {
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.brand.cta,
    },
    checkboxError: { borderColor: tk.danger.DEFAULT },
    checkmark: { fontSize: rnType.caption.size, fontWeight: FONT_WEIGHTS.bold, lineHeight: 14 },
    agreementText: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    agreementLink: { color: tk.brand.DEFAULT },
    agreementErrorText: {
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
      marginTop: rnSpacing.sm,
    },
    submitBtn: {
      marginTop: rnSpacing.lg,
      height: rnControlHeight.touch,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.brandAccent.DEFAULT,
      alignItems: 'center',
    },
    btnDisabled: { opacity: 0.6 },
    submitText: {
      color: tk.brandAccent.foreground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
