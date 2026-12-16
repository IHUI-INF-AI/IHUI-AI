// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens, PageShell } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { Button, Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type Tab = 'payroll' | 'leave' | 'perf' | 'training' | 'expense'
type Row = Record<string, unknown>

const TABS: Tab[] = ['payroll', 'leave', 'perf', 'training', 'expense']
const TAB_KEY: Record<Tab, string> = {
  payroll: 'hrSelf.payroll',
  leave: 'hrSelf.leave',
  perf: 'hrSelf.perf',
  training: 'hrSelf.training',
  expense: 'hrSelf.expense',
}
const ENDPOINT: Record<Tab, string> = {
  payroll: '/api/hr-payroll/mine?page=1&pageSize=20',
  leave: '/api/hr-attendance/my-leaves',
  perf: '/api/hr-perf/my/reviews',
  training: '/api/hr-training/my/enrollments',
  expense: '/api/hr-expense/my',
}

function rowsOf(value: unknown): Row[] {
  if (Array.isArray(value)) return value.filter((v): v is Row => !!v && typeof v === 'object')
  if (!value || typeof value !== 'object') return []
  const record = value as Record<string, unknown>
  for (const key of ['list', 'items', 'records', 'data', 'rows']) {
    const candidate = record[key]
    if (Array.isArray(candidate)) {
      return candidate.filter((v): v is Row => !!v && typeof v === 'object')
    }
  }
  return []
}

function pickText(row: Row, keys: string[]): string {
  for (const key of keys) {
    const value = row[key]
    if (typeof value === 'string' && value.trim()) return value
    if (typeof value === 'number') return String(value)
  }
  return ''
}

async function loadRows(tab: Tab): Promise<Row[]> {
  const res = await fetchApi<unknown>(ENDPOINT[tab])
  if (!res.success) throw new Error(res.error || 'load failed')
  return rowsOf(res.data)
}

export function HrSelfServiceScreen() {
  const navigation = useNavigation()
  const route = useRoute<RouteProp<RootStackParamList, 'HrSelfService'>>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [tab, setTab] = useState<Tab>(route.params?.tab ?? 'payroll')
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      setRows(await loadRows(tab))
    } catch {
      setRows([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('hrSelf.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {TABS.map((item) => {
          const active = item === tab
          return (
            <Tappable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setTab(item)}
              style={[
                styles.tab,
                { borderWidth: 1, borderColor: active ? tk.brand.cta : tk.stroke.default },
                active && { backgroundColor: tk.brand.cta },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? tk.brand.ctaForeground : tk.text.secondary },
                ]}
              >
                {t(TAB_KEY[item])}
              </Text>
            </Tappable>
          )
        })}
      </ScrollView>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {loading ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('hrSelf.loading')}</Text>
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('hrSelf.retry')}
          </Button>
        ) : rows.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('hrSelf.empty')}</Text>
        ) : (
          rows.map((row, index) => {
            const title =
              pickText(row, ['title', 'name', 'type', 'period', 'month', 'reason', 'summary']) ||
              t('hrSelf.record')
            const status = pickText(row, ['status', 'state', 'approvalStatus', 'result'])
            const meta = pickText(row, ['createdAt', 'updatedAt', 'date', 'startDate', 'month'])
            const amount = pickText(row, ['amountText', 'amount', 'netPay', 'totalAmount'])
            return (
              <View
                key={String(row.id ?? row.uuid ?? index)}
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
                    {title}
                  </Text>
                  {status ? (
                    <Text style={[styles.status, { color: tk.text.secondary }]}>{status}</Text>
                  ) : null}
                </View>
                {amount ? (
                  <Text style={[styles.amount, { color: tk.text.primary }]}>{amount}</Text>
                ) : null}
                {meta ? (
                  <Text style={[styles.meta, { color: tk.text.tertiary }]}>{meta}</Text>
                ) : null}
              </View>
            )
          })
        )}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabs: { paddingHorizontal: rnSpacing.md, paddingVertical: rnSpacing.sm, gap: rnSpacing.sm },
  tab: {
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.chip,
  },
  tabText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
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
  card: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    gap: rnSpacing.xs,
  },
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
  status: { fontSize: rnType.caption.size },
  amount: { fontSize: rnType.body.size },
  meta: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
