// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康 · 健康问答面板：结合当前点选结构、健康档案与最近记录，与健康智能体对话。

import { Text, View } from 'react-native'
import { Input, OptionChip } from '@ihui/ui-native'
import type { StructureBrief } from '@ihui/shared/health'
import { EmptyState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { useAppColorScheme } from '../../theme/color-scheme'
import type { HealthStyles } from './health-styles'

export interface HealthChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface HealthChatPanelProps {
  t: (key: string, values?: Record<string, string | number>) => string
  styles: HealthStyles
  messages: HealthChatMessage[]
  input: string
  sending: boolean
  error: string | null
  brief: StructureBrief | null
  onInputChange: (value: string) => void
  onSend: (overrideText?: string) => void
  onClearSelection: () => void
}

export function HealthChatPanel({
  t,
  styles,
  messages,
  input,
  sending,
  error,
  brief,
  onInputChange,
  onSend,
  onClearSelection,
}: HealthChatPanelProps) {
  const colorScheme = useAppColorScheme()
  const suggestions = brief?.questions?.slice(0, 3) ?? []

  return (
    <View style={styles.card}>
      <Text style={styles.subtitle}>{t('health.chatTitle')}</Text>
      {brief ? (
        <View style={styles.rowBetween}>
          <Text style={styles.muted}>{`${t('health.selectionLabel')} · ${brief.zhName}`}</Text>
          <OptionChip
            label={t('health.clearSelection')}
            onPress={onClearSelection}
            variant="outline"
          />
        </View>
      ) : (
        <Text style={styles.muted}>{t('health.chatNoSelection')}</Text>
      )}

      {messages.length === 0 ? (
        <EmptyState bare title={t('health.emptyChat')} colorScheme={colorScheme} barePadding="sm" />
      ) : (
        messages.map((msg, index) => (
          <View
            key={`${msg.role}-${index}`}
            style={[styles.bubble, msg.role === 'user' ? styles.bubbleUser : null]}
          >
            <Text style={[styles.bubbleText, msg.role === 'user' ? styles.bubbleUserText : null]}>
              {msg.content}
            </Text>
          </View>
        ))
      )}

      {suggestions.length > 0 ? (
        <View>
          <Text style={styles.muted}>{t('health.quickQuestions')}</Text>
          <View style={styles.wrap}>
            {suggestions.map((question) => (
              <OptionChip
                key={question}
                label={question}
                onPress={() => {
                  if (!sending) onSend(question)
                }}
                variant="outline"
              />
            ))}
          </View>
        </View>
      ) : null}

      {error ? <ErrorToast message={error} /> : null}
      <Input
        style={styles.input}
        value={input}
        onChangeText={onInputChange}
        placeholder={t('health.chatPlaceholder')}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Text style={styles.muted}>{t('health.autoSaveHint')}</Text>
      <OptionChip
        label={sending ? t('health.thinking') : t('health.send')}
        selected
        onPress={() => {
          if (!sending) onSend()
        }}
        role="button"
      />
      <Text style={styles.muted}>{t('health.aiDisclaimer')}</Text>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
