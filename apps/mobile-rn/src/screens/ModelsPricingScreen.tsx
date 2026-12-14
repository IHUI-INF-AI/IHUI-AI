// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ModelsPricingScreen — 原生模型价目表。
 *
 * Web 端 `/models-pricing` 是公开售卖页；App 内不再用 WebView 内嵌，改为原生列表，
 * 数据仍走同一公开端点 `GET /ai-pricing`（与 web 完全同源）。
 */

import { useCallback, useEffect, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { formatPrice } from '@ihui/shared/utils/format'
import { Loading, Input } from '@ihui/ui-native'
import { BackChevron } from '@ihui/rn-app'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { rnRadiusFor } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface PricingRow {
  id: string
  modelId: string
  inputPrice: number
  outputPrice: number
  currency: 'CNY' | 'USD'
  vendorLabel?: string
  billingMode?: 'token' | 'per_call' | 'per_image' | 'per_video' | null
  perUnitPrice?: number | null
  videoUnit?: string | null
}

const PAGE_SIZE = 60

function money(cents: number, currency: 'CNY' | 'USD'): string {
  const symbol = currency === 'USD' ? '$' : '¥'
  return `${symbol}${formatPrice(cents)}`
}

function priceText(row: PricingRow): string {
  if (row.billingMode === 'per_call' && row.perUnitPrice) return `${money(row.perUnitPrice, row.currency)} / 次`
  if (row.billingMode === 'per_image' && row.perUnitPrice) return `${money(row.perUnitPrice, row.currency)} / 张`
  if (row.billingMode === 'per_video' && row.perUnitPrice)
    return `${money(row.perUnitPrice, row.currency)} / ${row.videoUnit === 'second' ? '秒' : '次'}`
  return `输入 ${money(row.inputPrice * 10, row.currency)} / 输出 ${money(row.outputPrice * 10, row.currency)}（每百万 token）`
}

export function ModelsPricingScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const insets = useSafeAreaInsets()
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<PricingRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (targetPage: number, search: string, replace: boolean) => {
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams({ page: String(targetPage), pageSize: String(PAGE_SIZE) })
      if (search.trim()) qs.set('search', search.trim())
      const res = await fetchApi<{ list?: PricingRow[]; total?: number }>(`/ai-pricing?${qs.toString()}`)
      if (!res.success || !res.data?.list) throw new Error(res.error ?? '价目表加载失败')
      setRows((prev) => (replace ? res.data!.list! : [...prev, ...res.data!.list!]))
      setTotal(typeof res.data.total === 'number' ? res.data.total : res.data.list.length)
      setPage(targetPage)
    } catch (e) {
      setError(e instanceof Error ? e.message : '价目表加载失败')
      if (replace) setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(1, query, true)
  }, [load, query])

  const tk = tokens

  return (
    <View style={[styles.shell, { backgroundColor: tk.surface.bg, paddingTop: insets.top }]}>
      <View style={styles.head}>
        <BackChevron colorScheme={resolvedTheme} onPress={() => navigation.goBack()} label="模型价目表" />
        <Text style={[styles.title, { color: tk.text.primary }]}>模型价目表</Text>
        <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
          公开售价与上游倍率，共 {total} 个模型
        </Text>
        <Input plain
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => setQuery(input)}
          placeholder="搜索模型，如 kimi / glm"
          placeholderTextColor={tk.text.secondary}
          returnKeyType="search"
          style={[
            styles.search,
            { backgroundColor: tk.surface.inputBg, borderColor: tk.stroke.field, color: tk.text.primary },
          ]}
        />
      </View>

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <Loading size={20} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载价目表…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
          <Text style={[styles.retry, { color: tk.text.primary }]} onPress={() => void load(1, query, true)}>
            重试
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && rows.length < total) void load(page + 1, query, false)
          }}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: tk.surface.card, borderColor: tk.stroke.subtle }]}>
              <View style={styles.cardHead}>
                <Text style={[styles.model, { color: tk.text.primary }]} numberOfLines={1}>
                  {item.modelId}
                </Text>
                {item.vendorLabel ? (
                  <Text style={[styles.vendor, { color: tk.text.secondary }]}>{item.vendorLabel}</Text>
                ) : null}
              </View>
              <Text style={[styles.price, { color: tk.text.primary }]}>{priceText(item)}</Text>
            </View>
          )}
          ListFooterComponent={
            loading && rows.length > 0 ? <Loading size={20} color={tk.text.secondary} /> : null
          }
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 13 },
  search: { height: 40, borderRadius: rnRadiusFor.card, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  list: { paddingHorizontal: 16, paddingBottom: 32, gap: 10 },
  card: { borderRadius: rnRadiusFor.card, borderWidth: 1, padding: 14, gap: 6 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  model: { fontSize: 15, fontWeight: '600', flex: 1 },
  vendor: { fontSize: 12 },
  price: { fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  hint: { fontSize: 14 },
  retry: { fontSize: 14, fontWeight: '600' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
