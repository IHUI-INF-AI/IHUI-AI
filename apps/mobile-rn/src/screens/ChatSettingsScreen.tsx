// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ChatSettingsScreen — 原生聊天参数设置。
 *
 * 与 Web `/chat/settings` 同取 GET/PUT /api/chat/settings：
 * 模型、温度、最大 token、系统提示词，保存后聊天按同一份后端配置执行。
 */

import { useCallback, useEffect, useState } from 'react'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Loading, Input } from '@ihui/ui-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface ChatSettings {
  model?: string
  temperature?: number | string
  maxTokens?: number | string
  systemPrompt?: string
}

export function ChatSettingsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [form, setForm] = useState({
    model: '',
    temperature: '0.7',
    maxTokens: '2048',
    systemPrompt: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<ChatSettings>('/api/chat/settings')
      if (!res.success) throw new Error(res.error || '聊天设置加载失败')
      const data = res.data ?? {}
      setForm({
        model: data.model ?? '',
        temperature: String(data.temperature ?? '0.7'),
        maxTokens: String(data.maxTokens ?? '2048'),
        systemPrompt: data.systemPrompt ?? '',
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : '聊天设置加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const save = async () => {
    setError('')
    setSaved(false)
    const temp = Number(form.temperature)
    const maxTokens = Number(form.maxTokens)
    if (Number.isNaN(temp) || temp < 0 || temp > 2) {
      setError('温度必须在 0 到 2 之间')
      return
    }
    if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 32768) {
      setError('最大 token 必须是 1 到 32768 的整数')
      return
    }
    setSaving(true)
    try {
      const res = await fetchApi<unknown>('/api/chat/settings', {
        method: 'PUT',
        body: JSON.stringify({
          model: form.model,
          temperature: temp,
          maxTokens,
          systemPrompt: form.systemPrompt.trim() || undefined,
        }),
      })
      if (!res.success) throw new Error(res.error || '保存失败')
      setSaved(true)
      navigation.goBack()
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const tk = tokens
  const fieldStyle = [
    styles.input,
    {
      borderWidth: STROKE_WIDTH.base,
      color: tk.text.primary,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.inputBg,
    },
  ]

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="聊天参数"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>聊天参数</Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载聊天设置…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={'聊天参数'}
            style={{ marginBottom: rnSpacing.sm }}
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>默认模型 ID</Text>
          <Input
            plain
            value={form.model}
            onChangeText={(text) => setForm((prev) => ({ ...prev, model: text }))}
            placeholder="例如 gpt-4o-mini"
            placeholderTextColor={tk.text.medium}
            autoCapitalize="none"
            style={fieldStyle}
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>温度（0–2）</Text>
          <Input
            plain
            value={form.temperature}
            onChangeText={(text) => setForm((prev) => ({ ...prev, temperature: text }))}
            keyboardType="decimal-pad"
            style={fieldStyle}
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>最大 token（1–32768）</Text>
          <Input
            plain
            value={form.maxTokens}
            onChangeText={(text) => setForm((prev) => ({ ...prev, maxTokens: text }))}
            keyboardType="number-pad"
            style={fieldStyle}
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>
            {t('chatSettingsPage.systemPrompt')}
          </Text>
          <Input
            plain
            value={form.systemPrompt}
            onChangeText={(text) => setForm((prev) => ({ ...prev, systemPrompt: text }))}
            multiline
            placeholder="留空则不追加系统提示"
            placeholderTextColor={tk.text.medium}
            style={[fieldStyle, styles.textarea]}
          />
          {error ? (
            <Text style={[styles.error, { color: tk.danger.deepText }]}>{error}</Text>
          ) : null}
          {saved ? <Text style={[styles.hint, { color: tk.text.secondary }]}>已保存</Text> : null}
          <Button onPress={() => void save()} disabled={saving} style={{ marginTop: rnSpacing.sm }}>
            {saving ? '保存中…' : '保存设置'}
          </Button>
        </ScrollView>
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  label: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    marginTop: rnSpacing.xs,
  },
  input: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing['sm-loose'],
    fontSize: rnType.body.size,
  },
  textarea: { minHeight: 110, textAlignVertical: 'top' },
  error: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  hint: { fontSize: rnType.body.size, textAlign: 'center', lineHeight: rnType.body.lineHeight },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
