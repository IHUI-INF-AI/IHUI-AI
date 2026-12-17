// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FigmaImportScreen — 设计稿转码（原生）。
 *
 * 对应 Web `/figma-import`：贴 Figma 的 fileKey + nodeId，选目标（React+Tailwind / Taro），
 * 后端把这一帧转成可运行代码。端点与 Web 同源：`POST /api/figma/import`
 * （ai-service 侧 LLM 失败时确定性降级为 HTML+内联样式骨架，degraded=true，永不白屏）。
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
import { Button, Input, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Target = 'react' | 'taro'

interface ImportResult {
  code?: string
  language?: string
  degraded?: boolean
  irSummary?: {
    name?: string
    type?: string
    width?: number
    height?: number
    nodeCount?: number
    textCount?: number
  }
}

const TARGETS: readonly { key: Target; label: string }[] = [
  { key: 'react', label: 'React + Tailwind' },
  { key: 'taro', label: 'Taro' },
]

export function FigmaImportScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [fileKey, setFileKey] = useState('')
  const [nodeId, setNodeId] = useState('')
  const [target, setTarget] = useState<Target>('react')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = useCallback(async () => {
    setError(null)
    if (!fileKey.trim() || !nodeId.trim()) {
      setError('fileKey 与 nodeId 都要填（Figma 链接里 /file/<fileKey>/...?node-id=<nodeId>）')
      return
    }
    setBusy(true)
    setResult(null)
    try {
      const res = await fetchApi<ImportResult>('/api/figma/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileKey: fileKey.trim(), nodeId: nodeId.trim(), target }),
      })
      if (!res.success) throw new Error(res.error || '转码失败')
      setResult(res.data ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '转码失败')
    } finally {
      setBusy(false)
    }
  }, [fileKey, nodeId, target])

  const card = {
    borderWidth: STROKE_WIDTH.base,
    backgroundColor: tk.surface.card,
    borderColor: tk.stroke.default,
  }
  const caption = { color: tk.text.tertiary, fontSize: rnType.caption.size }
  const body = { color: tk.text.primary, fontSize: rnType.bodySm.size }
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
      title="Figma 导入"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="Figma 导入"
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={caption}>
          贴 Figma 文件标识与节点标识，后端把这一帧转成可运行代码。LLM 不可用时会降级成
          HTML+内联样式骨架。
        </Text>

        <Text style={[styles.label, caption]}>fileKey</Text>
        <Input
          plain
          value={fileKey}
          onChangeText={setFileKey}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="例如 abcdef123456"
          placeholderTextColor={tk.text.tertiary}
          style={inputStyle}
        />

        <Text style={[styles.label, caption]}>nodeId</Text>
        <Input
          plain
          value={nodeId}
          onChangeText={setNodeId}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="例如 12:34"
          placeholderTextColor={tk.text.tertiary}
          style={inputStyle}
        />

        <View style={styles.chips}>
          {TARGETS.map((item) => {
            const on = item.key === target
            return (
              <Tappable
                key={item.key}
                onPress={() => setTarget(item.key)}
                style={[
                  styles.chip,
                  {
                    borderWidth: STROKE_WIDTH.base,
                    backgroundColor: on ? tk.brand.cta : tk.surface.card,
                    borderColor: on ? tk.stroke.selected : tk.stroke.default,
                  },
                ]}
              >
                <Text
                  style={{
                    color: on ? tk.brand.ctaForeground : tk.text.secondary,
                    fontSize: rnType.caption.size,
                    lineHeight: rnType.caption.lineHeight,
                  }}
                >
                  {item.label}
                </Text>
              </Tappable>
            )
          })}
        </View>

        <Button
          variant="default"
          size="regular"
          loading={busy}
          disabled={busy}
          onPress={() => void run()}
        >
          {busy ? '转码中…' : '开始转码'}
        </Button>

        {error ? (
          <View style={[styles.card, card, { borderColor: tk.stroke.danger }]}>
            <Text style={{ ...body, color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}

        {result ? (
          <View style={[styles.card, card]}>
            <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>
              {result.irSummary?.name || '转码结果'}
              {result.degraded ? '（降级骨架）' : ''}
            </Text>
            <Text style={caption}>
              {[
                result.irSummary?.type,
                result.irSummary?.width && result.irSummary?.height
                  ? `${result.irSummary.width}×${result.irSummary.height}`
                  : null,
                result.irSummary?.nodeCount !== undefined
                  ? `节点 ${result.irSummary.nodeCount}`
                  : null,
                result.irSummary?.textCount !== undefined
                  ? `文本 ${result.irSummary.textCount}`
                  : null,
                result.language ? `语言 ${result.language}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text
              selectable
              style={{
                color: tk.text.primary,
                fontFamily: 'monospace',
                fontSize: rnType.caption.size,
                lineHeight: rnType.caption.lineHeight,
              }}
            >
              {result.code || '（空）'}
            </Text>
          </View>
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
  label: { marginTop: rnSpacing['2xs'] },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
