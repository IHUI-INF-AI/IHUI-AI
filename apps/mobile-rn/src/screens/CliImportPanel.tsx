// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CLI 配置导入面板(RN 端,对齐 web `/settings/import` 的「CLI 配置导入」Tab)。
 *
 * 数据面与 web 完全同源:
 *   GET  /api/user/cli-import/sources
 *   POST /api/user/cli-import/parse-file   (multipart: source + file)
 *   POST /api/user/cli-import/commit       (previewId / selectedProviderIds / conflictStrategy)
 *   GET  /api/user/cli-import/history
 * 文件选择走端内 DocumentPicker;apiKey 永远只留在后端,预览响应已脱敏。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, Tappable } from '@ihui/ui-native'
import { CategoryMenu } from '@ihui/rn-app'
import { Check } from 'lucide-react-native'
import * as DocumentPicker from '@/platform/document-picker'
import { fetchApi } from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils'
import type {
  CliConfigSource,
  ImportConflictStrategy,
  ImportHistoryItem,
  ImportPreview,
} from '@ihui/types'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useHostPorts } from '../host/use-host-ports'
import { rnDarkTokens, rnLightTokens, rnSpacingFor } from '@ihui/design-tokens'
import { formatFileSize as formatFileSizeShared } from '@ihui/shared/utils/format'
import Loading from '../components/common/Loading'

interface SourceOption {
  source: CliConfigSource
  description: string
}

interface PickedConfigFile {
  uri: string
  name: string
  mimeType: string
  size?: number
}

const STRATEGIES: ImportConflictStrategy[] = ['skip', 'overwrite', 'clone']
const MAX_FILE_SIZE = 5 * 1024 * 1024
const PARSE_TIMEOUT_MS = 60_000

function formatSize(bytes?: number): string {
  if (!bytes) return '-'
  return formatFileSizeShared(bytes)
}

export function CliImportPanel() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const { onToast } = useHostPorts()
  const isDark = resolvedTheme === 'dark'
  // 勾选图标取主题的第三档文字灰(与相邻 text-neutral-500 同档),不再写死色值
  const checkColor = (isDark ? rnDarkTokens : rnLightTokens).text.tertiary

  const [sources, setSources] = useState<SourceOption[]>([])
  const [history, setHistory] = useState<ImportHistoryItem[]>([])
  const [source, setSource] = useState<CliConfigSource | ''>('')
  const [file, setFile] = useState<PickedConfigFile | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [strategy, setStrategy] = useState<ImportConflictStrategy>('skip')
  const [loading, setLoading] = useState(true)
  const [parsing, setParsing] = useState(false)
  const [committing, setCommitting] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sourcesRes, historyRes] = await Promise.all([
        fetchApi<{ sources: SourceOption[] }>('/api/user/cli-import/sources'),
        fetchApi<{ list: ImportHistoryItem[]; total: number }>('/api/user/cli-import/history'),
      ])
      if (sourcesRes.success) setSources(sourcesRes.data?.sources ?? [])
      else setError(sourcesRes.error || t('cliImport.loadFailed'))
      if (historyRes.success) setHistory(historyRes.data?.list ?? [])
    } catch (e) {
      setError(toFriendlyOr(e, t('cliImport.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const onPickFile = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (result.canceled || result.assets.length === 0) return
      const asset = result.assets[0]
      if (!asset) return
      const picked: PickedConfigFile = {
        name: asset.name ?? asset.uri.split(/[/?#]/).filter(Boolean).pop() ?? 'config',
        uri: asset.uri,
        mimeType: asset.mimeType ?? 'application/octet-stream',
        size: asset.size,
      }
      if (picked.size !== undefined && picked.size > MAX_FILE_SIZE) {
        onToast(t('cliImport.fileTooLarge'))
        return
      }
      setFile(picked)
      setPreview(null)
      setSelected(new Set())
      setError('')
    } catch (e) {
      onToast(toFriendlyOr(e, t('cliImport.filePickFailed')))
    }
  }, [onToast, t])

  const onParse = useCallback(async () => {
    if (!source || !file || parsing) return
    setParsing(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('source', source)
      // RN FormData 文件部件为 { uri, type, name },标准库签名不含此形态
      fd.append('file', { uri: file.uri, type: file.mimeType, name: file.name } as never)
      const res = await fetchApi<{ preview: ImportPreview }>('/api/user/cli-import/parse-file', {
        method: 'POST',
        body: fd,
        timeoutMs: PARSE_TIMEOUT_MS,
      })
      if (!res.success || !res.data?.preview) {
        setError(res.error || t('cliImport.parseFailed'))
        return
      }
      const result = res.data.preview
      setPreview(result)
      setSelected(new Set(result.providers.map((p) => p.sourceId)))
      onToast(t('cliImport.parseSuccess', { count: result.providers.length }))
    } catch (e) {
      setError(toFriendlyOr(e, t('cliImport.parseFailed')))
    } finally {
      setParsing(false)
    }
  }, [file, onToast, parsing, source, t])

  const onCommit = useCallback(async () => {
    if (!preview || selected.size === 0 || committing) return
    setCommitting(true)
    setError('')
    try {
      const res = await fetchApi<{
        imported: number
        skipped: number
        failed: number
      }>('/api/user/cli-import/commit', {
        method: 'POST',
        body: JSON.stringify({
          previewId: preview.previewId,
          selectedProviderIds: Array.from(selected),
          conflictStrategy: strategy,
        }),
      })
      if (!res.success || !res.data) {
        setError(res.error || t('cliImport.commitFailed'))
        return
      }
      onToast(
        t('cliImport.commitSuccess', {
          imported: res.data.imported,
          skipped: res.data.skipped,
          failed: res.data.failed,
        }),
      )
      setPreview(null)
      setFile(null)
      setSelected(new Set())
      void load()
    } catch (e) {
      setError(toFriendlyOr(e, t('cliImport.commitFailed')))
    } finally {
      setCommitting(false)
    }
  }, [committing, load, onToast, preview, selected, strategy, t])

  const allSelected = useMemo(
    () => Boolean(preview && selected.size === preview.providers.length),
    [preview, selected],
  )

  const toggleAll = useCallback(() => {
    if (!preview) return
    setSelected(allSelected ? new Set() : new Set(preview.providers.map((p) => p.sourceId)))
  }, [allSelected, preview])

  return (
    <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: rnSpacingFor.pageBottom }}>
      {error ? (
        <Text className="mx-4 mb-2 text-xs text-red-600 dark:text-red-400">{error}</Text>
      ) : null}

      <View className="mx-4 mb-3 rounded-lg border border-neutral-200 bg-card p-4 dark:border-neutral-800">
        <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          {t('cliImport.sourceTitle')}
        </Text>
        <Text className="mt-1 text-xs text-neutral-500">{t('cliImport.sourceHint')}</Text>
        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : (
          <CategoryMenu
            items={sources.map((item) => ({
              id: item.source,
              label: item.description || item.source,
            }))}
            selectedId={source || null}
            onSelect={(id) => {
              setSource(id as CliConfigSource)
              setPreview(null)
              setSelected(new Set())
            }}
            colorScheme={resolvedTheme}
            placeholder={t('cliImport.sourceTitle')}
            testID="cli-import-source"
          />
        )}
      </View>

      <View className="mx-4 mb-3 rounded-lg border border-neutral-200 bg-card p-4 dark:border-neutral-800">
        <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          {t('cliImport.fileTitle')}
        </Text>
        <Tappable
          onPress={() => void onPickFile()}
          className="mt-3 items-center rounded-md border border-dashed border-neutral-300 py-3 dark:border-neutral-700"
        >
          <Text className="text-xs text-neutral-600 dark:text-neutral-400">
            {file ? file.name : t('cliImport.chooseFile')}
          </Text>
          {file ? (
            <Text className="mt-1 text-xs text-neutral-500">{formatSize(file.size)}</Text>
          ) : null}
        </Tappable>
        <Button
          variant="default"
          disabled={!source || !file || parsing}
          onPress={() => void onParse()}
          className="mt-3"
        >
          {parsing ? t('cliImport.parsing') : t('cliImport.parse')}
        </Button>
      </View>

      {preview ? (
        <View className="mx-4 mb-3 rounded-lg border border-neutral-200 bg-card p-4 dark:border-neutral-800">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('cliImport.previewTitle', { count: preview.providers.length })}
            </Text>
            <Tappable onPress={toggleAll}>
              <Text className="text-xs text-neutral-600 dark:text-neutral-400">
                {allSelected ? t('cliImport.unselectAll') : t('cliImport.selectAll')}
              </Text>
            </Tappable>
          </View>

          {preview.globalWarnings.length > 0 ? (
            <Text className="mt-2 text-xs text-amber-600 dark:text-amber-400">
              {preview.globalWarnings.join('；')}
            </Text>
          ) : null}

          {preview.providers.map((provider) => {
            const checked = selected.has(provider.sourceId)
            return (
              <Tappable
                key={provider.sourceId}
                onPress={() =>
                  setSelected((prev) => {
                    const next = new Set(prev)
                    if (next.has(provider.sourceId)) next.delete(provider.sourceId)
                    else next.add(provider.sourceId)
                    return next
                  })
                }
                className={`mt-2 rounded-md border p-3 ${
                  checked
                    ? 'border-neutral-900 bg-neutral-50 dark:border-neutral-100 dark:bg-neutral-800'
                    : 'border-neutral-200 dark:border-neutral-800'
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <Text className="mr-2 flex-1 text-xs font-medium text-neutral-900 dark:text-neutral-100">
                    {provider.name}
                  </Text>
                  {checked ? <Check size={14} color={checkColor} /> : null}
                </View>
                <Text className="mt-1 text-xs text-neutral-500" numberOfLines={1}>
                  {provider.baseUrl || provider.providerCode}
                </Text>
                {provider.warnings.length > 0 ? (
                  <Text className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    {provider.warnings.join('；')}
                  </Text>
                ) : null}
              </Tappable>
            )
          })}

          <Text className="mt-4 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('cliImport.strategyTitle')}
          </Text>
          <CategoryMenu
            items={STRATEGIES.map((item) => ({
              id: item,
              label: t(`cliImport.strategy.${item}`),
            }))}
            selectedId={strategy}
            onSelect={(id) => setStrategy(id as ImportConflictStrategy)}
            colorScheme={resolvedTheme}
            testID="cli-import-strategy"
          />

          <Button
            variant="default"
            disabled={selected.size === 0 || committing}
            onPress={() => void onCommit()}
            className="mt-3"
          >
            {committing
              ? t('cliImport.committing')
              : t('cliImport.commit', { count: selected.size })}
          </Button>
        </View>
      ) : null}

      <View className="mx-4 mb-3 rounded-lg border border-neutral-200 bg-card p-4 dark:border-neutral-800">
        <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          {t('cliImport.historyTitle')}
        </Text>
        {history.length === 0 ? (
          <Text className="mt-2 text-xs text-neutral-500">{t('cliImport.historyEmpty')}</Text>
        ) : (
          history.slice(0, 20).map((item) => (
            <View
              key={item.id}
              className="mt-2 rounded-md bg-neutral-100 px-3 py-2 dark:bg-neutral-800"
            >
              <View className="flex-row items-center justify-between">
                <Text
                  className="mr-2 flex-1 text-xs text-neutral-800 dark:text-neutral-200"
                  numberOfLines={1}
                >
                  {item.sourcePath || item.source}
                </Text>
                <Text className="text-xs text-neutral-500">
                  {t(`cliImport.status.${item.status}`)}
                </Text>
              </View>
              <Text className="mt-1 text-xs text-neutral-500">
                {t('cliImport.historyMeta', {
                  imported: item.importedCount,
                  skipped: item.skippedCount,
                  failed: item.failedCount,
                  date: item.importedAt.slice(0, 10),
                })}
              </Text>
            </View>
          ))
        )}
      </View>

      <Text className={`mx-4 text-xs ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>
        {t('cliImport.securityHint')}
      </Text>
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
