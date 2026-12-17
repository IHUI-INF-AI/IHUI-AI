// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PublishAiDraftScreen — 原生「一句话出稿」。
 *
 * 与 Web `/publish/ai-draft` 同取 POST /api/publish/prepare-draft：
 * Brief + 口播语气 + 目标平台 → AI 标题/正文/话题标签 → 合规阻断项原样展示。
 * 产物只落发布草稿，不在本屏直接发布（人工闸门与 Web 一致）。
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
import { Loading, Tappable, Input } from '@ihui/ui-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface Account {
  platform: string
  displayName?: string | null
  status?: string
}

interface Check {
  code?: string
  level?: string
  message?: string
  detail?: string
}

interface DraftResult {
  ok: boolean
  errorCode?: string
  message?: string
  title?: string
  content?: string
  hashtags?: string[]
  charCount?: number
  withinRange?: boolean
  titleLength?: number
  titleWithinRange?: boolean
  contentCheck?: { blocking?: number; warnings?: number; score?: number; checks?: Check[] }
  missingPlatforms?: string[]
  nextAction?: string
}

const TONES: readonly string[] = ['口语化、自然聊天', '专业理性', '轻松幽默', '真诚走心']

export function PublishAiDraftScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [brief, setBrief] = useState('')
  const [tone, setTone] = useState<string>(TONES[0] ?? '口语化、自然聊天')
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<DraftResult | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetchApi<{ items?: Account[]; list?: Account[] } | Account[]>('/api/publish/accounts/me')
      .then((res) => {
        if (cancelled || !res.success) return
        const list = Array.isArray(res.data) ? res.data : (res.data?.items ?? res.data?.list ?? [])
        const active = list.filter((item) => item.status === 'active' || item.status === undefined)
        setAccounts(active)
        setSelected(Array.from(new Set(active.map((item) => item.platform))).slice(0, 4))
      })
      .catch(() => setError('账号列表加载失败'))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = (platform: string) => {
    setSelected((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform],
    )
  }

  const generate = useCallback(async () => {
    setError('')
    setResult(null)
    if (!brief.trim()) {
      setError('请先写一句需求')
      return
    }
    if (selected.length === 0) {
      setError('请至少选择一个目标平台')
      return
    }
    setGenerating(true)
    try {
      const res = await fetchApi<DraftResult>('/api/publish/prepare-draft', {
        method: 'POST',
        body: JSON.stringify({
          brief: brief.trim(),
          platforms: selected,
          tone: tone.trim() || '口语化、自然聊天',
          profile: 'ihui_koubo',
          format: 'md',
          min_chars: 470,
          max_chars: 490,
          title_chars: 16,
          hashtag_count: 5,
          require_ai_disclosure: false,
        }),
      })
      if (!res.success || !res.data) throw new Error(res.error || '出稿失败')
      setResult(res.data)
      if (!res.data.ok) setError(res.data.message ?? '出稿未通过，请按提示调整')
    } catch (e) {
      setError(e instanceof Error ? e.message : '出稿失败')
    } finally {
      setGenerating(false)
    }
  }, [brief, selected, tone])

  const tk = tokens
  const platforms = Array.from(new Set(accounts.map((item) => item.platform)))
  const blocking = result?.contentCheck?.checks?.filter((item) => item.level === 'block') ?? []

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="AI 出稿"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>一句话出稿</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            Brief → 标题/正文/话题 → 落发布草稿
          </Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载发布账号…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={'一句话出稿'}
            style={{ marginBottom: rnSpacing.sm }}
          />
          <Text style={[styles.label, { color: tk.text.secondary }]}>这次想讲什么 *</Text>
          <Input
            plain
            value={brief}
            onChangeText={setBrief}
            multiline
            placeholder="一句话说清主题、人群和想传达的结论"
            placeholderTextColor={tk.text.medium}
            style={[
              styles.textarea,
              {
                borderWidth: STROKE_WIDTH.base,
                color: tk.text.primary,
                borderColor: tk.stroke.subtle,
                backgroundColor: tk.surface.inputBg,
              },
            ]}
          />

          <Text style={[styles.label, { color: tk.text.secondary }]}>语气</Text>
          <View style={styles.chipRow}>
            {TONES.map((item) => {
              const active = tone === item
              return (
                <Tappable
                  key={item}
                  onPress={() => setTone(item)}
                  style={[
                    styles.chip,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      borderColor: active ? tk.stroke.selected : tk.stroke.subtle,
                      backgroundColor: active ? tk.brand.cta : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? tk.brand.ctaForeground : tk.text.secondary,
                      fontSize: rnType.bodySm.size,
                      lineHeight: rnType.bodySm.lineHeight,
                    }}
                  >
                    {item}
                  </Text>
                </Tappable>
              )
            })}
          </View>

          <Text style={[styles.label, { color: tk.text.secondary }]}>目标平台 *</Text>
          {platforms.length === 0 ? (
            <Text
              style={[styles.hint, { color: tk.text.secondary, textAlign: 'left', paddingTop: 0 }]}
            >
              还没有可用发布账号，请先到发布账号页绑定
            </Text>
          ) : (
            <View style={styles.chipRow}>
              {platforms.map((item) => {
                const active = selected.includes(item)
                return (
                  <Tappable
                    key={item}
                    onPress={() => toggle(item)}
                    style={[
                      styles.chip,
                      {
                        borderWidth: STROKE_WIDTH.base,
                        borderColor: active ? tk.stroke.selected : tk.stroke.subtle,
                        backgroundColor: active ? tk.brand.cta : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? tk.brand.ctaForeground : tk.text.secondary,
                        fontSize: rnType.bodySm.size,
                        lineHeight: rnType.bodySm.lineHeight,
                      }}
                    >
                      {item}
                    </Text>
                  </Tappable>
                )
              })}
            </View>
          )}

          {error ? (
            <Text style={[styles.error, { color: tk.danger.deepText }]}>{error}</Text>
          ) : null}
          <Tappable
            disabled={generating}
            onPress={() => void generate()}
            style={[
              styles.primary,
              { backgroundColor: tk.brand.cta, opacity: generating ? 0.6 : 1 },
            ]}
          >
            <Text style={{ color: tk.brand.ctaForeground }}>
              {generating ? 'AI 正在出稿…' : '生成发布草稿'}
            </Text>
          </Tappable>

          {result?.title || result?.content ? (
            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.subtle,
                },
              ]}
            >
              {result.title ? (
                <Text style={[styles.draftTitle, { color: tk.text.primary }]}>{result.title}</Text>
              ) : null}
              {result.content ? (
                <Text style={[styles.draftBody, { color: tk.text.primary }]}>{result.content}</Text>
              ) : null}
              {result.hashtags?.length ? (
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  话题标签：{result.hashtags.map((tag) => `#${tag}`).join(' ')}
                </Text>
              ) : null}
              <Text style={[styles.detail, { color: tk.text.secondary }]}>
                字数 {result.charCount ?? 0}
                {typeof result.withinRange === 'boolean'
                  ? result.withinRange
                    ? '（范围内）'
                    : '（超出范围）'
                  : ''}
                {result.contentCheck?.blocking ? ` · 阻断 ${result.contentCheck.blocking} 项` : ''}
              </Text>
              {blocking.map((check, index) => (
                <Text
                  key={`${check.code ?? index}`}
                  style={[styles.detail, { color: tk.danger.deepText }]}
                >
                  {check.message ?? check.code ?? '未通过检查'}
                  {check.detail ? `：${check.detail}` : ''}
                </Text>
              ))}
              {result.nextAction ? (
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  {result.nextAction}
                </Text>
              ) : null}
            </View>
          ) : null}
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
  subtitle: { fontSize: rnType.label.size },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  label: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    marginTop: rnSpacing['xs-loose'],
  },
  textarea: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    minHeight: 96,
    textAlignVertical: 'top',
    fontSize: rnType.body.size,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
  chip: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  error: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  primary: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    alignItems: 'center',
    marginTop: rnSpacing.md,
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
    marginTop: rnSpacing.md,
  },
  draftTitle: {
    fontSize: rnType.titleLg.size,
    fontWeight: FONT_WEIGHTS.bold,
    lineHeight: rnType.titleLg.lineHeight,
  },
  draftBody: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
  detail: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    lineHeight: rnType.body.lineHeight,
    paddingTop: rnSpacing['2xl'],
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
