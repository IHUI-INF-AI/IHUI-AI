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
  Trash2,
  Upload,
} from 'lucide-react'
import { Button, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { apiOrThrow } from '@/lib/api'
import { useAuth } from '@/hooks/use-auth'
import { useConfirm } from '@/hooks/use-confirm'
import { generateFromGenTable } from '@/gen-ui/generator/from-gen-table'
import { diffSpecs, summarizeDiff } from '@/gen-ui/spec/diff'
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
  type PageSpecSource,
} from '@/gen-ui/spec/store'
import { webSpecStore } from '@/gen-ui/spec/store-web'
import { validateSpec } from '@/gen-ui/spec/validate'
const MagicIcon = semanticIconComponent('aiMagic')

function parseJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'JSON 解析失败' }
  }
}

function pretty(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return value
  }
}

const SPEC_SOURCE_LABEL: Record<PageSpecSource, string> = {
  manual: '手动发布',
  'ai-generate': 'AI 生成',
  'ai-revise': 'AI 修订',
  rollback: '回滚',
}

function formatMetaTime(value?: string): string {
  if (!value) return '时间未记录'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

const TEXTAREA_CLASS =
  'h-[440px] w-full resize-y rounded-md border border-input bg-transparent p-3 font-mono text-xs leading-relaxed shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

/** GET /api/gen-table/tables 的行（只取用到的字段） */
interface GenTableRow {
  tableId: number
  tableName: string
  tableComment?: string | null
  moduleName?: string
  businessName?: string
}

/** GET /api/gen-table/tables/:id 的列行 */
interface GenTableColumnRow {
  columnId: number
  columnName: string
  columnComment?: string | null
  columnType: string
  isPk?: string
  isRequired?: string
  isList?: string
  isEdit?: string
  isQuery?: string
  htmlType?: string
  queryType?: string
  dictType?: string
  columnDefault?: string | null
  sort?: number
}

interface DictTypeOption {
  dictName: string
  dictType: string
  status?: string
}

interface GenTableDetail {
  table: GenTableRow
  columns: GenTableColumnRow[]
  dictionaries?: Record<string, Array<{ value: string; label?: string }>>
  readOnly?: boolean
}

interface GenAuditRow {
  id: string
  action: string
  resourceId: string | null
  userId: string | null
  actor: string
  statusCode: number | null
  url: string | null
  changedFields: string[]
  createdAt: string
}

export default function GenUiConsolePage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const actor = user?.nickname || user?.username || user?.email || '管理员'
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
  const [auditVerify, setAuditVerify] = React.useState<{
    status: 'idle' | 'checking' | 'valid' | 'invalid'
    message: string
  }>({ status: 'idle', message: '' })
  const [driftOverride, setDriftOverride] = React.useState(false)
  React.useEffect(() => {
    setDriftOverride(false)
    setAuditFilter('')
  }, [selected])
  const [text, setText] = React.useState('')
  const [message, setMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [pendingRollback, setPendingRollback] = React.useState<PageSpecHistoryEntry | null>(null)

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

  const filteredAuditEvents = React.useMemo(() => {
    const list = specEventsQuery.data?.list ?? []
    const query = auditFilter.trim().toLowerCase()
    if (!query) return list
    return list.filter((event) =>
      [event.actorName, event.action, event.source, event.model, event.instruction, event.note]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [specEventsQuery.data, auditFilter])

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
      setError(error instanceof Error ? error.message : String(error))
    }
  }

  const reconcileAudit = async () => {
    if (!selected) return
    const confirmed = await confirm({
      title: '补记审计事件',
      description: '补记会把“当前生产内容”写进审计并标记为人工补记，不会修复更早的缺失。确认继续？',
      confirmText: '确认补记',
    })
    if (!confirmed) return
    setAuditReconciling(true)
    setError(null)
    try {
      const event = await reconcileSpecEvent(selected)
      await queryClient.invalidateQueries({ queryKey: ['gen-ui', 'spec-events', selected] })
      setMessage(`已补记审计事件 #${event.version}（人工确认当前生产内容）`)
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      setAuditReconciling(false)
    }
  }

  const verifyAuditExport = async (file: File) => {
    setAuditVerify({ status: 'checking', message: '校验中…' })
    try {
      const text = await file.text()
      let pkg: unknown
      try {
        pkg = JSON.parse(text)
      } catch {
        setAuditVerify({ status: 'invalid', message: 'JSON 解析失败，不是合法导出包' })
        return
      }
      const result = await verifySpecEventExportPackage(pkg)
      setAuditVerify({
        status: result.valid ? 'valid' : 'invalid',
        message: result.valid
          ? `导出包校验通过（sha256 ${result.computedHash?.slice(0, 12) ?? ''}…）`
          : `导出包校验失败：${result.reason}`,
      })
    } catch (error) {
      setAuditVerify({
        status: 'invalid',
        message: `校验请求失败：${error instanceof Error ? error.message : String(error)}`,
      })
    }
  }

  /** 回滚确认前读当前生产版，用来展示目标版本与线上的真实差异 */
  const liveSpecQuery = useQuery({
    queryKey: ['gen-ui', 'published-spec', selected],
    queryFn: () => loadPageSpec(selected, webSpecStore, 'published'),
    enabled: Boolean(selected && pendingRollback),
  })

  // ── 从 gen_table 导入 ──────────────────────────────────────────
  const [importOpen, setImportOpen] = React.useState(false)
  const [importTableId, setImportTableId] = React.useState<number | null>(null)
  const [importName, setImportName] = React.useState('')
  // 已导入表可能超过 50 张，原先固定 page=1&pageSize=50 会让后面的表永远选不到。
  const [tablePage, setTablePage] = React.useState(1)
  const TABLE_PAGE_SIZE = 100

  const tablesQuery = useQuery({
    queryKey: ['gen-ui', 'gen-tables', tablePage],
    queryFn: () =>
      apiOrThrow<{ list: GenTableRow[]; total: number }>(
        `/api/gen-table/tables?page=${tablePage}&pageSize=${TABLE_PAGE_SIZE}`,
      ),
    enabled: importOpen,
  })
  const tableTotalPages = Math.max(1, Math.ceil((tablesQuery.data?.total ?? 0) / TABLE_PAGE_SIZE))

  const detailQuery = useQuery({
    queryKey: ['gen-ui', 'gen-table', importTableId],
    queryFn: () => apiOrThrow<GenTableDetail>(`/api/gen-table/tables/${importTableId}`),
    enabled: importOpen && importTableId !== null,
  })

  const auditQuery = useQuery({
    queryKey: ['gen-ui', 'gen-table-audit', importTableId],
    queryFn: () =>
      apiOrThrow<{ tableName: string; list: GenAuditRow[] }>(
        `/api/gen-table/tables/${importTableId}/audit?limit=10`,
      ),
    enabled: importOpen && importTableId !== null,
  })

  /** 字典类型下拉：复用 /admin/dict 已有的 optionselect，避免再写一套字典管理。 */
  const dictTypesQuery = useQuery({
    queryKey: ['gen-ui', 'dict-types'],
    queryFn: async () => {
      const result = await apiOrThrow<{ list: DictTypeOption[] }>(
        '/api/admin/dict/type/optionselect',
      )
      return result.list.filter((item) => String(item.status ?? '0') !== '1')
    },
    enabled: importOpen,
  })

  const generated = React.useMemo(() => {
    const detail = detailQuery.data
    if (!detail) return null
    try {
      return {
        ok: true as const,
        page: generateFromGenTable(
          {
            table: detail.table,
            columns: detail.columns,
            dictionaries: detail.dictionaries,
            readOnly: detail.readOnly,
          },
          { generic: true, pageSize: 20 },
        ),
      }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) }
    }
  }, [detailQuery.data])

  const generatedCheck = React.useMemo(
    () => (generated?.ok ? validateSpec(generated.page.spec) : null),
    [generated],
  )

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

  const parsed = React.useMemo(() => parseJson(text), [text])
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
      if (!selected) throw new Error('请先在左侧选择一个页面')
      if (!parsed.ok) throw new Error(parsed.error)
      return savePageSpec(selected, parsed.value, webSpecStore, 'draft')
    },
    onSuccess: () => {
      setError(null)
      setMessage('草稿已保存。点"预览草稿"确认效果，再点"发布"生效。')
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(mutationError.message)
    },
  })

  const publish = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error('请先在左侧选择一个页面')
      if (drift.report?.blocking && !(drift.report.overridable && driftOverride)) {
        throw new Error(`表结构检查未通过：${drift.report.errors.join('；')}`)
      }
      const result = await publishPageSpec(selected, webSpecStore, {
        meta: { source: 'manual', actor, note: '管理台手动发布' },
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
        auditError = error instanceof Error ? error.message : String(error)
      }
      return { ...result, auditError }
    },
    onSuccess: (result) => {
      setError(null)
      const failures = [
        result.metaError ? `来源记录失败：${result.metaError}` : '',
        result.auditError ? `审计事件失败：${result.auditError}` : '',
      ].filter(Boolean)
      setMessage(
        failures.length > 0
          ? `已发布到生产 key，但${failures.join('；')}`
          : '已发布到生产 key，线上页面立即生效（草稿保留，可继续改）。',
      )
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(mutationError.message)
    },
  })

  const discard = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error('请先在左侧选择一个页面')
      return discardPageSpecDraft(selected, webSpecStore)
    },
    onSuccess: (removed: boolean) => {
      setError(null)
      setMessage(removed ? '草稿已丢弃，编辑器保持当前内容。' : '没有可丢弃的草稿。')
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(mutationError.message)
    },
  })

  const rollback = useMutation({
    mutationFn: async (entry: PageSpecHistoryEntry) => {
      if (!selected) throw new Error('请先在左侧选择一个页面')
      const result = await rollbackPageSpec(selected, entry.spec, webSpecStore, {
        meta: {
          source: 'rollback',
          actor,
          baseVersion: entry.version,
          note: `回滚到 v${entry.version}`,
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
        auditError = error instanceof Error ? error.message : String(error)
      }
      return { ...result, auditError }
    },
    onSuccess: (result, entry) => {
      setError(null)
      setPendingRollback(null)
      setText(pretty(JSON.stringify(entry.spec)))
      const failures = [
        result.metaError ? `来源记录失败：${result.metaError}` : '',
        result.auditError ? `审计事件失败：${result.auditError}` : '',
      ].filter(Boolean)
      setMessage(
        failures.length > 0
          ? `已回滚到 v${entry.version}；当前生产版本已先写入版本历史，但${failures.join('；')}`
          : `已回滚到 v${entry.version}；当前生产版本已先写入版本历史。`,
      )
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(`回滚失败：${mutationError.message}`)
    },
  })

  const importTable = useMutation({
    mutationFn: async () => {
      const tableName = importName.trim().toLowerCase()
      if (!tableName) throw new Error('请先填写要导入的表名')
      return apiOrThrow<{ tableId: number; tableName: string; columnCount: number }>(
        '/api/gen-table/import',
        { method: 'POST', body: JSON.stringify({ tableName }) },
      )
    },
    onSuccess: (result) => {
      setError(null)
      setMessage(`已导入 ${result.tableName}（${result.columnCount} 列），可以生成页面草稿。`)
      setImportTableId(result.tableId)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'gen-tables'] })
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(mutationError.message)
    },
  })

  const saveColumn = useMutation({
    mutationFn: async (input: {
      columnId: number
      columnName: string
      patch: Record<string, string>
    }) => {
      if (importTableId === null) throw new Error('请先选择一张已导入的表')
      return apiOrThrow<{ column: GenTableColumnRow }>(
        `/api/gen-table/tables/${importTableId}/columns/${input.columnId}`,
        { method: 'PATCH', body: JSON.stringify(input.patch) },
      )
    },
    onSuccess: (_result, input) => {
      setError(null)
      const changed =
        Object.entries(input.patch)
          .map(([key, value]) => `${key}=${value === '' ? '自动/未设置' : value}`)
          .join('，') || '无变化'
      setMessage(`字段设置已保存：${input.columnName}（${changed}），草稿摘要已重算。`)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'gen-table', importTableId] })
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(mutationError.message)
    },
  })

  function patchColumn(column: GenTableColumnRow, patch: Record<string, string>) {
    if (saveColumn.isPending) return
    saveColumn.mutate({ columnId: column.columnId, columnName: column.columnName, patch })
  }

  const saveReadOnly = useMutation({
    mutationFn: async (readOnly: boolean) => {
      if (importTableId === null) throw new Error('请先选择一张已导入的表')
      return apiOrThrow<{ tableId: number; tableName: string; readOnly: boolean }>(
        `/api/gen-table/tables/${importTableId}/options`,
        { method: 'PATCH', body: JSON.stringify({ readOnly }) },
      )
    },
    onSuccess: (result) => {
      setError(null)
      setMessage(
        result.readOnly
          ? `已开启「${result.tableName}」只读保护：新建/编辑/删除能力不再生成，接口写请求返回 403。`
          : `已关闭「${result.tableName}」只读保护：重新生成后可恢复新建/编辑/删除。`,
      )
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'gen-table', importTableId] })
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(mutationError.message)
    },
  })

  const importDraft = useMutation({
    mutationFn: async () => {
      if (!generated) throw new Error('请先选择一张表')
      if (!generated.ok) throw new Error(generated.error)
      const specId = generated.page.spec.id
      await savePageSpec(specId, generated.page.spec, webSpecStore, 'draft')
      return specId
    },
    onSuccess: (specId) => {
      setError(null)
      setSelected(specId)
      setImportOpen(false)
      setMessage(`已生成草稿 ${specId}。点"预览草稿"看真实渲染，确认后点"发布"。`)
      refresh()
    },
    onError: (mutationError: Error) => {
      setMessage(null)
      setError(mutationError.message)
    },
  })

  function openPreview() {
    if (!selected) return
    window.open(specPreviewPath(selected), '_blank', 'noopener,noreferrer')
  }

  function openPage() {
    if (!selected) return
    window.open(specPagePath(selected), '_blank', 'noopener,noreferrer')
  }

  const busy =
    saveDraft.isPending ||
    publish.isPending ||
    discard.isPending ||
    importDraft.isPending ||
    importTable.isPending ||
    rollback.isPending

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6">
      <ConfirmDialogRenderer />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-title font-semibold">生成式 UI 管理台（POC）</h1>
          <p className="text-body text-muted-foreground">
            spec 存在 system_configs：
            <code className="font-[weight:inherit] font-mono text-label">
              admin_page_spec.&lt;id&gt;
            </code>
            （生产）与 <code className="font-[weight:inherit] font-mono text-label">_draft</code>
            （草稿）。保存前强制校验，非法 spec 不会落库。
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
            账本总览
          </Button>
          <Button
            variant="outline"
            data-testid="gen-ui-drift-patrol-link"
            onClick={() => window.open('/admin/gen-ui/drift', '_blank', 'noopener,noreferrer')}
          >
            <Table2 className="mr-1 h-4 w-4" />
            表结构巡检
          </Button>
          <Button
            variant="outline"
            onClick={() => window.open('/admin/gen-ui/ai', '_blank', 'noopener,noreferrer')}
          >
            <MagicIcon className="mr-1 h-4 w-4" />
            AI 生成
          </Button>
          <Button variant="outline" onClick={() => setImportOpen((open) => !open)}>
            <Table2 className="mr-1 h-4 w-4" />
            从表结构导入
          </Button>
          <Button variant="outline" onClick={refresh} disabled={listQuery.isFetching}>
            {listQuery.isFetching ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-1 h-4 w-4" />
            )}
            刷新
          </Button>
        </div>
      </div>

      {importOpen && (
        <div className="space-y-3 rounded-lg border border-dashed border-stroke-field bg-muted/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-body font-medium">
              <Table2 className="h-4 w-4" />从 gen_table 导入（生成 gen.&lt;表名&gt; 草稿）
            </div>
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              能力指向 /api/gen-data/&lt;表名&gt;，表未导入时接口返回 404
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={importName}
              onChange={(event) => setImportName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') importTable.mutate()
              }}
              placeholder="直接输入业务表名，如 e2e_gen_widget"
              className="font-[weight:inherit] h-9 w-64 rounded-md border border-input bg-transparent px-3 text-body"
            />
            <Button
              variant="outline"
              onClick={() => importTable.mutate()}
              disabled={importTable.isPending || !importName.trim()}
            >
              {importTable.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Table2 className="mr-1 h-4 w-4" />
              )}
              导入并读取结构
            </Button>
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              表必须在 public schema 中真实存在；重复导入返回 409。
            </span>
          </div>

          {tablesQuery.isLoading ? (
            <div className="font-[weight:inherit] text-label text-muted-foreground">
              <Loader2 className="mr-1 inline h-4 w-4 animate-spin" />
              读取已导入表…
            </div>
          ) : tablesQuery.data && tablesQuery.data.list.length > 0 ? (
            <select
              value={importTableId ?? ''}
              onChange={(event) => {
                const value = event.target.value
                setImportTableId(value ? Number(value) : null)
              }}
              className="font-[weight:inherit] h-9 w-full max-w-md rounded-md border border-input bg-transparent px-3 text-body"
            >
              <option value="">选择一张已导入的表</option>
              {tablesQuery.data.list.map((table) => (
                <option key={table.tableId} value={table.tableId}>
                  {table.tableName}
                  {table.tableComment ? ` — ${table.tableComment}` : ''}
                </option>
              ))}
            </select>
          ) : (
            <div className="font-[weight:inherit] text-label text-muted-foreground">
              还没有导入的表。在上方输入业务表名，点“导入并读取结构”即可。
            </div>
          )}

          {tablesQuery.data && tablesQuery.data.total > TABLE_PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
              <span>
                共 {tablesQuery.data.total} 张表，第 {tablePage} / {tableTotalPages} 页
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={tablePage <= 1}
                  onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                >
                  上一页
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={tablePage >= tableTotalPages}
                  onClick={() => setTablePage((p) => Math.min(tableTotalPages, p + 1))}
                >
                  下一页
                </Button>
              </div>
            </div>
          )}

          {detailQuery.isFetching && (
            <div className="font-[weight:inherit] text-label text-muted-foreground">
              <Loader2 className="mr-1 inline h-4 w-4 animate-spin" />
              读取表结构…
            </div>
          )}

          {detailQuery.data && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-label font-medium">
                  字段元数据（{detailQuery.data.columns.length} 列，可改字典与可见性）
                </span>
                <span className="text-size-caption text-muted-foreground">
                  改完立即保存；表结构本身仍以数据库为准
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-md border border-stroke-field bg-muted/20 px-3 py-2">
                <label className="flex items-center gap-2 text-label font-medium">
                  <input
                    id="gen-ui-table-readonly"
                    type="checkbox"
                    checked={detailQuery.data.readOnly ?? false}
                    disabled={saveReadOnly.isPending}
                    onChange={(event) => saveReadOnly.mutate(event.target.checked)}
                    className="h-4 w-4"
                  />
                  只读保护（禁止新建/编辑/删除）
                </label>
                <span className="text-size-caption text-muted-foreground">
                  开启后重新生成只生成列表能力；直接写接口返回 403；不改物理表结构
                </span>
              </div>
              {saveReadOnly.isSuccess && saveReadOnly.data && (
                <div
                  data-testid="gen-ui-readonly-save-status"
                  className="rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-size-caption text-primary"
                >
                  只读保护已{saveReadOnly.data.readOnly ? '开启' : '关闭'}：
                  {saveReadOnly.data.tableName}
                </div>
              )}
              {saveReadOnly.isError && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
                  保存只读保护失败：{saveReadOnly.error.message}
                </div>
              )}
              <div className="overflow-x-auto rounded-md border border-stroke-field bg-background">
                <table className="font-[weight:inherit] w-full min-w-[760px] border-collapse text-label">
                  <thead>
                    <tr className="bg-muted/40 text-muted-foreground">
                      <th className="px-2 py-1.5 text-left font-medium">字段</th>
                      <th className="px-2 py-1.5 text-left font-medium">类型</th>
                      <th className="px-2 py-1.5 text-left font-medium">DB 默认值</th>
                      <th className="px-2 py-1.5 text-left font-medium">字典类型</th>
                      <th className="px-2 py-1.5 text-center font-medium">列表</th>
                      <th className="px-2 py-1.5 text-center font-medium">表单</th>
                      <th className="px-2 py-1.5 text-center font-medium">筛选</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailQuery.data.columns.map((column) => {
                      const dictType = column.dictType ?? ''
                      const known = dictTypesQuery.data?.some((item) => item.dictType === dictType)
                      return (
                        <tr key={column.columnId} className="even:bg-muted/30">
                          <td className="px-2 py-1.5 align-top">
                            <div className="font-mono text-size-caption">{column.columnName}</div>
                            {column.columnComment && (
                              <div className="mt-0.5 max-w-[180px] truncate text-size-caption text-muted-foreground">
                                {column.columnComment}
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-1.5 align-top font-mono text-size-caption text-muted-foreground">
                            {column.columnType}
                          </td>
                          <td className="max-w-[190px] truncate px-2 py-1.5 align-top font-mono text-size-caption text-muted-foreground">
                            {column.columnDefault || '—'}
                          </td>
                          <td className="px-2 py-1.5 align-top">
                            <select
                              id={`gen-ui-col-dict-${column.columnName}`}
                              value={dictType}
                              disabled={saveColumn.isPending}
                              onChange={(event) =>
                                patchColumn(column, { dictType: event.target.value })
                              }
                              className="font-[weight:inherit] h-8 w-full min-w-[180px] rounded-md border border-input bg-transparent px-2 text-label"
                            >
                              <option value="">自动/未设置</option>
                              {dictTypesQuery.data?.map((item) => (
                                <option key={item.dictType} value={item.dictType}>
                                  {item.dictName}（{item.dictType}）
                                </option>
                              ))}
                              {dictType && !known && (
                                <option value={dictType}>{dictType}（未在字典类型表）</option>
                              )}
                            </select>
                          </td>
                          {(['isList', 'isEdit', 'isQuery'] as const).map((flag) => (
                            <td key={flag} className="px-2 py-1.5 text-center align-top">
                              <input
                                type="checkbox"
                                aria-label={`${column.columnName} ${flag}`}
                                checked={column[flag] !== '0'}
                                disabled={saveColumn.isPending}
                                onChange={(event) =>
                                  patchColumn(column, { [flag]: event.target.checked ? '1' : '0' })
                                }
                                className="h-4 w-4"
                              />
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {saveColumn.isSuccess && saveColumn.variables && (
                <div
                  data-testid="gen-ui-column-save-status"
                  className="rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-size-caption text-primary"
                >
                  字段设置已保存：{saveColumn.variables.columnName}（
                  {Object.entries(saveColumn.variables.patch)
                    .map(([key, value]) => `${key}=${value === '' ? '自动/未设置' : value}`)
                    .join('，')}
                  ）
                </div>
              )}
              {saveColumn.isError && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
                  保存字段失败：{saveColumn.error.message}
                </div>
              )}
              {dictTypesQuery.isError && (
                <div className="text-size-caption text-destructive">
                  字典类型读取失败：{dictTypesQuery.error.message}
                </div>
              )}
            </div>
          )}

          {importOpen && importTableId !== null && (
            <div className="space-y-2 rounded-md border border-stroke-field bg-background p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-label font-medium">最近写入（审计）</span>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => void auditQuery.refetch()}
                  disabled={auditQuery.isFetching}
                  className="inline-flex items-center gap-1 rounded-md border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  <RefreshCw className={cn('h-3 w-3', auditQuery.isFetching && 'animate-spin')} />
                  刷新
                </Button>
              </div>
              <p className="text-size-caption text-muted-foreground">
                来自全局 audit_logs：记录{' '}
                {auditQuery.data?.tableName ?? detailQuery.data?.table.tableName ?? ''} 的
                POST/PATCH/DELETE，参数只展示字段名，不展示值。
              </p>
              {auditQuery.isLoading ? (
                <div className="flex items-center text-size-caption text-muted-foreground">
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  读取审计记录…
                </div>
              ) : auditQuery.data ? (
                <div data-testid="gen-ui-audit-list" className="overflow-x-auto">
                  <table className="font-[weight:inherit] w-full min-w-[640px] border-collapse text-label">
                    <thead>
                      <tr className="bg-muted/40 text-muted-foreground">
                        <th className="px-2 py-1.5 text-left font-medium">时间</th>
                        <th className="px-2 py-1.5 text-left font-medium">动作</th>
                        <th className="px-2 py-1.5 text-left font-medium">行 id</th>
                        <th className="px-2 py-1.5 text-left font-medium">操作者</th>
                        <th className="px-2 py-1.5 text-left font-medium">结果</th>
                        <th className="px-2 py-1.5 text-left font-medium">字段</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditQuery.data.list.map((row) => {
                        const actionLabel =
                          row.action === 'POST'
                            ? '新建'
                            : row.action === 'PATCH'
                              ? '更新'
                              : row.action === 'DELETE'
                                ? '删除'
                                : row.action
                        const ok =
                          row.statusCode !== null && row.statusCode >= 200 && row.statusCode < 300
                        return (
                          <tr key={row.id} className="even:bg-muted/30">
                            <td className="whitespace-nowrap px-2 py-1.5 text-size-caption text-muted-foreground">
                              {new Date(row.createdAt).toLocaleString('zh-CN', {
                                hour12: false,
                              })}
                            </td>
                            <td className="px-2 py-1.5">
                              <span className="rounded bg-muted px-1.5 py-0.5 text-size-caption">
                                {actionLabel}
                              </span>
                            </td>
                            <td className="px-2 py-1.5 font-mono text-size-caption text-muted-foreground">
                              {row.resourceId ?? '—'}
                            </td>
                            <td className="px-2 py-1.5 text-size-caption">{row.actor}</td>
                            <td className="px-2 py-1.5">
                              <span
                                className={cn(
                                  'text-size-caption',
                                  ok ? 'text-primary' : 'text-destructive',
                                )}
                              >
                                {row.statusCode ?? '—'}
                              </span>
                            </td>
                            <td className="max-w-[240px] truncate px-2 py-1.5 text-size-caption text-muted-foreground">
                              {row.changedFields.length > 0 ? row.changedFields.join('、') : '—'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  {auditQuery.data.list.length === 0 && (
                    <div className="py-2 text-size-caption text-muted-foreground">
                      暂无写操作记录
                    </div>
                  )}
                </div>
              ) : null}
              {auditQuery.isError && (
                <div className="text-size-caption text-destructive">
                  审计记录读取失败：{auditQuery.error.message}
                </div>
              )}
            </div>
          )}

          {generated &&
            (generated.ok ? (
              <div className="font-[weight:inherit] space-y-2 text-label">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                  <span>表 {detailQuery.data?.table.tableName}</span>
                  <span>{generated.page.spec.columns.length} 列</span>
                  <span>{generated.page.spec.form.fields.length} 表单字段</span>
                  <span>{generated.page.spec.filters.length} 筛选</span>
                  <span data-testid="gen-ui-generated-actions">
                    {generated.page.spec.actions.length} 动作
                  </span>
                </div>
                <div className="text-muted-foreground">
                  跳过列：
                  {generated.page.skipped
                    .map((item) => `${item.column}(${item.reason})`)
                    .join('、') || '无'}
                </div>
                <div className="font-mono text-size-caption text-muted-foreground">
                  {generated.page.capabilities.map((capability) => capability.id).join(' · ')}
                </div>
                {generatedCheck && (
                  <div
                    className={cn(
                      'rounded-md border px-2 py-1',
                      generatedCheck.ok
                        ? 'border-primary/30 bg-primary/5 text-primary'
                        : 'border-destructive/40 bg-destructive/10 text-destructive',
                    )}
                  >
                    校验{generatedCheck.ok ? '通过' : '未通过'} · 错误{' '}
                    {generatedCheck.errors.length}
                    ，警告 {generatedCheck.warnings.length}
                    {generatedCheck.errors[0] ? ` · ${generatedCheck.errors[0]}` : ''}
                  </div>
                )}
                <Button onClick={() => importDraft.mutate()} disabled={busy || !generatedCheck?.ok}>
                  {importDraft.isPending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1 h-4 w-4" />
                  )}
                  生成并存草稿
                </Button>
              </div>
            ) : (
              <div className="font-[weight:inherit] rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-label text-destructive">
                生成失败：{generated.error}
              </div>
            ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="rounded-lg border border-stroke-field">
          <div className="font-[weight:inherit] bg-muted/40 px-3 py-2 text-label text-muted-foreground">
            已入库页面（{ids.length}）
          </div>
          {listQuery.isLoading ? (
            <div className="font-[weight:inherit] px-3 py-6 text-center text-label text-muted-foreground">
              <Loader2 className="mr-1 inline h-4 w-4 animate-spin" />
              读取中
            </div>
          ) : ids.length === 0 ? (
            <div className="font-[weight:inherit] px-3 py-6 text-label text-muted-foreground">
              还没有任何页面 spec。可先用脚本或接口写入{' '}
              <code className="font-mono">admin_page_spec.*</code>。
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
                        <span className="rounded-full border border-dashed border-primary/50 px-1.5 py-0.5 text-size-badge text-primary">
                          草稿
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
            <div className="font-[weight:inherit] rounded-lg border border-dashed border-stroke-field px-4 py-12 text-center text-body text-muted-foreground">
              左侧选一个页面开始编辑
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-[weight:inherit] font-mono text-label text-muted-foreground">
                  {pageSpecKey(selected)}
                </span>
                {draftRow && (
                  <span className="rounded-full border border-dashed border-primary/50 px-2 py-0.5 text-size-badge text-primary">
                    有草稿
                  </span>
                )}
                {!publishedRow && (
                  <span className="rounded-full border border-stroke-field px-2 py-0.5 text-size-badge text-muted-foreground">
                    尚未发布
                  </span>
                )}
              </div>

              <textarea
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
                  保存草稿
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
                  AI 修改
                </Button>
                <Button variant="outline" onClick={openPreview} disabled={busy}>
                  <Eye className="mr-1 h-4 w-4" />
                  预览草稿
                </Button>
                <Button variant="outline" onClick={openPage} disabled={busy || !publishedRow}>
                  <ExternalLink className="mr-1 h-4 w-4" />
                  打开页面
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
                  发布
                </Button>
                <Button
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => discard.mutate()}
                  disabled={busy || !draftRow}
                >
                  <Trash2 className="mr-1 h-4 w-4" />
                  丢弃草稿
                </Button>
              </div>

              <p className="text-size-caption text-muted-foreground">
                固定地址：<code className="font-mono">{specPagePath(selected)}</code>
                {publishedRow ? '（已发布）' : '（尚未发布，打开会显示空态）'}
              </p>

              {message && (
                <div className="font-[weight:inherit] rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-label text-primary">
                  {message}
                </div>
              )}
              {error && (
                <div className="font-[weight:inherit] rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-label text-destructive">
                  {error}
                </div>
              )}

              {validation ? (
                <div
                  className={cn(
                    'font-[weight:inherit] rounded-lg border px-3 py-2 text-label',
                    validation.ok
                      ? 'border-primary/30 bg-primary/5 text-primary'
                      : 'border-destructive/40 bg-destructive/10 text-destructive',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">{validation.ok ? '校验通过' : '校验未通过'}</span>
                    <span>错误 {validation.errors.length}</span>
                    <span>警告 {validation.warnings.length}</span>
                    <span>
                      {validation.spec?.columns.length ?? 0} 列 /{' '}
                      {validation.spec?.filters.length ?? 0} 筛选 /{' '}
                      {validation.spec?.form.fields.length ?? 0} 表单字段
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
                <div className="font-[weight:inherit] rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-label text-destructive">
                  JSON 解析失败：{parsed.ok ? '' : parsed.error}
                </div>
              )}

              {drift.isLoading ? (
                <div
                  data-testid="gen-ui-drift-panel"
                  className="font-[weight:inherit] flex items-center rounded-lg border border-stroke-field px-3 py-2 text-label text-muted-foreground"
                >
                  <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                  正在核对来源表结构…
                </div>
              ) : drift.report ? (
                <div
                  data-testid="gen-ui-drift-panel"
                  className={cn(
                    'font-[weight:inherit] rounded-lg border px-3 py-2 text-label',
                    !drift.report.applicable
                      ? 'border-stroke-field text-muted-foreground'
                      : drift.report.status === 'error'
                        ? 'border-destructive/40 bg-destructive/10 text-destructive'
                        : drift.report.status === 'warning' || drift.report.status === 'unavailable'
                          ? 'border-amber-500/40 bg-amber-500/5 text-amber-700'
                          : 'border-primary/30 bg-primary/5 text-primary',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">
                      {!drift.report.applicable
                        ? '表结构漂移：不适用'
                        : drift.report.status === 'error'
                          ? '表结构漂移：会阻断发布'
                          : drift.report.status === 'unavailable'
                            ? '表结构漂移：未读到来源表'
                            : drift.report.status === 'warning'
                              ? '表结构有变化，请确认'
                              : '表结构与 spec 一致'}
                    </span>
                    {drift.report.table && <span className="font-mono">{drift.report.table}</span>}
                    {drift.report.applicable && (
                      <span>
                        spec {drift.report.specColumns} 列 / 源表 {drift.report.tableColumns} 列
                      </span>
                    )}
                  </div>
                  {!drift.report.applicable && (
                    <p className="mt-1 text-muted-foreground">
                      只有 gen.&lt;table&gt;.list 这类通用 spec 才做来源表核对。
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
                        结构检查本身不可用（不是列/主键冲突）。我已人工确认来源表结构，仍允许这一次发布。
                      </span>
                    </label>
                  )}
                </div>
              ) : null}

              {publishedRow && (
                <div
                  data-testid="gen-ui-audit-panel"
                  className="space-y-2 rounded-lg border border-stroke-field p-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-label font-medium">
                      变更审计
                      {specEventsQuery.data
                        ? `（${filteredAuditEvents.length}/${specEventsQuery.data.list.length}）`
                        : ''}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        data-testid="gen-ui-audit-filter"
                        type="search"
                        value={auditFilter}
                        onChange={(event) => setAuditFilter(event.target.value)}
                        placeholder="筛选操作者/动作/指令"
                        className="w-40 rounded-md border border-stroke-field bg-background px-2 py-1 text-size-caption outline-none focus:border-primary"
                      />
                      <Button
                        variant="outline"
                        type="button"
                        data-testid="gen-ui-audit-export"
                        className="rounded-md border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted disabled:opacity-50"
                        disabled={!specEventsQuery.data}
                        onClick={exportSpecEvents}
                      >
                        导出 JSON
                      </Button>
                      <Button
                        variant="outline"
                        type="button"
                        data-testid="gen-ui-audit-export-all"
                        className="rounded-md border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted"
                        onClick={() => void exportAllAuditEvents()}
                      >
                        导出全部
                      </Button>
                      <label className="cursor-pointer rounded border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted">
                        <input
                          data-testid="gen-ui-audit-verify-import"
                          type="file"
                          accept="application/json,.json"
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            event.target.value = ''
                            if (file) void verifyAuditExport(file)
                          }}
                        />
                        校验导出包
                      </label>
                      <a
                        data-testid="gen-ui-public-verify-link"
                        href="/gen-ui-audit-verify"
                        target="_blank"
                        rel="noreferrer"
                        className="rounded border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted"
                      >
                        公开验签页
                      </a>
                      {auditVerify.status !== 'idle' && (
                        <span
                          data-testid="gen-ui-audit-verify-status"
                          className={cn(
                            'text-size-caption',
                            auditVerify.status === 'valid'
                              ? 'text-emerald-700'
                              : auditVerify.status === 'invalid'
                                ? 'text-red-600'
                                : 'text-muted-foreground',
                          )}
                        >
                          {auditVerify.message}
                        </span>
                      )}
                      <span className="text-size-caption text-muted-foreground">
                        服务端追加 · 操作者取登录会话 · 与生产内容 sha256 绑定 · HMAC 签名
                      </span>
                    </div>
                  </div>
                  {specEventsQuery.data && (
                    <div
                      data-testid="gen-ui-audit-integrity"
                      className={cn(
                        'rounded-md border px-2 py-1.5 text-size-caption',
                        specEventsQuery.data.integrity.status === 'ok'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : [
                                'chain_broken',
                                'signature_invalid',
                                'signature_missing',
                                'anchor_mismatch',
                                'ledger_missing',
                                'ledger_corrupt',
                                'ledger_ahead',
                                'ledger_behind',
                                'ledger_mismatch',
                              ].includes(specEventsQuery.data.integrity.status)
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : 'border-amber-200 bg-amber-50 text-amber-700',
                      )}
                    >
                      <span className="font-medium">
                        {specEventsQuery.data.integrity.status === 'ok'
                          ? '审计链通过'
                          : [
                                'chain_broken',
                                'signature_invalid',
                                'signature_missing',
                                'anchor_mismatch',
                                'ledger_missing',
                                'ledger_corrupt',
                                'ledger_ahead',
                                'ledger_behind',
                                'ledger_mismatch',
                              ].includes(specEventsQuery.data.integrity.status)
                            ? '审计异常'
                            : '审计需复核'}
                      </span>
                      {' · '}
                      {specEventsQuery.data.integrity.message}
                      {specEventsQuery.data.integrity.windowStart
                        ? ` · 窗口从 #${specEventsQuery.data.integrity.windowStart} 开始`
                        : ''}
                      {` · 已签名 ${specEventsQuery.data.integrity.signedEvents} / 未签名 ${specEventsQuery.data.integrity.unsignedEvents}`}
                    </div>
                  )}
                  {specEventsQuery.data &&
                  (specEventsQuery.data.integrity.status === 'missing' ||
                    specEventsQuery.data.integrity.status === 'stale') ? (
                    <button
                      type="button"
                      data-testid="gen-ui-audit-reconcile"
                      className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-size-caption text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      disabled={auditReconciling}
                      onClick={() => void reconcileAudit()}
                    >
                      {auditReconciling ? '补记中…' : '补记审计（需人工确认生产内容）'}
                    </button>
                  ) : null}
                  {specEventsQuery.isLoading ? (
                    <p className="text-size-caption text-muted-foreground">读取审计事件…</p>
                  ) : specEventsQuery.isError ? (
                    <p className="text-size-caption text-destructive">
                      审计读取失败：{specEventsQuery.error.message}
                    </p>
                  ) : specEventsQuery.data ? (
                    filteredAuditEvents.length > 0 ? (
                      <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
                        {filteredAuditEvents.map((event) => (
                          <li
                            key={event.version}
                            data-testid={`gen-ui-audit-entry-${event.version}`}
                            className="rounded-md border border-stroke-field px-2 py-1.5 text-size-caption"
                          >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-mono text-muted-foreground">
                                #{event.version}
                              </span>
                              <span className="font-medium">
                                {event.action === 'rollback'
                                  ? '回滚'
                                  : event.action === 'reconcile'
                                    ? '补记'
                                    : '发布'}
                              </span>
                              <span className="rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                                {SPEC_SOURCE_LABEL[event.source]}
                              </span>
                              <span
                                className={cn(
                                  'rounded px-1.5 py-0.5 text-size-badge',
                                  event.signature
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-muted text-muted-foreground',
                                )}
                              >
                                {event.signature ? '已签名' : '未签名'}
                              </span>
                              <span className="text-muted-foreground">
                                {event.actorName} · {formatMetaTime(event.at)}
                              </span>
                            </div>
                            {(event.instruction || event.note) && (
                              <div
                                className="mt-0.5 truncate text-muted-foreground"
                                title={event.instruction || event.note || ''}
                              >
                                {event.instruction || event.note}
                              </div>
                            )}
                            <div className="mt-0.5 font-mono text-size-badge text-muted-foreground">
                              内容哈希 {event.specHash.slice(0, 12)}… · {event.specBytes} B
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-size-caption text-muted-foreground">
                        没有匹配的审计事件。
                      </p>
                    )
                  ) : (
                    <p className="text-size-caption text-muted-foreground">
                      还没有服务端事件；下一次发布/回滚会写入。
                    </p>
                  )}
                </div>
              )}

              <div
                data-testid="gen-ui-history-panel"
                className="space-y-2 rounded-lg border border-stroke-field p-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-label font-medium">
                    版本历史{historyQuery.data ? `（${historyQuery.data.entries.length}）` : ''}
                  </span>
                  <span className="text-size-caption text-muted-foreground">
                    发布/回滚覆盖生产前自动归档，最多保留 20 版
                  </span>
                </div>
                {publishedRow && (
                  <div
                    data-testid="gen-ui-current-meta"
                    className="space-y-0.5 rounded-md bg-muted/40 px-2 py-1.5 text-size-caption"
                  >
                    {metaQuery.isLoading ? (
                      <div className="text-muted-foreground">读取当前生产版来源…</div>
                    ) : metaQuery.data ? (
                      <>
                        <div>
                          当前生产版来源：
                          <span className="font-medium">
                            {SPEC_SOURCE_LABEL[metaQuery.data.source]}
                          </span>
                          {' · '}
                          {metaQuery.data.actor}
                          {' · '}
                          {formatMetaTime(metaQuery.data.at)}
                        </div>
                        {metaQuery.data.model && <div>模型：{metaQuery.data.model}</div>}
                        {metaQuery.data.instruction && (
                          <div className="truncate" title={metaQuery.data.instruction}>
                            指令：{metaQuery.data.instruction}
                          </div>
                        )}
                        {metaQuery.data.note && <div>备注：{metaQuery.data.note}</div>}
                      </>
                    ) : (
                      <div className="text-muted-foreground">
                        当前生产版来源：未记录（旧版发布时还没有来源信息）
                      </div>
                    )}
                  </div>
                )}
                {historyQuery.isLoading ? (
                  <div className="flex items-center text-size-caption text-muted-foreground">
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    读取历史…
                  </div>
                ) : historyQuery.data && historyQuery.data.entries.length > 0 ? (
                  <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    {historyQuery.data.entries.map((entry) => {
                      const title = entry.spec.title?.fallback || entry.spec.id
                      return (
                        <li
                          key={entry.version}
                          data-testid={`gen-ui-history-entry-${entry.version}`}
                          className="space-y-1 rounded-md border border-stroke-field px-2 py-1.5"
                        >
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-mono text-size-caption text-muted-foreground">
                              v{entry.version}
                            </span>
                            <span className="text-size-caption text-muted-foreground">
                              {entry.savedAt
                                ? new Date(entry.savedAt).toLocaleString('zh-CN', { hour12: false })
                                : '时间未知'}
                            </span>
                            <span className="rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                              {entry.action === 'rollback' ? '被回滚覆盖' : '被发布覆盖'}
                            </span>
                            <Button
                              variant="outline"
                              type="button"
                              data-testid={`gen-ui-history-rollback-${entry.version}`}
                              onClick={() => {
                                setPendingRollback(entry)
                                setMessage(null)
                                setError(null)
                              }}
                              disabled={busy}
                              className="ml-auto rounded-md border border-stroke-field px-2 py-1 text-size-caption text-primary hover:bg-primary/5 disabled:opacity-50"
                            >
                              回滚
                            </Button>
                          </div>
                          <div className="font-[weight:inherit] break-all text-label" title={title}>
                            {title}
                          </div>
                          <div
                            data-testid={`gen-ui-history-meta-${entry.version}`}
                            className="space-y-0.5 text-size-caption text-muted-foreground"
                          >
                            {entry.meta ? (
                              <>
                                <div>
                                  来源：{SPEC_SOURCE_LABEL[entry.meta.source]} · {entry.meta.actor}
                                  {entry.meta.model ? ` · 模型 ${entry.meta.model}` : ''}
                                </div>
                                {entry.meta.instruction && (
                                  <div className="truncate" title={entry.meta.instruction}>
                                    指令：{entry.meta.instruction}
                                  </div>
                                )}
                                {entry.meta.note && <div>备注：{entry.meta.note}</div>}
                              </>
                            ) : (
                              <div>来源：未记录</div>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="text-size-caption text-muted-foreground">
                    {publishedRow
                      ? '还没有历史版本；下次发布覆盖前会归档当前生产版。'
                      : '尚未发布，没有历史版本。'}
                  </p>
                )}
                {historyQuery.isError && (
                  <p className="text-size-caption text-destructive">
                    历史读取失败：{historyQuery.error.message}
                  </p>
                )}
                {historyQuery.data && historyQuery.data.errors.length > 0 && (
                  <p className="text-size-caption text-destructive">
                    {historyQuery.data.errors.slice(0, 3).join('；')}
                  </p>
                )}
                {pendingRollback && (
                  <div
                    data-testid="gen-ui-history-confirm-panel"
                    className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-2"
                  >
                    <p className="text-size-caption">
                      确认回滚到 v{pendingRollback.version}「
                      {pendingRollback.spec.title?.fallback || pendingRollback.spec.id}
                      」？当前生产版会先写入历史，草稿会被这个版本覆盖。
                    </p>
                    <div
                      data-testid="gen-ui-history-confirm-meta"
                      className="text-size-caption text-muted-foreground"
                    >
                      {pendingRollback.meta ? (
                        <>
                          目标版本来源：{SPEC_SOURCE_LABEL[pendingRollback.meta.source]} ·{' '}
                          {pendingRollback.meta.actor} · {formatMetaTime(pendingRollback.meta.at)}
                          {pendingRollback.meta.model
                            ? ` · 模型 ${pendingRollback.meta.model}`
                            : ''}
                          {pendingRollback.meta.instruction && (
                            <span
                              className="block truncate"
                              title={pendingRollback.meta.instruction}
                            >
                              指令：{pendingRollback.meta.instruction}
                            </span>
                          )}
                        </>
                      ) : (
                        '目标版本来源：未记录'
                      )}
                    </div>
                    <div
                      data-testid="gen-ui-history-confirm-diff"
                      className="space-y-1 rounded-md border border-stroke-field bg-background p-2 text-size-caption"
                    >
                      {liveSpecQuery.isLoading ? (
                        <p className="flex items-center text-muted-foreground">
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          正在读取当前生产版…
                        </p>
                      ) : rollbackDiff ? (
                        <>
                          <p className="font-medium">{summarizeDiff(rollbackDiff)}</p>
                          {rollbackDiff.status === 'changed' && (
                            <ul className="space-y-0.5 text-muted-foreground">
                              {rollbackDiff.changes.map((change, index) => (
                                <li key={index}>· {change}</li>
                              ))}
                            </ul>
                          )}
                          {rollbackDiff.status === 'same' && (
                            <p className="text-muted-foreground">
                              目标版本与当前生产版一致，回滚不会改变线上内容。
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-muted-foreground">
                          当前生产版尚未发布或读取失败；确认后会把目标版本直接发布为生产版。
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        data-testid="gen-ui-history-confirm"
                        onClick={() => rollback.mutate(pendingRollback)}
                        disabled={
                          rollback.isPending ||
                          liveSpecQuery.isLoading ||
                          rollbackDiff?.status === 'same'
                        }
                      >
                        {rollback.isPending ? (
                          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="mr-1 h-4 w-4" />
                        )}
                        确认回滚
                      </Button>
                      <Button variant="ghost" onClick={() => setPendingRollback(null)}>
                        取消
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
