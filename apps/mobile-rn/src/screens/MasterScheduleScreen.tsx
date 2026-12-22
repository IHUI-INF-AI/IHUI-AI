// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 ·「定时任务」(mobile-rn 宿主, 2026-12-16 立)。
 *
 * 屏体在 `@ihui/rn-app` 的 `MasterScheduleScreen`，本文件只做宿主该做的事：
 * 走 `WEB_BASE_URL + /api/master/schedule` 同一条既有接口取清单、新建、修改、暂停/恢复、撤销、试跑，
 * 把上游错误码翻成人话交回屏内展示。
 */
import { useCallback, useState } from 'react'
import { useFocusEffect, useNavigation } from '@react-navigation/native'

import { fetchApi } from '@ihui/api-client'
import {
  describeScheduleError,
  MasterScheduleScreen as SharedMasterScheduleScreen,
  type MasterScheduleItem,
  type MasterSchedulePayload,
} from '@ihui/rn-app'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'

interface RawScheduleItem {
  taskId?: string
  kind?: string
  mode?: string | null
  target?: string | null
  title?: string | null
  text?: string
  triggerType?: string
  triggerConfig?: Record<string, unknown> | null
  nextRunAt?: string | null
  createdAt?: string
  enabled?: boolean
  lastRunAt?: string | null
  lastStatus?: 'ok' | 'error' | null
  lastError?: string | null
  lastResult?: string | null
}

interface ScheduleListData {
  items?: RawScheduleItem[]
}

interface MutationResult {
  ok: boolean
  error?: string
}

function toItem(row: RawScheduleItem): MasterScheduleItem {
  return {
    taskId: String(row.taskId ?? ''),
    kind: row.kind === 'dispatch' ? 'dispatch' : 'remind',
    mode: row.mode ?? null,
    target: row.target ?? null,
    title: row.title ?? null,
    text: String(row.text ?? ''),
    triggerType: String(row.triggerType ?? ''),
    triggerConfig: row.triggerConfig ?? {},
    nextRunAt: row.nextRunAt ?? null,
    createdAt: String(row.createdAt ?? ''),
    enabled: row.enabled !== false,
    lastRunAt: row.lastRunAt ?? null,
    lastStatus: row.lastStatus ?? null,
    lastError: row.lastError ?? null,
    lastResult: row.lastResult ?? null,
  }
}

function errorTextOf(
  res: { error?: string; errorCode?: string },
  fallback: string,
  t: ReturnType<typeof useI18n>['t'],
): string {
  return describeScheduleError(res.errorCode, res.error || fallback, t)
}

export function MasterScheduleScreen() {
  const navigation = useNavigation()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [items, setItems] = useState<MasterScheduleItem[]>([])
  const [agentNames, setAgentNames] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 指派建议（2026-12-17）：与 Web 的 MasterScheduleComposer 同一个
  // `/api/agent-registry/definitions?mine=1&limit=100` 来源；拉不到就退化成自由输入，不挡建任务。
  const loadAgentNames = useCallback(async () => {
    try {
      const res = await fetchApi<{ items?: Array<{ name?: string; displayName?: string }> }>(
        `${WEB_BASE_URL}/api/agent-registry/definitions`,
        { params: { mine: 1, limit: 100 } },
      )
      if (!res.success || !Array.isArray(res.data?.items)) {
        setAgentNames([])
        return
      }
      const names = res.data.items
        .map((item) => (item.displayName || item.name || '').trim())
        .filter(Boolean)
      setAgentNames(Array.from(new Set(names)))
    } catch {
      setAgentNames([])
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchApi<ScheduleListData>(`${WEB_BASE_URL}/api/master/schedule`)
      if (!res.success || !Array.isArray(res.data?.items)) {
        setError(errorTextOf(res, t('master.schedule.loadFailed'), t))
        return
      }
      setItems((res.data?.items ?? []).map(toItem).filter((item) => item.taskId))
      setError(null)
    } catch {
      setError(t('master.schedule.networkLoadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useFocusEffect(
    useCallback(() => {
      void load()
      void loadAgentNames()
    }, [load, loadAgentNames]),
  )

  const mutate = useCallback(
    async (
      path: string,
      init: { method: string; body?: string },
      fallback: string,
    ): Promise<MutationResult> => {
      try {
        const res = await fetchApi(`${WEB_BASE_URL}/api/master/schedule${path}`, {
          method: init.method,
          ...(init.body
            ? { headers: { 'content-type': 'application/json' }, body: init.body }
            : {}),
        })
        if (!res.success) return { ok: false, error: errorTextOf(res, fallback, t) }
        await load()
        return { ok: true }
      } catch {
        return { ok: false, error: t('master.schedule.networkRetry') }
      }
    },
    [load, t],
  )

  return (
    <SharedMasterScheduleScreen
      colorScheme={resolvedTheme}
      items={items}
      agentNames={agentNames}
      loading={loading}
      error={error}
      onBack={() => navigation.goBack()}
      onRefresh={() => void load()}
      onCreate={(payload: MasterSchedulePayload) =>
        mutate('', { method: 'POST', body: JSON.stringify(payload) }, t('master.schedule.saveFailed'))
      }
      onUpdate={(taskId, payload) =>
        mutate(
          `/${encodeURIComponent(taskId)}`,
          { method: 'PATCH', body: JSON.stringify(payload) },
          t('master.schedule.saveFailed'),
        )
      }
      onDelete={(taskId) =>
        mutate(`/${encodeURIComponent(taskId)}`, { method: 'DELETE' }, t('master.schedule.deleteFailed'))
      }
      onToggle={(taskId, enabled) =>
        mutate(
          `/${encodeURIComponent(taskId)}`,
          { method: 'PATCH', body: JSON.stringify({ enabled }) },
          enabled ? t('master.schedule.resumeFailed') : t('master.schedule.pauseFailed'),
        )
      }
      onRun={(taskId) =>
        mutate(`/${encodeURIComponent(taskId)}/run`, { method: 'POST' }, t('master.schedule.runFailed'))
      }
      testID="master-schedule-screen"
    />
  )
}

export default MasterScheduleScreen
