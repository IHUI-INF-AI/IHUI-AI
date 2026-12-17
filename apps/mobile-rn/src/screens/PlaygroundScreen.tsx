// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PlaygroundScreen — API Playground(原生)。
 *
 * 对应 Web `/playground`:用当前用户的 API Key 直接调 `/v1/chat/completions`。
 * Web 端默认流式;RN 的 fetch 读不了 SSE 响应流,本屏固定走非流式(一次返回),
 * 结果、用量与耗时照常呈现 —— 这是平台能力差异,不是功能降级。
 */
import { useCallback, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Input, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface CompletionChoice {
  message?: { role: string; content: string }
  finish_reason?: string | null
}

interface CompletionUsage {
  prompt_tokens?: number
  completion_tokens?: number
  total_tokens?: number
}

interface CompletionResponse {
  model?: string
  choices?: CompletionChoice[]
  usage?: CompletionUsage
}

export function PlaygroundScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('')
  const [systemPrompt, setSystemPrompt] = useState('你是一个乐于助人的助手。')
  const [userMessage, setUserMessage] = useState('')
  const [temperature, setTemperature] = useState('0.7')
  const [maxTokens, setMaxTokens] = useState('2048')

  const [content, setContent] = useState('')
  const [usage, setUsage] = useState<CompletionUsage | null>(null)
  const [latencyMs, setLatencyMs] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const send = useCallback(async () => {
    setError(null)
    if (!apiKey.trim()) {
      setError('先填 API Key（在控制台「API 密钥」里生成）')
      return
    }
    if (!model.trim()) {
      setError('先填模型名，例如 gpt-4o-mini')
      return
    }
    if (!userMessage.trim()) {
      setError('先写要问的内容')
      return
    }
    const messages: Array<{ role: string; content: string }> = []
    if (systemPrompt.trim()) messages.push({ role: 'system', content: systemPrompt.trim() })
    messages.push({ role: 'user', content: userMessage.trim() })

    const temp = Number(temperature)
    const maxTok = Number(maxTokens)
    const body = {
      model: model.trim(),
      messages,
      stream: false,
      ...(Number.isFinite(temp) ? { temperature: temp } : {}),
      ...(Number.isFinite(maxTok) && maxTok > 0 ? { max_tokens: Math.trunc(maxTok) } : {}),
    }

    setBusy(true)
    setContent('')
    setUsage(null)
    setLatencyMs(null)
    const startedAt = Date.now()
    try {
      const res = await fetchApi<CompletionResponse>('/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        body: JSON.stringify(body),
      })
      setLatencyMs(Date.now() - startedAt)
      if (!res.success) throw new Error(res.error || '调用失败')
      const text = res.data?.choices?.[0]?.message?.content ?? ''
      if (!text) throw new Error('服务端没有返回内容')
      setContent(text)
      setUsage(res.data?.usage ?? null)
    } catch (e) {
      setLatencyMs(Date.now() - startedAt)
      setError(e instanceof Error ? e.message : '调用失败')
    } finally {
      setBusy(false)
    }
  }, [apiKey, model, systemPrompt, userMessage, temperature, maxTokens])

  const inputStyle = [
    styles.input,
    {
      borderWidth: STROKE_WIDTH.base,
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.stroke.field,
      color: tk.text.primary,
    },
  ]

  return (
    <PageShell
      title="API 调试台"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="API 调试台"
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          用自己的 API Key 直接调 /v1/chat/completions。手机端一次返回（非流式），其余参数与 Web
          一致。
        </Text>

        <Text style={[styles.label, { color: tk.text.secondary }]}>API Key</Text>
        <Input
          plain
          value={apiKey}
          onChangeText={setApiKey}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="sk-…"
          placeholderTextColor={tk.text.tertiary}
          style={inputStyle}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>模型</Text>
        <Input
          plain
          value={model}
          onChangeText={setModel}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="gpt-4o-mini"
          placeholderTextColor={tk.text.tertiary}
          style={inputStyle}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>系统提示（可留空）</Text>
        <Input
          plain
          value={systemPrompt}
          onChangeText={setSystemPrompt}
          multiline
          style={[inputStyle, styles.multiline]}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>提问内容</Text>
        <Input
          plain
          value={userMessage}
          onChangeText={setUserMessage}
          multiline
          placeholder="想测试什么就直接写"
          placeholderTextColor={tk.text.tertiary}
          style={[inputStyle, styles.multiline]}
        />

        <View style={styles.row}>
          <View style={styles.flex1}>
            <Text style={[styles.label, { color: tk.text.secondary }]}>温度</Text>
            <Input
              plain
              value={temperature}
              onChangeText={setTemperature}
              keyboardType="decimal-pad"
              style={inputStyle}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.label, { color: tk.text.secondary }]}>最大 token</Text>
            <Input
              plain
              value={maxTokens}
              onChangeText={setMaxTokens}
              keyboardType="number-pad"
              style={inputStyle}
            />
          </View>
        </View>

        <Tappable
          disabled={busy}
          onPress={() => void send()}
          style={[
            styles.primary,
            {
              borderWidth: STROKE_WIDTH.base,
              backgroundColor: tk.stroke.selected,
              borderColor: tk.stroke.selected,
            },
          ]}
        >
          <Text style={{ color: tk.brand.ctaForeground }}>{busy ? '请求中…' : '发送请求'}</Text>
        </Tappable>

        {error ? (
          <View
            style={[
              styles.banner,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.danger,
              },
            ]}
          >
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}

        {content ? (
          <View
            style={[
              styles.card,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.default,
              },
            ]}
          >
            <Text
              style={{
                color: tk.text.primary,
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
                fontWeight: FONT_WEIGHTS.semibold,
              }}
            >
              返回内容
            </Text>
            <Text
              selectable
              style={{
                color: tk.text.primary,
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
              }}
            >
              {content}
            </Text>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              输入 {usage?.prompt_tokens ?? '-'} · 输出 {usage?.completion_tokens ?? '-'} · 合计{' '}
              {usage?.total_tokens ?? '-'} token
              {latencyMs !== null ? ` · ${latencyMs} ms` : ''}
            </Text>
          </View>
        ) : null}

        {latencyMs !== null && !content && !error ? (
          <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
            耗时 {latencyMs} ms，无内容返回。
          </Text>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  label: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    marginTop: rnSpacing['2xs'],
  },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: rnSpacing.sm },
  flex1: { flex: 1, gap: rnSpacing['2xs'] },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  banner: { borderRadius: rnRadiusFor.popover, padding: rnSpacing.sm },
  primary: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    marginTop: rnSpacing.xs,
    paddingVertical: rnSpacing.sm,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
