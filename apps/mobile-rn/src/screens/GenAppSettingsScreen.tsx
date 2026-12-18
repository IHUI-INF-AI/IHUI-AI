// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GenAppSettingsScreen — 生成式应用的原生设置/数据入口页。
 *
 * 对应 Web `/apps/[appId]/settings`：展示名称、状态、版本与数据表清单，
 * 点数据表进原生 GenAppDataScreen；复杂编辑仍走 Web 工作台。
 */

import { useEffect, useState } from 'react'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Loading, Tappable } from '@ihui/ui-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, PageShell, ErrorState } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Route = { key: string; name: string; params?: { appId?: string; title?: string } }

interface AppDetail {
  id: string
  name: string
  slug: string
  shortCode: string
  description?: string | null
  status: string
  version: number
  pageCount: number
  collectionCount: number
  publishedAt?: string | null
  updatedAt?: string
}

interface Collection {
  key: string
  name: string
  description?: string | null
}

export function GenAppSettingsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const { resolvedTheme } = useTheme()
  const appId = route.params?.appId ?? ''
  const [app, setApp] = useState<AppDetail | null>(null)
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!appId) {
      setError('缺少应用标识')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    let cancelled = false
    void (async () => {
      try {
        const [appRes, colRes] = await Promise.all([
          fetchApi<AppDetail>(`/api/gen-apps/${encodeURIComponent(appId)}`),
          fetchApi<Collection[] | { items?: Collection[] }>(
            `/api/gen-apps/${encodeURIComponent(appId)}/collections`,
          ),
        ])
        if (cancelled) return
        if (!appRes.success || !appRes.data) throw new Error(appRes.error ?? '应用加载失败')
        setApp(appRes.data)
        if (colRes.success) {
          setCollections(Array.isArray(colRes.data) ? colRes.data : (colRes.data?.items ?? []))
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : '应用加载失败')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [appId, reloadKey])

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
            label={route.params?.title || app?.name || '应用设置'}
          />
          <Text style={[styles.title, { color: tk.text.primary }]} numberOfLines={1}>
            {app?.name || route.params?.title || '应用设置'}
          </Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>应用信息与数据表入口</Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载设置…</Text>
        </View>
      ) : error ? (
        <ErrorState
          colorScheme={resolvedTheme}
          dense
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : !app ? null : (
        <ScrollView contentContainerStyle={styles.body}>
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={app?.name || route.params?.title || '应用设置'}
            style={{ marginBottom: rnSpacing.sm }}
          />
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
            {[
              ['标识', app.slug],
              ['短码', app.shortCode],
              ['状态', app.status],
              ['版本', `v${app.version}`],
              ['页面', String(app.pageCount)],
              ['数据表', String(app.collectionCount)],
            ].map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={[styles.rowKey, { color: tk.text.secondary }]}>{label}</Text>
                <Text style={[styles.rowValue, { color: tk.text.primary }]} numberOfLines={1}>
                  {value}
                </Text>
              </View>
            ))}
          </View>

          <Text style={[styles.section, { color: tk.text.primary }]}>数据表</Text>
          {collections.length === 0 ? (
            <Text style={[styles.hintLeft, { color: tk.text.secondary }]}>
              这个应用还没有数据表
            </Text>
          ) : (
            collections.map((item) => (
              <Tappable
                key={item.key}
                onPress={() =>
                  navigation.navigate('GenAppData', {
                    appId,
                    collectionKey: item.key,
                    collectionName: item.name,
                    title: app.name,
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
                <Text style={[styles.rowValue, { color: tk.text.primary }]}>{item.name}</Text>
                <Text style={[styles.rowKey, { color: tk.text.secondary }]}>
                  {item.description || item.key}
                </Text>
              </Tappable>
            ))
          )}
          <Tappable
            onPress={() => navigation.navigate('GenAppView', { appId, title: app.name } as never)}
            style={[
              styles.card,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.subtle,
              },
            ]}
          >
            <Text style={[styles.rowValue, { color: tk.text.primary }]}>打开应用</Text>
            <Text style={[styles.rowKey, { color: tk.text.secondary }]}>回到原生应用浏览页</Text>
          </Tappable>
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
  subtitle: { fontSize: rnType.bodySm.size },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.md },
  rowKey: { fontSize: rnType.label.size },
  rowValue: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, flexShrink: 1 },
  section: {
    fontSize: rnType.titleLg.size,
    lineHeight: rnType.titleLg.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    marginTop: rnSpacing['xs-loose'],
  },
  hintLeft: { fontSize: rnType.bodySm.size },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    paddingHorizontal: rnSpacing['2xl'],
    lineHeight: rnType.body.lineHeight,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
