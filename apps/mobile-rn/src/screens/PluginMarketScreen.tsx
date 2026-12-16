// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-14 李总：所有 Web 页面必须同批有 RN 原生屏——本屏承接 Web /plugins（插件市场）
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens, PageShell, SearchInput } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { Tappable, openExternal } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface PluginRow {
  id: string
  name: string
  description: string
  category: string
  tags?: string[]
  href?: string
  url?: string
  free?: boolean | null
  official?: boolean | null
}

interface Catalog {
  project: PluginRow[]
  market: PluginRow[]
}

interface InstalledState {
  states?: Record<string, unknown>
  authenticated?: boolean
}

export function PluginMarketScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [catalog, setCatalog] = useState<Catalog>({ project: [], market: [] })
  const [states, setStates] = useState<Record<string, unknown>>({})
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<'project' | 'market'>('project')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const [cat, inst] = await Promise.all([
        fetchApi<Catalog>('/api/plugins/catalog'),
        fetchApi<InstalledState>('/api/plugins/installed'),
      ])
      if (!cat.success || !cat.data) throw new Error(cat.error || 'load failed')
      setCatalog({ project: cat.data.project ?? [], market: cat.data.market ?? [] })
      setStates(inst.success ? (inst.data?.states ?? {}) : {})
    } catch {
      setCatalog({ project: [], market: [] })
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const toggle = async (id: string) => {
    const installed = Boolean(states[id])
    try {
      const res = installed
        ? await fetchApi(`/api/plugins/${id}/install`, { method: 'DELETE' })
        : await fetchApi(`/api/plugins/${id}/install`, { method: 'POST', body: JSON.stringify({}) })
      if (!res.success) throw new Error(res.error || 'toggle failed')
      setStates((prev) => ({ ...prev, [id]: installed ? undefined : { installed: true } }))
    } catch {
      /* 状态刷新失败保留原态,用户可重试 */
    }
  }

  const rows = useMemo(() => {
    const list = mode === 'project' ? catalog.project : catalog.market
    const q = query.trim().toLowerCase()
    return q
      ? list.filter((p) => `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q))
      : list
  }, [catalog, mode, query])

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('webViewPortal.pluginMarket')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.tabs}>
          {(['project', 'market'] as const).map((key) => (
            <Tappable
              key={key}
              accessibilityRole="button"
              onPress={() => setMode(key)}
              style={[
                styles.tab,
                {
                  borderWidth: 1,
                  borderColor: mode === key ? tk.stroke.selected : tk.stroke.field,
                },
              ]}
            >
              <Text
                style={{
                  color: mode === key ? tk.text.primary : tk.text.secondary,
                  fontSize: rnType.caption.size,
                  lineHeight: rnType.caption.lineHeight,
                }}
              >
                {t(`pluginMarketTab.${key}`)}
              </Text>
            </Tappable>
          ))}
        </View>
        <SearchInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('pluginMarketSearch.placeholder')}
          colorScheme={resolvedTheme}
        />
        {loading ? (
          <Loading variant="skeleton" skeleton="card" skeletonCount={3} />
        ) : error ? (
          <Tappable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={[styles.hint, { color: tk.text.primary }]}>{t('common.retry')}</Text>
          </Tappable>
        ) : (
          rows.map((p) => (
            <View
              key={p.id}
              style={[
                styles.card,
                {
                  borderWidth: 1,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <View style={styles.cardHead}>
                <Text style={[styles.cardTitle, { color: tk.text.primary }]} numberOfLines={1}>
                  {p.name}
                </Text>
                <Tappable
                  accessibilityRole="button"
                  onPress={() => void toggle(p.id)}
                  style={[styles.chip, { borderWidth: 1, borderColor: tk.stroke.field }]}
                >
                  <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                    {states[p.id] ? t('pluginMarket.installed') : t('pluginMarket.install')}
                  </Text>
                </Tappable>
              </View>
              <Text style={[styles.desc, { color: tk.text.secondary }]} numberOfLines={3}>
                {p.description}
              </Text>
              <View style={styles.metaRow}>
                <Text style={[styles.meta, { color: tk.text.secondary }]}>{p.category}</Text>
                {p.free ? (
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    {t('pluginMarket.free')}
                  </Text>
                ) : null}
                {p.official ? (
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    {t('pluginMarket.official')}
                  </Text>
                ) : null}
              </View>
              {p.url ? (
                <Tappable
                  accessibilityRole="link"
                  onPress={() => {
                    if (p.url) void openExternal(p.url)
                  }}
                >
                  <Text style={[styles.link, { color: tk.brand.cta }]}>
                    {t('pluginMarket.openExternal')}
                  </Text>
                </Tappable>
              ) : null}
            </View>
          ))
        )}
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
  tabs: { flexDirection: 'row', gap: rnSpacing.sm },
  tab: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingVertical: rnSpacing.xl,
    textAlign: 'center',
  },
  retry: { alignItems: 'center' },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardHead: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.sm },
  cardTitle: {
    flex: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  desc: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
  metaRow: { flexDirection: 'row', gap: rnSpacing.sm },
  meta: { fontSize: rnType.caption.size },
  chip: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  link: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    paddingTop: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
