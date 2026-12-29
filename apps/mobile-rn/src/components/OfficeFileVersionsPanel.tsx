// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'

type VersionRow = {
  id: string
  version?: number
  size?: number | null
  changeLog?: string | null
  createdAt?: string | null
}

function formatVersionSize(size: number | null | undefined): string {
  if (typeof size !== 'number' || !Number.isFinite(size)) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function formatVersionTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes(),
  ).padStart(2, '0')}`
}

/**
 * RN 文件版本历史面板（2026-12-29 新增）。
 * 列表复用 GET /api/workspace/files/:id/versions；回滚复用既有
 * POST /api/file-versions/rollback/:versionId（以新版本号写入，旧版本保留）。
 */
export function OfficeFileVersionsPanel({
  fileId,
  onRolledBack,
}: {
  fileId: string
  onRolledBack?: () => void
}) {
  const [versions, setVersions] = useState<VersionRow[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')

  const load = useCallback(async (): Promise<void> => {
    try {
      const res = await fetchApi<{ list?: VersionRow[] }>(
        `/api/workspace/files/${encodeURIComponent(fileId)}/versions`,
      )
      if (!res.success) throw new Error(res.error || '加载版本历史失败')
      setVersions(res.data?.list ?? [])
    } catch (e) {
      setVersions([])
      setError(e instanceof Error ? e.message : '加载版本历史失败')
    }
  }, [fileId])

  useEffect(() => {
    void load()
  }, [load])

  const rollback = useCallback(
    async (versionId: string): Promise<void> => {
      if (busy) return
      setBusy(true)
      setError('')
      setHint('')
      try {
        const res = await fetchApi<{ version?: { version?: number } }>(
          `/api/file-versions/rollback/${encodeURIComponent(versionId)}`,
          { method: 'POST' },
        )
        if (!res.success) throw new Error(res.error || '回滚失败')
        setHint('已回滚为新版本')
        await load()
        onRolledBack?.()
      } catch (e) {
        setError(e instanceof Error ? e.message : '回滚失败')
      } finally {
        setBusy(false)
      }
    },
    [busy, load, onRolledBack],
  )

  return (
    <View className="mx-4 mb-2 gap-2 rounded border border-border p-2" testID="office-versions-panel">
      {error ? <Text className="text-xs text-red-500">{error}</Text> : null}
      {hint ? <Text className="text-xs text-primary">{hint}</Text> : null}
      {versions === null ? (
        <Text className="text-xs text-muted-foreground">加载版本历史…</Text>
      ) : versions.length === 0 ? (
        <Text className="text-xs text-muted-foreground">暂无版本历史</Text>
      ) : (
        versions.map((version) => (
          <View key={version.id} className="flex-row items-center gap-2">
            <Text className="text-xs font-medium text-foreground">v{version.version ?? '?'}</Text>
            <Text className="flex-1 text-xs text-muted-foreground" numberOfLines={1}>
              {[formatVersionTime(version.createdAt), formatVersionSize(version.size), version.changeLog]
                .filter(Boolean)
                .join(' · ') || '无说明'}
            </Text>
            <Text
              className={busy ? 'text-xs text-muted-foreground' : 'text-xs text-primary'}
              onPress={() => {
                if (!busy) void rollback(version.id)
              }}
            >
              回滚
            </Text>
          </View>
        ))
      )}
    </View>
  )
}