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
import { useCallback, useEffect, useState } from 'react'

import { fetchApi } from '@ihui/api-client'
import { MasterTasksScreen as SharedMasterTasksScreen } from '@ihui/rn-app'
// 视图契约住在 @ihui/shared，不随 RN 包根转发（包根只转出屏与 hook）
import type { MasterRunView } from '@ihui/shared'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'

/** 后端运行账本里移动端用得到的字段（其余记账字段不进列表）。 */
interface RunRow {
  id: string
  definitionName?: string | null
  goal?: string | null
  status?: string | null
  mode?: string | null
  parentRunId?: string | null
  createdAt?: string | null
  startedAt?: string | null
  endedAt?: string | null
  artifactCount?: number | null
  errorMessage?: string | null
  metadata?: Record<string, unknown> | null
}

interface RunListPayload {
  items?: RunRow[]
  total?: number
}

function toRunView(row: RunRow): MasterRunView {
  const meta = row.metadata ?? null
  return {
    id: row.id,
    definitionName: row.definitionName ?? '',
    goal: row.goal ?? '',
    status: row.status ?? 'queued',
    mode: row.mode ?? 'single',
    parentRunId: row.parentRunId ?? null,
    createdAt: row.createdAt ?? '',
    startedAt: row.startedAt ?? null,
    endedAt: row.endedAt ?? null,
    artifactCount: row.artifactCount ?? 0,
    errorMessage: row.errorMessage ?? null,
    // 只挑视图契约声明过的键；后端 metadata 还挂着别的私有字段，不整体塞进来。
    metadata: meta
      ? {
          source: meta.source as string | undefined,
          hierarchy: meta.hierarchy as string | undefined,
          requestedMode: meta.requestedMode as string | undefined,
          conversationTaskIndex: meta.conversationTaskIndex as number | undefined,
          conversationTaskId: meta.conversationTaskId as string | undefined,
          leadAgent: meta.leadAgent as string | undefined,
          masterSessionId: meta.masterSessionId as string | undefined,
        }
      : null,
  }
}

export function MasterTasksScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [runs, setRuns] = useState<MasterRunView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<RunListPayload>(`${WEB_BASE_URL}/api/v1/ai/master/runs`, {
        params: { limit: 20 },
      })
      if (!res.success) throw new Error()
      const items = res.data?.items ?? []
      setRuns(items.map(toRunView))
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
      onRefresh={() => void load()}
      testID="master-tasks-screen"
    />
  )
}
