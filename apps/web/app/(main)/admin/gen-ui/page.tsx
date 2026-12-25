// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * gen-ui 管理台（POC）
 *
 * 一个页面完成 spec 的完整生命周期：
 *   粘贴/编辑 JSON → 校验 → 保存草稿 → 打开 ?preview=draft 预览 → 发布 → 丢弃草稿
 *
 * 注意：这是内部工具页，文案暂不做 i18n（POC 范围）；正式接入应与后台其余页面统一。
 */

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  CheckCircle2,
  Eye,
  ExternalLink,
  Loader2,
  RefreshCw,
  Table2,
  Upload,
} from 'lucide-react'
import { Button, TapTarget, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { useConfirm } from '@/hooks/use-confirm'
import { diffSpecs } from '@/gen-ui/spec/diff'
import {
  exportAllSpecEvents,
  getSpecEventAudit,
  reconcileSpecEvent,
  recordSpecEvent,
  verifySpecEventExportPackage,
} from '@/gen-ui/spec/events'
import { useSpecDrift } from '@/gen-ui/spec/use-spec-drift'
import { specAiEditPath, specPagePath, specPreviewPath } from '@/gen-ui/spec/links'
import {
  discardPageSpecDraft,
  listPageSpecRows,
  loadPageSpec,
  loadPageSpecHistory,
  loadPageSpecMeta,
  pageSpecKey,
  publishPageSpec,
  rollbackPageSpec,
  savePageSpec,
  summarizeSpecs,
  type PageSpecHistoryEntry,
} from '@/gen-ui/spec/store'
import { webSpecStore } from '@/gen-ui/spec/store-web'
import { validateSpec } from '@/gen-ui/spec/validate'
import { TableImportPanel } from './components/table-import-panel'
import { SpecAuditPanel, type AuditVerifyState } from './components/spec-audit-panel'
import { SpecHistoryPanel } from './components/spec-history-panel'
import { useTranslations } from 'next-intl'
import { parseJson, pretty, TEXTAREA_CLASS } from './gen-ui-shared'
import { PageShell } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'
const MagicIcon = semanticIconComponent('aiMagic')

export default function GenUiConsolePage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const tf = useTranslations('admin.genUi') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const actor = user?.nickname || user?.username || user?.email || tf('roleAdmin')
  const listQuery = useQuery({
    queryKey: ['gen-ui', 'specs'],
    queryFn: () => listPageSpecRows(webSpecStore),
  })

  const rows = React.useMemo(() => listQuery.data ?? [], [listQuery.data])
  const summary = React.useMemo(() => summarizeSpecs(rows), [rows])
  const ids = React.useMemo(() => Array.from(new Set(summary.map((item) => item.id))), [summary])

  const [selected, setSelected] = React.useState('')
  const [auditFilter, setAuditFilter] = React.useState('')
  const [auditReconciling, setAuditReconciling] = React.useState(false)
  const [auditVerify, setAuditVerify] = React.useState<AuditVerifyState>({
    status: 'idle',
    message: '',
  })
  const [driftOverride, setDriftOverride] = React.useState(false)
  React.useEffect(() => {
    setDriftOverride(false)
    setAuditFilter('')
  }, [selected])
  const [text, setText] = React.useState('')
  const [message, setMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [pendingRollback, setPendingRollback] = React.useState<PageSpecHistoryEntry | null>(null)
  const [importOpen, setImportOpen] = React.useState(false)

  const historyQuery = useQuery({
    queryKey: ['gen-ui', 'spec-history', selected],
    queryFn: () => loadPageSpecHistory(selected, webSpecStore),
    enabled: Boolean(selected),
  })

  /** 当前生产版来源：历史条目里的 meta 是“它被覆盖时的来源”，这里显示正在生效版本 */
  const metaQuery = useQuery({
    queryKey: ['gen-ui', 'spec-meta', selected],
    queryFn: () => loadPageSpecMeta(selected, webSpecStore),
    enabled: Boolean(selected),
  })

  /** 服务端追加式事件：actor 来自登录会话，前端只提供来源/指令 */
  const specEventsQuery = useQuery({
    queryKey: ['gen-ui', 'spec-events', selected],
    queryFn: () => getSpecEventAudit(selected),
    enabled: Boolean(selected),
  })

  const downloadJson = (filename: string, payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const exportSpecEvents = () => {
    const audit = specEventsQuery.data
    if (!audit || !selected) return
    downloadJson(`gen-ui-audit-${selected.replace(/[^A-Za-z0-9_.:-]+/g, '_')}.json`, {
      exportedAt: new Date().toISOString(),
      specId: selected,
      ...audit,
    })
  }

  const exportAllAuditEvents = async () => {
    try {
      const data = await exportAllSpecEvents()
      downloadJson(`gen-ui-audit-all-${data.exportedAt.slice(0, 10)}.json`, data)
    } catch (error) {
      setError(toUserFriendlyMessage(error))
    }
  }

  const reconcileAudit = async () => {
    if (!selected) return
    const confirmed = await confirm({
      title: tf('reconcileTitle'),
      description: tf('reconcileDesc'),
      confirmText: tf('reconcileConfirm'),
    })
    if (!confirmed) return
    setAuditReconciling(true)
    setError(null)
    try {
      const event = await reconcileSpecEvent(selected)
      await queryClient.invalidateQueries({ queryKey: ['gen-ui', 'spec-events', selected] })
      setMessage(tf('reconcileDone', { v: event.version }))
    } catch (error) {
      setError(toUserFriendlyMessage(error))
    } finally {
      setAuditReconciling(false)
    }
  }

  const verifyAuditExport = async (file: File) => {
    setAuditVerify({ status: 'checking', message: tf('verifyingAudit') })
    try {
      const text = await file.text()
      let pkg: unknown
      try {
        pkg = JSON.parse(text)
      } catch {
        setAuditVerify({ status: 'invalid', message: tf('invalidJsonPackage') })
        return
      }
      const result = await verifySpecEventExportPackage(pkg)
      setAuditVerify({
        status: result.valid ? 'valid' : 'invalid',
        message: result.valid
          ? tf('verifyPassed', { hash: result.computedHash?.slice(0, 12) ?? '' })
          : tf('verifyFailed', { reason: result.reason ?? '' }),
      })
    } catch (error) {
      setAuditVerify({
        status: 'invalid',
        message: tf('verifyRequestFailed', { msg: toUserFriendlyMessage(error) }),
      })
    }
  }

  /** 回滚确认前读当前生产版，用来展示目标版本与线上的真实差异 */
  const liveSpecQuery = useQuery({
    queryKey: ['gen-ui', 'published-spec', selected],
    queryFn: () => loadPageSpec(selected, webSpecStore, 'published'),
    enabled: Boolean(selected && pendingRollback),
  })

  const publishedRow = rows.find((row) => row.key === pageSpecKey(selected))
  const draftRow = rows.find((row) => row.key === pageSpecKey(selected, 'draft'))
  const baseRowId = (publishedRow ?? draftRow)?.id ?? ''
  /** 管理台跳到 AI 页：有生产版优先编辑生产版，只有草稿时编辑草稿 */
  const aiEditHref = selected
    ? specAiEditPath(selected, publishedRow ? 'published' : 'draft')
    : null

  React.useEffect(() => {
    if (!selected) return
    const row = publishedRow ?? draftRow
    setText(row ? pretty(row.value) : '')
    // 只在选中项变化或底层行变化时重载编辑器（提示信息由点击/动作负责清理）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, baseRowId])

  function selectSpec(id: string) {
    setSelected(id)
    setMessage(null)
    setError(null)
    setPendingRollback(null)
  }

  const parsed = React.useMemo(() => parseJson(text, tf('jsonParseFailed')), [text, tf])
  const validation = React.useMemo(() => (parsed.ok ? validateSpec(parsed.value) : null), [parsed])
  const rollbackDiff = React.useMemo(() => {
    if (!pendingRollback || !liveSpecQuery.data?.spec) return null
    return diffSpecs(liveSpecQuery.data.spec, pendingRollback.spec)
  }, [pendingRollback, liveSpecQuery.data])

  const drift = useSpecDrift(validation?.ok ? (validation.spec ?? null) : null)

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'specs'] })
    void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'spec-history'] })
    void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'spec-meta'] })
    void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'spec-events'] })
    void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'published-spec'] })
  }

  const saveDraft = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error(tf('selectPageFirst'))
      if (!parsed.ok) throw new Error(parsed.error)
      return savePageSpec(selected, parsed.value, webSpecStore, 'draft')
    },
    onSuccess: () => {
      setError(null)
      setMessage(tf('draftSaved'))
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(toUserFriendlyMessage(mutationError))
    },
  })

  const publish = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error(tf('selectPageFirst'))
      if (drift.report?.blocking && !(drift.report.overridable && driftOverride)) {
        throw new Error(tf('schemaCheckFailed', { errors: drift.report.errors.join('；') }))
      }
      const result = await publishPageSpec(selected, webSpecStore, {
        meta: { source: 'manual', actor, note: tf('manualPublishNote') },
      })
      let auditError: string | undefined
      try {
        await recordSpecEvent({
          specId: selected,
          action: 'publish',
          source: result.meta?.source ?? 'manual',
          model: result.meta?.model ?? null,
          instruction: result.meta?.instruction ?? null,
          note: result.meta?.note ?? null,
          baseVersion: result.meta?.baseVersion ?? null,
        })
      } catch (error) {
        auditError = toUserFriendlyMessage(error)
      }
      return { ...result, auditError }
    },
    onSuccess: (result) => {
      setError(null)
      const failures = [
        result.metaError ? tf('metaRecordFailed', { msg: result.metaError }) : '',
        result.auditError ? tf('auditEventFailed', { msg: result.auditError }) : '',
      ].filter(Boolean)
      setMessage(
        failures.length > 0
          ? tf('publishedPartial', { failures: failures.join('；') })
          : tf('publishedOk'),
      )
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(toUserFriendlyMessage(mutationError))
    },
  })

  const discard = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error(tf('selectPageFirst'))
      return discardPageSpecDraft(selected, webSpecStore)
    },
    onSuccess: (removed: boolean) => {
      setError(null)
      setMessage(removed ? tf('draftDiscarded') : tf('noDraftToDiscard'))
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(toUserFriendlyMessage(mutationError))
    },
  })

  const rollback = useMutation({
    mutationFn: async (entry: PageSpecHistoryEntry) => {
      if (!selected) throw new Error(tf('selectPageFirst'))
      const result = await rollbackPageSpec(selected, entry.spec, webSpecStore, {
        meta: {
          source: 'rollback',
          actor,
          baseVersion: entry.version,
          note: tf('rollbackNote', { v: entry.version }),
        },
      })
      let auditError: string | undefined
      try {
        await recordSpecEvent({
          specId: selected,
          action: 'rollback',
          source: result.meta?.source ?? 'rollback',
          model: result.meta?.model ?? null,
          instruction: result.meta?.instruction ?? null,
          note: result.meta?.note ?? null,
          baseVersion: entry.version,
        })
      } catch (error) {
        auditError = toUserFriendlyMessage(error)
      }
      return { ...result, auditError }
    },
    onSuccess: (result, entry) => {
      setError(null)
      setPendingRollback(null)
      setText(pretty(JSON.stringify(entry.spec)))
      const failures = [
        result.metaError ? tf('metaRecordFailed', { msg: result.metaError }) : '',
        result.auditError ? tf('auditEventFailed', { msg: result.auditError }) : '',
      ].filter(Boolean)
      setMessage(
        failures.length > 0
          ? tf('rollbackPartial', { v: entry.version, failures: failures.join('；') })
          : tf('rollbackOk', { v: entry.version }),
      )
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(tf('rollbackFailed', { msg: toUserFriendlyMessage(mutationError) }))
    },
  })

  function handleDraftCreated(specId: string) {
    setSelected(specId)
    setImportOpen(false)
    setMessage(tf('draftGenerated', { id: specId }))
    refresh()
  }

  function openPreview() {
    if (!selected) return
    window.open(specPreviewPath(selected), '_blank', 'noopener,noreferrer')
  }

  function openPage() {
    if (!selected) return
    window.open(specPagePath(selected), '_blank', 'noopener,noreferrer')
  }

  const busy = saveDraft.isPending || publish.isPending || discard.isPending || rollback.isPending

  return (
    <PageShell adminSurface padded={false} back={false} className="w-full space-y-sm">
      <ConfirmDialogRenderer />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <AdminPageTitle>{tf('pageTitle')}</AdminPageTitle>
          <p className="text-body text-muted-foreground">
            {tf('introBefore')}
            <code className="font-[weight:inherit] font-mono text-label">
              admin_page_spec.&lt;id&gt;
            </code>
            {tf('introProd')}<code className="font-[weight:inherit] font-mono text-label">_draft</code>
            {tf('introDraft')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            data-testid="gen-ui-ledger-overview-link"
            onClick={() =>
              window.open('/admin/gen-ui/audit-ledger', '_blank', 'noopener,noreferrer')
            }
          >
            <BookOpen className="mr-1 h-4 w-4" />
            {tf('ledgerOverview')}
          </Button>
          <Button
            variant="outline"
            data-testid="gen-ui-drift-patrol-link"
            onClick={() => window.open('/admin/gen-ui/drift', '_blank', 'noopener,noreferrer')}
          >
            <Table2 className="mr-1 h-4 w-4" />
            {tf('driftPatrol')}
          </Button>
          <Button
            variant="outline"
            onClick={() => window.open('/admin/gen-ui/ai', '_blank', 'noopener,noreferrer')}
          >
            <MagicIcon className="mr-1 h-4 w-4" />
            {tf('aiGenerate')}
          </Button>
          <Button variant="outline" onClick={() => setImportOpen((open) => !open)}>
            <Table2 className="mr-1 h-4 w-4" />
            {tf('importFromSchema')}
          </Button>
          <Button variant="outline" onClick={refresh} disabled={listQuery.isFetching}>
            {listQuery.isFetching ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-1 h-4 w-4" />
            )}
            {tf('refreshBtn')}
          </Button>
        </div>
      </div>

      {importOpen && <TableImportPanel open={importOpen} onDraftCreated={handleDraftCreated} />}

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="rounded-lg border border-line-container">
          <div className="font-[weight:inherit] bg-muted/40 px-3 py-2 text-label text-muted-foreground">
            {tf('storedPages', { n: ids.length })}
          </div>
          {listQuery.isLoading ? (
            <div className="font-[weight:inherit] px-3 py-6 text-center text-label text-muted-foreground">
              <Loader2 className="mr-1 inline h-4 w-4 animate-spin" />
              {tf('loading')}
            </div>
          ) : ids.length === 0 ? (
            <div className="font-[weight:inherit] px-3 py-6 text-label text-muted-foreground">
              {tf('emptyListBefore')}{' '}
              <code className="font-mono">admin_page_spec.*</code>
              {tf('emptyListAfter')}
            </div>
          ) : (
            <ul className="space-y-2">
              {ids.map((id) => {
                const hasDraft = summary.some((item) => item.id === id && item.variant === 'draft')
                return (
                  <li key={id}>
                    <TapTarget
                      type="button"
                      onClick={() => selectSpec(id)}
                      className={cn(
                        'font-[weight:inherit] flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-body transition-colors',
                        selected === id ? 'bg-primary/10 text-primary' : 'hover:bg-muted/40',
                      )}
                    >
                      <span className="font-[weight:inherit] truncate font-mono text-label">
                        {id}
                      </span>
                      {hasDraft && (
                        <span className="rounded-md px-1.5 py-0.5 text-size-badge text-primary">
                          {tf('draftBadge')}
                        </span>
                      )}
                    </TapTarget>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="space-y-3">
          {!selected ? (
            <div className="font-[weight:inherit] rounded-lg px-4 py-12 text-center text-body text-muted-foreground">
              {tf('selectPageHint')}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-[weight:inherit] font-mono text-label text-muted-foreground">
                  {pageSpecKey(selected)}
                </span>
                {draftRow && (
                  <span className="rounded-md px-2 py-0.5 text-size-badge text-primary">
                    {tf('hasDraft')}
                  </span>
                )}
                {!publishedRow && (
                  <span className="rounded-md border border-line-container px-2 py-0.5 text-size-badge text-muted-foreground">
                    {tf('notPublished')}
                  </span>
                )}
              </div>

              <Textarea
                className={TEXTAREA_CLASS}
                value={text}
                onChange={(event) => setText(event.target.value)}
                spellCheck={false}
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => saveDraft.mutate()} disabled={busy}>
                  {saveDraft.isPending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1 h-4 w-4" />
                  )}
                  {tf('saveDraft')}
                </Button>
                <Button
                  variant="outline"
                  data-testid="gen-ui-ai-edit-link"
                  onClick={() => {
                    if (aiEditHref) window.location.href = aiEditHref
                  }}
                  disabled={!aiEditHref}
                >
                  <MagicIcon className="mr-1 h-4 w-4" />
                  {tf('aiEdit')}
                </Button>
                <Button variant="outline" onClick={openPreview} disabled={busy}>
                  <Eye className="mr-1 h-4 w-4" />
                  {tf('previewDraft')}
                </Button>
                <Button variant="outline" onClick={openPage} disabled={busy || !publishedRow}>
                  <ExternalLink className="mr-1 h-4 w-4" />
                  {tf('openPage')}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => publish.mutate()}
                  disabled={
                    busy ||
                    !draftRow ||
                    drift.isLoading ||
                    (Boolean(drift.report?.blocking) &&
                      !(drift.report?.overridable && driftOverride))
                  }
                >
                  {publish.isPending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-1 h-4 w-4" />
                  )}
                  {tf('publishBtn')}
                </Button>
                <RowDeleteButton
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => discard.mutate()}
                  disabled={busy || !draftRow}
                  tone="default"
                  iconClassName="mr-1 h-4 w-4"
                >
                  {tf('discardDraft')}
                </RowDeleteButton>
              </div>

              <p className="text-size-caption text-muted-foreground">
                {tf('fixedPath')}<code className="font-mono">{specPagePath(selected)}</code>
                {publishedRow ? tf('publishedSuffix') : tf('unpublishedSuffix')}
              </p>

              {message && (
                <div className="font-[weight:inherit] rounded-md bg-primary/10 px-3 py-2 text-label text-primary">
                  {message}
                </div>
              )}
              {error && (
                <div className="font-[weight:inherit] rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive">
                  {error}
                </div>
              )}

              {validation ? (
                <div
                  className={cn(
                    'font-[weight:inherit] rounded-lg border border-line-container px-3 py-2 text-label',
                    validation.ok
                      ? 'bg-primary/5 text-primary'
                      : 'bg-destructive/10 text-destructive',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">{validation.ok ? tf('validOk') : tf('validFailed')}</span>
                    <span>{tf('errorsCount', { n: validation.errors.length })}</span>
                    <span>{tf('warningsCount', { n: validation.warnings.length })}</span>
                    <span>
                      {tf('specSummary', {
                        cols: validation.spec?.columns.length ?? 0,
                        filters: validation.spec?.filters.length ?? 0,
                        fields: validation.spec?.form.fields.length ?? 0,
                      })}
                    </span>
                  </div>
                  {validation.errors.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {validation.errors.slice(0, 8).map((item) => (
                        <li key={item}>· {item}</li>
                      ))}
                    </ul>
                  )}
                  {validation.ok && validation.warnings.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-muted-foreground">
                      {validation.warnings.slice(0, 6).map((item) => (
                        <li key={item}>· {item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="font-[weight:inherit] rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive">
                  {tf('jsonParseFailed')}：{parsed.ok ? '' : parsed.error}
                </div>
              )}

              {drift.isLoading ? (
                <div
                  data-testid="gen-ui-drift-panel"
                  className="font-[weight:inherit] flex items-center rounded-lg px-3 py-2 text-label text-muted-foreground"
                >
                  <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                  {tf('checkingSchema')}
                </div>
              ) : drift.report ? (
                <div
                  data-testid="gen-ui-drift-panel"
                  className={cn(
                    'font-[weight:inherit] rounded-lg border border-line-container px-3 py-2 text-label',
                    !drift.report.applicable
                      ? 'border-line-container text-muted-foreground'
                      : drift.report.status === 'error'
                        ? 'bg-destructive/10 text-destructive'
                        : drift.report.status === 'warning' || drift.report.status === 'unavailable'
                          ? 'bg-amber-500/5 text-amber-700'
                          : 'bg-primary/5 text-primary',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">
                      {!drift.report.applicable
                        ? tf('driftNotApplicable')
                        : drift.report.status === 'error'
                          ? tf('driftBlocking')
                          : drift.report.status === 'unavailable'
                            ? tf('driftUnavailable')
                            : drift.report.status === 'warning'
                              ? tf('driftChanged')
                              : tf('driftMatch')}
                    </span>
                    {drift.report.table && <span className="font-mono">{drift.report.table}</span>}
                    {drift.report.applicable && (
                      <span>
                        {tf('driftColumns', {
                          spec: drift.report.specColumns,
                          table: drift.report.tableColumns,
                        })}
                      </span>
                    )}
                  </div>
                  {!drift.report.applicable && (
                    <p className="mt-1 text-muted-foreground">
                      {tf('driftGenericOnly')}
                    </p>
                  )}
                  {drift.report.errors.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {drift.report.errors.slice(0, 8).map((item) => (
                        <li key={item}>· {item}</li>
                      ))}
                    </ul>
                  )}
                  {drift.report.warnings.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-muted-foreground">
                      {drift.report.warnings.slice(0, 6).map((item) => (
                        <li key={item}>· {item}</li>
                      ))}
                    </ul>
                  )}
                  {drift.report.overridable && (
                    <label className="mt-2 flex items-start gap-2 text-size-caption text-amber-800">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={driftOverride}
                        onChange={(event) => setDriftOverride(event.target.checked)}
                      />
                      <span>
                        {tf('driftOverrideLabel')}
                      </span>
                    </label>
                  )}
                </div>
              ) : null}

              {publishedRow && (
                <SpecAuditPanel
                  audit={specEventsQuery.data}
                  isLoading={specEventsQuery.isLoading}
                  isError={specEventsQuery.isError}
                  errorMessage={toUserFriendlyMessage(specEventsQuery.error)}
                  filter={auditFilter}
                  onFilterChange={setAuditFilter}
                  onExport={exportSpecEvents}
                  onExportAll={() => void exportAllAuditEvents()}
                  verify={auditVerify}
                  onVerify={(file) => void verifyAuditExport(file)}
                  reconciling={auditReconciling}
                  onReconcile={() => void reconcileAudit()}
                />
              )}

              <SpecHistoryPanel
                history={historyQuery.data}
                historyLoading={historyQuery.isLoading}
                historyError={toUserFriendlyMessage(historyQuery.error)}
                meta={metaQuery.data}
                metaLoading={metaQuery.isLoading}
                published={Boolean(publishedRow)}
                busy={busy}
                pendingRollback={pendingRollback}
                onRequestRollback={(entry) => {
                  setPendingRollback(entry)
                  setMessage(null)
                  setError(null)
                }}
                rollbackDiff={rollbackDiff}
                liveLoading={liveSpecQuery.isLoading}
                rollbackPending={rollback.isPending}
                onRollback={(entry) => rollback.mutate(entry)}
              />
            </>
          )}
        </div>
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠