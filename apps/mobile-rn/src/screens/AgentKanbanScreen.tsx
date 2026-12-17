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
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, CategoryMenu, PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Loading, Tappable } from '@ihui/ui-native'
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
        const res = await fetchApi(
          `/api/agents/kanban/tasks/${encodeURIComponent(taskId)}/transition`,
          {
            method: 'POST',
            body: JSON.stringify({ taskId, toStatus }),
          },
        )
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
    <PageShell
      title="Agent 看板"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
      actions={
        /* 页面级状态筛选统一放页头右侧动作槽 */
        <CategoryMenu
          items={[
            { id: 'all', label: '全部' },
            ...STATUSES.map((s) => ({ id: s, label: STATUS_LABEL[s] })),
          ]}
          selectedId={filter}
          onSelect={(id) => setFilter(id as 'all' | TaskStatus)}
          colorScheme={resolvedTheme}
          placeholder="全部状态"
          testID="agent-kanban-status"
        />
      }
    >
      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="Agent 看板"
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          按状态浏览 Agent 任务。点「流转」选目标状态,合法性由服务端判定。
        </Text>

        {error ? (
          <View
            style={[
              styles.banner,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.danger,
              },
            ]}
          >
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}
        {loading ? <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} /> : null}
        {!loading && tasks.length === 0 ? (
          <Text style={{ color: tk.text.secondary }}>这个状态下还没有任务。</Text>
        ) : null}

        {tasks.map((task) => {
          const status = STATUSES.includes(task.status as TaskStatus)
            ? (task.status as TaskStatus)
            : null
          return (
            <View
              key={task.id}
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <View style={styles.headRow}>
                <Text
                  style={{
                    color: tk.text.primary,
                    flex: 1,
                    fontSize: rnType.bodySm.size,
                    lineHeight: rnType.bodySm.lineHeight,
                    fontWeight: FONT_WEIGHTS.semibold,
                  }}
                >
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
                <Text
                  numberOfLines={2}
                  style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}
                >
                  {task.description}
                </Text>
              ) : null}

              <Button
                variant="outline"
                size="sm"
                onPress={() => setMovingId(movingId === task.id ? null : task.id)}
              >
                {movingId === task.id ? '收起' : '流转'}
              </Button>

              {movingId === task.id ? (
                <View style={styles.chips}>
                  {STATUSES.filter((s) => s !== status).map((s) => (
                    <Tappable
                      key={s}
                      disabled={busyId === task.id}
                      onPress={() => void move(task.id, s)}
                      style={[
                        styles.chip,
                        {
                          borderWidth: STROKE_WIDTH.base,
                          backgroundColor: tk.surface.inputBg,
                          borderColor: tk.stroke.default,
                        },
                      ]}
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

        <Button variant="outline" size="sm" onPress={() => void load()}>
          刷新
        </Button>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing['2xs'],
    padding: rnSpacing.md,
  },
  headRow: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.xs },
  banner: { borderRadius: rnRadiusFor.popover, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
