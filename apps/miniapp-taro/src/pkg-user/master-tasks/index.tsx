// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像 packages/app/src/features/master/MasterTasksScreen.tsx

/**
 * AI 总管 ·「我的任务」小程序页（2026-12-09 立，同日改为端内自宿）。
 *
 * 屏体在 `@ihui/rn-app`（三端同一份），本页只做宿主该做的事：
 * 取数 → 用 `@ihui/shared` 的 `toMasterRunView` 收敛成视图契约 → 挂共享屏。
 * 端内不写布局、不写字段映射，源头改一笔这里自动跟随。
 */
import { useCallback, useEffect, useState } from 'react'
import Taro from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import {
  buildRunFollowupText,
  toMasterRunSteps,
  toMasterRunView,
  type MasterRunView,
  type RawAgentRunRow,
} from '@ihui/shared'
import { MasterTasksScreen as SharedMasterTasksScreen } from '@ihui/rn-app/features/master/MasterTasksScreen'

import ThemeRoot from '@/components/ThemeRoot'
import { useI18n } from '@/i18n'
import { useTheme } from '@/rn-compat/theme'
import { BASE_URL } from '@/utils/api-config'

interface RunListPayload {
  items?: RawAgentRunRow[]
  total?: number
}

function MasterTasksShell() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [runs, setRuns] = useState<MasterRunView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // 与 Web、RN 同一条数据面(Node 既有的运行账本端点)。ai-service 的
      // /api/v1/ai/master/runs 在生产 Node 层没有转发腿,线上会 404。
      const res = await fetchApi<RunListPayload>(`${BASE_URL}/agent-registry/runs`, {
        params: { limit: 20, excludeHidden: 1 },
      })
      if (!res.success) throw new Error()
      setRuns((res.data?.items ?? []).map(toMasterRunView))
    } catch {
      setError(t('masterTasks.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <SharedMasterTasksScreen
      // 共享屏的 values 是 Record<string, unknown>，端内取词只接受标量占位；
      // 本屏用到的占位只有 {count}，做一次收窄即可，不改端内取词签名。
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
      runs={runs}
      loading={loading}
      error={error}
      // 与 Web、RN 对齐：搜索、状态统计、五态分区都是屏内能力，不额外取数。
      searchable
      showStats
      grouped
      onRefresh={() => void load()}
      // 2026-12-09 补齐：小程序里也能展开看步骤。日志面与 Web/RN 同一条
      // (`/api/agent-registry/runs/:id/logs`)，映射统一走 @ihui/shared 的 toMasterRunSteps。
      onLoadSteps={async (runId) => {
        const res = await fetchApi<{ items?: Array<{ type?: string; payload?: unknown }> }>(
          `${BASE_URL}/agent-registry/runs/${encodeURIComponent(runId)}/logs`,
        )
        if (!res.success) throw new Error(res.error)
        return toMasterRunSteps(res.data?.items)
      }}
      // 2026-12-09：与 Web、RN 同一条控制面；小程序里也能把跑飞的任务停住。
      onControlRun={async (runId, action) => {
        const res = await fetchApi(
          `${BASE_URL}/master/runs/${encodeURIComponent(runId)}/${action}`,
          { method: 'POST' },
        )
        if (!res.success) throw new Error(res.error)
        await load()
      }}
      // 2027-01-02：原样重试 / 换人重跑直接走 `/api/master/runs/:id/retry` 控制面。
      onRetryRun={async (runId, reassignTo) => {
        const target = (reassignTo ?? '').trim()
        const res = await fetchApi(`${BASE_URL}/master/runs/${encodeURIComponent(runId)}/retry`, {
          method: 'POST',
          ...(target
            ? {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reassignTo: target }),
              }
            : {}),
        })
        if (!res.success) throw new Error(`${res.error || 'RETRY_FAILED'}: ${res.error || ''}`)
        await load()
      }}
      // 与 Web / RN 对齐：失败任务的三条恢复路与已结束任务的复盘，
      // 用同一句按当前语言生成的话带回总管页预填，不自动发送。
      onFollowupRun={(run, kind, revisedGoal) => {
        const text = buildRunFollowupText(
          kind,
          {
            runId: run.id,
            definitionName: run.definitionName,
            goal: run.goal ?? '',
            revisedGoal: revisedGoal ?? null,
            errorMessage: run.errorMessage,
            status: run.status,
            artifactCount: run.artifactCount,
            startedAt: run.startedAt,
            endedAt: run.endedAt,
          },
          t,
        )
        void Taro.navigateTo({ url: '/pages/master/index' }).then(() => {
          Taro.eventCenter.trigger('master:prefill', { draft: text, token: Date.now() })
        })
      }}
      testID="master-tasks-screen"
    />
  )
}

export default function MasterTasksPage() {
  return (
    <ThemeRoot>
      <MasterTasksShell />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
