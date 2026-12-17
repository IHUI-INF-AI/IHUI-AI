// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * EduHistoryScreen — 飞书历史数据归一化结果（原生）。
 *
 * 对齐 Web `/edu/edu-management/history` 六视图：总览/学生/缴费/出勤/食谱/待复核。
 * 同取 `/api/edu-ai-management/history/*`，不内嵌 WebView。
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  eduHistoryAttendance,
  eduHistoryIssues,
  eduHistoryMeals,
  eduHistoryOverview,
  eduHistoryPayments,
  eduHistoryResolveIssue,
  eduHistorySources,
  eduHistoryStudents,
} from '@ihui/api-client'
import { BrandHero, EmptyState, PageShell, getTokens, SegmentedTabs } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { errText } from '../utils/error-text'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type TabKey = 'overview' | 'students' | 'payments' | 'attendance' | 'meals' | 'issues'
type Tokens = ReturnType<typeof getTokens>

interface Overview {
  sourceCount: number
  physicalRows: number
  nonemptyRows: number
  students: number
  enrollments: number
  paymentFacts: number
  acceptedAmount: number
  pendingAmount: number
  pendingCount: number
  attendanceFacts: number
  mealTemplates: number
  openIssues: number
  ignoredIssues: number
  classes: Array<{
    class_name: string
    enrollments: number
    total_fee: string
    paid_amount: string
  }>
  categories: Array<{
    category: string
    sources: number
    physical_rows: number
    nonempty_rows: number
  }>
  latestBatch: { id: string; status: string; finished_at: string | null } | null
}

interface StudentRow {
  student_id: string
  student_name: string
  phone: string | null
  class_name: string
  total_fee: string
  paid_amount: string
  status: string
  attendanceRate: number | null
}

interface PaymentRow {
  id: string
  student_name: string
  class_name: string
  fee_category: string
  fee_item: string
  amount: string
  occurred_on: string | null
  review_status: string
}

interface AttendanceRow {
  id: string
  student_name: string
  class_name: string
  date: string
  status: string
}

interface MealWeek {
  weekIndex: number
  days: Array<{ dayOfWeek: number; meals: Record<string, string[]> }>
}

interface SourceRow {
  id: string
  category: string
  workbook_title: string
  sheet_name: string
  physical_rows: number
  nonempty_rows: number
}

interface IssueRow {
  id: string
  source_sheet: string | null
  source_row_no: number | null
  entity: string
  severity: string
  code: string
  message: string
  status: string
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'overview', label: '总览' },
  { key: 'students', label: '学生' },
  { key: 'payments', label: '缴费' },
  { key: 'attendance', label: '出勤' },
  { key: 'meals', label: '食谱' },
  { key: 'issues', label: '待复核' },
]

const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const MEAL_NAMES: Record<string, string> = {
  breakfast: '早餐',
  snack: '间点',
  lunch: '午餐',
  afternoon_snack: '午点',
  dinner: '晚餐',
}
const CATEGORY_NAMES: Record<string, string> = {
  leads: '招生线索',
  payments: '缴费',
  attendance: '出勤',
  meals: '食谱',
}

function money(value: unknown): string {
  return `¥${Number(value ?? 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`
}

function dateText(value: unknown): string {
  return value ? String(value).slice(0, 10) : '—'
}

export function EduHistoryScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [tab, setTab] = useState<TabKey>('overview')
  const [error, setError] = useState<string | null>(null)

  return (
    <PageShell
      title="飞书历史数据"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      {/* 六个视图是「同一页里的互斥切换」⇒ 用全仓唯一的分段页签件(门 341 S7/S9),
          不再手搓横滑 chip 条:等宽铺满在 6 格时走紧凑档,配色仍是 brand.cta 黑白反转。 */}
      <View style={{ marginTop: rnSpacing.sm }}>
        <SegmentedTabs
          testID="edu-history-switch"
          colorScheme={resolvedTheme}
          value={tab}
          onChange={(id) => {
            setError(null)
            setTab(id as TabKey)
          }}
          items={TABS.map((item) => ({ id: item.key, label: item.label }))}
        />
      </View>
      {tab === 'overview' ? <OverviewTab tk={tk} error={error} setError={setError} /> : null}
      {tab === 'students' ? <StudentsTab tk={tk} error={error} setError={setError} /> : null}
      {tab === 'payments' ? <PaymentsTab tk={tk} error={error} setError={setError} /> : null}
      {tab === 'attendance' ? <AttendanceTab tk={tk} error={error} setError={setError} /> : null}
      {tab === 'meals' ? <MealsTab tk={tk} error={error} setError={setError} /> : null}
      {tab === 'issues' ? <IssuesTab tk={tk} error={error} setError={setError} /> : null}
    </PageShell>
  )
}

function ErrorLine({ text, tk, onRetry }: { text: string; tk: Tokens; onRetry: () => void }) {
  return (
    <Tappable accessibilityRole="button" onPress={onRetry} style={styles.center}>
      <Text style={[styles.meta, { color: tk.text.primary }]}>{text}，点此重试</Text>
    </Tappable>
  )
}

function Section({ title, tk, children }: { title: string; tk: Tokens; children: ReactNode }) {
  return (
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
      <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{title}</Text>
      {children}
    </View>
  )
}

function OverviewTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const [overview, setOverview] = useState<Overview | null>(null)
  const [sources, setSources] = useState<SourceRow[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [o, s] = await Promise.all([
        eduHistoryOverview<Overview>(),
        eduHistorySources<{ list: SourceRow[] }>(),
      ])
      if (!o.success) throw new Error(o.error || '总览加载失败')
      setOverview(o.data ?? null)
      setSources(s.success ? (s.data?.list ?? []) : [])
    } catch (e) {
      setError(errText(e))
    } finally {
      setLoading(false)
    }
  }, [setError])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) {
    return <Text style={[styles.pageHint, { color: tk.text.secondary }]}>加载中…</Text>
  }
  if (error) {
    return <ErrorLine text={error} tk={tk} onRetry={() => void load()} />
  }
  if (!overview) {
    return <EmptyState dense title="暂无数据" colorScheme={resolvedTheme} />
  }

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={'飞书历史数据'}
        style={{ marginBottom: rnSpacing.sm }}
      />
      <View style={styles.grid}>
        {[
          { label: '学生', value: String(overview.students) },
          { label: '在读报名', value: String(overview.enrollments) },
          { label: '缴费事实', value: String(overview.paymentFacts) },
          { label: '已确认金额', value: money(overview.acceptedAmount) },
          { label: '待确认金额', value: money(overview.pendingAmount) },
          { label: '出勤事实', value: String(overview.attendanceFacts) },
          { label: '食谱模板', value: String(overview.mealTemplates) },
          { label: '待复核问题', value: String(overview.openIssues) },
        ].map((item) => (
          <View
            key={item.label}
            style={[
              styles.metric,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.default,
              },
            ]}
          >
            <Text style={[styles.meta, { color: tk.text.secondary }]}>{item.label}</Text>
            <Text style={[styles.metricValue, { color: tk.text.primary }]}>{item.value}</Text>
          </View>
        ))}
      </View>

      <Section title="班级汇总" tk={tk}>
        {overview.classes.length === 0 ? (
          <EmptyState
            bare
            title="暂无班级数据"
            bareSize="caption"
            bareTone="secondary"
            barePadding="sm"
            colorScheme={resolvedTheme}
          />
        ) : (
          overview.classes.map((row) => (
            <View key={row.class_name} style={styles.rowBetween}>
              <Text style={[styles.bodyText, { color: tk.text.primary }]}>{row.class_name}</Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {row.enrollments} 人 · 应收 {money(row.total_fee)} · 已收 {money(row.paid_amount)}
              </Text>
            </View>
          ))
        )}
      </Section>

      <Section title="来源分类" tk={tk}>
        {overview.categories.length === 0 ? (
          <Text style={[styles.meta, { color: tk.text.secondary }]}>暂无来源</Text>
        ) : (
          overview.categories.map((row) => (
            <View key={row.category} style={styles.rowBetween}>
              <Text style={[styles.bodyText, { color: tk.text.primary }]}>
                {CATEGORY_NAMES[row.category] ?? row.category}
              </Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {row.sources} 表 · {row.nonempty_rows}/{row.physical_rows} 行
              </Text>
            </View>
          ))
        )}
      </Section>

      <Section title="原始来源表" tk={tk}>
        {sources.length === 0 ? (
          <Text style={[styles.meta, { color: tk.text.secondary }]}>暂无来源表</Text>
        ) : (
          sources.map((row) => (
            <View
              key={row.id}
              style={[
                styles.itemRow,
                { borderBottomWidth: STROKE_WIDTH.base, borderColor: tk.stroke.default },
              ]}
            >
              <Text style={[styles.bodyText, { color: tk.text.primary }]}>
                {row.workbook_title} / {row.sheet_name}
              </Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {CATEGORY_NAMES[row.category] ?? row.category} · {row.nonempty_rows}/
                {row.physical_rows} 行
              </Text>
            </View>
          ))
        )}
      </Section>
    </ScrollView>
  )
}

function Pager({
  page,
  totalPages,
  total,
  onPage,
  tk,
}: {
  page: number
  totalPages: number
  total: number
  onPage: (page: number) => void
  tk: Tokens
}) {
  return (
    <View style={styles.actionRow}>
      <Action
        label="上一页"
        onPress={() => onPage(Math.max(1, page - 1))}
        tk={tk}
        disabled={page <= 1}
      />
      <Text style={[styles.meta, { color: tk.text.secondary }]}>
        共 {total} 条 · {page}/{totalPages}
      </Text>
      <Action
        label="下一页"
        onPress={() => onPage(Math.min(totalPages, page + 1))}
        tk={tk}
        disabled={page >= totalPages}
      />
    </View>
  )
}

function StudentsTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const [list, setList] = useState<StudentRow[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true)
      setError(null)
      try {
        const r = await eduHistoryStudents<{
          list: StudentRow[]
          total: number
          totalPages: number
        }>({
          page: nextPage,
          pageSize: 20,
        })
        if (!r.success) throw new Error(r.error || '学生加载失败')
        setList(r.data?.list ?? [])
        setPage(nextPage)
        setTotal(r.data?.total ?? 0)
        setTotalPages(r.data?.totalPages ?? 1)
      } catch (e) {
        setError(errText(e))
      } finally {
        setLoading(false)
      }
    },
    [setError],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={'飞书历史数据'}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <ErrorLine text={error} tk={tk} onRetry={() => void load(page)} /> : null}
      {loading ? (
        <Text style={[styles.pageHint, { color: tk.text.secondary }]}>加载中…</Text>
      ) : null}
      {list.map((row) => (
        <Section key={row.student_id} title={row.student_name} tk={tk}>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            {row.class_name} · {row.status} · 出勤率{' '}
            {row.attendanceRate === null ? '—' : `${Math.round(row.attendanceRate * 100)}%`}
          </Text>
          <Text style={[styles.bodyText, { color: tk.text.primary }]}>
            应收 {money(row.total_fee)} · 已收 {money(row.paid_amount)}
          </Text>
          {row.phone ? (
            <Text style={[styles.meta, { color: tk.text.secondary }]}>电话 {row.phone}</Text>
          ) : null}
        </Section>
      ))}
      <Pager
        page={page}
        totalPages={totalPages}
        total={total}
        onPage={(p) => void load(p)}
        tk={tk}
      />
    </ScrollView>
  )
}

function PaymentsTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const [list, setList] = useState<PaymentRow[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [sumAmount, setSumAmount] = useState(0)
  const [loading, setLoading] = useState(true)

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true)
      setError(null)
      try {
        const r = await eduHistoryPayments<{
          list: PaymentRow[]
          total: number
          totalPages: number
          sumAmount: number
        }>({
          page: nextPage,
          pageSize: 20,
          status: 'accepted',
        })
        if (!r.success) throw new Error(r.error || '缴费加载失败')
        setList(r.data?.list ?? [])
        setPage(nextPage)
        setTotal(r.data?.total ?? 0)
        setTotalPages(r.data?.totalPages ?? 1)
        setSumAmount(r.data?.sumAmount ?? 0)
      } catch (e) {
        setError(errText(e))
      } finally {
        setLoading(false)
      }
    },
    [setError],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={'飞书历史数据'}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <ErrorLine text={error} tk={tk} onRetry={() => void load(page)} /> : null}
      <Text style={[styles.pageHint, { color: tk.text.secondary }]}>
        已确认缴费合计 {money(sumAmount)}
      </Text>
      {loading ? (
        <Text style={[styles.pageHint, { color: tk.text.secondary }]}>加载中…</Text>
      ) : null}
      {list.map((row) => (
        <Section key={row.id} title={row.student_name} tk={tk}>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            {row.class_name} · {row.fee_category} · {row.fee_item} · {dateText(row.occurred_on)}
          </Text>
          <Text style={[styles.amount, { color: tk.text.primary }]}>{money(row.amount)}</Text>
        </Section>
      ))}
      <Pager
        page={page}
        totalPages={totalPages}
        total={total}
        onPage={(p) => void load(p)}
        tk={tk}
      />
    </ScrollView>
  )
}

function AttendanceTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const [list, setList] = useState<AttendanceRow[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true)
      setError(null)
      try {
        const r = await eduHistoryAttendance<{
          list: AttendanceRow[]
          total: number
          totalPages: number
        }>({
          page: nextPage,
          pageSize: 20,
        })
        if (!r.success) throw new Error(r.error || '出勤加载失败')
        setList(r.data?.list ?? [])
        setPage(nextPage)
        setTotal(r.data?.total ?? 0)
        setTotalPages(r.data?.totalPages ?? 1)
      } catch (e) {
        setError(errText(e))
      } finally {
        setLoading(false)
      }
    },
    [setError],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={'飞书历史数据'}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <ErrorLine text={error} tk={tk} onRetry={() => void load(page)} /> : null}
      {loading ? (
        <Text style={[styles.pageHint, { color: tk.text.secondary }]}>加载中…</Text>
      ) : null}
      {list.map((row) => (
        <Section key={row.id} title={row.student_name} tk={tk}>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            {row.class_name} · {dateText(row.date)} · {row.status}
          </Text>
        </Section>
      ))}
      <Pager
        page={page}
        totalPages={totalPages}
        total={total}
        onPage={(p) => void load(p)}
        tk={tk}
      />
    </ScrollView>
  )
}

function MealsTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const [weeks, setWeeks] = useState<MealWeek[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await eduHistoryMeals<{ weeks: MealWeek[]; total: number }>()
      if (!r.success) throw new Error(r.error || '食谱加载失败')
      setWeeks(r.data?.weeks ?? [])
    } catch (e) {
      setError(errText(e))
    } finally {
      setLoading(false)
    }
  }, [setError])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={'飞书历史数据'}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <ErrorLine text={error} tk={tk} onRetry={() => void load()} /> : null}
      {loading ? (
        <Text style={[styles.pageHint, { color: tk.text.secondary }]}>加载中…</Text>
      ) : null}
      {weeks.map((week) => (
        <Section key={week.weekIndex} title={`第 ${week.weekIndex + 1} 周`} tk={tk}>
          {week.days.map((day) => (
            <View
              key={day.dayOfWeek}
              style={[
                styles.itemRow,
                { borderBottomWidth: STROKE_WIDTH.base, borderColor: tk.stroke.default },
              ]}
            >
              <Text style={[styles.bodyText, { color: tk.text.primary }]}>
                {DAY_NAMES[day.dayOfWeek] ?? `第 ${day.dayOfWeek} 天`}
              </Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {Object.entries(day.meals)
                  .map(([key, foods]) => `${MEAL_NAMES[key] ?? key}: ${foods.join('、')}`)
                  .join('；')}
              </Text>
            </View>
          ))}
        </Section>
      ))}
    </ScrollView>
  )
}

function IssuesTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const [list, setList] = useState<IssueRow[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await eduHistoryIssues<{ list: IssueRow[]; total: number }>({ status: 'open' })
      if (!r.success) throw new Error(r.error || '待复核加载失败')
      setList(r.data?.list ?? [])
    } catch (e) {
      setError(errText(e))
    } finally {
      setLoading(false)
    }
  }, [setError])

  useEffect(() => {
    void load()
  }, [load])

  const resolve = useCallback(
    async (id: string, status: 'resolved' | 'ignored') => {
      setError(null)
      try {
        const r = await eduHistoryResolveIssue(id, status)
        if (!r.success) throw new Error(r.error || '处理失败')
        await load()
      } catch (e) {
        setError(errText(e))
      }
    },
    [load, setError],
  )

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={'飞书历史数据'}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <ErrorLine text={error} tk={tk} onRetry={() => void load()} /> : null}
      {loading ? (
        <Text style={[styles.pageHint, { color: tk.text.secondary }]}>加载中…</Text>
      ) : null}
      {list.length === 0 && !loading ? (
        <Text style={[styles.pageHint, { color: tk.text.secondary }]}>没有待复核问题</Text>
      ) : null}
      {list.map((row) => (
        <Section key={row.id} title={`${row.entity} · ${row.severity}`} tk={tk}>
          <Text style={[styles.bodyText, { color: tk.text.primary }]}>{row.message}</Text>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            {row.code} · {row.source_sheet ?? '—'}{' '}
            {row.source_row_no ? `第 ${row.source_row_no} 行` : ''}
          </Text>
          <View style={styles.actionRow}>
            <Action
              label="确认处理"
              onPress={() => void resolve(row.id, 'resolved')}
              tk={tk}
              primary
            />
            <Action label="忽略" onPress={() => void resolve(row.id, 'ignored')} tk={tk} />
          </View>
        </Section>
      ))}
    </ScrollView>
  )
}

function Action({
  label,
  onPress,
  primary,
  disabled,
}: {
  label: string
  onPress: () => void
  tk?: Tokens
  primary?: boolean
  disabled?: boolean
}) {
  return (
    <Button
      variant={primary ? 'default' : 'secondary'}
      size="sm"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
    >
      {label}
    </Button>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  pageHint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingVertical: rnSpacing.md,
    textAlign: 'center',
  },
  center: { alignItems: 'center', paddingVertical: rnSpacing.sm },
  card: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing.sm,
    padding: rnSpacing.md,
  },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  bodyText: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  meta: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
  amount: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  rowBetween: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  itemRow: { gap: rnSpacing.xs, paddingVertical: rnSpacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
  metric: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, width: '48%' },
  metricValue: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.xs,
    justifyContent: 'space-between',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
