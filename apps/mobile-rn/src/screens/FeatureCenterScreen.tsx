// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FeatureCenterScreen — 原生功能中心。
 *
 * 与 Web `/feature-center` 同取 GET /api/feature-center/stats，
 * 五个入口（API / 智能体 / 文档 / 模型 / SDK）逐项进入原生列表屏。
 */

import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Bot, Code2, Cpu, FileText, Package, type LucideIcon } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import { Loading, Tappable } from '@ihui/ui-native'
import { BrandHero, BackChevron, ErrorState, PageShell } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface FeatureStats {
  apiCount: number
  agentCount: number
  documentCount: number
  modelCount: number
  sdkCount: number
}

const ENTRIES: Array<{
  section: string
  label: string
  description: string
  countKey: keyof FeatureStats
  Icon: LucideIcon
}> = [
  {
    section: 'apis',
    label: 'API 市场',
    description: '对话、图像、音频、视频与工具接口',
    countKey: 'apiCount',
    Icon: Package,
  },
  {
    section: 'agents',
    label: '智能体市场',
    description: '可派活的智能体与工具组合',
    countKey: 'agentCount',
    Icon: Bot,
  },
  {
    section: 'documents',
    label: '文档中心',
    description: '开发文档、使用指南与企业服务资料',
    countKey: 'documentCount',
    Icon: FileText,
  },
  {
    section: 'models',
    label: '模型广场',
    description: '可用模型与能力档位',
    countKey: 'modelCount',
    Icon: Cpu,
  },
  {
    section: 'sdks',
    label: 'SDK 中心',
    description: 'TypeScript / Python / Go 等接入包',
    countKey: 'sdkCount',
    Icon: Code2,
  },
]

export function FeatureCenterScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [stats, setStats] = useState<FeatureStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<FeatureStats>('/api/feature-center/stats')
      if (!res.success) throw new Error(res.error || '功能统计加载失败')
      setStats(res.data as FeatureStats)
    } catch (e) {
      setError(e instanceof Error ? e.message : '功能统计加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const tk = tokens

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="功能中心"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>功能中心</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            接口、智能体、文档、模型与 SDK，一处看全
          </Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载功能统计…</Text>
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} colorScheme={resolvedTheme} />
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={'功能中心'}
            style={{ marginBottom: rnSpacing.sm }}
          />
          {ENTRIES.map((entry) => {
            const Icon = entry.Icon
            const count = stats?.[entry.countKey] ?? 0
            return (
              <Tappable
                key={entry.section}
                onPress={() =>
                  navigation.navigate('FeatureCenterList', {
                    section: entry.section,
                    title: entry.label,
                  } as never)
                }
                style={[
                  styles.card,
                  {
                    borderWidth: STROKE_WIDTH.base,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: tk.surface.muted }]}>
                  <Icon size={ICON_SIZES.xl} color={tk.text.primary} />
                </View>
                <View style={styles.cardBody}>
                  <View style={styles.cardTitleRow}>
                    <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                      {entry.label}
                    </Text>
                    <Text style={[styles.count, { color: tk.text.primary }]}>{count}</Text>
                  </View>
                  <Text style={[styles.cardDesc, { color: tk.text.secondary }]}>
                    {entry.description}
                  </Text>
                </View>
              </Tappable>
            )
          })}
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
  subtitle: { ...rnType.bodySm },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    flexDirection: 'row',
    gap: rnSpacing.md,
    alignItems: 'center',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: rnRadiusFor.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, gap: rnSpacing['2xs'] },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.md,
  },
  cardTitle: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  count: {
    fontSize: rnType.heading.size,
    lineHeight: rnType.heading.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  cardDesc: { ...rnType.bodySm },
  hint: { ...rnType.body, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
