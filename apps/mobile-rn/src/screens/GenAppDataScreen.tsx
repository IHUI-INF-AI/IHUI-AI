// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GenAppDataScreen — 生成式应用的原生数据管理页。
 *
 * 对应 Web `/apps/[appId]/data/[collectionKey]`：同一 `GET /api/gen-apps/:id/records` 取数，
 * 数据管理员可在 App 内直接审核通过/驳回；不打开 Web 数据工作台。
 */

import { useCallback, useEffect, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { Loading, Tappable } from '@ihui/ui-native'
import { BackChevron, PageShell } from '@ihui/rn-app'
import {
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
type Route = {
  key: string
  name: string
  params?: { appId?: string; collectionKey?: string; title?: string; collectionName?: string }
}

interface GenAppRecord {
  id: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  data: Record<string, unknown>
  submitterId?: string | null
  createdAt?: string
}

interface RecordListPayload {
  items?: GenAppRecord[]
  total?: number
  canManage?: boolean
}

const PAGE_SIZE = 20

function valueText(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export function GenAppDataScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const { resolvedTheme } = useTheme()
  const params = route.params ?? {}
  const [items, setItems] = useState<GenAppRecord[]>([])
  const [total, setTotal] = useState(0)
  const [canManage, setCanManage] = useState(false)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [acting, setActing] = useState('')

  const load = useCallback(
    async (targetPage: number, replace: boolean) => {
      if (!params.appId || !params.collectionKey) {
        setError('缺少应用或数据表标识')
        setLoading(false)
        return
      }
      setLoading(true)
      setError('')
      try {
        const qs = new URLSearchParams({
          collection: params.collectionKey,
          page: String(targetPage),
          pageSize: String(PAGE_SIZE),
        })
        const res = await fetchApi<RecordListPayload>(
          `/api/gen-apps/${encodeURIComponent(params.appId)}/records?${qs.toString()}`,
        )
        if (!res.success || !res.data?.items) throw new Error(res.error ?? '记录加载失败')
        setItems((prev) => (replace ? res.data!.items! : [...prev, ...res.data!.items!]))
        setTotal(res.data.total ?? res.data.items.length)
        setCanManage(Boolean(res.data.canManage))
        setPage(targetPage)
      } catch (e) {
        setError(e instanceof Error ? e.message : '记录加载失败')
        if (replace) setItems([])
      } finally {
        setLoading(false)
      }
    },
    [params.appId, params.collectionKey],
  )

  useEffect(() => {
    void load(1, true)
  }, [load])

  const review = useCallback(
    async (record: GenAppRecord, status: 'approved' | 'rejected') => {
      if (!params.appId) return
      setActing(record.id)
      try {
        const res = await fetchApi(
          `/api/gen-apps/${encodeURIComponent(params.appId)}/records/${encodeURIComponent(record.id)}`,
          { method: 'PATCH', body: JSON.stringify({ status }) },
        )
        if (!res.success) throw new Error(res.error ?? '审核失败')
        await load(1, true)
      } catch (e) {
        setError(e instanceof Error ? e.message : '审核失败')
      } finally {
        setActing('')
      }
    },
    [load, params.appId],
  )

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
            label={params.collectionName || params.title || '数据管理'}
          />
          <Text style={[styles.title, { color: tk.text.primary }]} numberOfLines={1}>
            {params.collectionName || params.title || '数据管理'}
          </Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            共 {total} 条记录{canManage ? '，你是数据管理员' : ''}
          </Text>
        </PageShell.Header>
      }
    >
      {loading && items.length === 0 ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载记录…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
          <Text
            style={[styles.retry, { color: tk.text.primary }]}
            onPress={() => void load(1, true)}
          >
            重试
          </Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>这个数据表还没有记录</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && items.length < total) void load(page + 1, false)
          }}
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.subtle },
              ]}
            >
              <View style={styles.cardHead}>
                <Text style={[styles.recordId, { color: tk.text.secondary }]} numberOfLines={1}>
                  {item.id}
                </Text>
                <Text style={[styles.status, { color: tk.text.secondary }]}>
                  {item.status === 'approved'
                    ? '已通过'
                    : item.status === 'rejected'
                      ? '已驳回'
                      : item.status === 'pending'
                        ? '待审核'
                        : '已取消'}
                </Text>
              </View>
              {Object.entries(item.data ?? {}).map(([key, value]) => (
                <View key={key} style={styles.field}>
                  <Text style={[styles.fieldKey, { color: tk.text.secondary }]}>{key}</Text>
                  <Text style={[styles.fieldValue, { color: tk.text.primary }]} numberOfLines={2}>
                    {valueText(value)}
                  </Text>
                </View>
              ))}
              {canManage && item.status === 'pending' ? (
                <View style={styles.actions}>
                  <Tappable
                    disabled={acting === item.id}
                    onPress={() => void review(item, 'approved')}
                    style={[styles.action, { backgroundColor: tk.brand.cta }]}
                  >
                    <Text style={{ color: tk.brand.ctaForeground }}>
                      {acting === item.id ? '处理中…' : '通过'}
                    </Text>
                  </Tappable>
                  <Tappable
                    disabled={acting === item.id}
                    onPress={() => void review(item, 'rejected')}
                    style={[
                      styles.action,
                      {
                        backgroundColor: tk.surface.muted,
                        borderWidth: 1,
                        borderColor: tk.stroke.subtle,
                      },
                    ]}
                  >
                    <Text style={{ color: tk.text.primary }}>驳回</Text>
                  </Tappable>
                </View>
              ) : null}
            </View>
          )}
          ListFooterComponent={
            loading && items.length > 0 ? (
              <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
            ) : null
          }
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
  subtitle: { fontSize: rnType.bodySm.size },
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
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.sm },
  recordId: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, flex: 1 },
  status: { fontSize: rnType.label.size },
  field: { gap: rnSpacing['2xs'] },
  fieldKey: { fontSize: rnType.caption.size },
  fieldValue: { fontSize: rnType.body.size },
  actions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing.xs },
  action: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing['md-loose'],
    paddingVertical: rnSpacing.sm,
  },
  hint: { ...rnType.body, textAlign: 'center', paddingHorizontal: rnSpacing['2xl'] },
  retry: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
