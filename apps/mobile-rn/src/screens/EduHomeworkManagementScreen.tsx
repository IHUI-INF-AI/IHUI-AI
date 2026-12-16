// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * EduHomeworkManagementScreen — 原生教务作业管理。
 *
 * 与 Web `/edu/edu-management/homework` 同源：
 * eduTermList / eduClassList / eduHomeworkSubmissionStats / eduHomeworkSubmissionList。
 * App 侧聚焦任课老师查看：学期 → 班级 → 提交统计 → 提交清单（状态筛选）。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Loading, Tappable } from '@ihui/ui-native'
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  eduClassList,
  eduHomeworkSubmissionList,
  eduHomeworkSubmissionStats,
  eduTermList,
} from '@ihui/api-client'
import { BackChevron, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Status = '' | 'submitted' | 'graded' | 'late' | 'resubmit'

interface Term {
  id: string
  name: string
  isCurrent?: boolean
}
interface EduClass {
  id: string
  name: string
}
interface Stats {
  totalSubmissions?: number
  gradedCount?: number
  averageScore?: number | null
  completionRate?: number | null
}
interface Submission {
  id: string
  studentName: string
  content: string
  status: string
  score: number | null
  comment: string | null
  submittedAt: string
}

const STATUS_LABEL: Record<string, string> = {
  submitted: '已提交',
  graded: '已批改',
  late: '迟交',
  resubmit: '需重交',
}

function dateText(value: string): string {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('zh-CN')
}

export function EduHomeworkManagementScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [terms, setTerms] = useState<Term[]>([])
  const [classes, setClasses] = useState<EduClass[]>([])
  const [termId, setTermId] = useState('')
  const [classId, setClassId] = useState('')
  const [status, setStatus] = useState<Status>('')
  const [stats, setStats] = useState<Stats>({})
  const [items, setItems] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void eduTermList<{ list?: Term[] }>()
      .then((res) => {
        if (cancelled || !res.success) return
        const list = res.data?.list ?? []
        setTerms(list)
        const current = list.find((term) => term.isCurrent) ?? list[0]
        if (current) setTermId(current.id)
      })
      .catch(() => setError('学期加载失败'))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!termId) return
    let cancelled = false
    void eduClassList<{ list?: EduClass[] }>({ termId })
      .then((res) => {
        if (cancelled || !res.success) return
        const list = res.data?.list ?? []
        setClasses(list)
        setClassId(list[0]?.id ?? '')
      })
      .catch(() => setError('班级加载失败'))
    return () => {
      cancelled = true
    }
  }, [termId])

  const load = useCallback(async () => {
    if (!classId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [statsRes, listRes] = await Promise.all([
        eduHomeworkSubmissionStats<Stats>({ classId }),
        eduHomeworkSubmissionList<{ list?: Submission[] }>({
          classId,
          status: status || undefined,
        }),
      ])
      if (!statsRes.success) throw new Error(statsRes.error || '统计加载失败')
      if (!listRes.success) throw new Error(listRes.error || '作业清单加载失败')
      setStats(statsRes.data ?? {})
      setItems(
        (listRes.data?.list ?? []).filter(
          (item) => !(item as Submission & { deletedAt?: string }).deletedAt,
        ),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : '作业数据加载失败')
    } finally {
      setLoading(false)
    }
  }, [classId, status])

  useEffect(() => {
    void load()
  }, [load])

  const tk = tokens
  const classChips = useMemo(() => classes, [classes])
  const filters: { value: Status; label: string }[] = [
    { value: '', label: '全部' },
    { value: 'submitted', label: '已提交' },
    { value: 'graded', label: '已批改' },
    { value: 'late', label: '迟交' },
    { value: 'resubmit', label: '需重交' },
  ]

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="作业管理"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>作业管理</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            按学期/班级查看提交统计与作业清单
          </Text>
        </PageShell.Header>
      }
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.termRow}
      >
        {terms.map((term) => {
          const active = term.id === termId
          return (
            <Tappable
              key={term.id}
              onPress={() => setTermId(term.id)}
              style={[
                styles.chip,
                {
                  borderWidth: 1,
                  borderColor: active ? tk.brandAccent.deep : tk.stroke.subtle,
                  backgroundColor: active ? tk.brand.cta : 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  color: active ? tk.brand.ctaForeground : tk.text.secondary,
                  fontSize: rnType.label.size,
                }}
              >
                {term.name}
              </Text>
            </Tappable>
          )
        })}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.termRow}
      >
        {classChips.map((item) => {
          const active = item.id === classId
          return (
            <Tappable
              key={item.id}
              onPress={() => setClassId(item.id)}
              style={[
                styles.chip,
                {
                  borderWidth: 1,
                  borderColor: active ? tk.brandAccent.deep : tk.stroke.subtle,
                  backgroundColor: active ? tk.brand.cta : 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  color: active ? tk.brand.ctaForeground : tk.text.secondary,
                  fontSize: rnType.label.size,
                }}
              >
                {item.name}
              </Text>
            </Tappable>
          )
        })}
      </ScrollView>
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载作业数据…</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.summaryRow}>
              {[
                { label: '提交总数', value: stats.totalSubmissions ?? 0 },
                { label: '已批改', value: stats.gradedCount ?? 0 },
                { label: '平均分', value: stats.averageScore ?? '-' },
                {
                  label: '完成率',
                  value: stats.completionRate != null ? `${stats.completionRate}%` : '-',
                },
              ].map((card) => (
                <View
                  key={card.label}
                  style={[
                    styles.summaryCard,
                    {
                      borderWidth: 1,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text style={[styles.label, { color: tk.text.secondary }]}>{card.label}</Text>
                  <Text style={[styles.value, { color: tk.text.primary }]}>{card.value}</Text>
                </View>
              ))}
            </View>
          }
          ListEmptyComponent={
            <Text style={[styles.hint, { color: tk.text.secondary }]}>
              {error || '这个班级还没有作业提交'}
            </Text>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.subtle },
              ]}
            >
              <View style={styles.row}>
                <Text style={[styles.name, { color: tk.text.primary }]}>{item.studentName}</Text>
                <Text style={[styles.status, { color: tk.text.secondary }]}>
                  {STATUS_LABEL[item.status] ?? item.status}
                </Text>
              </View>
              <Text style={[styles.detail, { color: tk.text.secondary }]} numberOfLines={3}>
                {item.content}
              </Text>
              <Text style={[styles.detail, { color: tk.text.secondary }]}>
                提交于 {dateText(item.submittedAt)}
                {item.score != null ? ` · 得分 ${item.score}` : ''}
                {item.comment ? ` · ${item.comment}` : ''}
              </Text>
            </View>
          )}
          ListFooterComponent={
            <View style={styles.chipRow}>
              {filters.map((item) => {
                const active = item.value === status
                return (
                  <Tappable
                    key={item.value || 'all'}
                    onPress={() => setStatus(item.value)}
                    style={[
                      styles.chip,
                      {
                        borderWidth: 1,
                        borderColor: active ? tk.brandAccent.deep : tk.stroke.subtle,
                        backgroundColor: active ? tk.brand.cta : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? tk.brand.ctaForeground : tk.text.secondary,
                        fontSize: rnType.label.size,
                        lineHeight: rnType.label.lineHeight,
                      }}
                    >
                      {item.label}
                    </Text>
                  </Tappable>
                )
              })}
            </View>
          }
        />
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: {
    paddingHorizontal: rnSpacing.lg,
    paddingBottom: rnSpacing['xs-loose'],
    gap: rnSpacing.xs,
  },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.label.size },
  termRow: {
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing['xs-loose'],
    gap: rnSpacing.sm,
  },
  chip: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['xs-loose'],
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
  name: {
    flex: 1,
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  status: { fontSize: rnType.label.size },
  detail: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm, paddingTop: rnSpacing.sm },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    lineHeight: rnType.body.lineHeight,
    paddingTop: rnSpacing['2xl'],
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
