// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ChatSettingsScreen — 原生聊天参数设置。
 *
 * 与 Web `/chat/settings` 同取 GET/PUT /api/chat/settings：
 * 模型、温度、最大 token、系统提示词，保存后聊天按同一份后端配置执行。
 */

import AsyncStorage from '@react-native-async-storage/async-storage'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import {
  FOLLOW_UP_MODE_STORAGE_KEY,
  FOLLOW_UP_MODE_UI_ORDER,
  parseFollowUpMode,
  type FollowUpMode,
} from '@ihui/shared/chat/queue-interactions'
import { useCallback, useEffect, useState } from 'react'
import { FONT_WEIGHTS, rnType, rnRadiusFor, rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { Button, Input, OptionChip, cardSurface } from '@ihui/ui-native'
import BlockLoading from '../components/common/Loading'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { ErrorToast, FieldError, PageShell } from '@ihui/rn-app'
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
  const [followUpMode, setFollowUpMode] = useState<FollowUpMode>('queue')
  const [form, setForm] = useState({
    model: '',
    temperature: '0.7',
    maxTokens: '2048',
    systemPrompt: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toastError, setToastError] = useState('')
  const [saved, setSaved] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setToastError('')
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
      setToastError(toFriendlyOr(e, '聊天设置加载失败'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // 跟进方式是本地偏好(2026-12-25):与聊天页共用 FOLLOW_UP_MODE_STORAGE_KEY,
  // 修改即时落盘并回到聊天页生效;不随下面的服务端参数保存,也不依赖登录态。
  useEffect(() => {
    let cancelled = false
    AsyncStorage.getItem(FOLLOW_UP_MODE_STORAGE_KEY)
      .then((raw) => {
        if (cancelled || raw === null) return
        setFollowUpMode(parseFollowUpMode(raw))
      })
      .catch(() => {
        // 存储层故障不阻塞设置页,沿用默认排队
      })
    return () => {
      cancelled = true
    }
  }, [])

  const selectFollowUpMode = (mode: FollowUpMode): void => {
    setFollowUpMode(mode)
    void AsyncStorage.setItem(FOLLOW_UP_MODE_STORAGE_KEY, mode).catch(() => {
      // 写盘失败:本次会话内仍按新偏好执行,下次打开回落到上次成功保存的值
    })
  }

  const followUpModeCopy: Record<FollowUpMode, { label: string; desc: string }> = {
    queue: {
      label: t('chatSettingsPage.followUpMode.queue'),
      desc: t('chatSettingsPage.followUpMode.queueDesc'),
    },
    steer: {
      label: t('chatSettingsPage.followUpMode.steer'),
      desc: t('chatSettingsPage.followUpMode.steerDesc'),
    },
  }

  const save = async () => {
    setError('')
    setToastError('')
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
      setToastError(toFriendlyOr(e, '保存失败'))
    } finally {
      setSaving(false)
    }
  }

  const tk = tokens

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      backLabel="聊天参数"
      title={'聊天参数'}
    >
      {loading ? (
        <BlockLoading fill text="正在加载聊天设置…" />
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <ErrorToast message={toastError} />
          <View style={[styles.localCard, cardSurface(tk)]}>
            <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
              {t('chatSettingsPage.followUpMode.title')}
            </Text>
            <Text style={[styles.sectionHint, { color: tk.text.secondary }]}>
              {t('chatSettingsPage.followUpMode.subtitle')}
            </Text>
            <View style={styles.modeRow}>
              {FOLLOW_UP_MODE_UI_ORDER.map((mode) => {
                const copy = followUpModeCopy[mode]
                return (
                  <OptionChip
                    key={mode}
                    selected={followUpMode === mode}
                    role="radio"
                    onPress={() => selectFollowUpMode(mode)}
                    label={copy.label}
                    variant="outline"
                    accessibilityLabel={copy.label}
                    testID={`chat-settings-follow-up-${mode}`}
                    style={styles.modeChip}
                  />
                )
              })}
            </View>
            <Text style={[styles.sectionHint, { color: tk.text.secondary }]}>
              {followUpModeCopy[followUpMode].desc}
            </Text>
            <Text style={[styles.sectionFootnote, { color: tk.text.tertiary }]}>
              {t('chatSettingsPage.followUpMode.localHint')}
            </Text>
          </View>
          <Text style={[styles.label, { color: tk.text.secondary }]}>默认模型 ID</Text>
          <Input
            value={form.model}
            onChangeText={(text) => setForm((prev) => ({ ...prev, model: text }))}
            placeholder="例如 gpt-4o-mini"
            autoCapitalize="none"
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>温度（0–2）</Text>
          <Input
            value={form.temperature}
            onChangeText={(text) => setForm((prev) => ({ ...prev, temperature: text }))}
            keyboardType="decimal-pad"
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>最大 token（1–32768）</Text>
          <Input
            value={form.maxTokens}
            onChangeText={(text) => setForm((prev) => ({ ...prev, maxTokens: text }))}
            keyboardType="number-pad"
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>
            {t('chatSettingsPage.systemPrompt')}
          </Text>
          <Input
            value={form.systemPrompt}
            onChangeText={(text) => setForm((prev) => ({ ...prev, systemPrompt: text }))}
            multiline
            placeholder="留空则不追加系统提示"
            style={styles.textarea}
          />
          {error ? <FieldError message={error} colorScheme={resolvedTheme} /> : null}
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
  localCard: {
    gap: rnSpacing.xs,
  },
  sectionTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  sectionHint: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  sectionFootnote: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  modeRow: {
    flexDirection: 'row',
    gap: rnSpacing.sm,
    marginTop: rnSpacing.xs,
  },
  modeChip: {
    flex: 1,
    justifyContent: 'center',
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
  hint: { fontSize: rnType.body.size, textAlign: 'center', lineHeight: rnType.body.lineHeight },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
