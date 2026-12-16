// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 ·「我的任务」(mobile-rn 宿主,2026-12-09 立)。
 *
 * 屏体在 `@ihui/rn-app`（与小程序同一份），本文件只做宿主该做的事：
 * 拿 token 走 `fetchApi` 取运行账本、把接口字段对齐成共享屏要的 `MasterRunView`。
 *
 * 为什么不直接透传后端对象：后端的 `AgentRunView` 多带了 token 用量、成本、
 * traceId 这些记账字段，移动端列表不展示它们；在宿主这一层收敛成视图契约，
 * 屏里就不会散落"取这个字段、忽略那个字段"的判断。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { fetchApi } from '@ihui/api-client'
import { MasterTasksScreen as SharedMasterTasksScreen } from '@ihui/rn-app'
// 视图契约与字段收敛都住在 @ihui/shared（与 Web 宿主同一份映射）
import {
  buildRunFollowupText,
  hierarchyChildrenOf,
  isMasterTaskNoise,
  latestHierarchyParent,
  toMasterRunSteps,
  toMasterRunView,
  type MasterHierarchyView,
  type MasterRunView,
  type RawAgentRunRow,
} from '@ihui/shared'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'
import type { RootStackParamList } from '../navigation/RootNavigator'

interface RunListPayload {
  items?: RawAgentRunRow[]
  total?: number
}

export function MasterTasksScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [runs, setRuns] = useState<MasterRunView[]>([])
  const [hierarchy, setHierarchy] = useState<MasterHierarchyView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const inflight = useRef(false)

  const loadSteps = useCallback(async (runId: string) => {
    const res = await fetchApi<{ items?: Array<{ type?: string; payload?: unknown }> }>(
      `${WEB_BASE_URL}/api/agent-registry/runs/${encodeURIComponent(runId)}/logs`,
    )
    if (!res.success) throw new Error(res.error)
    return toMasterRunSteps(res.data?.items)
  }, [])

  const load = useCallback(
    async (silent = false) => {
      if (silent && inflight.current) return
      inflight.current = true
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        // 走 Node 既有的运行账本端点(与 Web 同一条数据面)。ai-service 的
        // /api/v1/ai/master/runs 在生产 Node 层没有转发腿,真机装起来会 404;
        // /api/agent-registry/runs 生产在册(实测 401 鉴权失败而非 404 路由缺失)。
        const res = await fetchApi<RunListPayload>(`${WEB_BASE_URL}/api/agent-registry/runs`, {
          params: { limit: 100, excludeHidden: 1 },
        })
        if (!res.success) throw new Error()
        const mapped = (res.data?.items ?? [])
          .map(toMasterRunView)
          .filter((run) => !isMasterTaskNoise(run))
        setRuns(mapped)
        setError(null)

        // 2026-12-16：与 Web 同源的「总管派发 · 任务分解」层级，选父任务/排子任务/过滤噪音
        // 全部走 @ihui/shared 的一份判据，移动端不再只看散落的运行条目。
        const parent = latestHierarchyParent(mapped)
        if (!parent) {
          setHierarchy(null)
        } else {
          const children = hierarchyChildrenOf(mapped, parent)
          const loaded = await Promise.all(
            children.map(async (run) => {
              try {
                return { run, steps: await loadSteps(run.id) }
              } catch (err) {
                return {
                  run,
                  steps: [],
                  stepsError: err instanceof Error ? err.message : undefined,
                }
              }
            }),
          )
          setHierarchy({ parent, children: loaded })
        }
      } catch {
        setError(t('masterTasks.loadFailed'))
      } finally {
        inflight.current = false
        if (!silent) setLoading(false)
      }
    },
    [loadSteps, t],
  )

  useEffect(() => {
    void load()
  }, [load])

  // 2026-12-16：任务页停在眼前时每 5 秒静默跟一次（与 Web 宿主同节拍），
  // 离开页面即停；不闪骨架屏、不打断正在展开的步骤。
  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => void load(true), 5000)
      return () => clearInterval(timer)
    }, [load]),
  )

  return (
    <SharedMasterTasksScreen
      // 共享屏的 values 是 Record<string, unknown>，端内取词只接受标量占位；
      // 本屏用到的占位只有 {count}，做一次收窄即可，不改端内取词签名。
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
      // 玻璃页头的返回键:导航栈 headerShown:false,不给 onBack 就等于没有返回入口。
      onBack={() => navigation.goBack()}
      runs={runs}
      loading={loading}
      error={error}
      // 与 Web 宿主对齐：搜索、状态统计、五态分区都是屏内能力，不额外取数。
      // 移动端此前只传列表，功能面比 Web 少三块；开启后三端是同一套交互。
      searchable
      showStats
      grouped
      hierarchy={hierarchy}
      onRefresh={() => void load()}
      // 2026-12-09：手机上也「展开看步骤」。日志面与 Web 同一条
      // (`/api/agent-registry/runs/:id/logs`)，过滤/字段守卫统一走 @ihui/shared，
      // 端内不再各写一份；不注入时共享屏的展开按钮等同空转，此前移动端就是这块缺口。
      onLoadSteps={loadSteps}
      // 2026-12-09：手机上也要能暂停/继续/停止。控制面与 Web 同一条；
      // 成功后刷新账本，按钮不用再让用户手动点一次刷新。
      onControlRun={async (runId, action) => {
        const res = await fetchApi(
          `${WEB_BASE_URL}/api/master/runs/${encodeURIComponent(runId)}/${action}`,
          { method: 'POST' },
        )
        if (!res.success) throw new Error(res.error)
        await load()
      }}
      // 2026-12-16：手机也能给在跑的任务补一句话，走同一条 `/api/master/runs/:id/talk`。
      onTalkRun={async (runId, message) => {
        const res = await fetchApi(
          `${WEB_BASE_URL}/api/master/runs/${encodeURIComponent(runId)}/talk`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message }),
          },
        )
        if (!res.success) throw new Error(res.error)
        await load()
      }}
      // 2026-12-16：失败任务卡给「原样重试 / 换人重跑 / 我接手」三条恢复路——
      // 与 Web 共用 buildRunFollowupText 生成的同一句人话，带进总管对话框预填，
      // 不自动发送（手机上让人看清再点发送，避免误触直接派单）。
      onFollowupRun={(run, kind) => {
        const text = buildRunFollowupText(kind, {
          runId: run.id,
          definitionName: run.definitionName,
          goal: run.goal ?? '',
          errorMessage: run.errorMessage,
        })
        navigation.navigate('Master', { prefill: text, prefillToken: Date.now() })
      }}
      testID="master-tasks-screen"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
