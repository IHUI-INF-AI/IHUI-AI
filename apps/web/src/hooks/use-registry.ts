// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useState, useEffect, useCallback, useRef } from 'react'
import { registryApi } from '@/lib/api-registry'
import type {
  RegistryItem,
  RegistrySortKey,
  RegistrySourceType,
  RegistrySyncLog,
  RegistrySyncResponse,
  InstallRegistryItemResponse,
  UpgradeAllResponse,
  ConfigDriftDetectResponse,
  RegistryWorkerStats,
} from '@ihui/types'

/** 资源更新中心每页条数:页面翻页与请求必须共用同一数值。 */
export const REGISTRY_PAGE_SIZE = 24

export function useRegistryItems(sort: RegistrySortKey, sourceType?: RegistrySourceType) {
  const [items, setItems] = useState<RegistryItem[]>([])
  const [installedIds, setInstalledIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const requestSeq = useRef(0)

  const refresh = useCallback(async () => {
    // 快速翻页/切换排序时只采用最后一次请求的结果,避免旧响应覆盖新页面。
    const seq = ++requestSeq.current
    setLoading(true)
    setError(null)
    try {
      const res = await registryApi.listItems({ sort, sourceType, page, pageSize: REGISTRY_PAGE_SIZE })
      if (seq !== requestSeq.current) return
      setItems(res.items)
      setInstalledIds(res.installedIds)
      setTotal(res.total)
    } catch (e) {
      if (seq !== requestSeq.current) return
      setError(toFriendlyOr(e, '加载失败'))
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [sort, sourceType, page])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { items, installedIds, loading, error, total, page, setPage, refresh }
}

export function useRegistrySyncLogs() {
  const [logs, setLogs] = useState<RegistrySyncLog[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await registryApi.listSyncLogs({ page: 1, pageSize: 20 })
      setLogs(res.logs)
    } catch (e) {
      setError(toFriendlyOr(e, '加载失败'))
    } finally {
      setLoading(false)
    }
  }, [])

  return { logs, loading, error, refresh }
}

export function useRegistrySync() {
  const [syncing, setSyncing] = useState(false)
  const [result, setResult] = useState<RegistrySyncResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const trigger = useCallback(
    async (body: { sourceType?: RegistrySourceType; source?: string; force?: boolean }) => {
      setSyncing(true)
      setError(null)
      try {
        const res = await registryApi.triggerSync(body)
        setResult(res)
        return res
      } catch (e) {
        setError(toFriendlyOr(e, '同步失败'))
        return null
      } finally {
        setSyncing(false)
      }
    },
    [],
  )

  return { syncing, result, error, trigger }
}

export function useRegistryInstall() {
  const [installing, setInstalling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const install = useCallback(
    async (body: {
      sourceType: RegistrySourceType
      sourceId: string
      version?: string
    }): Promise<InstallRegistryItemResponse | null> => {
      setInstalling(true)
      setError(null)
      try {
        return await registryApi.install(body)
      } catch (e) {
        setError(toFriendlyOr(e, '安装失败'))
        return null
      } finally {
        setInstalling(false)
      }
    },
    [],
  )

  return { installing, error, install }
}

export function useRegistryUpgradeAll() {
  const [upgrading, setUpgrading] = useState(false)
  const [result, setResult] = useState<UpgradeAllResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const upgradeAll = useCallback(async (body: { sourceType?: RegistrySourceType }) => {
    setUpgrading(true)
    setError(null)
    try {
      const res = await registryApi.upgradeAll(body)
      setResult(res)
      return res
    } catch (e) {
      setError(toFriendlyOr(e, '升级失败'))
      return null
    } finally {
      setUpgrading(false)
    }
  }, [])

  return { upgrading, result, error, upgradeAll }
}

export function useRegistryConfigDrift() {
  const [report, setReport] = useState<ConfigDriftDetectResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const detect = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await registryApi.detectConfigDrift()
      setReport(res)
      return res
    } catch (e) {
      setError(toFriendlyOr(e, '检测失败'))
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  return { report, loading, error, detect }
}

export function useRegistryWorkerStats() {
  const [stats, setStats] = useState<RegistryWorkerStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await registryApi.getWorkerStats()
      setStats(res)
      return res
    } catch (e) {
      setError(toFriendlyOr(e, '加载失败'))
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { stats, loading, error, refresh }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
