// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WithdrawalRecordsScreen — 原生提现记录。
 *
 * 与 Web `/wallet/withdraw/records`、`/distribution/withdraw/records` 同取
 * GET /api/finance/withdrawal/summary 与 /list；App 用同一屏承载两处入口。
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
import { Loading } from '@ihui/ui-native'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { formatPriceCny } from '@ihui/shared/utils/format'
import { BrandHero, BackChevron, ErrorState, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Route = { key: string; name: string; params?: { title?: string } }

interface Summary {
  totalWithdrawn: number
  pendingAmount: number
}

interface WithdrawalRow {
  id: string
  amount: number
  fee: number
  originalAmount: number
  status: number
  method: string
  createdAt: string
  processedAt?: string | null
}

const STATUS_LABEL: Record<number, string> = {
  0: '待审核',
  1: '处理中',
  2: '已完成',
  3: '失败',
}

function yuan(cents: number): string {
  return formatPriceCny(cents)
}

function dateText(value: string): string {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('zh-CN')
}

export function WithdrawalRecordsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [summary, setSummary] = useState<Summary>({ totalWithdrawn: 0, pendingAmount: 0 })
  const [items, setItems] = useState<WithdrawalRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, l] = await Promise.all([
        fetchApi<Summary>('/api/finance/withdrawal/summary'),
        fetchApi<{ items?: WithdrawalRow[]; total?: number }>(
          '/api/finance/withdrawal/list?page=1&pageSize=20',
        ),
      ])
      if (s.success && s.data) setSummary(s.data)
      if (!l.success) throw new Error(l.error || '提现记录加载失败')
      setItems(l.data?.items ?? [])
      setTotal(l.data?.total ?? l.data?.items?.length ?? 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : '提现记录加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const tk = tokens
  const title = route.params?.title ?? '提现记录'

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={title}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>{title}</Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载提现记录…</Text>
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} colorScheme={resolvedTheme} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <>
              <BrandHero
                colorScheme={resolvedTheme}
                eyebrow="IHUI AI"
                title={title}
                style={{ marginBottom: rnSpacing.sm }}
              />
              <View style={styles.summaryRow}>
                <View
                  style={[
                    styles.summaryCard,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text style={[styles.label, { color: tk.text.secondary }]}>累计提现</Text>
                  <Text style={[styles.value, { color: tk.text.primary }]}>
                    {yuan(summary.totalWithdrawn)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.summaryCard,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text style={[styles.label, { color: tk.text.secondary }]}>
                    {t('wallet.processingAmount')}
                  </Text>
                  <Text style={[styles.value, { color: tk.text.primary }]}>
                    {yuan(summary.pendingAmount)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.summaryCard,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text style={[styles.label, { color: tk.text.secondary }]}>记录数</Text>
                  <Text style={[styles.value, { color: tk.text.primary }]}>{total}</Text>
                </View>
              </View>
            </>
          }
          ListEmptyComponent={
            <Text style={[styles.hint, { color: tk.text.secondary }]}>还没有提现记录</Text>
          }
          renderItem={({ item }) => (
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
              <View style={styles.row}>
                <Text style={[styles.amount, { color: tk.text.primary }]}>{yuan(item.amount)}</Text>
                {/* error-presentation-exempt: 提现记录的成功/失败状态词，属于历史记录状态数据 */}
                <Text
                  style={[
                    styles.status,
                    { color: item.status === 3 ? tk.danger.DEFAULT : tk.text.secondary },
                  ]}
                >
                  {STATUS_LABEL[item.status] ?? '未知'}
                </Text>
              </View>
              <Text style={[styles.detail, { color: tk.text.secondary }]}>
                申请 {yuan(item.originalAmount)} · 手续费 {yuan(item.fee)} · {item.method}
              </Text>
              <Text style={[styles.detail, { color: tk.text.secondary }]}>
                {dateText(item.createdAt)}
                {item.processedAt ? ` · 处理于 ${dateText(item.processedAt)}` : ''}
              </Text>
            </View>
          )}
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
  summaryRow: { flexDirection: 'row', gap: rnSpacing.sm, paddingBottom: rnSpacing['xs-loose'] },
  summaryCard: {
    flex: 1,
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['sm-loose'],
    gap: rnSpacing.xs,
  },
  label: { fontSize: rnType.caption.size },
  value: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  amount: {
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.subtitle.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  status: { fontSize: rnType.label.size },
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
