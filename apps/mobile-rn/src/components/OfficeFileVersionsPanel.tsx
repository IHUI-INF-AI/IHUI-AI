// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'
import { formatFileSize } from '@ihui/shared/utils/format'
import { EmptyState } from '@ihui/rn-app'
import { Button } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'

type VersionRow = {
  id: string
  version?: number
  size?: number | null
  changeLog?: string | null
  createdAt?: string | null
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
  const { resolvedTheme } = useTheme()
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
    <View
      className="mx-2 mb-2 gap-2 rounded-xl border border-line-container p-2"
      testID="office-versions-panel"
    >
      {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
      {hint ? <Text className="text-xs text-primary">{hint}</Text> : null}
      {versions === null ? (
        <Text className="text-xs text-muted-foreground">加载版本历史…</Text>
      ) : versions.length === 0 ? (
        <EmptyState
          dense
          title="暂无版本历史"
          aiPrompt="我在文件版本历史面板看到暂无版本历史，请帮我说明文件什么时候会生成版本以及如何回滚。"
          colorScheme={resolvedTheme}
        />
      ) : (
        versions.map((version) => (
          <View key={version.id} className="flex-row items-center gap-2">
            <Text className="text-xs font-medium text-foreground">v{version.version ?? '?'}</Text>
            <Text className="flex-1 text-xs text-muted-foreground" numberOfLines={1}>
              {[
                formatDateByTemplate(version.createdAt, 'YYYY-MM-DD HH:mm'),
                typeof version.size === 'number' && Number.isFinite(version.size)
                  ? formatFileSize(version.size)
                  : '',
                version.changeLog,
              ]
                .filter(Boolean)
                .join(' · ') || '无说明'}
            </Text>
            <Button
              variant="ghost"
              size="auto"
              disabled={busy}
              onPress={() => void rollback(version.id)}
            >
              <Text className={busy ? 'text-xs text-muted-foreground' : 'text-xs text-primary'}>
                回滚
              </Text>
            </Button>
          </View>
        ))
      )}
    </View>
  )
}
