// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ChangePhoneScreenProps } from '../../types'
import { ChevronDown } from 'lucide-react-native'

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
import { InputShellProvider, TextField } from '../../components/TextField'
import { useWrapFocus } from '../../hooks/use-wrap-focus'
import { Button, Tappable } from '@ihui/ui-native'

/** 换绑手机共享屏 — props 注入式跨端组件(wrapper 负责 fetchApi + setInterval 倒计时)。
 *  用户可见文案一律走注入的 t(),键与 web 同源(门 291)。 */

export function ChangePhoneScreen({
  t,
  phoneNumber,
  codeValue,
  phoneHead,
  nationShow,
  codeMin,
  sendCodeShow,
  tip,
  submitting,
  nations,
  onPhoneChange,
  onCodeChange,
  onToggleNationShow,
  onSelectNation,
  onSendCode,
  onSubmit,
  oldPhone,
  oldCode,
  oldCodeMin,
  onOldCodeChange,
  onSendOldCode,
  colorScheme = 'light',
  codeSending = false,
  oldCodeSending = false,
}: ChangePhoneScreenProps & { codeSending?: boolean; oldCodeSending?: boolean }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const oldCodeFocus = useWrapFocus(tk)
  const phoneFocus = useWrapFocus(tk)
  const codeFocus = useWrapFocus(tk)
  const oldCodeMissing = !!oldPhone && !(oldCode ?? '').trim()

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {oldPhone ? (
        <>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('user.profile.oldPhone')}</Text>
            <View style={styles.oldPhoneBox}>
              <Text style={styles.oldPhoneText}>{oldPhone}</Text>
            </View>
          </View>
          <View style={styles.inputWbox}>
            <Text style={styles.fieldLabel}>{t('user.profile.oldCode')}</Text>
            <View style={[styles.inputBox, oldCodeFocus.focusBorder]}>
              <InputShellProvider>
                <TextField
                  {...oldCodeFocus.spread}
                  colorScheme={colorScheme}
                  style={styles.input}
                  value={oldCode ?? ''}
                  onChangeText={onOldCodeChange}
                  placeholder={t('user.profile.codePlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                  keyboardType="number-pad"
                  maxLength={6}
                />
              </InputShellProvider>
              {oldCodeMin && oldCodeMin > 0 ? (
                <Text style={styles.countdownText}>
                  {t('user.profile.resend', { seconds: oldCodeMin })}
                </Text>
              ) : (
                <Button
                  variant="ghost"
                  size="mini"
                  style={styles.sendBtn}
                  onPress={onSendOldCode}
                  // 发送中置灰:用户看到按钮变淡,知道请求已发出、不必再点
                  disabled={oldCodeSending}
                  accessibilityLabel={t('user.profile.sendOldCode')}
                >
                  <Text style={styles.sendText}>{t('user.profile.sendOldCode')}</Text>
                </Button>
              )}
            </View>
          </View>
        </>
      ) : null}

      <View style={styles.inputWbox}>
        <View style={[styles.inputBox, phoneFocus.focusBorder]}>
          <Tappable
            style={styles.areaBox}
            onPress={onToggleNationShow}
            accessibilityLabel={t('changePhone.selectNation')}
          >
            <Text style={styles.areaText}>{phoneHead}</Text>
            <ChevronDown
              size={ICON_SIZES.xs}
              color={tk.text.secondary}
              style={{ marginLeft: rnSpacing.sm }}
            />
          </Tappable>
          <InputShellProvider>
            <TextField
              {...phoneFocus.spread}
              colorScheme={colorScheme}
              style={styles.input}
              value={phoneNumber}
              onChangeText={onPhoneChange}
              placeholder={t('user.profile.newPhonePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="phone-pad"
              maxLength={11}
            />
          </InputShellProvider>
        </View>
        {nationShow ? (
          <View style={styles.nationBox}>
            {nations.map((n) => (
              <Tappable
                key={n.id}
                style={styles.nationItem}
                onPress={() => onSelectNation(n)}
                accessibilityLabel={`${n.title} ${n.content}`}
              >
                <Text style={styles.nationTitle}>{n.title}</Text>
                <Text style={styles.nationCode}>{n.content}</Text>
              </Tappable>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.inputWbox}>
        <View style={[styles.inputBox, codeFocus.focusBorder]}>
          <InputShellProvider>
            <TextField
              {...codeFocus.spread}
              colorScheme={colorScheme}
              style={styles.input}
              value={codeValue}
              onChangeText={onCodeChange}
              placeholder={t('user.profile.codePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="number-pad"
              maxLength={6}
            />
          </InputShellProvider>
          {sendCodeShow ? (
            <Button
              variant="ghost"
              size="mini"
              style={styles.sendBtn}
              onPress={onSendCode}
              // 发送中置灰(两处「发送新验证码」入口同一口径):点一次后不会连发两条短信
              disabled={codeSending}
              accessibilityLabel={t('user.profile.sendNewCode')}
            >
              <Text style={styles.sendText}>{t('user.profile.sendNewCode')}</Text>
            </Button>
          ) : codeMin > 0 ? (
            <Text style={styles.countdownText}>
              {t('user.profile.resend', { seconds: codeMin })}
            </Text>
          ) : (
            <Button
              variant="ghost"
              size="mini"
              style={styles.sendBtn}
              onPress={onSendCode}
              // 发送中置灰(两处「发送新验证码」入口同一口径):点一次后不会连发两条短信
              disabled={codeSending}
              accessibilityLabel={t('user.profile.sendNewCode')}
            >
              <Text style={styles.sendText}>{t('user.profile.sendNewCode')}</Text>
            </Button>
          )}
        </View>
      </View>

      {tip ? <Text style={styles.tipText}>{tip}</Text> : null}

      <Button
        variant="default"
        style={styles.submitBtn}
        onPress={onSubmit}
        disabled={submitting || oldCodeMissing}
        accessibilityLabel={t('user.profile.confirmChange')}
      >
        <Text style={styles.submitText}>
          {submitting ? t('changePhone.submitting') : t('user.profile.confirmChange')}
        </Text>
      </Button>
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    content: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
      marginBottom: rnSpacing['2xl'],
    },
    inputWbox: { width: '100%', marginBottom: rnSpacing.lg },
    fieldGroup: { width: '100%', marginBottom: rnSpacing.lg },
    fieldLabel: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    oldPhoneBox: {
      height: rnSpacing['2xs'] * 25,
      justifyContent: 'center',
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.panel,
      paddingHorizontal: rnSpacing.md,
      backgroundColor: tk.surface.inputBg,
    },
    oldPhoneText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.secondary,
    },
    inputBox: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.panel,
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
      backgroundColor: tk.surface.inputBg,
    },
    areaBox: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingRight: rnSpacing.md,
      marginRight: rnSpacing.md,
    },
    areaText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.medium,
    },
    input: {
      flex: 1,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    sendBtn: { paddingLeft: rnSpacing.md },
    sendText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
    countdownText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      paddingLeft: rnSpacing.md,
    },
    nationBox: {
      marginTop: rnSpacing.sm,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.card,
      overflow: 'hidden',
    },
    nationItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['sm-loose'],
      gap: rnSpacing.md,
    },
    nationTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    nationCode: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    tipText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      marginBottom: rnSpacing.md,
    },
    submitBtn: {
      marginTop: rnSpacing.sm,
    },
    submitText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
