// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { CheckCircle2, FileUp, History, PackagePlus, Upload, AlertTriangle } from 'lucide-react'

import {
  Input,
  Loading,
  Button,
  Card,
  CardContent,
  SelectableCard,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import { Alert } from '@/components/feedback'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  commitImport,
  fetchHistory,
  fetchSources,
  formatSize,
  parseFile,
  sourceLabelKey,
} from './helpers'
import type {
  CliConfigSource,
  ImportConflictStrategy,
  ImportHistoryItem,
  ImportPreview,
  SourceInfo,
} from './types'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

/** 会话导入面板仅在切到第二个标签后加载，首屏不再携带外部会话解析与导入链路。 */
const ConversationImportPanel = dynamic(
  () => import('./conversation-import-panel').then((m) => m.ConversationImportPanel),
  { ssr: false, loading: () => <div className="min-h-48" aria-busy="true" /> },
)

const CONFLICT_STRATEGIES: ImportConflictStrategy[] = ['overwrite', 'skip', 'clone']

const HISTORY_STATUS_KEY: Record<ImportHistoryItem['status'], string> = {
  success: 'statusSuccess',
  partial: 'statusPartial',
  failed: 'statusFailed',
}

/** i18n 静态映射表 — 用于消除 {s}Desc 形式的动态拼接 */
const CONFLICT_STRATEGY_DESC_KEY: Record<ImportConflictStrategy, string> = {
  overwrite: 'overwriteDesc',
  skip: 'skipDesc',
  clone: 'cloneDesc',
}

/**
 * 数据导入页(双 Tab,2026-09-20 D28 扩展):
 *   Tab 1「CLI 配置导入」— 原 CliImportPage 逻辑原样保留(CliImportSection)
 *   Tab 2「会话导入」— 外部工具会话记录导入(ConversationImportPanel)
 */
export default function ImportPage() {
  const cliT = useTranslations('cliImport')
  const convT = useTranslations('conversationImport')

  return (
    <PageShell className="max-w-full mx-auto w-full px-4 py-4 flex h-full flex-col">
      {/* Header */}
      <header className="space-y-1 shrink-0">
        <h1 className="flex items-center gap-2 page-title">
          <PackagePlus className="h-6 w-6 text-primary" />
          {convT('pageTitle')}
        </h1>
        <p className="text-label text-muted-foreground">{convT('pageDesc')}</p>
      </header>

      <Tabs defaultValue="cli" className="flex min-h-0 flex-1 flex-col">
        <TabsList className="shrink-0">
          <TabsTrigger value="cli">{cliT('title')}</TabsTrigger>
          <TabsTrigger value="conversation">{convT('tab')}</TabsTrigger>
        </TabsList>
        <TabsContent value="cli" className="min-h-0 flex-1 overflow-y-auto">
          <CliImportSection />
        </TabsContent>
        <TabsContent value="conversation" className="min-h-0 flex-1 overflow-y-auto">
          <ConversationImportPanel />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}

/** Tab 1:CLI 配置导入(原 CliImportPage 内容,逻辑未动) */
function CliImportSection() {
  const t = useTranslations('cliImport')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求
  const { ready, allow } = useAuthGate()

  const [source, setSource] = React.useState<CliConfigSource | ''>('')
  const [file, setFile] = React.useState<File | null>(null)
  const [preview, setPreview] = React.useState<ImportPreview | null>(null)
  const [strategy, setStrategy] = React.useState<ImportConflictStrategy>('skip')
  const [selected, setSelected] = React.useState<Set<string>>(new Set())

  // 加载支持的来源
  const { data: sourcesData, isLoading: sourcesLoading } = useQuery({
    queryKey: ['cli-import-sources'],
    queryFn: () => fetchSources(),
    staleTime: 5 * 60_000,
    enabled: allow,
  })
  const sources: SourceInfo[] = sourcesData?.sources ?? []

  // 加载历史
  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['cli-import-history'],
    queryFn: () => fetchHistory(),
    enabled: allow,
  })
  const history: ImportHistoryItem[] = historyData?.list ?? []

  // 解析
  const parseMut = useMutation({
    mutationFn: () => parseFile(source as CliConfigSource, file!),
    onSuccess: (res) => {
      setPreview(res.preview)
      setSelected(new Set(res.preview.providers.map((p) => p.sourceId)))
      toast.success(t('parseSuccess', { count: res.preview.providers.length }))
    },
    onError: (e: Error) => toast.error(t('parseFailed', { error: toUserFriendlyMessage(e) })),
  })

  // 提交导入
  const commitMut = useMutation({
    mutationFn: () => commitImport(preview!.previewId, Array.from(selected), strategy),
    onSuccess: (res) => {
      toast.success(
        t('commitSuccess', { imported: res.imported, skipped: res.skipped, failed: res.failed }),
      )
      setPreview(null)
      setFile(null)
      setSource('')
      setSelected(new Set())
      qc.invalidateQueries({ queryKey: ['cli-import-history'] })
      qc.invalidateQueries({ queryKey: ['user-llm-configs'] })
    },
    onError: (e: Error) => toast.error(t('commitFailed', { error: toUserFriendlyMessage(e) })),
  })

  function handleFileChange(f: File | null) {
    setFile(f)
    setPreview(null)
  }

  function toggleAll() {
    if (!preview) return
    if (selected.size === preview.providers.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(preview.providers.map((p) => p.sourceId)))
    }
  }

  function onParse(e: React.FormEvent) {
    e.preventDefault()
    if (!source) return toast.error(t('errorNoSource'))
    if (!file) return toast.error(t('errorNoFile'))
    parseMut.mutate()
  }

  if (!ready) {
    return (
      <div className="empty-state-center py-10">
        <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
        <span>{tc('loading')}</span>
      </div>
    )
  }

  if (!allow) {
    return <AuthGatePrompt message={t('loginRequired')} />
  }

  return (
    <div className="space-y-4">
      <Alert variant="info" title={t('title')} description={t('desc')} />

      {/* Step 1: 选择来源 */}
      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <p className="text-body font-medium">{t('sources')}</p>
          {sourcesLoading ? (
            <div className="flex items-center text-label text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" />
              {t('parsing')}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-3">
              {sources.map((s) => {
                const active = source === s.source
                return (
                  <SelectableCard
                    key={s.source}
                    layout="row"
                    selected={active}
                    onClick={() => setSource(s.source)}
                    className={cn(
                      'text-label',
                      !active && 'border-line-container text-muted-foreground hover:bg-accent',
                    )}
                  >
                    <span className="flex-1 truncate">{t(sourceLabelKey(s.source) as never)}</span>
                    {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />}
                  </SelectableCard>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: 文件上传 */}
      {source && (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-3 p-3">
            <p className="text-body font-medium">{t('upload')}</p>
            <p className="text-label text-muted-foreground">{t('uploadHint')}</p>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed border-line-container p-3 text-center transition-colors hover:bg-accent">
              <FileUp className="h-6 w-6 text-muted-foreground" />
              <span className="text-label text-muted-foreground">{t('dragDrop')}</span>
              <Input
                type="file"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>
            {file && (
              <p className="text-label text-muted-foreground">
                {t('fileSelected', { name: file.name, size: formatSize(file.size) })}
              </p>
            )}
            <form onSubmit={onParse} className="flex items-center gap-2">
              <Button type="submit" size="sm" disabled={!file || parseMut.isPending}>
                {parseMut.isPending ? (
                  <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
                ) : (
                  <Upload className="mr-1.5 h-4 w-4" />
                )}
                <span>{parseMut.isPending ? t('parsing') : t('parse')}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 3: 解析预览 + 提交 */}
      {preview && (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-3 p-3">
            <div className="flex items-center justify-between">
              <p className="text-body font-medium">{t('previewTitle')}</p>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={toggleAll}
                className="text-label text-primary hover:underline"
              >
                {selected.size === preview.providers.length ? t('deselectAll') : t('selectAll')}
              </Button>
            </div>
            <p className="text-label text-muted-foreground">
              {t('selected', { count: selected.size, total: preview.providers.length })}
            </p>

            {preview.globalWarnings.length > 0 && (
              <div className="space-y-1 rounded-md bg-amber-500/5 p-2 text-label text-amber-700 dark:text-amber-400">
                {preview.globalWarnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-1">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {preview.providers.map((p) => {
                const checked = selected.has(p.sourceId)
                return (
                  <label
                    key={p.sourceId}
                    className={`flex cursor-pointer items-start gap-2 rounded-md border border-line-container p-2 text-label transition-colors ${
                      checked
                        ? 'border-line-selected bg-primary/5'
                        : 'border-line-container hover:bg-accent'
                    }`}
                  >
                    <Checkbox
                      aria-label={p.name}
                      checked={checked}
                      onChange={() => setSelected((prev) => toggleSetValue(prev, p.sourceId))}
                      className="mt-0.5 h-3.5 w-3.5"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{p.name}</span>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                          {p.providerCode}
                        </span>
                        {p.isCurrent && (
                          <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-size-badge text-emerald-600 dark:text-emerald-400">
                            current
                          </span>
                        )}
                      </div>
                      <p className="truncate text-muted-foreground">{p.baseUrl || '—'}</p>
                      {p.warnings.length > 0 && (
                        <p className="text-amber-600 dark:text-amber-400">
                          {t('warning')}: {p.warnings.join('; ')}
                        </p>
                      )}
                    </div>
                  </label>
                )
              })}
            </div>

            {/* Conflict strategy */}
            <div className="space-y-2">
              <p className="text-label font-medium">{t('conflictStrategy')}</p>
              <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-2">
                {CONFLICT_STRATEGIES.map((s) => {
                  const active = strategy === s
                  return (
                    <SelectableCard
                      key={s}
                      layout="block"
                      variant="ring"
                      selected={active}
                      onClick={() => setStrategy(s)}
                      className="px-2 py-1.5 text-size-caption"
                    >
                      <p className="font-medium">{t(s as never)}</p>
                      <p className="mt-0.5 text-muted-foreground">
                        {t((CONFLICT_STRATEGY_DESC_KEY[s] ?? 'unknownDesc') as never)}
                      </p>
                    </SelectableCard>
                  )
                })}
              </div>
            </div>

            <Button
              size="sm"
              onClick={() => commitMut.mutate()}
              disabled={selected.size === 0 || commitMut.isPending}
            >
              {commitMut.isPending ? (
                <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
              ) : (
                <PackagePlus className="mr-1.5 h-4 w-4" />
              )}
              <span>{commitMut.isPending ? t('committing') : t('commit')}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* History */}
      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <p className="flex items-center gap-2 text-body font-medium">
            <History className="h-4 w-4 text-muted-foreground" />
            {t('historyTitle')}
          </p>
          {historyLoading ? (
            <div className="flex items-center text-label text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" />
              {t('parsing')}
            </div>
          ) : history.length === 0 ? (
            <p className="text-label text-muted-foreground">{t('historyEmpty')}</p>
          ) : (
            <div className="space-y-2">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-3 rounded-md p-3 text-label"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{t(sourceLabelKey(h.source) as never)}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-size-badge ${
                          h.status === 'success'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : h.status === 'partial'
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                              : 'bg-red-500/10 text-red-600 dark:text-red-400'
                        }`}
                      >
                        {t(HISTORY_STATUS_KEY[h.status] ?? 'statusUnknown')}
                      </span>
                    </div>
                    <p className="truncate text-muted-foreground">{h.sourcePath}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-size-caption text-muted-foreground">
                    <span>
                      {t('historyImported')}: {h.importedCount}
                    </span>
                    <span>
                      {t('historySkipped')}: {h.skippedCount}
                    </span>
                    <span>
                      {t('historyFailed')}: {h.failedCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
