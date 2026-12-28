// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CourseQAAskScreenProps } from '../../types'

import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { ChevronLeft } from 'lucide-react-native'
import { TextField } from '../../components/TextField'
import { FieldError } from '../../components/FieldError'
import { PageShell } from '../../components/PageShell'

import { Button } from '@ihui/ui-native'
/** 课程问答提问共享屏 — props 注入式跨端组件 */

export function CourseQAAskScreen({
  t,
  question,
  submitting,
  error,
  success,
  onQuestionChange,
  onSubmit,
  onBack,
  colorScheme = 'light',
}: CourseQAAskScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('courseQAAsk.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <View style={styles.body}>
        <Text style={styles.label}>{t('courseQAAsk.question')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.textarea}
          value={question}
          onChangeText={onQuestionChange}
          placeholder={t('courseQAAsk.placeholder')}
          placeholderTextColor={tk.text.secondary}
          multiline
          textAlignVertical="top"
        />
        <View style={styles.fieldGap}>
          <FieldError message={error} colorScheme={colorScheme} />
        </View>
        {success ? <Text style={styles.toast}>{t('courseQAAsk.success')}</Text> : null}
        <Button
          style={styles.btn}
          onPress={onSubmit}
          disabled={submitting}
          loading={submitting}
          hitSlop={{ top: rnSpacing.xs, bottom: rnSpacing.xs, left: rnSpacing.xs, right: rnSpacing.xs}}
        >
          <Text style={styles.btnText}>{t('courseQAAsk.submit')}</Text>
        </Button>
        {success ? (
          /* back-label-exempt: 提交成功后的返回按钮，不是页头返回导航 */
          <Button style={styles.backBtn} variant="secondary" onPress={onBack}>
            <ChevronLeft size={ICON_SIZES.md} color={tk.text.primary} />
            <Text style={styles.backBtnText}>{t('common.back')}</Text>
          </Button>
        ) : null}
      </View>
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
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    textarea: {
      marginTop: rnSpacing['xs-loose'],
      minHeight: rnSpacing['2xs'] * 60,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    fieldGap: {
      marginTop: rnSpacing.sm,
    },
    toast: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
      marginTop: rnSpacing.sm,
    },
    btn: { marginTop: rnSpacing.lg },
    btnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    backBtn: { marginTop: rnSpacing.sm, gap: rnSpacing.xs },
    backBtnText: {
      color: tk.text.primary,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
