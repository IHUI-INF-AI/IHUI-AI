// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentKanbanScreen — Agent 任务看板(原生)。
 *
 * 对应 Web `/agent-kanban`:按六态列浏览任务、流转任务状态。
 * 同源端点 `/api/agents/kanban/tasks`(GET 列表 / POST :id/transition 流转),
 * 触屏不做 HTML5 拖拽,以「选目标状态」替代拖放,判定仍由服务端 transition 规则给出。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { GlassPage, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadius, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const STATUSES = [
  'triage',
  'todo',
  'ready',
  'in_progress',
  'blocked',
  'cancelled',
  'execution_failed',
  'quota_exceeded',
  'preempted',
  'done',
] as const

type TaskStatus = (typeof STATUSES)[number]

const STATUS_LABEL: Record<TaskStatus, string> = {
  triage: '待分诊',
  todo: '待办',
  ready: '就绪',
  in_progress: '进行中',
  blocked: '受阻',
  cancelled: '已取消',
  execution_failed: '执行失败',
  quota_exceeded: '配额超限',
  preempted: '被抢占',
  done: '已完成',
}

interface KanbanTaskRow {
  id: string
  name: string
  description?: string | null
  status: TaskStatus | string
  priority: number
  updatedAt?: string | null
}

export function AgentKanbanScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [filter, setFilter] = useState<'all' | TaskStatus>('all')
  const [tasks, setTasks] = useState<KanbanTaskRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const qs = filter === 'all' ? '' : `?status=${filter}`
      const res = await fetchApi<KanbanTaskRow[]>(`/api/agents/kanban/tasks${qs}`)
      if (!res.success) throw new Error(res.error || '任务加载失败')
      setTasks(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : '任务加载失败')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    void load()
  }, [load])

  const move = useCallback(
    async (taskId: string, toStatus: TaskStatus) => {
      setBusyId(taskId)
      setError(null)
      try {
        const res = await fetchApi(`/api/agents/kanban/tasks/${encodeURIComponent(taskId)}/transition`, {
          method: 'POST',
          body: JSON.stringify({ taskId, toStatus }),
        })
        if (!res.success) throw new Error(res.error || '流转被拒绝')
        setMovingId(null)
        await load()
      } catch (e) {
        setError(e instanceof Error ? e.message : '流转失败')
      } finally {
        setBusyId(null)
      }
    },
    [load],
  )

  return (
    <GlassPage title="Agent 看板" onBack={() => navigation.goBack()} backLabel="返回" colorScheme={resolvedTheme}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          按状态浏览 Agent 任务。点「流转」选目标状态,合法性由服务端判定。
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(['all', ...STATUSES] as const).map((s) => {
            const active = filter === s
            return (
              <Tappable
                key={s}
                onPress={() => setFilter(s)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? tk.brand.cta : tk.surface.muted,
                    borderColor: active ? tk.brand.cta : tk.stroke.default,
                  },
                ]}
              >
                <Text style={{ color: active ? tk.brand.ctaForeground : tk.text.secondary, fontSize: rnType.caption.size }}>
                  {s === 'all' ? '全部' : STATUS_LABEL[s]}
                </Text>
              </Tappable>
            )
          })}
        </ScrollView>

        {error ? (
          <View style={[styles.banner, { backgroundColor: tk.surface.card, borderColor: tk.danger.DEFAULT }]}>
            <Text style={{ color: tk.danger.DEFAULT }}>{error}</Text>
          </View>
        ) : null}
        {loading ? <ActivityIndicator color={tk.brand.DEFAULT} /> : null}
        {!loading && tasks.length === 0 ? (
          <Text style={{ color: tk.text.secondary }}>这个状态下还没有任务。</Text>
        ) : null}

        {tasks.map((task) => {
          const status = STATUSES.includes(task.status as TaskStatus) ? (task.status as TaskStatus) : null
          return (
            <View
              key={task.id}
              style={[styles.card, { backgroundColor: tk.surface.card, borderColor: tk.stroke.default }]}
            >
              <View style={styles.headRow}>
                <Text style={{ color: tk.text.primary, flex: 1, fontSize: rnType.bodySm.size, fontWeight: FONT_WEIGHTS.semibold }}>
                  {task.name}
                </Text>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  P{task.priority ?? 0}
                </Text>
              </View>
              <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                {status ? STATUS_LABEL[status] : task.status}
              </Text>
              {task.description ? (
                <Text numberOfLines={2} style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  {task.description}
                </Text>
              ) : null}

              <Tappable
                onPress={() => setMovingId(movingId === task.id ? null : task.id)}
                style={[styles.action, { backgroundColor: tk.surface.muted, borderColor: tk.stroke.default }]}
              >
                <Text style={{ color: tk.text.primary }}>{movingId === task.id ? '收起' : '流转'}</Text>
              </Tappable>

              {movingId === task.id ? (
                <View style={styles.chips}>
                  {STATUSES.filter((s) => s !== status).map((s) => (
                    <Tappable
                      key={s}
                      disabled={busyId === task.id}
                      onPress={() => void move(task.id, s)}
                      style={[styles.chip, { backgroundColor: tk.surface.inputBg, borderColor: tk.stroke.field }]}
                    >
                      <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                        {STATUS_LABEL[s]}
                      </Text>
                    </Tappable>
                  ))}
                </View>
              ) : null}
            </View>
          )
        })}

        <Tappable
          onPress={() => void load()}
          style={[styles.action, { backgroundColor: tk.surface.muted, borderColor: tk.stroke.default }]}
        >
          <Text style={{ color: tk.text.primary }}>刷新</Text>
        </Tappable>
      </ScrollView>
    </GlassPage>
  )
}

const styles = StyleSheet.create({
  body: { gap: rnSpacing.md, padding: rnSpacing.lg, paddingBottom: rnSpacing['4xl'] },
  lead: { fontSize: rnType.bodySm.size, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: { borderRadius: rnRadiusFor.chip, borderWidth: 1, paddingHorizontal: rnSpacing.sm, paddingVertical: rnSpacing['2xs'] },
  card: { borderRadius: rnRadiusFor.card, borderWidth: 1, gap: rnSpacing['2xs'], padding: rnSpacing.md },
  headRow: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.xs },
  banner: { borderRadius: rnRadius.md, borderWidth: 1, padding: rnSpacing.sm },
  action: { alignItems: 'center', borderRadius: rnRadius.md, borderWidth: 1, marginTop: rnSpacing.xs, paddingVertical: rnSpacing.xs },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
