// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CapabilityMarketScreen — 原生 MCP 能力市场。
 *
 * Web `/capability-market` 接 `GET /api/mcp/capabilities` 并按权限启停能力；
 * App 内不再内嵌该页，用同一接口做原生列表与开关。
 */

import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  disableCapability,
  enableCapability,
  getCapabilities,
  type Capability,
} from '@ihui/api-client/endpoints/mcp'
import { Loading, Tappable, Input } from '@ihui/ui-native'
import { BackChevron } from '@ihui/rn-app'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { rnRadiusFor } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface CapabilityListPayload {
  items?: Capability[]
  total?: number
  categories?: string[]
}

export function CapabilityMarketScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const insets = useSafeAreaInsets()
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [items, setItems] = useState<Capability[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [acting, setActing] = useState('')

  const load = useCallback(async (search: string, cat: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await getCapabilities({ page: 1, page_size: 100, category: cat, q: search })
      if (!res.success || !res.data) throw new Error(res.error ?? '能力列表加载失败')
      const data = res.data as CapabilityListPayload
      setItems(data.items ?? [])
      setCategories(data.categories ?? [])
      setTotal(data.total ?? data.items?.length ?? 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : '能力列表加载失败')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(query, category)
  }, [category, load, query])

  const toggle = useCallback(
    async (cap: Capability) => {
      if (acting) return
      setActing(cap.id)
      try {
        const enable = !cap.enabled
        const res = enable ? await enableCapability(cap.id) : await disableCapability(cap.id)
        if (!res.success) throw new Error(res.error ?? '操作失败')
        await load(query, category)
      } catch (e) {
        setError(e instanceof Error ? e.message : '操作失败')
      } finally {
        setActing('')
      }
    },
    [acting, category, load, query],
  )

  const tk = tokens

  return (
    <View style={[styles.shell, { backgroundColor: tk.surface.bg, paddingTop: insets.top }]}>
      <View style={styles.head}>
        <BackChevron colorScheme={resolvedTheme} onPress={() => navigation.goBack()} label="能力市场" />
        <Text style={[styles.title, { color: tk.text.primary }]}>能力市场</Text>
        <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
          MCP 工具 / 资源 / 提示词，共 {total} 项
        </Text>
        <Input plain
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => setQuery(input)}
          placeholder="搜索能力名或描述"
          placeholderTextColor={tk.text.secondary}
          returnKeyType="search"
          style={[
            styles.search,
            { backgroundColor: tk.surface.inputBg, borderColor: tk.stroke.field, color: tk.text.primary },
          ]}
        />
        {categories.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats}>
            {['', ...categories].map((cat) => (
              <Tappable
                key={cat || 'all'}
                onPress={() => setCategory(cat)}
                style={[
                  styles.cat,
                  {
                    backgroundColor: category === cat ? tk.brand.cta : tk.surface.muted,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <Text style={{ color: category === cat ? tk.brand.ctaForeground : tk.text.secondary }}>
                  {cat || '全部'}
                </Text>
              </Tappable>
            ))}
          </ScrollView>
        ) : null}
      </View>
      {loading ? (
        <View style={styles.center}>
          <Loading size={20} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载能力…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
          <Text style={[styles.retry, { color: tk.text.primary }]} onPress={() => void load(query, category)}>
            重试
          </Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>没有匹配的能力</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {items.map((cap) => (
            <View key={cap.id} style={[styles.card, { backgroundColor: tk.surface.card, borderColor: tk.stroke.subtle }]}>
              <View style={styles.cardHead}>
                <Text style={[styles.name, { color: tk.text.primary }]} numberOfLines={1}>
                  {cap.name}
                </Text>
                <Text style={[styles.badge, { color: tk.text.secondary }]}>
                  {cap.kind === 'tool' ? '工具' : cap.kind === 'resource' ? '资源' : '提示词'}
                </Text>
              </View>
              {cap.description ? (
                <Text style={[styles.desc, { color: tk.text.secondary }]} numberOfLines={2}>
                  {cap.description}
                </Text>
              ) : null}
              <View style={styles.footer}>
                <Text style={[styles.meta, { color: tk.text.secondary }]}>
                  {cap.category || '未分类'} · {cap.health === 'healthy' ? '健康' : cap.health === 'degraded' ? '降级' : '异常'}
                </Text>
                <Tappable
                  disabled={acting === cap.id}
                  onPress={() => void toggle(cap)}
                  style={[
                    styles.toggle,
                    { backgroundColor: cap.enabled ? tk.brand.cta : tk.surface.muted, borderColor: tk.stroke.subtle },
                  ]}
                >
                  <Text style={{ color: cap.enabled ? tk.brand.ctaForeground : tk.text.primary }}>
                    {acting === cap.id ? '处理中…' : cap.enabled ? '已启用' : '启用'}
                  </Text>
                </Tappable>
              </View>
            </View>
          ))}
        </ScrollView>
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
  cats: { gap: 8 },
  cat: { borderRadius: rnRadiusFor.card, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  list: { padding: 16, paddingBottom: 32, gap: 10 },
  card: { borderRadius: rnRadiusFor.card, borderWidth: 1, padding: 14, gap: 6 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 15, fontWeight: '600', flex: 1 },
  badge: { fontSize: 12 },
  desc: { fontSize: 13, lineHeight: 19 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  meta: { fontSize: 12, flex: 1 },
  toggle: { borderRadius: rnRadiusFor.card, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  hint: { fontSize: 14, textAlign: 'center', paddingHorizontal: 24, lineHeight: 21 },
  retry: { fontSize: 14, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
