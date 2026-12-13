// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens, GlassPage } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'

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

export function FundDataScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [rows, setRows] = useState<Fund[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<FundListData>('/api/fund?page=1&pageSize=50')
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
    void load()
  }, [load])

  return (
    <GlassPage
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('webViewPortal.fundData')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {loading ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('common.loading')}</Text>
        ) : error ? (
          <Tappable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={[styles.retryText, { color: tk.text.primary }]}>{t('common.retry')}</Text>
          </Tappable>
        ) : rows.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('common.empty')}</Text>
        ) : (
          rows.map((row) => (
            <View
              key={row.id}
              style={[
                styles.card,
                { backgroundColor: tk.surface.card, borderColor: tk.border.light },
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
            </View>
          ))
        )}
      </ScrollView>
    </GlassPage>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
  bodyContent: { padding: rnSpacing.md, gap: rnSpacing.sm },
  hint: { fontSize: rnType.bodySm.size, textAlign: 'center', paddingVertical: rnSpacing.xl },
  retry: { alignSelf: 'center', padding: rnSpacing.md },
  retryText: { fontSize: rnType.bodySm.size, fontWeight: FONT_WEIGHTS.semibold },
  card: { borderRadius: rnRadius.lg, borderWidth: 1, padding: rnSpacing.md, gap: rnSpacing.xs },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  cardTitle: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold, flex: 1 },
  code: { fontSize: rnType.caption.size },
  meta: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
