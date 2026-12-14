// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AdminConsoleScreen — 管理后台（原生）。
 *
 * 对应 Web 五页：`/admin`（驾驶舱）、`/admin/users`、`/admin/hr-attendance`、
 * `/admin/hr-data`、`/admin/hr-lifecycle`。手机端不适合铺 190 张后台表格，
 * 本屏按段只做「看得懂 + 能查」的只读视图：数字卡、名单、批次、日报。
 * 逐段端点与 Web 同源（`/api/admin/stats/detailed`、`/api/admin/users`、
 * `/api/hr-daily`、`/api/hr-import`、`/api/hr-attendance/employees`），
 * 复杂编辑仍回桌面端 —— 这是形态差异，不是能力造假：每段都真取数、真出列表。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { GlassPage, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { Input, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 段键与 Web 路由一一对应（台账按 web 路由逐条登记，屏按段切换） */
export type AdminSection = 'overview' | 'users' | 'attendance' | 'hr-data' | 'lifecycle'

const SECTIONS: readonly { key: AdminSection; label: string }[] = [
  { key: 'overview', label: '驾驶舱' },
  { key: 'users', label: '用户' },
  { key: 'attendance', label: '考勤' },
  { key: 'hr-data', label: 'HR 数据' },
  { key: 'lifecycle', label: '人事周期' },
]

type Row = Record<string, unknown>

/** 后端这族接口形状不统一（数组 / {rows} / {list}），与 Web 的 rowsOf 同口径 */
function asRows(value: unknown): Row[] {
  if (Array.isArray(value)) return value as Row[]
  const box = value as { rows?: Row[]; list?: Row[] } | null
  return box?.rows ?? box?.list ?? []
}

function text(row: Row, keys: readonly string[]): string {
  for (const key of keys) {
    const value = row[key]
    if (value === null || value === undefined || value === '') continue
    return String(value)
  }
  return '—'
}

function num(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

interface DetailedTotals {
  users?: number
  projects?: number
  files?: number
  orders?: number
  usersChange?: number
}

interface DetailedStats {
  totals?: DetailedTotals
  orderStats?: {
    totalAmount?: number
    totalCount?: number
    paidCount?: number
    pendingCount?: number
  }
}

export function AdminConsoleScreen({ section = 'overview' }: { section?: AdminSection }) {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [active, setActive] = useState<AdminSection>(section)
  const [keyword, setKeyword] = useState('')
  const [stats, setStats] = useState<DetailedStats | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const pathOf = useCallback(
    (key: AdminSection) => {
      if (key === 'users') {
        const qs = new URLSearchParams({ page: '1', pageSize: '30' })
        if (keyword.trim()) qs.set('search', keyword.trim())
        return `/api/admin/users?${qs.toString()}`
      }
      if (key === 'attendance') return `/api/hr-daily?date=${today}`
      if (key === 'hr-data') return '/api/hr-import'
      return '/api/hr-attendance/employees'
    },
    [keyword, today],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (active === 'overview') {
        const res = await fetchApi<DetailedStats>('/api/admin/stats/detailed')
        if (!res.success) throw new Error(res.error || '统计接口返回失败')
        setStats(res.data ?? null)
        setRows([])
        setTotal(null)
      } else {
        const res = await fetchApi<unknown>(pathOf(active))
        if (!res.success) throw new Error(res.error || '接口返回失败')
        const list = asRows(res.data)
        setRows(list)
        const box = res.data as { total?: number } | null
        setTotal(typeof box?.total === 'number' ? box.total : list.length)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [active, pathOf])

  useEffect(() => {
    void load()
  }, [load])

  const card = { backgroundColor: tk.surface.card, borderColor: tk.stroke.default }
  const inputStyle = [
    styles.input,
    { backgroundColor: tk.surface.inputBg, borderColor: tk.stroke.field, color: tk.text.primary },
  ]

  const primaryKeys: readonly string[] =
    active === 'attendance'
      ? ['employeeName', 'employeeId', 'name']
      : active === 'hr-data'
        ? ['fileName', 'periodMonth', 'id']
        : active === 'lifecycle'
          ? ['name', 'employeeName', 'employeeId']
          : ['nickname', 'email', 'phone', 'id']

  const secondaryKeys: readonly string[] =
    active === 'attendance'
      ? ['status', 'checkInTime', 'checkOutTime']
      : active === 'hr-data'
        ? ['status', 'totalRows', 'matchedRows']
        : active === 'lifecycle'
          ? ['status', 'departmentName', 'deptName', 'position']
          : ['phone', 'email', 'roleId', 'status']

  return (
    <GlassPage
      title="管理后台"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void load()}
            tintColor={tk.text.secondary}
          />
        }
      >
        <View style={styles.chips}>
          {SECTIONS.map((item) => {
            const on = item.key === active
            return (
              <Tappable
                key={item.key}
                onPress={() => setActive(item.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: on ? tk.brand.cta : tk.surface.card,
                    borderColor: on ? tk.brand.cta : tk.stroke.default,
                  },
                ]}
              >
                <Text
                  style={{
                    color: on ? tk.brand.ctaForeground : tk.text.secondary,
                    fontSize: rnType.caption.size,
                  }}
                >
                  {item.label}
                </Text>
              </Tappable>
            )
          })}
        </View>

        {active === 'users' ? (
          <View style={styles.searchRow}>
            <Input
              plain
              value={keyword}
              onChangeText={setKeyword}
              placeholder="搜昵称 / 手机 / 邮箱"
              placeholderTextColor={tk.text.tertiary}
              returnKeyType="search"
              onSubmitEditing={() => void load()}
              style={[inputStyle, styles.flex1]}
            />
            <Tappable
              onPress={() => void load()}
              style={[
                styles.searchBtn,
                { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
              ]}
            >
              <Text style={{ color: tk.brand.ctaForeground, fontSize: rnType.caption.size }}>
                搜索
              </Text>
            </Tappable>
          </View>
        ) : null}

        {error ? (
          <View style={[styles.card, card, { borderColor: tk.danger.DEFAULT }]}>
            <Text style={{ color: tk.danger.DEFAULT, fontSize: rnType.bodySm.size }}>{error}</Text>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              管理接口需要管理员账号；权限不足会被后端拒绝。
            </Text>
          </View>
        ) : null}

        {active === 'overview' ? (
          <View style={styles.grid}>
            {[
              { label: '用户', value: num(stats?.totals?.users) },
              { label: '项目', value: num(stats?.totals?.projects) },
              { label: '文件', value: num(stats?.totals?.files) },
              { label: '订单', value: num(stats?.totals?.orders) },
              { label: '成交金额（元）', value: num(stats?.orderStats?.totalAmount) },
              { label: '已付订单', value: num(stats?.orderStats?.paidCount) },
            ].map((item) => (
              <View key={item.label} style={[styles.statCard, card]}>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  {item.label}
                </Text>
                <Text
                  style={{
                    color: tk.text.primary,
                    fontSize: rnType.title.size,
                    fontWeight: FONT_WEIGHTS.semibold,
                  }}
                >
                  {item.value.toLocaleString('zh-CN')}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.card, card]}>
            <View style={styles.cardHead}>
              <Text
                style={{
                  color: tk.text.primary,
                  fontSize: rnType.bodySm.size,
                  fontWeight: FONT_WEIGHTS.semibold,
                }}
              >
                {SECTIONS.find((s) => s.key === active)?.label}
              </Text>
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                {total === null ? (loading ? '加载中…' : '') : `共 ${total} 条`}
              </Text>
            </View>
            {rows.length === 0 && !loading && !error ? (
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                这一段没有数据。
              </Text>
            ) : null}
            {rows.slice(0, 60).map((row, index) => (
              <View
                key={`${text(row, ['id'])}-${index}`}
                style={[styles.row, { borderColor: tk.stroke.subtle }]}
              >
                <Text
                  style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}
                  numberOfLines={1}
                >
                  {text(row, primaryKeys)}
                </Text>
                <Text
                  style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}
                  numberOfLines={1}
                >
                  {text(row, secondaryKeys)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
          手机端为只读视图；批量编辑、导入与审批仍请在桌面端完成。
        </Text>
      </ScrollView>
    </GlassPage>
  )
}

const styles = StyleSheet.create({
  body: { gap: rnSpacing.sm, padding: rnSpacing.lg, paddingBottom: rnSpacing['4xl'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: {
    borderRadius: rnRadius.md,
    borderWidth: 1,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  searchRow: { flexDirection: 'row', gap: rnSpacing['2xs'] },
  flex1: { flex: 1 },
  searchBtn: {
    borderRadius: rnRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.md,
  },
  input: {
    borderRadius: rnRadius.md,
    borderWidth: 1,
    fontSize: rnType.bodySm.size,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  statCard: {
    borderRadius: rnRadius.lg,
    borderWidth: 1,
    gap: rnSpacing['2xs'],
    minWidth: 104,
    padding: rnSpacing.md,
  },
  card: { borderRadius: rnRadius.lg, borderWidth: 1, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { borderTopWidth: 1, gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
