// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FeatureCenterListScreen — 原生功能中心分区列表。
 *
 * Web `/feature-center/{apis|agents|documents|models|sdks}` 同取
 * GET /api/feature-center/:section；App 以同一个列表屏承载五个分区，
 * 只做只读浏览与外部文档/下载跳转，不内嵌 Web 页。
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
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { openExternal, Loading, Button } from '@ihui/ui-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, ErrorState, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Route = { key: string; name: string; params?: { section?: string; title?: string } }

interface FeatureItem {
  id?: string
  name?: string
  title?: string
  description?: string
  summary?: string
  category?: string
  version?: string
  language?: string
  endpoints?: string[]
  downloadUrl?: string
  docsUrl?: string
}

const SECTION_NAME: Record<string, string> = {
  apis: 'API 市场',
  agents: '智能体市场',
  documents: '文档中心',
  models: '模型广场',
  sdks: 'SDK 中心',
}

export function FeatureCenterListScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const section = route.params?.section ?? 'apis'
  const [items, setItems] = useState<FeatureItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<FeatureItem[]>(`/api/feature-center/${section}`)
      if (!res.success) throw new Error(res.error || '列表加载失败')
      setItems(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : '列表加载失败')
    } finally {
      setLoading(false)
    }
  }, [section])

  useEffect(() => {
    void load()
  }, [load])

  const tk = tokens
  const heading = route.params?.title ?? SECTION_NAME[section] ?? '功能列表'

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={heading}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>{heading}</Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载列表…</Text>
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} colorScheme={resolvedTheme} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item, index) => item.id ?? item.name ?? `${index}`}
          contentContainerStyle={styles.list}

          ListHeaderComponent={
            <BrandHero
              colorScheme={resolvedTheme}
              eyebrow="IHUI AI"
              title={heading}
              style={{ marginBottom: rnSpacing.sm }}
            />
          }
          ListEmptyComponent={
            <Text style={[styles.hint, { color: tk.text.secondary }]}>这个分区暂时没有内容</Text>
          }
          renderItem={({ item }) => {
            const name = item.name ?? item.title ?? '未命名'
            const detail = item.description ?? item.summary ?? ''
            const badge =
              item.language && item.version
                ? `${item.language} v${item.version}`
                : (item.version ?? item.category)
            return (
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
                <View style={styles.titleRow}>
                  <Text style={[styles.cardTitle, { color: tk.text.primary }]} numberOfLines={1}>
                    {name}
                  </Text>
                  {badge ? (
                    <Text style={[styles.badge, { color: tk.text.secondary }]}>{badge}</Text>
                  ) : null}
                </View>
                {detail ? (
                  <Text style={[styles.desc, { color: tk.text.secondary }]}>{detail}</Text>
                ) : null}
                {item.endpoints?.length ? (
                  <View style={styles.tagRow}>
                    {item.endpoints.slice(0, 4).map((endpoint) => (
                      <Text key={endpoint} style={[styles.tag, { color: tk.text.secondary }]}>
                        {endpoint}
                      </Text>
                    ))}
                  </View>
                ) : null}
                {item.downloadUrl || item.docsUrl ? (
                  <View style={styles.linkRow}>
                    {item.docsUrl ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onPress={() => void openExternal(item.docsUrl!)}
                      >
                        <Text style={[styles.link, { color: tk.text.primary }]}>
                          {t('featureCenter.sdks.viewDocs')}
                        </Text>
                      </Button>
                    ) : null}
                    {item.downloadUrl ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onPress={() => void openExternal(item.downloadUrl!)}
                      >
                        <Text style={[styles.link, { color: tk.text.primary }]}>
                          {t('featureCenter.sdks.download')}
                        </Text>
                      </Button>
                    ) : null}
                  </View>
                ) : null}
              </View>
            )
          }}
        />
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
  list: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  cardTitle: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flexShrink: 1,
  },
  badge: { fontSize: rnType.caption.size },
  desc: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
  tag: { fontSize: rnType.caption.size },
  linkRow: { flexDirection: 'row', gap: rnSpacing.lg },
  link: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    lineHeight: rnType.body.lineHeight,
    paddingHorizontal: rnSpacing['2xl'],
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
