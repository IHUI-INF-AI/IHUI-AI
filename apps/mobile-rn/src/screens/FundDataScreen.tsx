// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell, SearchInput } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { Button, Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface Fund {
  id: string
  code: string
  name: string
  type: string | null
  status: number
  createdAt: string
}

interface FundListData {
  list: Fund[]
  total: number
}

interface FundNetValue {
  id: string
  fundId: string
  date: string
  value: string | null
  createdAt: string
}

interface FundHistoryData {
  list: FundNetValue[]
  total: number
}

export function FundDataScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [rows, setRows] = useState<Fund[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Fund | null>(null)
  const [history, setHistory] = useState<FundNetValue[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(false)

  const load = useCallback(async (keyword: string) => {
    setLoading(true)
    setError(false)
    try {
      const query = keyword.trim() ? `&search=${encodeURIComponent(keyword.trim())}` : ''
      const res = await fetchApi<FundListData>(`/api/fund?page=1&pageSize=50${query}`)
      if (!res.success) throw new Error(res.error || 'load failed')
      setRows(res.data?.list ?? [])
    } catch {
      setRows([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => void load(search), 300)
    return () => clearTimeout(timer)
  }, [load, search])

  const openDetail = useCallback(async (fund: Fund) => {
    setSelected(fund)
    setDetailLoading(true)
    setDetailError(false)
    setHistory([])
    try {
      const [d, h] = await Promise.all([
        fetchApi<{ fund: Fund }>(`/api/fund/${encodeURIComponent(fund.code)}`),
        fetchApi<FundHistoryData>(
          `/api/fund/${encodeURIComponent(fund.code)}/history?page=1&pageSize=30`,
        ),
      ])
      if (!d.success || !h.success) throw new Error(d.error || h.error || 'load failed')
      setSelected(d.data?.fund ?? fund)
      setHistory(h.data?.list ?? [])
    } catch {
      setDetailError(true)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('webViewPortal.fundData')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('webViewPortal.fundData')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('fundScreen.searchPlaceholder')}
          colorScheme={resolvedTheme}
          containerStyle={styles.input}
        />

        {selected ? (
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
            <View style={styles.cardHead}>
              <Text style={[styles.cardTitle, { color: tk.text.primary }]} numberOfLines={1}>
                {selected.name}
              </Text>
              <Text style={[styles.code, { color: tk.text.secondary }]}>{selected.code}</Text>
            </View>
            <Text style={[styles.meta, { color: tk.text.tertiary }]}>
              {t('fundScreen.type')}: {selected.type ?? '-'} · {t('fundScreen.status')}:{' '}
              {selected.status}
            </Text>
            <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
              {t('fundScreen.netHistory')}
            </Text>
            {detailLoading ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>{t('common.loading')}</Text>
            ) : detailError ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>{t('common.retry')}</Text>
            ) : history.length === 0 ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('fundScreen.noNetHistory')}
              </Text>
            ) : (
              history.map((nv) => (
                <View key={nv.id} style={styles.netRow}>
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>{nv.date}</Text>
                  <Text style={[styles.netValue, { color: tk.text.primary }]}>
                    {nv.value ?? '-'}
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : null}

        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load(search)} style={styles.retry}>
            <Text style={[styles.retryText, { color: tk.text.primary }]}>{t('common.retry')}</Text>
          </Button>
        ) : rows.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('common.empty')}</Text>
        ) : (
          rows.map((row) => (
            <Tappable
              key={row.id}
              accessibilityRole="button"
              onPress={() => void openDetail(row)}
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <View style={styles.cardHead}>
                <Text style={[styles.cardTitle, { color: tk.text.primary }]} numberOfLines={1}>
                  {row.name}
                </Text>
                <Text style={[styles.code, { color: tk.text.secondary }]}>{row.code}</Text>
              </View>
              <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                {t('fundScreen.type')}: {row.type ?? '-'} · {t('fundScreen.status')}: {row.status}
              </Text>
            </Tappable>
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
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    textAlign: 'center',
    paddingVertical: rnSpacing.xl,
  },
  retry: { alignSelf: 'center', padding: rnSpacing.md },
  retryText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  input: { marginBottom: rnSpacing.sm },
  sectionTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    marginTop: rnSpacing.xs,
  },
  netRow: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.sm },
  netValue: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontVariant: ['tabular-nums'],
  },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, gap: rnSpacing.xs },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flex: 1,
  },
  code: { fontSize: rnType.caption.size },
  meta: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
