// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import { fetchApi, getBaseUrl, getToken } from '@ihui/api-client'
import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'
import { computeHunkDiff } from '@ihui/shared/utils/hunk-diff'
import { extractOfficeVersionText, officeVersionBinaryKind } from '@ihui/shared/utils/office-version-text'
import { formatFileSize } from '@ihui/shared/utils/format'
import { EmptyState } from '@ihui/rn-app'
import { Button } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { useShare } from '../share/share-service'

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
  fileName,
  onRolledBack,
}: {
  fileId: string
  fileName?: string
  onRolledBack?: () => void
}) {
  const { resolvedTheme } = useTheme()
  const share = useShare()
  const [versions, setVersions] = useState<VersionRow[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')
  const [compareWith, setCompareWith] = useState<VersionRow | null>(null)
  const [compareDiff, setCompareDiff] = useState<{
    added: number
    removed: number
    samples: string[]
  } | null>(null)
  const [compareBusy, setCompareBusy] = useState(false)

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

  const latestVersion = versions && versions.length > 0 ? versions[0]! : null
  const compareRows = (() => {
    if (!compareWith || !latestVersion) return []
    const a = compareWith
    const b = latestVersion
    if (a.id === b.id) return []
    const rows: Array<{ label: string; from: string; to: string }> = [
      { label: '版本号', from: `v${a.version ?? '?'}`, to: `v${b.version ?? '?'}` },
      {
        label: '大小',
        from: typeof a.size === 'number' ? formatFileSize(a.size) : '未知',
        to: typeof b.size === 'number' ? formatFileSize(b.size) : '未知',
      },
      {
        label: '时间',
        from: a.createdAt ? formatDateByTemplate(a.createdAt, 'YYYY-MM-DD HH:mm') : '未知',
        to: b.createdAt ? formatDateByTemplate(b.createdAt, 'YYYY-MM-DD HH:mm') : '未知',
      },
      { label: '说明', from: a.changeLog || '无说明', to: b.changeLog || '无说明' },
    ]
    return rows
  })()

  const toggleCompare = useCallback(
    async (version: VersionRow): Promise<void> => {
      if (compareWith?.id === version.id) {
        setCompareWith(null)
        setCompareDiff(null)
        return
      }
      setCompareWith(version)
      setCompareDiff(null)
      const latest = versions && versions.length > 0 ? versions[0]! : null
      const isText = /\.(md|txt|csv|json|imind|ibase|iboard)$/i.test(fileName || '')
      const binaryKind = officeVersionBinaryKind(fileName || '')
      if (!latest || latest.id === version.id || (!isText && !binaryKind)) return
      setCompareBusy(true)
      try {
        const headers: Record<string, string> = {}
        const token = getToken()
        if (token) headers.Authorization = `Bearer ${token}`
        const fetchResponse = async (row: VersionRow): Promise<Response> => {
          const res = await fetch(
            `${getBaseUrl()}/api/workspace/files/${encodeURIComponent(fileId)}/versions/${encodeURIComponent(String(row.version ?? ''))}/content`,
            { headers },
          )
          if (!res.ok) throw new Error('版本内容获取失败')
          return res
        }
        const fetchText = async (row: VersionRow): Promise<string> => (await fetchResponse(row)).text()
        let older: string
        let newer: string
        if (binaryKind) {
          const [olderBytes, newerBytes] = await Promise.all([
            fetchResponse(version)
              .then((res) => res.arrayBuffer())
              .then((buf) => new Uint8Array(buf)),
            fetchResponse(latest)
              .then((res) => res.arrayBuffer())
              .then((buf) => new Uint8Array(buf)),
          ])
          const [olderText, newerText] = await Promise.all([
            extractOfficeVersionText(fileName || '', olderBytes),
            extractOfficeVersionText(fileName || '', newerBytes),
          ])
          if (olderText === null || newerText === null) {
            setCompareDiff(null)
            return
          }
          older = olderText
          newer = newerText
        } else {
          ;[older, newer] = await Promise.all([fetchText(version), fetchText(latest)])
        }
        const diff = computeHunkDiff(older, newer)
        const changedRows = diff.rows.filter((row) => row.op !== 'equal')
        setCompareDiff({
          added: changedRows.filter((row) => row.op === 'insert').length,
          removed: changedRows.filter((row) => row.op === 'delete').length,
          samples: changedRows.slice(0, 12).map((row) =>
            row.op === 'delete'
              ? `- ${(row.oldLine?.text ?? '').slice(0, 60)}`
              : `+ ${(row.newLine?.text ?? '').slice(0, 60)}`,
          ),
        })
      } catch {
        setCompareDiff(null)
      } finally {
        setCompareBusy(false)
      }
    },
    [compareWith, fileId, fileName, versions],
  )

  const download = useCallback(
    async (version: VersionRow): Promise<void> => {
      if (busy) return
      setBusy(true)
      setError('')
      setHint('')
      try {
        const dir = FileSystem.cacheDirectory
        if (!dir) throw new Error('当前设备无法写入缓存目录')
        const number = version.version ?? 'x'
        const safeName = (fileName || 'office-file').replace(/[\\/:*?"<>|]/g, '_')
        const uri = `${dir}${safeName}-v${number}`
        const headers: Record<string, string> = {}
        const token = getToken()
        if (token) headers.Authorization = `Bearer ${token}`
        await FileSystem.downloadAsync(
          `${getBaseUrl()}/api/workspace/files/${encodeURIComponent(fileId)}/versions/${encodeURIComponent(String(number))}/content`,
          uri,
          { headers },
        )
        const outcome = await share(
          { title: `${safeName}-v${number}`, fileUri: uri },
          { channel: 'system' },
        )
        if (outcome === 'failed') setError('下载失败')
        else setHint('已准备该版本文件，可在系统面板中保存或分享')
      } catch (e) {
        setError(e instanceof Error ? e.message : '下载失败')
      } finally {
        setBusy(false)
      }
    },
    [busy, fileId, fileName, share],
  )

  return (
    <View
      className="mx-2 mb-2 gap-2 rounded-xl border border-line-container p-2"
      testID="office-versions-panel"
    >
      {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
      {hint ? <Text className="text-xs text-primary">{hint}</Text> : null}
      {compareRows.length > 0 ? (
        <View className="gap-1 rounded-lg border border-line-container p-2" testID="office-versions-compare">
          <Text className="text-xs font-medium text-foreground">版本对比</Text>
          {compareRows.map((row) => (
            <Text key={row.label} className="text-xs text-muted-foreground">
              {row.label}：{row.from} → {row.to}
            </Text>
          ))}
          {compareBusy ? (
            <Text className="text-xs text-muted-foreground">正在对比版本内容…</Text>
          ) : compareDiff ? (
            <View className="gap-0.5" testID="office-versions-compare-content">
              <Text className="text-xs text-muted-foreground">
                内容差异：新增约 {compareDiff.added} 行，删除约 {compareDiff.removed} 行
              </Text>
              {compareDiff.samples.map((line, index) => (
                <Text
                  key={index}
                  className={
                    line.startsWith('+')
                      ? 'text-xs text-primary'
                      : 'text-xs text-muted-foreground'
                  }
                  numberOfLines={1}
                >
                  {line}
                </Text>
              ))}
            </View>
          ) : (
            <Text className="text-xs text-muted-foreground">二进制或非文本文件仅展示版本摘要</Text>
          )}
        </View>
      ) : null}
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
              testID={`office-version-compare-${version.version ?? 'x'}`}
              onPress={() => void toggleCompare(version)}
            >
              <Text className="text-xs text-primary">
                {compareWith?.id === version.id ? '取消对比' : '对比'}
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              disabled={busy}
              testID={`office-version-download-${version.version ?? 'x'}`}
              onPress={() => void download(version)}
            >
              <Text className={busy ? 'text-xs text-muted-foreground' : 'text-xs text-primary'}>
                下载
              </Text>
            </Button>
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
