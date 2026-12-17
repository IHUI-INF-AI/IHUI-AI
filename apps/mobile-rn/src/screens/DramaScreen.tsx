// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-14 李总：所有 Web 页面必须同批有 RN 原生屏——本屏承接 Web /drama（AI 剧本增强工作台）
import { useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell, TextField } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'

interface DramaResult {
  consistency?: unknown
  pacing?: unknown
  outline?: unknown
  original?: string
  rewritten?: string
}

function Field({
  label,
  value,
  onChange,
  multiline,
  tk,
  mode,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  multiline?: boolean
  tk: ReturnType<typeof getTokens>
  mode: 'light' | 'dark'
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: tk.text.secondary }]}>{label}</Text>
      <TextField
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        colorScheme={mode}
        placeholderTextColor={tk.text.secondary}
        style={[
          styles.input,
          multiline && styles.textarea,
          {
            borderWidth: STROKE_WIDTH.base,
            borderColor: tk.stroke.field,
            color: tk.text.primary,
            backgroundColor: tk.surface.inputBg,
          },
        ]}
      />
    </View>
  )
}

export function DramaScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [scriptId, setScriptId] = useState('')
  const [scriptTitle, setScriptTitle] = useState('')
  const [sceneIndex, setSceneIndex] = useState('0')
  const [lineIndex, setLineIndex] = useState('0')
  const [content, setContent] = useState('')
  const [instruction, setInstruction] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (path: string, body: Record<string, unknown>) => {
    if (!scriptId.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await fetchApi<DramaResult>(path, { method: 'POST', body: JSON.stringify(body) })
      if (!res.success) throw new Error(res.error || 'request failed')
      setResult(JSON.stringify(res.data ?? {}, null, 2))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('webViewPortal.dramaStudio')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('webViewPortal.dramaStudio')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Field
          label={t('dramaScreen.scriptId')}
          value={scriptId}
          onChange={setScriptId}
          tk={tk}
          mode={resolvedTheme}
        />
        <Field
          label={t('dramaScreen.scriptTitle')}
          value={scriptTitle}
          onChange={setScriptTitle}
          tk={tk}
          mode={resolvedTheme}
        />
        <Tappable
          accessibilityRole="button"
          disabled={busy}
          onPress={() =>
            void run(
              `/api/drama/scripts/${scriptId.trim()}/enhance`,
              scriptTitle.trim() ? { title: scriptTitle.trim() } : {},
            )
          }
          style={[styles.action, { backgroundColor: tk.brand.cta }]}
        >
          <Text style={[styles.actionText, { color: tk.brand.ctaForeground }]}>
            {t('dramaScreen.enhanceScript')}
          </Text>
        </Tappable>
        {/* 项目禁分割线(2026-12-14):原来这里是 1px 横线,改成留白分组 */}
        <View style={styles.hr} />
        <View style={styles.row}>
          <View style={styles.half}>
            <Field
              label={t('dramaScreen.sceneIndex')}
              value={sceneIndex}
              onChange={setSceneIndex}
              tk={tk}
              mode={resolvedTheme}
            />
          </View>
          <View style={styles.half}>
            <Field
              label={t('dramaScreen.lineIndex')}
              value={lineIndex}
              onChange={setLineIndex}
              tk={tk}
              mode={resolvedTheme}
            />
          </View>
        </View>
        <Field
          label={t('dramaScreen.lineContent')}
          value={content}
          onChange={setContent}
          multiline
          tk={tk}
          mode={resolvedTheme}
        />
        <Field
          label={t('dramaScreen.instruction')}
          value={instruction}
          onChange={setInstruction}
          multiline
          tk={tk}
          mode={resolvedTheme}
        />
        <Tappable
          accessibilityRole="button"
          disabled={busy}
          onPress={() =>
            void run(
              `/api/drama/scripts/${scriptId.trim()}/scenes/${sceneIndex}/lines/${lineIndex}/enhance`,
              { content, instruction: instruction || undefined },
            )
          }
          style={[styles.action, { backgroundColor: tk.brand.cta }]}
        >
          <Text style={[styles.actionText, { color: tk.brand.ctaForeground }]}>
            {t('dramaScreen.enhanceLine')}
          </Text>
        </Tappable>
        {error ? <Text style={[styles.error, { color: tk.danger.deepText }]}>{error}</Text> : null}
        {result ? (
          <View style={styles.result}>
            <Text style={[styles.label, { color: tk.text.secondary }]}>
              {t('dramaScreen.result')}
            </Text>
            <Text selectable style={[styles.resultText, { color: tk.text.primary }]}>
              {result}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
  bodyContent: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  field: { gap: rnSpacing.xs },
  label: { fontSize: rnType.caption.size },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.xs,
  },
  textarea: { minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: rnSpacing.md },
  half: { flex: 1 },
  hr: { height: rnSpacing.md },
  action: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    paddingVertical: rnSpacing.md,
  },
  actionText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  error: { fontSize: rnType.caption.size },
  result: { gap: rnSpacing.xs },
  resultText: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
