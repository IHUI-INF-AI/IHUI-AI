// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Link2,
  Minus,
  Pencil,
  Plus,
  Table2,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import {
  Button,
  Input,
  NativeSelect,
  SearchInput,
  ShareGlyph,
  Textarea,
  StatusPill,
} from '@ihui/ui-react'
import { CHART_PALETTE } from '@ihui/design-tokens'
import { ChevronDown, Eye } from '@/components/icons/lucide-safe'
import { Tooltip } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  addBitableAutomation,
  addBitableField,
  addBitableRecord,
  addBitableTable,
  addBitableView,
  BITABLE_AUTOMATION_MAX_ACTIONS,
  BITABLE_AUTOMATION_MAX_CONDITIONS,
  BITABLE_AUTOMATION_MAX_LOGS,
  BITABLE_COLUMN_WIDTH_DEFAULT,
  BITABLE_CONDITIONAL_FORMATS_MAX,
  BITABLE_CONDITIONAL_STYLES,
  BITABLE_FIELD_TYPES,
  BITABLE_FILTER_OPERATORS,
  BITABLE_PIVOT_AGGREGATIONS,
  bitableAutomationActions,
  bitableAutomationScheduleInterval,
  bitableAutomationTriggerConditions,
  bitableConditionalFormatStyles,
  bitableLinkLabel,
  bitableLinkIds,
  bitableRecordTitle,
  bitableResolvedText,
  bitableTableToCsv,
  bitableViewSorts,
  buildBitableCalendar,
  buildBitableDashboard,
  buildBitableGantt,
  buildBitablePivot,
  clearBitableEditHistory,
  clearBitableSubscriptionNotices,
  clampBitableColumnWidth,
  createBitableDashboardWidget,
  createBitableConditionalFormat,
  defaultAutomationActionValue,
  duplicateBitableView,
  formatBitableRecordText,
  duplicateBitableRecords,
  groupBitableRecords,
  importBitableCsv,
  isBitableAddRecordBlocked,
  isBitableComputedField,
  isBitableExportBlocked,
  isBitableFieldReadOnly,
  isBitableRecordCopyBlocked,
  isBitableRecordDeleteBlocked,
  isBitableRecordLocked,
  isBitableRecordSubscribed,
  isBitableShareBlocked,
  isSafeAttachmentUrl,
  listBitableEditHistory,
  moveBitableFieldOrder,
  moveBitableView,
  orderedBitableFields,
  paginateBitableRecords,
  parseBitableAttachments,
  queryBitableRecords,
  removeBitableAutomation,
  removeBitableField,
  removeBitableRecord,
  removeBitableRecords,
  removeBitableTable,
  removeBitableView,
  renameBitableTable,
  retryBitableAutomationLog,
  runBitableScheduledAutomations,
  runBitableScheduledRule,
  sanitizeBitableFormConfig,
  setBitableAdvancedPermissionEnabled,
  setBitableBlockAddRecord,
  setBitableBlockExport,
  setBitableBlockRecordCopy,
  setBitableBlockRecordDelete,
  setBitableBlockShare,
  setBitableFieldReadOnly,
  setBitableRecordLocked,
  setBitableTableIcon,
  subscribeBitableRecord,
  submitBitableForm,
  summarizeBitableRecords,
  unsubscribeBitableRecord,
  updateBitableAutomation,
  updateBitableCell,
  updateBitableRecordsCell,
  updateBitableField,
  updateBitableView,
  type BitableAutomationEvent,
  type BitableAutomationScheduleInterval,
  type BitableAutomationRule,
  type BitableCellValue,
  type BitableConditionalFormat,
  type BitableConditionalStyle,
  type BitableDashboardChart,
  type BitableDashboardWidget,
  type BitableCsvImportIssue,
  type BitableDoc,
  type BitableField,
  type BitableFieldType,
  type BitableFilterCondition,
  type BitableFilterLogic,
  type BitableFilterOperator,
  type BitableFormConfig,
  type BitablePivotAggregation,
  type BitableRecord,
  type BitableRowHeight,
  type BitableViewSort,
  type BitableViewType,
} from './bitable-model'

/** 数据表自定义图标可选集（与飞书 Bitable「更改图标」同一类能力，纯本地存储于 .ibase）。 */
const BITABLE_TABLE_ICON_PRESETS = ['📋', '📊', '🗂️', '📁', '⭐', '✅', '🔥', '💡', '📌', '🏷️']

interface BitableGridProps {
  readonly doc: BitableDoc
  readonly editable?: boolean
  readonly onChange?: (updater: (doc: BitableDoc) => BitableDoc) => void
  /** 工作区文件 id：提供后可生成记录级分享链接（复用文件分享 token）。 */
  readonly fileId?: string
  readonly className?: string
}

type BitableGridRowItem =
  | { kind: 'group'; key: string; count: number }
  | { kind: 'record'; record: BitableRecord; recordIndex: number }

function defaultBatchEditValue(field: BitableField): string {
  if (field.type === 'checkbox') return '是'
  if (field.type === 'number') return '0'
  if (field.type === 'date') return new Date().toISOString().slice(0, 10)
  if (field.type === 'single_select' || field.type === 'multi_select')
    return field.options?.[0] ?? ''
  return ''
}

function splitOptions(text: string): string[] {
  return text
    .split(/[,，、]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function formatCalendarDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function shiftCalendarMonthKey(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number)
  const date = new Date(year || 2026, (month || 1) - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function formatCalendarMonthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long' }).format(
    new Date(year || 2026, (month || 1) - 1, 1),
  )
}

function formatGanttDate(ms: number): string {
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(new Date(ms))
}

function formatAutomationLogTime(at: string): string {
  const ms = Date.parse(at)
  if (!Number.isFinite(ms)) return at
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ms))
}

function formatPivotNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(2).replace(/\.?0+$/, '')
}

const CONDITIONAL_STYLE_CLASSES: Record<BitableConditionalStyle, string> = {
  danger: 'bg-red-100/80 dark:bg-red-950/40',
  warning: 'bg-amber-100/80 dark:bg-amber-950/40',
  success: 'bg-emerald-100/80 dark:bg-emerald-950/40',
  info: 'bg-sky-100/80 dark:bg-sky-950/40',
}

/**
 * 多维表格网格（预览与编辑共用同一渲染）。
 * 预览态只读展示；编辑态提供数据表/字段/记录增删改，保存由外层编辑面板负责。
 */
export function BitableGrid({
  doc,
  editable = false,
  onChange,
  className,
  fileId,
}: BitableGridProps) {
  const t = useTranslations('docs.projectFiles')
  const [activeTableId, setActiveTableId] = React.useState(doc.tables[0]?.id ?? '')
  const [activeViewId, setActiveViewId] = React.useState('')
  const [iconPickerOpen, setIconPickerOpen] = React.useState(false)
  const [permissionOpen, setPermissionOpen] = React.useState(false)
  const [editHistoryOpen, setEditHistoryOpen] = React.useState(false)
  const [recordCopyHint, setRecordCopyHint] = React.useState('')
  const [selectedRecordIds, setSelectedRecordIds] = React.useState<string[]>([])
  const [batchEditOpen, setBatchEditOpen] = React.useState(false)
  const [fieldsOpen, setFieldsOpen] = React.useState(false)
  const [columnResizePreview, setColumnResizePreview] = React.useState<{
    fieldId: string
    width: number
  } | null>(null)
  const [batchFieldId, setBatchFieldId] = React.useState('')
  const [batchValue, setBatchValue] = React.useState('')
  const [batchStatus, setBatchStatus] = React.useState<string | null>(null)
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(50)
  const [formValues, setFormValues] = React.useState<Record<string, BitableCellValue>>({})
  const [formMissing, setFormMissing] = React.useState<string[]>([])
  const [formStatus, setFormStatus] = React.useState<{
    kind: 'ok' | 'error'
    text: string
  } | null>(null)
  const [viewQuery, setViewQuery] = React.useState('')
  const [calendarMonth, setCalendarMonth] = React.useState('')
  const [dashboardAddChart, setDashboardAddChart] = React.useState<BitableDashboardChart>('kpi')
  const [fieldFormOpen, setFieldFormOpen] = React.useState(false)
  const [newFieldName, setNewFieldName] = React.useState('')
  const [newFieldType, setNewFieldType] = React.useState<BitableFieldType>('text')
  const [newFieldOptions, setNewFieldOptions] = React.useState('')
  const [newFieldFormula, setNewFieldFormula] = React.useState('')
  const [newFieldLinkTableId, setNewFieldLinkTableId] = React.useState('')
  const [newFieldLinkMultiple, setNewFieldLinkMultiple] = React.useState(false)
  const [newFieldLinkBidirectional, setNewFieldLinkBidirectional] = React.useState(false)
  const [newFieldLookupLinkId, setNewFieldLookupLinkId] = React.useState('')
  const [newFieldLookupTargetId, setNewFieldLookupTargetId] = React.useState('')
  const [newFieldRollupFunction, setNewFieldRollupFunction] =
    React.useState<BitablePivotAggregation>('count')
  const [automationOpen, setAutomationOpen] = React.useState(false)
  const [conditionalFormatOpen, setConditionalFormatOpen] = React.useState(false)
  const [fieldError, setFieldError] = React.useState('')
  const [csvStatus, setCsvStatus] = React.useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  )
  const [csvIssues, setCsvIssues] = React.useState<{
    issues: BitableCsvImportIssue[]
    errorCsv: string
  } | null>(null)
  const csvInputRef = React.useRef<HTMLInputElement>(null)
  const formId = React.useId()
  const onChangeRef = React.useRef(onChange)
  onChangeRef.current = onChange

  const table = doc.tables.find((item) => item.id === activeTableId) ?? doc.tables[0]

  React.useEffect(() => {
    if (!doc.tables.some((item) => item.id === activeTableId)) {
      setActiveTableId(doc.tables[doc.tables.length - 1]?.id ?? '')
    }
  }, [doc.tables, activeTableId])

  const views = table?.views ?? []
  const activeView = views.find((item) => item.id === activeViewId) ?? views[0]

  React.useEffect(() => {
    if (!activeView || activeView.id === activeViewId) return
    setActiveViewId(activeView.id)
  }, [activeView, activeViewId])

  React.useEffect(() => {
    setSelectedRecordIds([])
    setFormValues({})
    setFormMissing([])
    setFormStatus(null)
    setCalendarMonth('')
    setPage(1)
    setBatchEditOpen(false)
    setBatchFieldId('')
    setBatchValue('')
    setBatchStatus(null)
    setFieldsOpen(false)
    setColumnResizePreview(null)
  }, [activeTableId, activeViewId])

  React.useEffect(() => {
    setPage(1)
  }, [viewQuery, pageSize])

  // 编辑态打开后立即检查一次到期定时规则，并每分钟检查一次；无到期规则时保持原文档引用不变。
  React.useEffect(() => {
    if (!editable) return
    const runScheduled = (): void => {
      onChangeRef.current?.((current) => runBitableScheduledAutomations(current, new Date()))
    }
    runScheduled()
    const timer = window.setInterval(runScheduled, 60_000)
    return () => window.clearInterval(timer)
  }, [editable])

  if (!table || !activeView) return null

  const activeViewIndex = views.findIndex((view) => view.id === activeView.id)
  const filterConditions: BitableFilterCondition[] =
    activeView.filters && activeView.filters.length > 0
      ? activeView.filters
      : activeView.filterFieldId
        ? [
            {
              fieldId: activeView.filterFieldId,
              operator: activeView.filterOp ?? 'contains',
              value: activeView.filterValue ?? '',
            },
          ]
        : []
  const filterRows: BitableFilterCondition[] =
    filterConditions.length > 0
      ? filterConditions
      : [{ fieldId: '', operator: 'contains', value: '' }]
  const filterLogic: BitableFilterLogic = activeView.filterLogic ?? 'and'
  const sortRows = bitableViewSorts(activeView).filter((item) =>
    table.fields.some((field) => field.id === item.fieldId),
  )
  const visibleRecords = queryBitableRecords(table, activeView, viewQuery, doc)
  const pageResult = paginateBitableRecords(visibleRecords, page, pageSize)
  const gridPage = activeView.type === 'grid' ? pageResult.page : 1
  const gridPageCount = activeView.type === 'grid' ? pageResult.pageCount : 1
  const gridPageRecords = activeView.type === 'grid' ? pageResult.items : visibleRecords
  const hiddenFieldSet = new Set<string>(
    activeView.type === 'grid'
      ? (activeView.hiddenFieldIds ?? []).filter((id) =>
          table.fields.some((field) => field.id === id),
        )
      : [],
  )
  const orderedFields =
    activeView.type === 'grid'
      ? orderedBitableFields(table.fields, activeView.fieldOrder)
      : table.fields
  const visibleFieldList = orderedFields.filter((field) => !hiddenFieldSet.has(field.id))
  const displayFields = visibleFieldList.length > 0 ? visibleFieldList : orderedFields.slice(0, 1)
  const gridRowHeight: BitableRowHeight =
    activeView.type === 'grid' &&
    (activeView.rowHeight === 'compact' || activeView.rowHeight === 'tall')
      ? activeView.rowHeight
      : 'medium'
  const freezeFirstFieldId =
    activeView.type === 'grid' && activeView.freezeFirstColumn === true
      ? displayFields[0]?.id
      : undefined
  const frozenColumnLeft = editable ? '4.5rem' : '2.5rem'
  const columnWidthFor = (fieldId: string): number =>
    columnResizePreview?.fieldId === fieldId
      ? columnResizePreview.width
      : (activeView.columnWidths?.[fieldId] ?? BITABLE_COLUMN_WIDTH_DEFAULT)
  const columnCellStyle = (fieldId: string): React.CSSProperties => {
    const width = columnWidthFor(fieldId)
    return {
      width: `${width}px`,
      minWidth: `${width}px`,
      maxWidth: `${width}px`,
      ...(fieldId === freezeFirstFieldId ? { left: frozenColumnLeft } : {}),
    }
  }
  const gridCollapsedKeys = activeView.collapsedGroupKeys ?? []
  const gridGroups =
    activeView.type === 'grid' && activeView.groupBy
      ? groupBitableRecords(table, gridPageRecords, activeView.groupBy, doc).filter(
          (group) => group.records.length > 0,
        )
      : null
  const gridRowItems: BitableGridRowItem[] = gridGroups
    ? gridGroups.flatMap((group) => {
        const items: BitableGridRowItem[] = [
          { kind: 'group', key: group.key, count: group.records.length },
        ]
        if (gridCollapsedKeys.includes(group.key)) return items
        return [
          ...items,
          ...group.records.map((record) => ({
            kind: 'record' as const,
            record,
            recordIndex: gridPageRecords.findIndex((item) => item.id === record.id),
          })),
        ]
      })
    : gridPageRecords.map((record, recordIndex) => ({
        kind: 'record' as const,
        record,
        recordIndex,
      }))
  const summary = summarizeBitableRecords(table, visibleRecords, doc)
  const singleSelectFields = table.fields.filter((field) => field.type === 'single_select')
  const hasCheckbox = table.fields.some((field) => field.type === 'checkbox')
  const groupField = table.fields.find((field) => field.id === activeView.groupBy)
  const kanbanGroups =
    activeView.type === 'kanban'
      ? groupBitableRecords(table, visibleRecords, activeView.groupBy, doc)
      : []
  const dateFields = table.fields.filter((field) => field.type === 'date')
  const numberFields = table.fields.filter(
    (field) => field.type === 'number' || field.type === 'rollup',
  )
  const ganttData =
    activeView.type === 'gantt' ? buildBitableGantt(table, visibleRecords, activeView, doc) : null
  const calendarData =
    activeView.type === 'calendar'
      ? buildBitableCalendar(table, visibleRecords, activeView, doc)
      : null
  const todayKey = formatCalendarDateKey(new Date())
  const calendarMonthKey =
    calendarMonth || calendarData?.items[0]?.date.slice(0, 7) || todayKey.slice(0, 7)
  const calendarParts = calendarMonthKey.split('-')
  const calendarYear = Number(calendarParts[0]) || 2026
  const calendarMonthIndex = Math.max(0, Math.min(11, (Number(calendarParts[1]) || 1) - 1))
  const calendarLeading = new Date(calendarYear, calendarMonthIndex, 1).getDay()
  const calendarDaysInMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate()
  const calendarCells = Array.from(
    { length: Math.ceil((calendarLeading + calendarDaysInMonth) / 7) * 7 },
    (_, index) => {
      const day = index - calendarLeading + 1
      if (day < 1 || day > calendarDaysInMonth) return null
      return `${calendarYear}-${String(calendarMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    },
  )
  const calendarEvents = new Map<string, Array<{ recordId: string; title: string }>>()
  for (const item of calendarData?.items ?? []) {
    const list = calendarEvents.get(item.date)
    const entry = { recordId: item.recordId, title: item.title }
    if (list) list.push(entry)
    else calendarEvents.set(item.date, [entry])
  }
  const rawCalendarWeekdays = t('bitableCalendarWeekdays').split(/\s+/).filter(Boolean)
  const calendarWeekdays =
    rawCalendarWeekdays.length === 7
      ? rawCalendarWeekdays
      : ['日', '一', '二', '三', '四', '五', '六']
  const pivotData =
    activeView.type === 'pivot' ? buildBitablePivot(table, visibleRecords, activeView, doc) : null
  const dashboardData =
    activeView.type === 'dashboard'
      ? buildBitableDashboard(table, visibleRecords, activeView, doc)
      : []
  const groupableFields = table.fields.filter(
    (field) =>
      field.type === 'single_select' || field.type === 'multi_select' || field.type === 'checkbox',
  )
  const canGroupDashboard = groupableFields.length > 0
  const eligibleFormFields = table.fields.filter((field) => !isBitableComputedField(field))
  const formConfig =
    activeView.type === 'form'
      ? sanitizeBitableFormConfig(activeView.formConfig, table.fields)
      : null
  const formFieldIds = formConfig?.fieldIds ?? []
  const formFieldIdSet = new Set(formFieldIds)
  const formFields = formFieldIds
    .map((fieldId) => table.fields.find((field) => field.id === fieldId))
    .filter((field): field is BitableField => Boolean(field))
  const formRequiredSet = new Set(formConfig?.requiredFieldIds ?? [])
  const formTitle = formConfig?.title?.trim() || table.name.trim() || t('bitableFormDefaultTitle')
  const formDescription = formConfig?.description?.trim() ?? ''
  const formCover = formConfig?.cover?.trim() ?? ''
  const formSubmitLabel = formConfig?.submitLabel?.trim() || t('bitableFormSubmit')
  const formSuccessMessage = formConfig?.successMessage?.trim() || t('bitableFormSuccess')
  const selectedSet = new Set(selectedRecordIds)
  const visibleSelectedIds = visibleRecords
    .filter((record) => selectedSet.has(record.id))
    .map((record) => record.id)
  const visibleSelectedSet = new Set(visibleSelectedIds)
  const allVisibleSelected =
    visibleRecords.length > 0 && visibleSelectedIds.length === visibleRecords.length
  const someVisibleSelected = visibleSelectedIds.length > 0 && !allVisibleSelected
  const batchWritableFields = table.fields.filter(
    (field) => !isBitableComputedField(field) && !isBitableFieldReadOnly(doc, field.id),
  )
  const batchField = batchWritableFields.find((field) => field.id === batchFieldId)

  const toggleRecordSelected = (recordId: string, checked: boolean): void => {
    setSelectedRecordIds((current) => {
      if (checked) return current.includes(recordId) ? current : [...current, recordId]
      return current.filter((id) => id !== recordId)
    })
  }

  const toggleAllVisibleRecords = (checked: boolean): void => {
    setSelectedRecordIds((current) => {
      const visibleIds = new Set(visibleRecords.map((record) => record.id))
      if (checked) {
        const next = [...current]
        for (const record of visibleRecords) {
          if (!next.includes(record.id)) next.push(record.id)
        }
        return next
      }
      return current.filter((id) => !visibleIds.has(id))
    })
  }

  const copyRecordText = (record: BitableRecord): void => {
    if (isBitableRecordCopyBlocked(doc)) return
    const text = formatBitableRecordText(table, record, doc)
    if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setRecordCopyHint(t('bitableRecordCopied'))
        window.setTimeout(() => setRecordCopyHint(''), 1500)
      })
      .catch(() => undefined)
  }

  const copyRecordLink = async (record: BitableRecord): Promise<void> => {
    if (!fileId) return
    if (isBitableShareBlocked(doc)) return
    try {
      const result = await fetchApi<{ share?: { shareToken?: string } }>(
        `/api/files/${encodeURIComponent(fileId)}/share`,
        { method: 'POST', body: JSON.stringify({ permissions: 'view' }) },
      )
      const token = result.success ? result.data?.share?.shareToken : undefined
      if (!token || typeof navigator === 'undefined' || !navigator.clipboard) return
      const link = `${window.location.origin}/api/files/shared/${encodeURIComponent(token)}/page?record=${encodeURIComponent(record.id)}`
      await navigator.clipboard.writeText(link)
      setRecordCopyHint(t('bitableRecordLinkCopied'))
      window.setTimeout(() => setRecordCopyHint(''), 1500)
    } catch {
      // 静默失败：无网络/无剪贴板权限时不阻塞表格操作
    }
  }

  const copyViewLink = async (): Promise<void> => {
    if (!fileId || !activeView.id) return
    if (isBitableShareBlocked(doc)) return
    try {
      const result = await fetchApi<{ share?: { shareToken?: string } }>(
        `/api/files/${encodeURIComponent(fileId)}/share`,
        { method: 'POST', body: JSON.stringify({ permissions: 'view' }) },
      )
      const token = result.success ? result.data?.share?.shareToken : undefined
      if (!token || typeof navigator === 'undefined' || !navigator.clipboard) return
      const link = `${window.location.origin}/api/files/shared/${encodeURIComponent(token)}/page?view=${encodeURIComponent(activeView.id)}`
      await navigator.clipboard.writeText(link)
      setRecordCopyHint(t('bitableViewLinkCopied'))
      window.setTimeout(() => setRecordCopyHint(''), 1500)
    } catch {
      // 静默失败：无网络/无剪贴板权限时不阻塞表格操作
    }
  }

  const duplicateSelectedRecords = (): void => {
    if (visibleSelectedIds.length === 0) return
    if (isBitableRecordCopyBlocked(doc)) return
    patch((current) => duplicateBitableRecords(current, table.id, visibleSelectedIds))
    setSelectedRecordIds([])
  }

  const deleteSelectedRecords = (): void => {
    if (visibleSelectedIds.length === 0) return
    if (isBitableRecordDeleteBlocked(doc)) return
    const deletableIds = visibleSelectedIds.filter((id) => !isBitableRecordLocked(doc, id))
    if (deletableIds.length === 0) return
    patch((current) => removeBitableRecords(current, table.id, deletableIds))
    setSelectedRecordIds([])
  }

  const applyBatchEdit = (): void => {
    if (!batchField || visibleSelectedIds.length === 0) return
    const editableIds = visibleSelectedIds.filter((id) => !isBitableRecordLocked(doc, id))
    if (editableIds.length === 0) return
    const next = updateBitableRecordsCell(doc, table.id, editableIds, batchField.id, batchValue)
    if (next !== doc) patch(() => next)
    setBatchStatus(t('bitableBatchApplied', { count: visibleSelectedIds.length }))
  }

  const fieldTypeLabel = (type: BitableFieldType): string => {
    switch (type) {
      case 'text':
        return t('bitableFieldTypeText')
      case 'number':
        return t('bitableFieldTypeNumber')
      case 'single_select':
        return t('bitableFieldTypeSingleSelect')
      case 'multi_select':
        return t('bitableFieldTypeMultiSelect')
      case 'date':
        return t('bitableFieldTypeDate')
      case 'checkbox':
        return t('bitableFieldTypeCheckbox')
      case 'attachment':
        return t('bitableFieldTypeAttachment')
      case 'formula':
        return t('bitableFieldTypeFormula')
      case 'link':
        return t('bitableFieldTypeLink')
      case 'lookup':
        return t('bitableFieldTypeLookup')
      case 'rollup':
        return t('bitableFieldTypeRollup')
      case 'auto_number':
        return t('bitableFieldTypeAutoNumber')
      case 'created_time':
        return t('bitableFieldTypeCreatedTime')
      case 'updated_time':
        return t('bitableFieldTypeUpdatedTime')
    }
  }

  const pivotAggregationLabel = (aggregation: BitablePivotAggregation): string => {
    switch (aggregation) {
      case 'count':
        return t('bitablePivotCount')
      case 'sum':
        return t('bitablePivotSum')
      case 'avg':
        return t('bitablePivotAvg')
      case 'min':
        return t('bitablePivotMin')
      case 'max':
        return t('bitablePivotMax')
    }
  }

  const filterOperatorLabel = (operator: BitableFilterOperator): string => {
    switch (operator) {
      case 'contains':
        return t('bitableFilterOpContains')
      case 'not_contains':
        return t('bitableFilterOpNotContains')
      case 'equals':
        return t('bitableFilterOpEquals')
      case 'not_equals':
        return t('bitableFilterOpNotEquals')
      case 'is_empty':
        return t('bitableFilterOpIsEmpty')
      case 'is_not_empty':
        return t('bitableFilterOpIsNotEmpty')
    }
  }

  const conditionalStyleLabel = (style: BitableConditionalStyle): string => {
    switch (style) {
      case 'danger':
        return t('bitableConditionalStyleDanger')
      case 'warning':
        return t('bitableConditionalStyleWarning')
      case 'success':
        return t('bitableConditionalStyleSuccess')
      case 'info':
        return t('bitableConditionalStyleInfo')
    }
  }

  const patch = (updater: (current: BitableDoc) => BitableDoc): void => {
    onChange?.(updater)
  }

  const toggleFieldVisibility = (fieldId: string, visible: boolean): void => {
    if (activeView.type !== 'grid') return
    const currentHidden = new Set(activeView.hiddenFieldIds ?? [])
    if (visible) {
      currentHidden.delete(fieldId)
    } else {
      const currentlyVisible = table.fields.filter((field) => !currentHidden.has(field.id))
      if (currentlyVisible.length <= 1 && currentlyVisible[0]?.id === fieldId) return
      currentHidden.add(fieldId)
    }
    const hidden = table.fields
      .filter((field) => currentHidden.has(field.id))
      .map((field) => field.id)
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, {
        hiddenFieldIds: hidden.length > 0 ? hidden : null,
      }),
    )
  }

  const moveGridField = (fieldId: string, direction: 'up' | 'down'): void => {
    if (activeView.type !== 'grid') return
    const currentOrder = orderedFields.map((field) => field.id)
    const nextOrder = moveBitableFieldOrder(table.fields, activeView.fieldOrder, fieldId, direction)
    if (nextOrder.every((id, index) => id === currentOrder[index])) return
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, { fieldOrder: nextOrder }),
    )
  }

  const toggleGridGroupValue = (groupKey: string): void => {
    if (activeView.type !== 'grid') return
    const current = new Set(activeView.collapsedGroupKeys ?? [])
    if (current.has(groupKey)) current.delete(groupKey)
    else current.add(groupKey)
    const nextKeys = Array.from(current)
    patch((currentDoc) =>
      updateBitableView(currentDoc, table.id, activeView.id, {
        collapsedGroupKeys: nextKeys.length > 0 ? nextKeys : null,
      }),
    )
  }

  const resetColumnWidth = (fieldId: string): void => {
    if (activeView.type !== 'grid') return
    setColumnResizePreview(null)
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, {
        columnWidths: { [fieldId]: null },
      }),
    )
  }

  const startColumnResize = (fieldId: string, event: React.PointerEvent<HTMLElement>): void => {
    if (activeView.type !== 'grid') return
    if (event.button != null && event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = activeView.columnWidths?.[fieldId] ?? BITABLE_COLUMN_WIDTH_DEFAULT
    let latest = startWidth
    const onMove = (moveEvent: PointerEvent): void => {
      latest = clampBitableColumnWidth(startWidth + moveEvent.clientX - startX)
      setColumnResizePreview({ fieldId, width: latest })
    }
    const finish = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      setColumnResizePreview(null)
      if (latest === startWidth) return
      const nextWidth = latest === BITABLE_COLUMN_WIDTH_DEFAULT ? null : latest
      patch((current) =>
        updateBitableView(current, table.id, activeView.id, {
          columnWidths: { [fieldId]: nextWidth },
        }),
      )
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }

  const commitFormConfig = (update: Partial<BitableFormConfig>): void => {
    if (!formConfig) return
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, {
        formConfig: { ...formConfig, ...update },
      }),
    )
  }

  const toggleFormField = (fieldId: string, included: boolean): void => {
    if (!formConfig) return
    const currentIds = formConfig.fieldIds ?? []
    const nextIds = included
      ? currentIds.includes(fieldId)
        ? currentIds
        : [...currentIds, fieldId]
      : currentIds.filter((id) => id !== fieldId)
    const nextRequired = (formConfig.requiredFieldIds ?? []).filter((id) => nextIds.includes(id))
    setFormMissing([])
    setFormStatus(null)
    commitFormConfig({ fieldIds: nextIds, requiredFieldIds: nextRequired })
  }

  const toggleFormRequired = (fieldId: string, required: boolean): void => {
    if (!formConfig) return
    const currentRequired = formConfig.requiredFieldIds ?? []
    const nextRequired = required
      ? currentRequired.includes(fieldId)
        ? currentRequired
        : [...currentRequired, fieldId]
      : currentRequired.filter((id) => id !== fieldId)
    setFormMissing([])
    setFormStatus(null)
    commitFormConfig({ requiredFieldIds: nextRequired })
  }

  const updateFormValue = (fieldId: string, value: BitableCellValue): void => {
    setFormValues((current) => ({ ...current, [fieldId]: value }))
    setFormMissing((current) => current.filter((id) => id !== fieldId))
    if (formStatus) setFormStatus(null)
  }

  const submitForm = (): void => {
    if (!editable) return
    const result = submitBitableForm(doc, table.id, activeView.id, formValues)
    if (result.limitReached) {
      setFormStatus({ kind: 'error', text: t('bitableFormLimitReached') })
      return
    }
    if (!result.submitted) {
      setFormMissing(result.missingFieldIds)
      setFormStatus({ kind: 'error', text: t('bitableFormRequiredError') })
      return
    }
    patch(() => result.doc)
    setFormValues({})
    setFormMissing([])
    setFormStatus({ kind: 'ok', text: formSuccessMessage })
  }

  const commitFilterConditions = (conditions: BitableFilterCondition[]): void => {
    const cleaned = conditions.filter((condition) => condition.fieldId)
    patch((current) => {
      if (cleaned.length >= 2) {
        return updateBitableView(current, table.id, activeView.id, {
          filters: cleaned,
          filterLogic: filterLogic === 'or' ? 'or' : 'and',
        })
      }
      const first = cleaned[0]
      return updateBitableView(current, table.id, activeView.id, {
        filters: null,
        filterLogic: null,
        filterFieldId: first?.fieldId ?? null,
        filterOp: first?.operator ?? null,
        filterValue: first?.value ?? null,
      })
    })
  }

  const updateFilterRow = (
    index: number,
    update: Partial<BitableFilterCondition>,
    sourceRows: BitableFilterCondition[] = filterRows,
  ): void => {
    const next = sourceRows.map((condition, position) =>
      position === index ? { ...condition, ...update } : condition,
    )
    commitFilterConditions(next)
  }

  const removeFilterRow = (index: number): void => {
    commitFilterConditions(filterRows.filter((_, position) => position !== index))
  }

  const addFilterCondition = (): void => {
    const firstField = table.fields[0]?.id ?? ''
    if (!firstField) return
    if (filterConditions.length === 0) {
      commitFilterConditions([{ fieldId: firstField, operator: 'contains', value: '' }])
      return
    }
    commitFilterConditions([
      ...filterConditions,
      { fieldId: firstField, operator: 'contains', value: '' },
    ])
  }

  const filterNeedsValue = (operator: BitableFilterOperator): boolean =>
    operator !== 'is_empty' && operator !== 'is_not_empty'

  const commitSortRows = (rows: BitableViewSort[]): void => {
    const seen = new Set<string>()
    const cleaned = rows
      .filter((row) => table.fields.some((field) => field.id === row.fieldId))
      .filter((row) => {
        if (seen.has(row.fieldId)) return false
        seen.add(row.fieldId)
        return true
      })
    patch((current) =>
      updateBitableView(
        current,
        table.id,
        activeView.id,
        cleaned.length >= 2
          ? { sorts: cleaned }
          : cleaned.length === 1
            ? { sort: cleaned[0]! }
            : { sorts: null },
      ),
    )
  }

  const setSortFieldAt = (index: number, fieldId: string): void => {
    if (!fieldId) {
      if (index < sortRows.length)
        commitSortRows(sortRows.filter((_, position) => position !== index))
      return
    }
    const next = sortRows.map((row, position) => (position === index ? { ...row, fieldId } : row))
    if (index >= next.length) next.push({ fieldId, direction: 'asc' })
    commitSortRows(next)
  }

  const setSortDirectionAt = (index: number, direction: 'asc' | 'desc'): void => {
    commitSortRows(
      sortRows.map((row, position) => (position === index ? { ...row, direction } : row)),
    )
  }

  const addSortRow = (): void => {
    const candidate = table.fields.find(
      (field) => !sortRows.some((row) => row.fieldId === field.id),
    )
    if (!candidate) return
    commitSortRows([...sortRows, { fieldId: candidate.id, direction: 'asc' }])
  }

  const commitDashboardWidgets = (widgets: BitableDashboardWidget[]): void => {
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, { dashboardWidgets: widgets }),
    )
  }

  const addDashboardWidget = (): void => {
    if (dashboardAddChart !== 'kpi' && dashboardAddChart !== 'text' && !canGroupDashboard) return
    const widget = createBitableDashboardWidget(table.fields, dashboardAddChart)
    commitDashboardWidgets([...(activeView.dashboardWidgets ?? []), widget])
  }

  const updateDashboardWidget = (
    id: string,
    patchWidget: Partial<BitableDashboardWidget>,
  ): void => {
    commitDashboardWidgets(
      (activeView.dashboardWidgets ?? []).map((widget) =>
        widget.id === id ? { ...widget, ...patchWidget } : widget,
      ),
    )
  }

  const removeDashboardWidget = (id: string): void => {
    commitDashboardWidgets((activeView.dashboardWidgets ?? []).filter((widget) => widget.id !== id))
  }

  const dashboardWidgetTitle = (widget: BitableDashboardWidget): string => {
    if (widget.title?.trim()) return widget.title.trim()
    const valueField = table.fields.find((field) => field.id === widget.valueFieldId)
    const aggregation = pivotAggregationLabel(widget.aggregation)
    if (widget.chart === 'kpi') {
      return valueField ? `${valueField.name} · ${aggregation}` : t('bitableDashboardRecords')
    }
    if (widget.chart === 'text') return t('bitableDashboardTextBlock')
    const groupField = table.fields.find((field) => field.id === widget.groupBy)
    return groupField ? `${groupField.name} · ${aggregation}` : aggregation
  }

  const dashboardSliceLabel = (widget: BitableDashboardWidget, key: string): string => {
    const groupField = table.fields.find((field) => field.id === widget.groupBy)
    if (groupField?.type === 'checkbox') {
      return key === 'true' ? t('bitableDashboardChecked') : t('bitableDashboardUnchecked')
    }
    return key || t('bitableDashboardEmptyKey')
  }

  const exportCsv = (): void => {
    if (isBitableExportBlocked(doc)) return
    if (
      typeof document === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return
    }
    const csv = bitableTableToCsv(table, visibleRecords, doc)
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    const safeName = (table.name.trim() || '多维表格').replace(/[\\/:*?"<>|]/g, '_')
    anchor.href = url
    anchor.download = `${safeName}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  const downloadCsvErrors = (): void => {
    if (
      !csvIssues?.errorCsv ||
      typeof document === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return
    }
    const blob = new Blob([`\ufeff${csvIssues.errorCsv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    const safeName = (table.name.trim() || '多维表格').replace(/[\\/:*?"<>|]/g, '_')
    anchor.href = url
    anchor.download = `${safeName}-错误行.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  const importCsvFile = async (file: File): Promise<void> => {
    if (isBitableAddRecordBlocked(doc)) return
    try {
      const text = await file.text()
      const result = importBitableCsv(doc, table.id, text)
      patch(() => result.doc)
      if (result.skippedRows > 0) {
        setCsvStatus({
          kind: 'ok',
          text: t(
            result.addedRecords > 0 ? 'bitableCsvImportPartial' : 'bitableCsvImportAllSkipped',
            { records: result.addedRecords, skipped: result.skippedRows },
          ),
        })
        setCsvIssues({ issues: result.issues, errorCsv: result.errorCsv })
      } else {
        setCsvIssues(null)
        setCsvStatus({
          kind: 'ok',
          text: t('bitableImportDone', {
            records: result.addedRecords,
            fields: result.addedFields,
          }),
        })
      }
    } catch (error) {
      setCsvIssues(null)
      setCsvStatus({
        kind: 'error',
        text: error instanceof Error && error.message ? error.message : t('bitableImportFailed'),
      })
    }
  }

  const submitNewField = (): void => {
    if (!newFieldName.trim()) {
      setFieldError(t('bitableFieldRequired'))
      return
    }
    const linkTableId = linkFieldTargetId
    if (newFieldType === 'link' && !linkTableId) {
      setFieldError(t('bitableFieldLinkRequired'))
      return
    }
    const isComputedLookup = newFieldType === 'lookup' || newFieldType === 'rollup'
    if (isComputedLookup && (!lookupLinkField?.id || !lookupTargetFieldId)) {
      setFieldError(
        lookupLinkFields.length === 0
          ? t('bitableFieldLookupNoLink')
          : t('bitableFieldLookupRequired'),
      )
      return
    }
    patch((current) =>
      addBitableField(
        current,
        table.id,
        newFieldName.trim(),
        newFieldType,
        splitOptions(newFieldOptions),
        newFieldFormula.trim(),
        newFieldType === 'link' ? linkTableId : '',
        isComputedLookup
          ? {
              lookupLinkFieldId: lookupLinkField?.id ?? '',
              lookupTargetFieldId: lookupTargetFieldId,
              ...(newFieldType === 'rollup' ? { rollupFunction: newFieldRollupFunction } : {}),
            }
          : {},
        newFieldType === 'link'
          ? {
              linkMultiple: newFieldLinkMultiple,
              linkBidirectional: newFieldLinkBidirectional,
            }
          : {},
      ),
    )
    setNewFieldName('')
    setNewFieldType('text')
    setNewFieldOptions('')
    setNewFieldFormula('')
    setNewFieldLinkTableId('')
    setNewFieldLinkMultiple(false)
    setNewFieldLinkBidirectional(false)
    setNewFieldLookupLinkId('')
    setNewFieldLookupTargetId('')
    setNewFieldRollupFunction('count')
    setFieldError('')
    setFieldFormOpen(false)
  }

  const addTable = (): void => {
    setActiveTableId('')
    patch((current) => addBitableTable(current))
  }

  const automationRules = table.automations ?? []
  const automationLogs = table.automationLogs ?? []
  const automationWritableFields = table.fields.filter((field) => !isBitableComputedField(field))
  const linkFieldTables = doc.tables.filter((item) => item.id !== table.id)
  const linkFieldTargetId = newFieldLinkTableId || linkFieldTables[0]?.id || ''
  const lookupLinkFields = table.fields.filter(
    (field) => field.type === 'link' && field.linkTableId,
  )
  const lookupLinkField =
    lookupLinkFields.find((field) => field.id === newFieldLookupLinkId) ?? lookupLinkFields[0]
  const lookupTargetTable = doc.tables.find((item) => item.id === lookupLinkField?.linkTableId)
  const lookupTargetFields = lookupTargetTable?.fields ?? []
  const lookupTargetFieldId = lookupTargetFields.some(
    (field) => field.id === newFieldLookupTargetId,
  )
    ? newFieldLookupTargetId
    : (lookupTargetFields[0]?.id ?? '')

  const addRule = (): void => {
    patch((current) => addBitableAutomation(current, table.id))
  }

  const updateRule = (
    ruleId: string,
    rulePatch: Partial<Omit<BitableAutomationRule, 'id'>>,
  ): void => {
    patch((current) => updateBitableAutomation(current, table.id, ruleId, rulePatch))
  }

  const removeRule = (ruleId: string): void => {
    patch((current) => removeBitableAutomation(current, table.id, ruleId))
  }

  const conditionalFormats = activeView.conditionalFormats ?? []

  const addConditionalFormat = (): void => {
    if (conditionalFormats.length >= BITABLE_CONDITIONAL_FORMATS_MAX) return
    const draft = createBitableConditionalFormat(table.fields)
    if (!draft) return
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, {
        conditionalFormats: [...conditionalFormats, draft],
      }),
    )
  }

  const updateConditionalFormat = (
    index: number,
    change: Partial<Omit<BitableConditionalFormat, 'id'>>,
  ): void => {
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, {
        conditionalFormats: conditionalFormats.map((format, position) =>
          position === index ? { ...format, ...change } : format,
        ),
      }),
    )
  }

  const removeConditionalFormat = (index: number): void => {
    patch((current) =>
      updateBitableView(current, table.id, activeView.id, {
        conditionalFormats: conditionalFormats.filter((_, position) => position !== index),
      }),
    )
  }

  const ruleValueNeedsInput = (operator: BitableFilterOperator): boolean =>
    operator !== 'is_empty' && operator !== 'is_not_empty'

  const renderRuleValue = (
    field: BitableField | undefined,
    value: string,
    onChange: (value: string) => void,
    testId: string,
    ariaLabel: string = t('bitableAutomationValue'),
  ): React.ReactNode => {
    if (!field) return null
    if (field.type === 'checkbox') {
      return (
        <NativeSelect
          aria-label={ariaLabel}
          data-testid={testId}
          value={value || '是'}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-24 text-body"
        >
          <option value="是">{t('bitableAutomationYes')}</option>
          <option value="否">{t('bitableAutomationNo')}</option>
        </NativeSelect>
      )
    }
    if (field.type === 'single_select' || field.type === 'multi_select') {
      const options = field.options ?? []
      return (
        <NativeSelect
          aria-label={ariaLabel}
          data-testid={testId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-28 text-body"
        >
          <option value="">{t('bitableAutomationValuePlaceholder')}</option>
          {value && !options.includes(value) ? <option value={value}>{value}</option> : null}
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </NativeSelect>
      )
    }
    if (field.type === 'link') {
      const target = doc.tables.find((item) => item.id === field.linkTableId)
      return (
        <NativeSelect
          aria-label={ariaLabel}
          data-testid={testId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-32 text-body"
        >
          <option value="">{t('bitableLinkUnlinked')}</option>
          {(target?.records ?? []).map((record) => (
            <option key={record.id} value={record.id}>
              {target
                ? bitableRecordTitle(target, record) || t('bitableUntitledRecord')
                : record.id}
            </option>
          ))}
        </NativeSelect>
      )
    }
    return (
      <Input
        aria-label={ariaLabel}
        data-testid={testId}
        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t('bitableAutomationValuePlaceholder')}
        className="h-8 w-28 text-body"
      />
    )
  }

  const cellInput = (
    field: BitableField,
    record: BitableRecord,
    options?: {
      onValueChange?: (value: BitableCellValue) => void
      label?: string
      forceEditable?: boolean
    },
  ): React.ReactNode => {
    const raw = record.cells[field.id]
    const recordLocked = isBitableRecordLocked(doc, record.id)
    const isEditable =
      ((editable && !isBitableFieldReadOnly(doc, field.id)) || options?.forceEditable === true) &&
      !recordLocked
    const label = options?.label ?? `${field.name} · ${table.records.indexOf(record) + 1}`
    const inForm = options?.label !== undefined
    const setValue = (value: BitableCellValue): void => {
      if (isBitableRecordLocked(doc, record.id)) return
      if (options?.onValueChange) {
        options.onValueChange(value)
        return
      }
      patch((current) => updateBitableCell(current, table.id, record.id, field.id, value))
    }
    if (field.type === 'checkbox') {
      const checked = raw === true
      if (isEditable) {
        return (
          <input
            type="checkbox"
            aria-label={label}
            checked={checked}
            onChange={(event) => setValue(event.target.checked)}
            className="h-4 w-4 cursor-pointer"
          />
        )
      }
      return checked ? (
        <Check className="h-4 w-4 text-primary" aria-label="✓" />
      ) : (
        <Minus className="h-4 w-4 text-muted-foreground" aria-label="—" />
      )
    }
    if (field.type === 'single_select') {
      const value = typeof raw === 'string' ? raw : ''
      const options = field.options ?? []
      if (isEditable) {
        return (
          <NativeSelect
            aria-label={label}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className={cn('h-8 text-body', inForm ? 'w-full min-w-[7rem]' : 'min-w-[7rem]')}
          >
            <option value="">{t('bitableNoOptions')}</option>
            {value && !options.includes(value) ? <option value={value}>{value}</option> : null}
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </NativeSelect>
        )
      }
      return value ? (
        <StatusPill className="bg-secondary">{value}</StatusPill>
      ) : (
        <span className="text-muted-foreground">—</span>
      )
    }
    if (isBitableComputedField(field)) {
      const computed = bitableResolvedText(table, field, record, doc)
      const isError = computed === '#公式错误'
      return (
        <span
          data-testid={
            field.type === 'formula' ? 'bitable-formula-cell' : `bitable-${field.type}-cell`
          }
          className={cn('whitespace-pre-wrap', isError && 'text-destructive')}
        >
          {computed || '—'}
        </span>
      )
    }
    if (field.type === 'multi_select') {
      const selected = Array.isArray(raw) ? raw : []
      const options = Array.from(new Set([...(field.options ?? []), ...selected]))
      if (isEditable) {
        return (
          <div
            role="group"
            aria-label={label}
            className={cn('flex flex-wrap gap-1', inForm ? 'min-w-0' : 'min-w-[9rem]')}
            data-testid="bitable-multi-select"
          >
            {options.length === 0 ? (
              <span className="text-label text-muted-foreground">—</span>
            ) : null}
            {options.map((option) => {
              const active = selected.includes(option)
              return (
                <Button
                  variant="bare"
                  key={option}
                  type="button"
                  aria-pressed={active}
                  data-testid="bitable-multi-option"
                  onClick={() =>
                    setValue(
                      active ? selected.filter((item) => item !== option) : [...selected, option],
                    )
                  }
                  className={cn(
                    'h-auto rounded-md border px-2 py-0.5 text-label transition-colors',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-line-container bg-background text-muted-foreground hover:bg-muted',
                  )}
                >
                  {option}
                </Button>
              )
            })}
          </div>
        )
      }
      return selected.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {selected.map((item) => (
            <StatusPill key={item} className="bg-secondary">
              {item}
            </StatusPill>
          ))}
        </div>
      ) : (
        <span className="text-muted-foreground">—</span>
      )
    }
    if (field.type === 'attachment') {
      const value = typeof raw === 'string' ? raw : ''
      if (isEditable) {
        return (
          <Textarea
            aria-label={label}
            data-testid="bitable-attachment-input"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('bitableAttachmentPlaceholder')}
            rows={2}
            className={cn(
              'min-h-14 resize-y rounded-md border border-line-container bg-background px-2 py-1 text-body outline-none focus-visible:ring-2 focus-visible:ring-ring',
              inForm ? 'w-full min-w-0' : 'w-full min-w-[10rem]',
            )}
          />
        )
      }
      const attachments = parseBitableAttachments(value)
      return attachments.length > 0 ? (
        <div className="grid gap-0.5">
          {attachments.map((item, index) =>
            isSafeAttachmentUrl(item.url) ? (
              <a
                key={`${item.url}-${index}`}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-label text-primary underline-offset-2 hover:underline"
              >
                {item.name}
              </a>
            ) : (
              <span key={`${item.url}-${index}`} className="text-label text-muted-foreground">
                {item.name}
              </span>
            ),
          )}
        </div>
      ) : (
        <span className="text-muted-foreground">—</span>
      )
    }
    if (field.type === 'link') {
      const ids = bitableLinkIds(raw)
      const target = doc.tables.find((item) => item.id === field.linkTableId)
      const targetRecords = target?.records ?? []
      if (field.linkMultiple) {
        if (isEditable) {
          return (
            <div
              role="group"
              aria-label={label}
              data-testid="bitable-link-multi"
              className={cn(
                'flex flex-wrap gap-1',
                inForm ? 'min-w-0' : 'min-w-[11rem] max-w-[18rem]',
              )}
            >
              {targetRecords.length === 0 ? (
                <span className="text-label text-muted-foreground">—</span>
              ) : null}
              {targetRecords.map((item) => {
                const active = ids.includes(item.id)
                return (
                  <Button
                    variant="bare"
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    data-testid="bitable-link-multi-option"
                    onClick={() =>
                      setValue(active ? ids.filter((id) => id !== item.id) : [...ids, item.id])
                    }
                    className={cn(
                      'h-auto rounded-md border px-2 py-0.5 text-label transition-colors',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-line-container bg-background text-muted-foreground hover:bg-muted',
                    )}
                  >
                    {target
                      ? bitableRecordTitle(target, item) || t('bitableUntitledRecord')
                      : item.id}
                  </Button>
                )
              })}
            </div>
          )
        }
        const labelText = bitableLinkLabel(doc, field, ids)
        return labelText ? (
          <StatusPill className="bg-secondary">{labelText}</StatusPill>
        ) : (
          <span className="text-muted-foreground">—</span>
        )
      }
      const value = ids[0] ?? ''
      if (isEditable) {
        const known = targetRecords.some((item) => item.id === value)
        return (
          <NativeSelect
            aria-label={label}
            data-testid="bitable-link-select"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className={cn('h-8 text-body', inForm ? 'w-full min-w-[7rem]' : 'min-w-[9rem]')}
          >
            <option value="">{t('bitableLinkUnlinked')}</option>
            {value && !known ? <option value={value}>{value}</option> : null}
            {targetRecords.map((item) => (
              <option key={item.id} value={item.id}>
                {target ? bitableRecordTitle(target, item) || t('bitableUntitledRecord') : item.id}
              </option>
            ))}
          </NativeSelect>
        )
      }
      const labelText = bitableLinkLabel(doc, field, value)
      return labelText ? (
        <StatusPill className="bg-secondary">{labelText}</StatusPill>
      ) : (
        <span className="text-muted-foreground">—</span>
      )
    }
    const value = typeof raw === 'string' ? raw : ''
    if (isEditable) {
      return (
        <Input
          aria-label={label}
          type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className={cn('h-8 text-body', inForm ? 'w-full min-w-0' : 'min-w-[8rem]')}
        />
      )
    }
    return value ? (
      <span className="whitespace-pre-wrap">{value}</span>
    ) : (
      <span className="text-muted-foreground">—</span>
    )
  }

  return (
    <div
      className={cn(
        'flex min-h-0 flex-col gap-2 overflow-auto rounded-lg border border-line-container bg-background p-3',
        className,
      )}
      data-testid="bitable-grid"
    >
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label={t('bitableTables')}
          value={table.id}
          onChange={(event) => setActiveTableId(event.target.value)}
          className="h-8 w-auto min-w-[8rem] max-w-[14rem] text-body"
        >
          {doc.tables.map((item, index) => (
            <option key={item.id} value={item.id}>
              {item.icon ? `${item.icon} ` : ''}
              {item.name.trim() || `${t('bitableTableName')} ${index + 1}`}
            </option>
          ))}
        </NativeSelect>
        {editable ? (
          <>
            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                aria-label={t('bitableChangeIcon')}
                data-testid="bitable-table-icon"
                onClick={() => setIconPickerOpen((open) => !open)}
              >
                {table.icon ?? <Table2 aria-hidden className="h-4 w-4" />}
              </Button>
              {iconPickerOpen ? (
                <div
                  className="absolute left-0 top-full z-30 mt-1 flex w-56 max-w-[calc(100cqw-1rem)] flex-wrap gap-1 rounded-md border border-line-container bg-popover p-2 shadow-elevation-md"
                  data-testid="bitable-table-icon-picker"
                >
                  {BITABLE_TABLE_ICON_PRESETS.map((icon) => (
                    <Button
                      key={icon}
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`${t('bitableChangeIcon')} ${icon}`}
                      onClick={() => {
                        patch((current) => setBitableTableIcon(current, table.id, icon))
                        setIconPickerOpen(false)
                      }}
                    >
                      {icon}
                    </Button>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2 text-label text-muted-foreground"
                    onClick={() => {
                      patch((current) => setBitableTableIcon(current, table.id, ''))
                      setIconPickerOpen(false)
                    }}
                  >
                    {t('bitableClearIcon')}
                  </Button>
                </div>
              ) : null}
            </div>
            <Input
              aria-label={t('bitableTableName')}
              value={table.name}
              onChange={(event) =>
                patch((current) => renameBitableTable(current, table.id, event.target.value))
              }
              placeholder={t('bitableTableName')}
              className="h-8 w-44 text-body"
            />
            <Button variant="outline" size="sm" onClick={addTable}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableNewTable')}
            </Button>
            <Tooltip content={t('bitableDeleteTable')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={doc.tables.length <= 1}
                  aria-label={t('bitableDeleteTable')}
                  onClick={() => patch((current) => removeBitableTable(current, table.id))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </span>
            </Tooltip>
            <span className="ml-auto text-label text-muted-foreground">
              {t('bitableRecordCount', { count: table.records.length })}
            </span>
          </>
        ) : null}
      </div>

      <div
        className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-muted/20 px-2 py-1.5"
        data-testid="bitable-view-bar"
      >
        <NativeSelect
          aria-label={t('bitableViews')}
          data-testid="bitable-view-select"
          value={activeView.id}
          onChange={(event) => setActiveViewId(event.target.value)}
          className="h-8 w-auto min-w-[7rem] max-w-[12rem] text-body"
        >
          {views.map((view) => (
            <option key={view.id} value={view.id}>
              {view.name}
            </option>
          ))}
        </NativeSelect>
        {editable ? (
          <>
            <Input
              aria-label={t('bitableViewName')}
              data-testid="bitable-view-name"
              value={activeView.name}
              onChange={(event) =>
                patch((current) =>
                  updateBitableView(current, table.id, activeView.id, { name: event.target.value }),
                )
              }
              className="h-8 w-32 text-body"
            />
            <Tooltip content={t('bitableDuplicateView')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  data-testid="bitable-duplicate-view"
                  aria-label={t('bitableDuplicateView')}
                  onClick={() => {
                    const beforeIds = new Set(views.map((view) => view.id))
                    const next = duplicateBitableView(doc, table.id, activeView.id)
                    const added = next.tables
                      .find((item) => item.id === table.id)
                      ?.views.find((view) => !beforeIds.has(view.id))
                    patch(() => next)
                    if (added) setActiveViewId(added.id)
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={t('bitableMoveViewUp')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  data-testid="bitable-move-view-up"
                  aria-label={t('bitableMoveViewUp')}
                  disabled={activeViewIndex <= 0}
                  onClick={() =>
                    patch((current) => moveBitableView(current, table.id, activeView.id, 'up'))
                  }
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={t('bitableMoveViewDown')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  data-testid="bitable-move-view-down"
                  aria-label={t('bitableMoveViewDown')}
                  disabled={activeViewIndex < 0 || activeViewIndex >= views.length - 1}
                  onClick={() =>
                    patch((current) => moveBitableView(current, table.id, activeView.id, 'down'))
                  }
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
              </span>
            </Tooltip>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-add-grid-view"
              onClick={() => {
                const next = addBitableView(doc, table.id, 'grid')
                const added = next.tables.find((item) => item.id === table.id)?.views.at(-1)
                patch(() => next)
                if (added) setActiveViewId(added.id)
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableViewGrid')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-add-kanban-view"
              onClick={() => {
                const next = addBitableView(doc, table.id, 'kanban')
                const added = next.tables.find((item) => item.id === table.id)?.views.at(-1)
                patch(() => next)
                if (added) setActiveViewId(added.id)
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableViewKanban')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-add-gantt-view"
              onClick={() => {
                const next = addBitableView(doc, table.id, 'gantt')
                const added = next.tables.find((item) => item.id === table.id)?.views.at(-1)
                patch(() => next)
                if (added) setActiveViewId(added.id)
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableViewGantt')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-add-pivot-view"
              onClick={() => {
                const next = addBitableView(doc, table.id, 'pivot')
                const added = next.tables.find((item) => item.id === table.id)?.views.at(-1)
                patch(() => next)
                if (added) setActiveViewId(added.id)
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableViewPivot')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-add-dashboard-view"
              onClick={() => {
                const next = addBitableView(doc, table.id, 'dashboard')
                const added = next.tables.find((item) => item.id === table.id)?.views.at(-1)
                patch(() => next)
                if (added) setActiveViewId(added.id)
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableViewDashboard')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-add-form-view"
              onClick={() => {
                const next = addBitableView(doc, table.id, 'form')
                const added = next.tables.find((item) => item.id === table.id)?.views.at(-1)
                patch(() => next)
                if (added) setActiveViewId(added.id)
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableViewForm')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-toggle-automations"
              aria-expanded={automationOpen}
              onClick={() => setAutomationOpen((open) => !open)}
            >
              <Zap className="mr-1 h-3.5 w-3.5" />
              {t('bitableAutomations')}
              {automationRules.length > 0 ? ` (${automationRules.length})` : ''}
            </Button>
            {activeView.type === 'grid' ? (
              <Button
                variant="outline"
                size="sm"
                data-testid="bitable-toggle-conditional-formats"
                aria-expanded={conditionalFormatOpen}
                onClick={() => setConditionalFormatOpen((open) => !open)}
              >
                {t('bitableConditionalFormats')}
                {conditionalFormats.length > 0 ? ` (${conditionalFormats.length})` : ''}
              </Button>
            ) : null}
            {activeView.type === 'grid' ? (
              <Button
                variant="outline"
                size="sm"
                data-testid="bitable-toggle-fields"
                aria-expanded={fieldsOpen}
                onClick={() => setFieldsOpen((open) => !open)}
              >
                <Eye className="mr-1 h-3.5 w-3.5" />
                {t('bitableFields')}
              </Button>
            ) : null}
            {activeView.type === 'grid' ? (
              <Button
                variant="outline"
                size="sm"
                data-testid="bitable-toggle-permissions"
                aria-expanded={permissionOpen}
                onClick={() => setPermissionOpen((open) => !open)}
              >
                {t('bitableAdvancedPermission')}
                {doc.permissions?.enabled ? ' ✓' : ''}
              </Button>
            ) : null}
            {activeView.type === 'grid' ? (
              <Button
                variant="outline"
                size="sm"
                data-testid="bitable-toggle-edit-history"
                aria-expanded={editHistoryOpen}
                onClick={() => setEditHistoryOpen((open) => !open)}
              >
                {t('bitableEditHistory')}
                {(doc.editHistory?.length ?? 0) > 0 ? ` (${doc.editHistory?.length ?? 0})` : ''}
              </Button>
            ) : null}
            {activeView.type === 'grid' ? (
              <Button
                variant={freezeFirstFieldId ? 'default' : 'outline'}
                size="sm"
                data-testid="bitable-freeze-first-column"
                aria-pressed={Boolean(freezeFirstFieldId)}
                onClick={() =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      freezeFirstColumn: freezeFirstFieldId ? null : true,
                    }),
                  )
                }
              >
                {t('bitableFreezeFirstColumn')}
              </Button>
            ) : null}
            {fileId ? (
              <Tooltip content={t('bitableCopyViewLink')}>
                <span className="inline-flex">
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="bitable-copy-view-link"
                    aria-label={t('bitableCopyViewLink')}
                    onClick={() => void copyViewLink()}
                  >
                    <Link2 className="mr-1 h-3.5 w-3.5" />
                    {t('bitableCopyViewLink')}
                  </Button>
                </span>
              </Tooltip>
            ) : null}
            <Tooltip content={t('bitableDeleteView')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  data-testid="bitable-delete-view"
                  disabled={views.length <= 1}
                  aria-label={t('bitableDeleteView')}
                  onClick={() => {
                    const remaining = views.filter((view) => view.id !== activeView.id)
                    patch((current) => removeBitableView(current, table.id, activeView.id))
                    setActiveViewId(remaining[0]?.id ?? '')
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </span>
            </Tooltip>
          </>
        ) : null}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {activeView.type === 'grid' ? (
            <span className="flex items-center gap-1" data-testid="bitable-pagination">
              {editable ? (
                <NativeSelect
                  aria-label={t('bitableRowHeight')}
                  data-testid="bitable-row-height"
                  value={gridRowHeight}
                  onChange={(event) => {
                    const height = event.target.value as BitableRowHeight
                    patch((current) =>
                      updateBitableView(current, table.id, activeView.id, {
                        rowHeight: height === 'medium' ? null : height,
                      }),
                    )
                  }}
                  className="h-7 w-20 text-label"
                >
                  <option value="compact">{t('bitableRowHeightCompact')}</option>
                  <option value="medium">{t('bitableRowHeightMedium')}</option>
                  <option value="tall">{t('bitableRowHeightTall')}</option>
                </NativeSelect>
              ) : null}
              <NativeSelect
                aria-label={t('bitablePageSize')}
                data-testid="bitable-page-size"
                value={String(pageSize)}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="h-7 w-16 text-label"
              >
                {[20, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {t('bitablePageSizeOption', { count: size })}
                  </option>
                ))}
              </NativeSelect>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                data-testid="bitable-page-prev"
                aria-label={t('bitablePagePrev')}
                disabled={gridPage <= 1}
                onClick={() => setPage(Math.max(1, gridPage - 1))}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <span
                className="min-w-14 text-center text-label text-muted-foreground"
                data-testid="bitable-page-info"
              >
                {t('bitablePageInfo', { page: gridPage, total: gridPageCount })}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                data-testid="bitable-page-next"
                aria-label={t('bitablePageNext')}
                disabled={gridPage >= gridPageCount}
                onClick={() => setPage(Math.min(gridPageCount, gridPage + 1))}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </span>
          ) : null}
          <span className="text-label text-muted-foreground" data-testid="bitable-visible-count">
            {t('bitableVisibleCount', {
              visible: visibleRecords.length,
              total: table.records.length,
            })}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-2" data-testid="bitable-view-controls">
        <SearchInput
          aria-label={t('bitableSearchPlaceholder')}
          data-testid="bitable-search"
          value={viewQuery}
          onChange={(event) => setViewQuery(event.target.value)}
          placeholder={t('bitableSearchPlaceholder')}
          wrapperClassName={activeView.type === 'form' ? 'hidden' : 'min-w-[10rem] flex-1'}
        />
        <div
          className={cn(
            'flex w-full flex-col gap-1.5 rounded-md border border-line-container bg-background/60 p-2',
            activeView.type === 'form' && 'hidden',
          )}
          data-testid="bitable-filter-panel"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label font-medium text-foreground">
              {t('bitableFilterField')}
            </span>
            {filterConditions.length >= 2 ? (
              <NativeSelect
                aria-label={t('bitableFilterAnd')}
                data-testid="bitable-filter-logic"
                value={filterLogic}
                onChange={(event) => {
                  const nextLogic: BitableFilterLogic = event.target.value === 'or' ? 'or' : 'and'
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      filterLogic: nextLogic,
                    }),
                  )
                }}
                className="h-7 w-32 text-label"
              >
                <option value="and">{t('bitableFilterAnd')}</option>
                <option value="or">{t('bitableFilterOr')}</option>
              </NativeSelect>
            ) : null}
            {editable ? (
              <Button
                variant="outline"
                size="xs"
                data-testid="bitable-filter-add"
                onClick={addFilterCondition}
                disabled={table.fields.length === 0}
                className="ml-auto"
              >
                <Plus className="mr-1 h-3 w-3" />
                {t('bitableFilterAdd')}
              </Button>
            ) : null}
          </div>
          {filterRows.map((condition, index) => {
            const operator = condition.operator ?? 'contains'
            const fieldTestId =
              index === 0 ? 'bitable-filter-field' : `bitable-filter-field-${index}`
            const opTestId = index === 0 ? 'bitable-filter-op' : `bitable-filter-op-${index}`
            const valueTestId =
              index === 0 ? 'bitable-filter-value' : `bitable-filter-value-${index}`
            const removeTestId =
              index === 0 ? 'bitable-filter-remove' : `bitable-filter-remove-${index}`
            return (
              <div key={index} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
                  {t('bitableFilterField')}
                  <NativeSelect
                    aria-label={t('bitableFilterField')}
                    data-testid={fieldTestId}
                    value={condition.fieldId}
                    onChange={(event) => updateFilterRow(index, { fieldId: event.target.value })}
                    className="h-8 w-28 text-body"
                  >
                    <option value="">{t('bitableFilterNone')}</option>
                    {table.fields.map((field) => (
                      <option key={field.id} value={field.id}>
                        {field.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                {condition.fieldId ? (
                  <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
                    {t('bitableFilterOp')}
                    <NativeSelect
                      aria-label={t('bitableFilterOp')}
                      data-testid={opTestId}
                      value={operator}
                      onChange={(event) =>
                        updateFilterRow(index, {
                          operator: event.target.value as BitableFilterOperator,
                        })
                      }
                      className="h-8 w-28 text-body"
                    >
                      {BITABLE_FILTER_OPERATORS.map((item) => (
                        <option key={item} value={item}>
                          {filterOperatorLabel(item)}
                        </option>
                      ))}
                    </NativeSelect>
                  </label>
                ) : null}
                {condition.fieldId && filterNeedsValue(operator) ? (
                  <label className="flex min-w-[8rem] flex-1 flex-col gap-0.5 text-label text-muted-foreground">
                    {t('bitableFilterValue')}
                    <Input
                      aria-label={t('bitableFilterValue')}
                      data-testid={valueTestId}
                      value={condition.value ?? ''}
                      onChange={(event) => updateFilterRow(index, { value: event.target.value })}
                      className="h-8 w-full text-body"
                    />
                  </label>
                ) : null}
                {editable && (condition.fieldId || index > 0) ? (
                  <Tooltip content={t('bitableFilterRemove')}>
                    <span className="inline-flex">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        data-testid={removeTestId}
                        aria-label={t('bitableFilterRemove')}
                        onClick={() => removeFilterRow(index)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  </Tooltip>
                ) : null}
              </div>
            )
          })}
        </div>
        <div
          className={cn(
            'flex w-full flex-col gap-1.5 rounded-md border border-line-container bg-background/60 p-2',
            activeView.type === 'form' && 'hidden',
          )}
          data-testid="bitable-sort-panel"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label font-medium text-foreground">{t('bitableSortField')}</span>
            {editable ? (
              <Button
                variant="outline"
                size="xs"
                data-testid="bitable-sort-add"
                onClick={addSortRow}
                disabled={sortRows.length >= table.fields.length}
                className="ml-auto"
              >
                <Plus className="mr-1 h-3 w-3" />
                {t('bitableSortAdd')}
              </Button>
            ) : null}
          </div>
          {(sortRows.length > 0 ? sortRows : [{ fieldId: '', direction: 'asc' as const }]).map(
            (sortRow, index) => {
              const fieldTestId = index === 0 ? 'bitable-sort-field' : `bitable-sort-field-${index}`
              const directionTestId =
                index === 0 ? 'bitable-sort-direction' : `bitable-sort-direction-${index}`
              const removeTestId =
                index === 0 ? 'bitable-sort-remove' : `bitable-sort-remove-${index}`
              return (
                <div key={index} className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
                    {t('bitableSortField')}
                    <NativeSelect
                      aria-label={t('bitableSortField')}
                      data-testid={fieldTestId}
                      value={sortRow.fieldId}
                      onChange={(event) => setSortFieldAt(index, event.target.value)}
                      className="h-8 w-28 text-body"
                    >
                      <option value="">{t('bitableSortNone')}</option>
                      {table.fields.map((field) => (
                        <option key={field.id} value={field.id}>
                          {field.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </label>
                  {sortRow.fieldId ? (
                    <NativeSelect
                      aria-label={t('bitableSortDirection')}
                      data-testid={directionTestId}
                      value={sortRow.direction}
                      onChange={(event) =>
                        setSortDirectionAt(index, event.target.value === 'desc' ? 'desc' : 'asc')
                      }
                      className="h-8 w-24 text-body"
                    >
                      <option value="asc">{t('bitableSortAsc')}</option>
                      <option value="desc">{t('bitableSortDesc')}</option>
                    </NativeSelect>
                  ) : null}
                  {editable && sortRow.fieldId ? (
                    <Tooltip content={t('bitableSortRemove')}>
                      <span className="inline-flex">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          data-testid={removeTestId}
                          aria-label={t('bitableSortRemove')}
                          onClick={() =>
                            commitSortRows(sortRows.filter((_, position) => position !== index))
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </span>
                    </Tooltip>
                  ) : null}
                </div>
              )
            },
          )}
        </div>
        {editable && conditionalFormatOpen && activeView.type === 'grid' ? (
          <div
            className="flex w-full flex-col gap-1.5 rounded-md border border-line-container bg-background/60 p-2"
            data-testid="bitable-conditional-format-panel"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-label font-medium text-foreground">
                {t('bitableConditionalFormats')}
              </span>
              <span className="text-label text-muted-foreground">
                {t('bitableConditionalFormatsHint')}
              </span>
              <Button
                variant="outline"
                size="xs"
                data-testid="bitable-conditional-format-add"
                onClick={addConditionalFormat}
                disabled={conditionalFormats.length >= BITABLE_CONDITIONAL_FORMATS_MAX}
                className="ml-auto"
              >
                <Plus className="mr-1 h-3 w-3" />
                {t('bitableConditionalFormatAdd')}
              </Button>
            </div>
            {conditionalFormats.length === 0 ? (
              <p
                className="text-label text-muted-foreground"
                data-testid="bitable-conditional-format-empty"
              >
                {t('bitableConditionalFormatEmpty')}
              </p>
            ) : (
              <div className="grid gap-2">
                {conditionalFormats.map((format, index) => (
                  <div
                    key={format.id}
                    className="flex flex-wrap items-end gap-2"
                    data-testid={`bitable-conditional-format-${index}`}
                  >
                    <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
                      {t('bitableFilterField')}
                      <NativeSelect
                        aria-label={t('bitableFilterField')}
                        data-testid={`bitable-conditional-format-field-${index}`}
                        value={format.fieldId}
                        onChange={(event) =>
                          updateConditionalFormat(index, {
                            fieldId: event.target.value,
                            value: '',
                          })
                        }
                        className="h-8 w-28 text-body"
                      >
                        {table.fields.map((field) => (
                          <option key={field.id} value={field.id}>
                            {field.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
                      {t('bitableFilterOp')}
                      <NativeSelect
                        aria-label={t('bitableFilterOp')}
                        data-testid={`bitable-conditional-format-op-${index}`}
                        value={format.operator}
                        onChange={(event) =>
                          updateConditionalFormat(index, {
                            operator: event.target.value as BitableFilterOperator,
                          })
                        }
                        className="h-8 w-28 text-body"
                      >
                        {BITABLE_FILTER_OPERATORS.map((operator) => (
                          <option key={operator} value={operator}>
                            {filterOperatorLabel(operator)}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    {ruleValueNeedsInput(format.operator) ? (
                      <label className="flex min-w-[8rem] flex-1 flex-col gap-0.5 text-label text-muted-foreground">
                        {t('bitableFilterValue')}
                        <Input
                          aria-label={t('bitableFilterValue')}
                          data-testid={`bitable-conditional-format-value-${index}`}
                          value={format.value ?? ''}
                          onChange={(event) =>
                            updateConditionalFormat(index, { value: event.target.value })
                          }
                          className="h-8 w-full text-body"
                        />
                      </label>
                    ) : null}
                    <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
                      {t('bitableConditionalStyle')}
                      <NativeSelect
                        aria-label={t('bitableConditionalStyle')}
                        data-testid={`bitable-conditional-format-style-${index}`}
                        value={format.style}
                        onChange={(event) =>
                          updateConditionalFormat(index, {
                            style: event.target.value as BitableConditionalStyle,
                          })
                        }
                        className="h-8 w-24 text-body"
                      >
                        {BITABLE_CONDITIONAL_STYLES.map((style) => (
                          <option key={style} value={style}>
                            {conditionalStyleLabel(style)}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
                      {t('bitableConditionalScope')}
                      <NativeSelect
                        aria-label={t('bitableConditionalScope')}
                        data-testid={`bitable-conditional-format-scope-${index}`}
                        value={format.scope ?? 'cell'}
                        onChange={(event) =>
                          updateConditionalFormat(index, {
                            scope: event.target.value === 'row' ? 'row' : 'cell',
                          })
                        }
                        className="h-8 w-24 text-body"
                      >
                        <option value="cell">{t('bitableConditionalScopeCell')}</option>
                        <option value="row">{t('bitableConditionalScopeRow')}</option>
                      </NativeSelect>
                    </label>
                    <Tooltip content={t('bitableConditionalFormatRemove')}>
                      <span className="inline-flex">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          data-testid={`bitable-conditional-format-remove-${index}`}
                          aria-label={t('bitableConditionalFormatRemove')}
                          onClick={() => removeConditionalFormat(index)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </span>
                    </Tooltip>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
        {activeView.type === 'kanban' || activeView.type === 'grid' ? (
          <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
            {activeView.type === 'grid' ? t('bitableGridGroupBy') : t('bitableGroupBy')}
            <NativeSelect
              aria-label={
                activeView.type === 'grid' ? t('bitableGridGroupBy') : t('bitableGroupBy')
              }
              data-testid="bitable-group-by"
              value={activeView.groupBy ?? ''}
              disabled={
                activeView.type === 'grid'
                  ? table.fields.length === 0
                  : singleSelectFields.length === 0
              }
              onChange={(event) =>
                patch((current) =>
                  updateBitableView(current, table.id, activeView.id, {
                    groupBy: event.target.value || null,
                  }),
                )
              }
              className="h-8 w-28 text-body"
            >
              <option value="">{t('bitableUngrouped')}</option>
              {(activeView.type === 'grid' ? table.fields : singleSelectFields).map((field) => (
                <option key={field.id} value={field.id}>
                  {field.name}
                </option>
              ))}
            </NativeSelect>
          </label>
        ) : null}
        {editable ? (
          <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
            {t('bitableViewType')}
            <NativeSelect
              aria-label={t('bitableViewType')}
              data-testid="bitable-view-type"
              value={activeView.type}
              onChange={(event) =>
                patch((current) =>
                  updateBitableView(current, table.id, activeView.id, {
                    type: event.target.value as BitableViewType,
                  }),
                )
              }
              className="h-8 w-24 text-body"
            >
              <option value="grid">{t('bitableViewGrid')}</option>
              <option value="kanban">{t('bitableViewKanban')}</option>
              <option value="gantt">{t('bitableViewGantt')}</option>
              <option value="calendar">{t('bitableViewCalendar')}</option>
              <option value="pivot">{t('bitableViewPivot')}</option>
              <option value="dashboard">{t('bitableViewDashboard')}</option>
              <option value="form">{t('bitableViewForm')}</option>
            </NativeSelect>
          </label>
        ) : null}
        {activeView.type === 'gantt' ? (
          <>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitableGanttStart')}
              <NativeSelect
                aria-label={t('bitableGanttStart')}
                data-testid="bitable-gantt-start"
                value={activeView.startFieldId ?? ''}
                disabled={!editable || dateFields.length === 0}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      startFieldId: event.target.value || null,
                    }),
                  )
                }
                className="h-8 w-32 text-body"
              >
                {dateFields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitableGanttEnd')}
              <NativeSelect
                aria-label={t('bitableGanttEnd')}
                data-testid="bitable-gantt-end"
                value={activeView.endFieldId ?? ''}
                disabled={!editable || dateFields.length === 0}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      endFieldId: event.target.value || null,
                    }),
                  )
                }
                className="h-8 w-32 text-body"
              >
                {dateFields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </>
        ) : null}
        {activeView.type === 'calendar' ? (
          <>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitableCalendarDate')}
              <NativeSelect
                aria-label={t('bitableCalendarDate')}
                data-testid="bitable-calendar-date"
                value={activeView.calendarDateFieldId ?? ''}
                disabled={!editable || dateFields.length === 0}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      calendarDateFieldId: event.target.value || null,
                    }),
                  )
                }
                className="h-8 w-32 text-body"
              >
                {dateFields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitableCalendarTitle')}
              <NativeSelect
                aria-label={t('bitableCalendarTitle')}
                data-testid="bitable-calendar-title"
                value={activeView.calendarTitleFieldId ?? ''}
                disabled={!editable}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      calendarTitleFieldId: event.target.value || null,
                    }),
                  )
                }
                className="h-8 w-32 text-body"
              >
                <option value="">{t('bitableCalendarDefaultTitle')}</option>
                {table.fields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </>
        ) : null}
        {activeView.type === 'pivot' ? (
          <>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitablePivotRow')}
              <NativeSelect
                aria-label={t('bitablePivotRow')}
                data-testid="bitable-pivot-row"
                value={activeView.pivotRowFieldId ?? ''}
                disabled={!editable}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      pivotRowFieldId: event.target.value || null,
                    }),
                  )
                }
                className="h-8 w-28 text-body"
              >
                {table.fields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitablePivotColumn')}
              <NativeSelect
                aria-label={t('bitablePivotColumn')}
                data-testid="bitable-pivot-column"
                value={activeView.pivotColumnFieldId ?? ''}
                disabled={!editable}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      pivotColumnFieldId: event.target.value || null,
                    }),
                  )
                }
                className="h-8 w-28 text-body"
              >
                <option value="">{t('bitablePivotNone')}</option>
                {table.fields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitablePivotValue')}
              <NativeSelect
                aria-label={t('bitablePivotValue')}
                data-testid="bitable-pivot-value"
                value={activeView.pivotValueFieldId ?? ''}
                disabled={!editable}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      pivotValueFieldId: event.target.value || null,
                      ...(event.target.value ? {} : { pivotAggregation: 'count' as const }),
                    }),
                  )
                }
                className="h-8 w-28 text-body"
              >
                <option value="">{t('bitablePivotCount')}</option>
                {numberFields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-0.5 text-label text-muted-foreground">
              {t('bitablePivotAggregation')}
              <NativeSelect
                aria-label={t('bitablePivotAggregation')}
                data-testid="bitable-pivot-aggregation"
                value={activeView.pivotAggregation ?? 'count'}
                disabled={!editable || !activeView.pivotValueFieldId}
                onChange={(event) =>
                  patch((current) =>
                    updateBitableView(current, table.id, activeView.id, {
                      pivotAggregation: event.target.value as BitablePivotAggregation,
                    }),
                  )
                }
                className="h-8 w-24 text-body"
              >
                {BITABLE_PIVOT_AGGREGATIONS.map((aggregation) => (
                  <option key={aggregation} value={aggregation}>
                    {pivotAggregationLabel(aggregation)}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </>
        ) : null}
        {activeView.type === 'dashboard' ? (
          <div
            className="flex w-full flex-wrap items-center gap-2 rounded-md border border-line-container bg-background/60 p-2"
            data-testid="bitable-dashboard-toolbar"
          >
            <span className="text-label font-medium text-foreground">
              {t('bitableDashboardWidgets')}
            </span>
            {editable ? (
              <>
                <NativeSelect
                  aria-label={t('bitableDashboardChart')}
                  data-testid="bitable-dashboard-add-chart"
                  value={dashboardAddChart}
                  onChange={(event) =>
                    setDashboardAddChart(event.target.value as BitableDashboardChart)
                  }
                  className="h-8 w-28 text-body"
                >
                  <option value="kpi">{t('bitableDashboardChartKpi')}</option>
                  <option value="bar" disabled={!canGroupDashboard}>
                    {t('bitableDashboardChartBar')}
                  </option>
                  <option value="pie" disabled={!canGroupDashboard}>
                    {t('bitableDashboardChartPie')}
                  </option>
                  <option value="text">{t('bitableDashboardChartText')}</option>
                </NativeSelect>
                <Button
                  variant="outline"
                  size="xs"
                  data-testid="bitable-dashboard-add"
                  disabled={
                    (dashboardAddChart === 'bar' || dashboardAddChart === 'pie') &&
                    !canGroupDashboard
                  }
                  onClick={addDashboardWidget}
                >
                  <Plus className="mr-1 h-3 w-3" />
                  {t('bitableDashboardAdd')}
                </Button>
                {!canGroupDashboard ? (
                  <span className="text-label text-muted-foreground">
                    {t('bitableDashboardNoGroupField')}
                  </span>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {editable && fieldFormOpen ? (
        <div className="flex flex-wrap items-end gap-2 rounded-md border border-line-container bg-muted/40 p-2">
          <div className="grid gap-1">
            <label htmlFor={`${formId}-name`} className="text-label text-muted-foreground">
              {t('bitableFieldName')}
            </label>
            <Input
              id={`${formId}-name`}
              data-testid="bitable-new-field-name"
              value={newFieldName}
              onChange={(event) => {
                setNewFieldName(event.target.value)
                if (fieldError) setFieldError('')
              }}
              className="h-8 w-40 text-body"
            />
          </div>
          <div className="grid gap-1">
            <label htmlFor={`${formId}-type`} className="text-label text-muted-foreground">
              {t('bitableFieldType')}
            </label>
            <NativeSelect
              id={`${formId}-type`}
              data-testid="bitable-new-field-type"
              value={newFieldType}
              onChange={(event) => {
                const nextType = event.target.value as BitableFieldType
                setNewFieldType(nextType)
                if (nextType === 'link' && !newFieldLinkTableId) {
                  setNewFieldLinkTableId(linkFieldTables[0]?.id ?? '')
                }
                if (fieldError) setFieldError('')
              }}
              className="h-8 w-28 text-body"
            >
              {BITABLE_FIELD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {fieldTypeLabel(type)}
                </option>
              ))}
            </NativeSelect>
          </div>
          {newFieldType === 'single_select' || newFieldType === 'multi_select' ? (
            <div className="grid min-w-[12rem] flex-1 gap-1">
              <label htmlFor={`${formId}-options`} className="text-label text-muted-foreground">
                {t('bitableFieldOptions')}
              </label>
              <Input
                id={`${formId}-options`}
                data-testid="bitable-new-field-options"
                value={newFieldOptions}
                onChange={(event) => setNewFieldOptions(event.target.value)}
                placeholder={t('bitableFieldOptions')}
                className="h-8 text-body"
              />
            </div>
          ) : null}
          {newFieldType === 'formula' ? (
            <div className="grid min-w-[14rem] flex-1 gap-1">
              <label htmlFor={`${formId}-formula`} className="text-label text-muted-foreground">
                {t('bitableFieldFormula')}
              </label>
              <Input
                id={`${formId}-formula`}
                data-testid="bitable-new-field-formula"
                value={newFieldFormula}
                onChange={(event) => setNewFieldFormula(event.target.value)}
                placeholder={t('bitableFieldFormulaPlaceholder')}
                className="h-8 text-body"
              />
            </div>
          ) : null}
          {newFieldType === 'link' ? (
            <div className="grid min-w-[10rem] gap-1">
              <label htmlFor={`${formId}-link-table`} className="text-label text-muted-foreground">
                {t('bitableFieldLinkTable')}
              </label>
              <NativeSelect
                id={`${formId}-link-table`}
                data-testid="bitable-new-field-link-table"
                value={linkFieldTargetId}
                onChange={(event) => setNewFieldLinkTableId(event.target.value)}
                className="h-8 text-body"
              >
                {linkFieldTables.length === 0 ? (
                  <option value="">{t('bitableFieldLinkNoTable')}</option>
                ) : null}
                {linkFieldTables.map((item, index) => (
                  <option key={item.id} value={item.id}>
                    {item.name.trim() || `${t('bitableTableName')} ${index + 1}`}
                  </option>
                ))}
              </NativeSelect>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-label text-muted-foreground">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    data-testid="bitable-new-field-link-multiple"
                    checked={newFieldLinkMultiple}
                    onChange={(event) => setNewFieldLinkMultiple(event.target.checked)}
                    className="h-4 w-4 cursor-pointer"
                  />
                  {t('bitableFieldLinkMultiple')}
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    data-testid="bitable-new-field-link-bidirectional"
                    checked={newFieldLinkBidirectional}
                    onChange={(event) => setNewFieldLinkBidirectional(event.target.checked)}
                    className="h-4 w-4 cursor-pointer"
                  />
                  {t('bitableFieldLinkBidirectional')}
                </label>
              </div>
            </div>
          ) : null}
          {newFieldType === 'lookup' || newFieldType === 'rollup' ? (
            <div
              className="grid min-w-[14rem] flex-1 gap-2"
              data-testid="bitable-new-field-lookup-config"
            >
              {lookupLinkFields.length === 0 ? (
                <p
                  className="text-label text-destructive"
                  data-testid="bitable-new-field-lookup-no-link"
                >
                  {t('bitableFieldLookupNoLink')}
                </p>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="grid gap-1">
                    <label
                      htmlFor={`${formId}-lookup-link`}
                      className="text-label text-muted-foreground"
                    >
                      {t('bitableFieldLookupLink')}
                    </label>
                    <NativeSelect
                      id={`${formId}-lookup-link`}
                      data-testid="bitable-new-field-lookup-link"
                      value={lookupLinkField?.id ?? ''}
                      onChange={(event) => {
                        setNewFieldLookupLinkId(event.target.value)
                        setNewFieldLookupTargetId('')
                      }}
                      className="h-8 w-32 text-body"
                    >
                      {lookupLinkFields.map((field) => (
                        <option key={field.id} value={field.id}>
                          {field.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="grid gap-1">
                    <label
                      htmlFor={`${formId}-lookup-target`}
                      className="text-label text-muted-foreground"
                    >
                      {t('bitableFieldLookupTarget')}
                    </label>
                    <NativeSelect
                      id={`${formId}-lookup-target`}
                      data-testid="bitable-new-field-lookup-target"
                      value={lookupTargetFieldId}
                      onChange={(event) => setNewFieldLookupTargetId(event.target.value)}
                      className="h-8 w-32 text-body"
                    >
                      {lookupTargetFields.length === 0 ? (
                        <option value="">{t('bitableNoOptions')}</option>
                      ) : null}
                      {lookupTargetFields.map((field) => (
                        <option key={field.id} value={field.id}>
                          {field.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  {newFieldType === 'rollup' ? (
                    <div className="grid gap-1">
                      <label
                        htmlFor={`${formId}-rollup-function`}
                        className="text-label text-muted-foreground"
                      >
                        {t('bitableRollupFunction')}
                      </label>
                      <NativeSelect
                        id={`${formId}-rollup-function`}
                        data-testid="bitable-new-field-rollup-function"
                        value={newFieldRollupFunction}
                        onChange={(event) =>
                          setNewFieldRollupFunction(event.target.value as BitablePivotAggregation)
                        }
                        className="h-8 w-28 text-body"
                      >
                        {BITABLE_PIVOT_AGGREGATIONS.map((aggregation) => (
                          <option key={aggregation} value={aggregation}>
                            {pivotAggregationLabel(aggregation)}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}
          {newFieldType === 'auto_number' ||
          newFieldType === 'created_time' ||
          newFieldType === 'updated_time' ? (
            <span
              className="w-full text-label text-muted-foreground"
              data-testid="bitable-new-field-system-hint"
            >
              {t('bitableSystemFieldHint')}
            </span>
          ) : null}
          <Button size="sm" data-testid="bitable-submit-field" onClick={submitNewField}>
            {t('bitableAddField')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFieldFormOpen(false)
              setFieldError('')
            }}
          >
            {t('bitableCancel')}
          </Button>
          {fieldError ? (
            <span className="w-full text-label text-destructive">{fieldError}</span>
          ) : null}
        </div>
      ) : null}

      {editable && automationOpen ? (
        <div
          className="flex flex-col gap-2 rounded-md border border-line-container bg-muted/30 p-2"
          data-testid="bitable-automation-panel"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label font-medium text-foreground">
              {t('bitableAutomations')}
            </span>
            <span className="text-label text-muted-foreground">{t('bitableAutomationHint')}</span>
            <Button
              variant="outline"
              size="xs"
              data-testid="bitable-automation-add"
              onClick={addRule}
              disabled={automationWritableFields.length === 0}
              className="ml-auto"
            >
              <Plus className="mr-1 h-3 w-3" />
              {t('bitableAutomationAdd')}
            </Button>
          </div>
          {automationRules.length === 0 ? (
            <p className="text-label text-muted-foreground" data-testid="bitable-automation-empty">
              {t('bitableAutomationEmpty')}
            </p>
          ) : (
            <div className="grid gap-2">
              {automationRules.map((rule, index) => {
                const conditions = bitableAutomationTriggerConditions(rule)
                const actions = bitableAutomationActions(rule)
                const conditionTestId = (base: string, position: number): string =>
                  position === 0 ? `${base}-${index}` : `${base}-${index}-${position}`
                const updateCondition = (
                  position: number,
                  change: (condition: BitableFilterCondition) => BitableFilterCondition,
                ): void => {
                  updateRule(rule.id, {
                    triggerConditions: conditions.map((condition, current) =>
                      current === position ? change(condition) : condition,
                    ),
                  })
                }
                const addCondition = (): void => {
                  if (conditions.length >= BITABLE_AUTOMATION_MAX_CONDITIONS) return
                  const used = new Set(conditions.map((condition) => condition.fieldId))
                  const field = table.fields.find((item) => !used.has(item.id)) ?? table.fields[0]
                  if (!field) return
                  updateRule(rule.id, {
                    triggerConditions: [
                      ...conditions,
                      { fieldId: field.id, operator: 'is_not_empty' as BitableFilterOperator },
                    ],
                  })
                }
                const removeCondition = (position: number): void => {
                  if (conditions.length <= 1) return
                  updateRule(rule.id, {
                    triggerConditions: conditions.filter((_, current) => current !== position),
                  })
                }
                const updateAction = (
                  position: number,
                  change: (action: {
                    kind?: 'field' | 'bot'
                    fieldId: string
                    value: string
                    message?: string
                  }) => {
                    kind?: 'field' | 'bot'
                    fieldId: string
                    value: string
                    message?: string
                  },
                ): void => {
                  updateRule(rule.id, {
                    actions: actions.map((action, current) =>
                      current === position ? change(action) : action,
                    ),
                  })
                }
                const addAction = (): void => {
                  if (actions.length >= BITABLE_AUTOMATION_MAX_ACTIONS) return
                  const used = new Set(actions.map((action) => action.fieldId))
                  const field =
                    automationWritableFields.find((item) => !used.has(item.id)) ??
                    automationWritableFields[0]
                  if (!field) return
                  updateRule(rule.id, {
                    actions: [
                      ...actions,
                      { fieldId: field.id, value: defaultAutomationActionValue(field) },
                    ],
                  })
                }
                const addBotAction = (): void => {
                  if (actions.length >= BITABLE_AUTOMATION_MAX_ACTIONS) return
                  updateRule(rule.id, {
                    actions: [
                      ...actions,
                      { kind: 'bot', fieldId: '', value: '', message: '有新的动态' },
                    ],
                  })
                }
                const removeAction = (position: number): void => {
                  if (actions.length <= 1) return
                  updateRule(rule.id, {
                    actions: actions.filter((_, current) => current !== position),
                  })
                }
                return (
                  <div
                    key={rule.id}
                    data-testid={`bitable-automation-rule-${index}`}
                    className="flex flex-col gap-2 rounded-md border border-line-container bg-background/70 p-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex h-8 items-center gap-1.5 text-label text-foreground">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          aria-label={`${t('bitableAutomationEnabled')} ${index + 1}`}
                          onChange={(event) =>
                            updateRule(rule.id, { enabled: event.target.checked })
                          }
                          className="h-4 w-4 cursor-pointer"
                        />
                        {t('bitableAutomationEnabled')}
                      </label>
                      <label className="inline-flex h-8 items-center gap-1.5 text-label text-muted-foreground">
                        <span>{t('bitableAutomationTriggerEvent')}</span>
                        <NativeSelect
                          aria-label={`${t('bitableAutomationTriggerEvent')} ${index + 1}`}
                          data-testid={`bitable-automation-trigger-event-${index}`}
                          value={rule.triggerEvent ?? 'any'}
                          onChange={(event) => {
                            const triggerEvent = event.target.value as BitableAutomationEvent
                            const nextPatch: Partial<Omit<BitableAutomationRule, 'id'>> = {
                              triggerEvent,
                            }
                            if (
                              triggerEvent === 'field_changed' &&
                              !rule.triggerChangedFieldIds?.length
                            ) {
                              const firstFieldId = conditions[0]?.fieldId
                              if (firstFieldId) nextPatch.triggerChangedFieldIds = [firstFieldId]
                            }
                            if (triggerEvent === 'scheduled' && !rule.scheduleInterval) {
                              nextPatch.scheduleInterval = 'daily'
                            }
                            updateRule(rule.id, nextPatch)
                          }}
                          className="h-8 w-32 text-body"
                        >
                          <option value="any">{t('bitableAutomationEventAny')}</option>
                          <option value="created">{t('bitableAutomationEventCreated')}</option>
                          <option value="updated">{t('bitableAutomationEventUpdated')}</option>
                          <option value="field_changed">
                            {t('bitableAutomationEventFieldChanged')}
                          </option>
                          <option value="scheduled">{t('bitableAutomationEventScheduled')}</option>
                        </NativeSelect>
                      </label>
                      {rule.triggerEvent === 'field_changed' ? (
                        <div
                          className="flex w-full flex-wrap items-center gap-2 text-label text-muted-foreground"
                          data-testid={`bitable-automation-watched-fields-${index}`}
                        >
                          <span>{t('bitableAutomationWatchedFields')}</span>
                          {table.fields.map((field, fieldIndex) => {
                            const watched = rule.triggerChangedFieldIds ?? []
                            return (
                              <label
                                key={field.id}
                                className="inline-flex items-center gap-1 text-foreground"
                              >
                                <input
                                  type="checkbox"
                                  checked={watched.includes(field.id)}
                                  aria-label={`${t('bitableAutomationWatchedFields')} ${field.name}`}
                                  data-testid={`bitable-automation-watch-field-${index}-${fieldIndex}`}
                                  onChange={(event) => {
                                    const nextWatched = event.target.checked
                                      ? Array.from(new Set([...watched, field.id]))
                                      : watched.filter((id) => id !== field.id)
                                    updateRule(rule.id, { triggerChangedFieldIds: nextWatched })
                                  }}
                                  className="h-4 w-4 cursor-pointer"
                                />
                                {field.name}
                              </label>
                            )
                          })}
                          <span className="w-full text-label text-muted-foreground">
                            {t('bitableAutomationWatchedFieldsHint')}
                          </span>
                        </div>
                      ) : null}
                      {rule.triggerEvent === 'scheduled' ? (
                        <div
                          className="flex w-full flex-wrap items-center gap-2 text-label text-muted-foreground"
                          data-testid={`bitable-automation-schedule-row-${index}`}
                        >
                          <label className="inline-flex h-8 items-center gap-1.5">
                            <span>{t('bitableAutomationSchedule')}</span>
                            <NativeSelect
                              aria-label={`${t('bitableAutomationSchedule')} ${index + 1}`}
                              data-testid={`bitable-automation-schedule-${index}`}
                              value={bitableAutomationScheduleInterval(rule)}
                              onChange={(event) =>
                                updateRule(rule.id, {
                                  scheduleInterval: event.target
                                    .value as BitableAutomationScheduleInterval,
                                })
                              }
                              className="h-8 w-24 text-body"
                            >
                              <option value="hourly">{t('bitableAutomationScheduleHourly')}</option>
                              <option value="daily">{t('bitableAutomationScheduleDaily')}</option>
                              <option value="weekly">{t('bitableAutomationScheduleWeekly')}</option>
                              <option value="monthly">
                                {t('bitableAutomationScheduleMonthly')}
                              </option>
                            </NativeSelect>
                          </label>
                          <Button
                            variant="outline"
                            size="xs"
                            data-testid={`bitable-automation-run-now-${index}`}
                            disabled={!rule.enabled}
                            onClick={() =>
                              patch((current) =>
                                runBitableScheduledRule(current, table.id, rule.id),
                              )
                            }
                          >
                            {t('bitableAutomationRunNow')}
                          </Button>
                          {rule.lastRunAt ? (
                            <span data-testid={`bitable-automation-last-run-${index}`}>
                              {t('bitableAutomationLastRun', {
                                time: formatAutomationLogTime(rule.lastRunAt),
                              })}
                            </span>
                          ) : null}
                          <span
                            className="w-full text-label text-muted-foreground"
                            data-testid={`bitable-automation-schedule-hint-${index}`}
                          >
                            {t('bitableAutomationScheduleHint')}
                          </span>
                        </div>
                      ) : null}
                      <Tooltip content={t('bitableAutomationDelete')}>
                        <span className="ml-auto inline-flex">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`${t('bitableAutomationDelete')} ${index + 1}`}
                            data-testid={`bitable-automation-delete-${index}`}
                            onClick={() => removeRule(rule.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </span>
                      </Tooltip>
                    </div>
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="grid gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-label text-muted-foreground">
                            {t('bitableAutomationTrigger')}
                          </span>
                          {conditions.length > 1 ? (
                            <NativeSelect
                              aria-label={t('bitableAutomationTriggerOperator')}
                              data-testid={`bitable-automation-trigger-logic-${index}`}
                              value={rule.triggerLogic === 'or' ? 'or' : 'and'}
                              onChange={(event) =>
                                updateRule(rule.id, {
                                  triggerLogic: event.target.value as BitableFilterLogic,
                                })
                              }
                              className="h-8 w-32 text-body"
                            >
                              <option value="and">{t('bitableFilterAnd')}</option>
                              <option value="or">{t('bitableFilterOr')}</option>
                            </NativeSelect>
                          ) : null}
                        </div>
                        <div className="grid gap-1">
                          {conditions.map((condition, conditionIndex) => {
                            const triggerField = table.fields.find(
                              (field) => field.id === condition.fieldId,
                            )
                            return (
                              <div
                                key={`${rule.id}-condition-${conditionIndex}`}
                                className="flex flex-wrap items-center gap-1"
                              >
                                <NativeSelect
                                  aria-label={
                                    conditionIndex === 0
                                      ? `${t('bitableAutomationTriggerField')} ${index + 1}`
                                      : `${t('bitableAutomationTriggerField')} ${index + 1}-${conditionIndex + 1}`
                                  }
                                  data-testid={conditionTestId(
                                    'bitable-automation-trigger-field',
                                    conditionIndex,
                                  )}
                                  value={condition.fieldId}
                                  onChange={(event) =>
                                    updateCondition(conditionIndex, (current) => {
                                      const next = { ...current, fieldId: event.target.value }
                                      if (
                                        next.operator !== 'is_empty' &&
                                        next.operator !== 'is_not_empty'
                                      ) {
                                        next.value = ''
                                      } else {
                                        delete next.value
                                      }
                                      return next
                                    })
                                  }
                                  className="h-8 w-28 text-body"
                                >
                                  {table.fields.map((field) => (
                                    <option key={field.id} value={field.id}>
                                      {field.name}
                                    </option>
                                  ))}
                                </NativeSelect>
                                <NativeSelect
                                  aria-label={
                                    conditionIndex === 0
                                      ? `${t('bitableAutomationTriggerOperator')} ${index + 1}`
                                      : `${t('bitableAutomationTriggerOperator')} ${index + 1}-${conditionIndex + 1}`
                                  }
                                  data-testid={conditionTestId(
                                    'bitable-automation-trigger-operator',
                                    conditionIndex,
                                  )}
                                  value={condition.operator}
                                  onChange={(event) =>
                                    updateCondition(conditionIndex, (current) => {
                                      const next = {
                                        ...current,
                                        operator: event.target.value as BitableFilterOperator,
                                      }
                                      if (
                                        next.operator === 'is_empty' ||
                                        next.operator === 'is_not_empty'
                                      ) {
                                        delete next.value
                                      }
                                      return next
                                    })
                                  }
                                  className="h-8 w-24 text-body"
                                >
                                  {BITABLE_FILTER_OPERATORS.map((operator) => (
                                    <option key={operator} value={operator}>
                                      {filterOperatorLabel(operator)}
                                    </option>
                                  ))}
                                </NativeSelect>
                                {ruleValueNeedsInput(condition.operator)
                                  ? renderRuleValue(
                                      triggerField,
                                      condition.value ?? '',
                                      (value) =>
                                        updateCondition(conditionIndex, (current) => ({
                                          ...current,
                                          value,
                                        })),
                                      conditionTestId(
                                        'bitable-automation-trigger-value',
                                        conditionIndex,
                                      ),
                                    )
                                  : null}
                                {conditions.length > 1 ? (
                                  <Tooltip content={t('bitableAutomationRemoveCondition')}>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`${t('bitableAutomationRemoveCondition')} ${conditionIndex + 1}`}
                                      data-testid={`bitable-automation-remove-condition-${index}-${conditionIndex}`}
                                      onClick={() => removeCondition(conditionIndex)}
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </Button>
                                  </Tooltip>
                                ) : null}
                              </div>
                            )
                          })}
                        </div>
                        <Button
                          variant="ghost"
                          size="xs"
                          data-testid={`bitable-automation-add-condition-${index}`}
                          onClick={addCondition}
                          disabled={conditions.length >= BITABLE_AUTOMATION_MAX_CONDITIONS}
                          className="justify-self-start"
                        >
                          <Plus className="mr-1 h-3 w-3" />
                          {t('bitableAutomationAddCondition')}
                        </Button>
                      </div>
                      <div className="grid gap-1">
                        <span className="text-label text-muted-foreground">
                          {t('bitableAutomationAction')}
                        </span>
                        <div className="grid gap-1">
                          {actions.map((action, actionIndex) => {
                            if (action.kind === 'bot') {
                              return (
                                <div
                                  key={`${rule.id}-action-${actionIndex}`}
                                  className="flex flex-wrap items-center gap-1"
                                >
                                  <span className="text-body text-foreground">机器人通知</span>
                                  <Input
                                    type="text"
                                    aria-label="机器人通知文案"
                                    data-testid={conditionTestId(
                                      'bitable-automation-action-bot-message',
                                      actionIndex,
                                    )}
                                    value={action.message ?? ''}
                                    placeholder="通知文案"
                                    onChange={(event) =>
                                      updateAction(actionIndex, (current) => ({
                                        ...current,
                                        kind: 'bot',
                                        message: event.target.value,
                                      }))
                                    }
                                    className="h-8 w-48 bg-background px-2 text-body"
                                  />
                                  {actions.length > 1 ? (
                                    <Tooltip content={t('bitableAutomationRemoveAction')}>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`${t('bitableAutomationRemoveAction')} ${actionIndex + 1}`}
                                        data-testid={`bitable-automation-remove-action-${index}-${actionIndex}`}
                                        onClick={() => removeAction(actionIndex)}
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </Button>
                                    </Tooltip>
                                  ) : null}
                                </div>
                              )
                            }
                            const actionField = table.fields.find(
                              (field) => field.id === action.fieldId,
                            )
                            return (
                              <div
                                key={`${rule.id}-action-${actionIndex}`}
                                className="flex flex-wrap items-center gap-1"
                              >
                                <NativeSelect
                                  aria-label={
                                    actionIndex === 0
                                      ? `${t('bitableAutomationActionField')} ${index + 1}`
                                      : `${t('bitableAutomationActionField')} ${index + 1}-${actionIndex + 1}`
                                  }
                                  data-testid={conditionTestId(
                                    'bitable-automation-action-field',
                                    actionIndex,
                                  )}
                                  value={action.fieldId}
                                  onChange={(event) =>
                                    updateAction(actionIndex, (current) => ({
                                      ...current,
                                      fieldId: event.target.value,
                                      value: '',
                                    }))
                                  }
                                  className="h-8 w-28 text-body"
                                >
                                  {automationWritableFields.map((field) => (
                                    <option key={field.id} value={field.id}>
                                      {field.name}
                                    </option>
                                  ))}
                                </NativeSelect>
                                {renderRuleValue(
                                  actionField,
                                  action.value,
                                  (value) =>
                                    updateAction(actionIndex, (current) => ({
                                      ...current,
                                      value,
                                    })),
                                  conditionTestId('bitable-automation-action-value', actionIndex),
                                )}
                                {actions.length > 1 ? (
                                  <Tooltip content={t('bitableAutomationRemoveAction')}>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`${t('bitableAutomationRemoveAction')} ${actionIndex + 1}`}
                                      data-testid={`bitable-automation-remove-action-${index}-${actionIndex}`}
                                      onClick={() => removeAction(actionIndex)}
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </Button>
                                  </Tooltip>
                                ) : null}
                              </div>
                            )
                          })}
                        </div>
                        <Button
                          variant="ghost"
                          size="xs"
                          data-testid={`bitable-automation-add-action-${index}`}
                          onClick={addAction}
                          disabled={
                            actions.length >= BITABLE_AUTOMATION_MAX_ACTIONS ||
                            automationWritableFields.length === 0
                          }
                          className="justify-self-start"
                        >
                          <Plus className="mr-1 h-3 w-3" />
                          {t('bitableAutomationAddAction')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          data-testid={`bitable-automation-add-bot-action-${index}`}
                          onClick={addBotAction}
                          disabled={actions.length >= BITABLE_AUTOMATION_MAX_ACTIONS}
                          className="justify-self-start"
                        >
                          <Plus className="mr-1 h-3 w-3" />
                          添加机器人通知
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div
            className="flex flex-col gap-1.5 border-t border-line-container pt-2"
            data-testid="bitable-automation-logs"
          >
            <div className="flex items-center gap-2 text-label">
              <span className="font-medium text-foreground">{t('bitableAutomationLogs')}</span>
              {automationLogs.length > 0 ? (
                <span className="text-muted-foreground">
                  {automationLogs.length}/{BITABLE_AUTOMATION_MAX_LOGS}
                </span>
              ) : null}
            </div>
            {automationLogs.length === 0 ? (
              <p
                className="text-label text-muted-foreground"
                data-testid="bitable-automation-logs-empty"
              >
                {t('bitableAutomationLogsEmpty')}
              </p>
            ) : (
              <div className="grid max-h-40 gap-1 overflow-y-auto pr-1">
                {automationLogs.map((entry, logIndex) => {
                  const ruleIndex = automationRules.findIndex((rule) => rule.id === entry.ruleId)
                  const ruleLabel =
                    entry.ruleName?.trim() ||
                    (ruleIndex >= 0
                      ? t('bitableAutomationLogRule', { index: ruleIndex + 1 })
                      : t('bitableAutomationLogDeletedRule'))
                  const record = table.records.find((item) => item.id === entry.recordId)
                  const recordLabel = record
                    ? bitableRecordTitle(table, record, doc) || t('bitableUntitledRecord')
                    : t('bitableAutomationLogDeletedRecord')
                  const failed = entry.status === 'failed'
                  const changesLabel = failed
                    ? (entry.error ?? t('bitableAutomationLogFailed'))
                    : entry.changes
                        .map((change) => {
                          const changeField = table.fields.find(
                            (field) => field.id === change.fieldId,
                          )
                          const fieldName =
                            changeField?.name ?? t('bitableAutomationLogDeletedField')
                          const value =
                            changeField?.type === 'link'
                              ? bitableLinkLabel(doc, changeField, change.value) ||
                                t('bitableLinkUnlinked')
                              : change.value
                          return `${fieldName} → ${value}`
                        })
                        .join(' · ')
                  return (
                    <div
                      key={entry.id}
                      data-testid={`bitable-automation-log-${logIndex}`}
                      className="flex flex-col gap-0.5 rounded border border-line-container bg-background/60 px-2 py-1 text-label"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{ruleLabel}</span>
                        <span className="text-muted-foreground">{recordLabel}</span>
                        {failed ? (
                          <span className="rounded bg-destructive/10 px-1 text-destructive">
                            {t('bitableAutomationLogFailed')}
                          </span>
                        ) : null}
                        {entry.event === 'scheduled' ? (
                          <span className="rounded bg-muted px-1 text-muted-foreground">
                            {t('bitableAutomationEventScheduled')}
                          </span>
                        ) : null}
                        {(entry.attempts ?? 1) > 1 ? (
                          <span className="text-muted-foreground">
                            {t('bitableAutomationLogAttempts', { count: entry.attempts ?? 1 })}
                          </span>
                        ) : null}
                        {failed ? (
                          <Button
                            variant="outline"
                            size="xs"
                            data-testid={`bitable-automation-log-retry-${logIndex}`}
                            onClick={() =>
                              patch((current) =>
                                retryBitableAutomationLog(current, table.id, entry.id),
                              )
                            }
                          >
                            {t('bitableAutomationRetry')}
                          </Button>
                        ) : null}
                        <span className="ml-auto text-muted-foreground">
                          {formatAutomationLogTime(entry.at)}
                        </span>
                      </div>
                      <div className={cn('text-muted-foreground', failed && 'text-destructive')}>
                        {changesLabel}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {editable && activeView.type === 'grid' && visibleSelectedIds.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-muted/30 px-2 py-1.5 text-label"
          data-testid="bitable-batch-bar"
        >
          <span data-testid="bitable-selected-count">
            {t('bitableSelectedCount', { count: visibleSelectedIds.length })}
          </span>
          <Button
            variant="outline"
            size="sm"
            data-testid="bitable-batch-edit-open"
            aria-expanded={batchEditOpen}
            disabled={batchWritableFields.length === 0}
            onClick={() => {
              if (batchEditOpen) {
                setBatchEditOpen(false)
                return
              }
              const field =
                batchWritableFields.find((item) => item.id === batchFieldId) ??
                batchWritableFields[0]
              if (!field) return
              setBatchFieldId(field.id)
              setBatchValue(defaultBatchEditValue(field))
              setBatchStatus(null)
              setBatchEditOpen(true)
            }}
          >
            <Pencil className="mr-1 h-3.5 w-3.5" />
            {t('bitableBatchEdit')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            data-testid="bitable-duplicate-selected"
            disabled={isBitableRecordCopyBlocked(doc)}
            onClick={duplicateSelectedRecords}
          >
            <Copy className="mr-1 h-3.5 w-3.5" />
            {t('bitableDuplicateRecords')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            data-testid="bitable-delete-selected"
            disabled={isBitableRecordDeleteBlocked(doc)}
            onClick={deleteSelectedRecords}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            {t('bitableDeleteRecords')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            data-testid="bitable-clear-selection"
            onClick={() => setSelectedRecordIds([])}
          >
            {t('bitableClearSelection')}
          </Button>
        </div>
      ) : null}

      {editable && activeView.type === 'grid' && visibleSelectedIds.length > 0 && batchEditOpen ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-background/60 px-2 py-1.5 text-label"
          data-testid="bitable-batch-edit-panel"
        >
          <span className="font-medium text-foreground">{t('bitableBatchField')}</span>
          <NativeSelect
            aria-label={t('bitableBatchField')}
            data-testid="bitable-batch-field"
            value={batchFieldId}
            onChange={(event) => {
              const nextField = batchWritableFields.find((item) => item.id === event.target.value)
              setBatchFieldId(event.target.value)
              setBatchValue(nextField ? defaultBatchEditValue(nextField) : '')
              setBatchStatus(null)
            }}
            className="h-8 w-32 text-body"
          >
            {batchWritableFields.map((field) => (
              <option key={field.id} value={field.id}>
                {field.name}
              </option>
            ))}
          </NativeSelect>
          {renderRuleValue(
            batchField,
            batchValue,
            (value) => {
              setBatchValue(value)
              setBatchStatus(null)
            },
            'bitable-batch-value',
            t('bitableBatchValue'),
          )}
          <Button
            type="button"
            size="sm"
            data-testid="bitable-batch-apply"
            disabled={!batchField}
            onClick={applyBatchEdit}
          >
            {t('bitableBatchApply')}
          </Button>
          {batchStatus ? (
            <span
              className="text-muted-foreground"
              data-testid="bitable-batch-status"
              role="status"
            >
              {batchStatus}
            </span>
          ) : null}
        </div>
      ) : null}

      {editable && activeView.type === 'grid' && permissionOpen ? (
        <div
          className="flex flex-wrap items-center gap-3 rounded-md border border-line-container bg-background/60 px-2 py-1.5 text-label"
          data-testid="bitable-permission-panel"
        >
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="bitable-permission-enabled"
              checked={doc.permissions?.enabled === true}
              onChange={(event) =>
                patch((current) =>
                  setBitableAdvancedPermissionEnabled(current, event.target.checked),
                )
              }
            />
            <span className="font-medium text-foreground">
              {t('bitableAdvancedPermissionEnable')}
            </span>
          </label>
          <span className="text-muted-foreground">{t('bitableAdvancedPermissionHint')}</span>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="bitable-permission-block-export"
              checked={doc.permissions?.blockExport === true}
              disabled={doc.permissions?.enabled !== true}
              onChange={(event) =>
                patch((current) => setBitableBlockExport(current, event.target.checked))
              }
            />
            <span>{t('bitablePermissionBlockExport')}</span>
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="bitable-permission-block-record-copy"
              checked={doc.permissions?.blockRecordCopy === true}
              disabled={doc.permissions?.enabled !== true}
              onChange={(event) =>
                patch((current) => setBitableBlockRecordCopy(current, event.target.checked))
              }
            />
            <span>{t('bitablePermissionBlockRecordCopy')}</span>
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="bitable-permission-block-record-delete"
              checked={doc.permissions?.blockRecordDelete === true}
              disabled={doc.permissions?.enabled !== true}
              onChange={(event) =>
                patch((current) => setBitableBlockRecordDelete(current, event.target.checked))
              }
            />
            <span>{t('bitablePermissionBlockRecordDelete')}</span>
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="bitable-permission-block-add-record"
              checked={doc.permissions?.blockAddRecord === true}
              disabled={doc.permissions?.enabled !== true}
              onChange={(event) =>
                patch((current) => setBitableBlockAddRecord(current, event.target.checked))
              }
            />
            <span>{t('bitablePermissionBlockAddRecord')}</span>
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="bitable-permission-block-share"
              checked={doc.permissions?.blockShare === true}
              disabled={doc.permissions?.enabled !== true}
              onChange={(event) =>
                patch((current) => setBitableBlockShare(current, event.target.checked))
              }
            />
            <span>{t('bitablePermissionBlockShare')}</span>
          </label>
          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="bitable-permission-fields"
          >
            <span className="text-muted-foreground">{t('bitableFieldReadOnly')}</span>
            {orderedFields.map((field) => (
              <label key={field.id} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  data-testid={`bitable-permission-readonly-${field.id}`}
                  checked={doc.permissions?.readOnlyFieldIds.includes(field.id) === true}
                  disabled={doc.permissions?.enabled !== true}
                  onChange={(event) =>
                    patch((current) =>
                      setBitableFieldReadOnly(current, field.id, event.target.checked),
                    )
                  }
                />
                <span>{field.name}</span>
              </label>
            ))}
          </div>
          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="bitable-permission-records"
          >
            <span className="text-muted-foreground">锁定记录（不可编辑/删除）</span>
            {table.records.slice(0, 50).map((record, idx) => {
              const primary = table.fields[0]
              const rawVal = primary ? record.cells[primary.id] : ''
              const label =
                typeof rawVal === 'string' && rawVal.trim() ? rawVal.trim() : `记录 ${idx + 1}`
              return (
                <label key={record.id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    data-testid={`bitable-permission-locked-${record.id}`}
                    checked={doc.permissions?.lockedRecordIds?.includes(record.id) === true}
                    disabled={doc.permissions?.enabled !== true}
                    onChange={(event) =>
                      patch((current) =>
                        setBitableRecordLocked(current, record.id, event.target.checked),
                      )
                    }
                  />
                  <span>{label}</span>
                </label>
              )
            })}
          </div>
          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="bitable-permission-subscriptions"
          >
            <span className="text-muted-foreground">订阅记录（变更时提醒）</span>
            {table.records.slice(0, 50).map((record, idx) => {
              const primary = table.fields[0]
              const rawVal = primary ? record.cells[primary.id] : ''
              const label =
                typeof rawVal === 'string' && rawVal.trim() ? rawVal.trim() : `记录 ${idx + 1}`
              const subscribed = isBitableRecordSubscribed(doc, table.id, record.id)
              return (
                <label key={record.id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    data-testid={`bitable-permission-subscribe-${record.id}`}
                    checked={subscribed}
                    onChange={(event) =>
                      patch((current) =>
                        event.target.checked
                          ? subscribeBitableRecord(current, table.id, record.id)
                          : unsubscribeBitableRecord(current, table.id, record.id),
                      )
                    }
                  />
                  <span>{label}</span>
                </label>
              )
            })}
            {(doc.subscriptionNotices?.length ?? 0) > 0 ? (
              <>
                <span data-testid="bitable-subscription-notices">
                  最近提醒 {doc.subscriptionNotices?.length ?? 0} 条
                </span>
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  className="underline underline-offset-2"
                  onClick={() => patch((current) => clearBitableSubscriptionNotices(current))}
                >
                  清空提醒
                </Button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {activeView.type === 'grid' && editHistoryOpen ? (
        <div
          className="flex flex-col gap-1.5 rounded-md border border-line-container bg-background/60 px-2 py-1.5 text-label"
          data-testid="bitable-edit-history-panel"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{t('bitableEditHistory')}</span>
            <span className="text-muted-foreground">{t('bitableEditHistoryHint')}</span>
            {(doc.editHistory?.length ?? 0) > 0 ? (
              <Button
                variant="bare"
                size="auto"
                type="button"
                className="underline underline-offset-2"
                data-testid="bitable-edit-history-clear"
                onClick={() => patch((current) => clearBitableEditHistory(current))}
              >
                {t('bitableEditHistoryClear')}
              </Button>
            ) : null}
          </div>
          {listBitableEditHistory(doc, { tableId: table.id, limit: 50 }).length === 0 ? (
            <span className="text-muted-foreground" data-testid="bitable-edit-history-empty">
              {t('bitableEditHistoryEmpty')}
            </span>
          ) : (
            <ul
              className="font-[weight:inherit] flex max-h-48 flex-col gap-1 overflow-auto"
              data-testid="bitable-edit-history-list"
            >
              {listBitableEditHistory(doc, { tableId: table.id, limit: 50 }).map((entry) => {
                const record = table.records.find((item) => item.id === entry.recordId)
                const recordLabel = record ? bitableRecordTitle(table, record, doc) : ''
                return (
                  <li key={entry.id} className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground">
                      {formatAutomationLogTime(entry.at)}
                    </span>
                    {recordLabel ? (
                      <span className="text-muted-foreground">「{recordLabel}」</span>
                    ) : null}
                    <span className="font-medium">{entry.fieldName || entry.fieldId}</span>
                    <span className="text-muted-foreground line-through">
                      {entry.before || t('bitableEditHistoryEmptyValue')}
                    </span>
                    <span>→</span>
                    <span>{entry.after || t('bitableEditHistoryEmptyValue')}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : null}

      {editable && activeView.type === 'grid' && fieldsOpen ? (
        <div
          className="flex flex-wrap items-center gap-3 rounded-md border border-line-container bg-background/60 px-2 py-1.5 text-label"
          data-testid="bitable-fields-panel"
        >
          <span className="font-medium text-foreground">{t('bitableFields')}</span>
          {orderedFields.map((field, index) => {
            const visible = !hiddenFieldSet.has(field.id)
            const onlyVisible = visible && displayFields.length <= 1
            return (
              <span key={field.id} className="inline-flex items-center gap-1">
                <label className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={visible}
                    disabled={onlyVisible}
                    data-testid={`bitable-field-visible-${field.id}`}
                    onChange={(event) => toggleFieldVisibility(field.id, event.target.checked)}
                  />
                  <span>{field.name}</span>
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-3xs"
                  data-testid={`bitable-field-move-up-${field.id}`}
                  aria-label={`${t('bitableMoveFieldUp')} ${field.name}`}
                  disabled={index <= 0}
                  onClick={() => moveGridField(field.id, 'up')}
                >
                  <ArrowUp className="h-3 w-3" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-3xs"
                  data-testid={`bitable-field-move-down-${field.id}`}
                  aria-label={`${t('bitableMoveFieldDown')} ${field.name}`}
                  disabled={index >= orderedFields.length - 1}
                  onClick={() => moveGridField(field.id, 'down')}
                >
                  <ArrowDown className="h-3 w-3" />
                </Button>
              </span>
            )
          })}
        </div>
      ) : null}

      {activeView.type === 'form' && formConfig ? (
        <React.Fragment>
          <div
            className="min-h-[200px] shrink-0 overflow-auto rounded-md border border-line-container bg-muted/20 p-3"
            data-testid="bitable-form"
          >
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 rounded-lg border border-line-container bg-background p-4 shadow-elevation-sm">
              {formCover ? (
                <div className="overflow-hidden rounded-md" data-testid="bitable-form-cover">
                  <img src={formCover} alt="" className="h-36 w-full object-cover" />
                </div>
              ) : null}
              <div className="grid gap-1">
                <h3 className="text-h3 font-semibold" data-testid="bitable-form-heading">
                  {formTitle}
                </h3>
                {formDescription ? (
                  <p className="whitespace-pre-wrap text-body text-muted-foreground">
                    {formDescription}
                  </p>
                ) : null}
              </div>
              {formStatus ? (
                <div
                  data-testid="bitable-form-status"
                  role="status"
                  className={cn(
                    'rounded-md border px-3 py-2 text-body',
                    formStatus.kind === 'ok'
                      ? 'border-line-container bg-secondary text-foreground'
                      : 'border-destructive/40 bg-destructive/10 text-destructive',
                  )}
                >
                  {formStatus.text}
                </div>
              ) : null}
              {formFields.length === 0 ? (
                <div
                  data-testid="bitable-form-empty"
                  className="rounded-md border border-dashed border-line-container px-3 py-6 text-center text-body text-muted-foreground"
                >
                  {t('bitableFormEmptyFields')}
                </div>
              ) : (
                <div className="grid gap-3">
                  {formFields.map((field) => {
                    const required = formRequiredSet.has(field.id)
                    const missing = formMissing.includes(field.id)
                    const draftRecord: BitableRecord = { id: '__form_draft__', cells: formValues }
                    return (
                      <div
                        key={field.id}
                        className="grid gap-1"
                        data-testid={`bitable-form-field-${field.id}`}
                      >
                        <label className="flex items-center gap-1 text-label font-medium text-foreground">
                          <span>{field.name}</span>
                          {required ? (
                            <span
                              className="text-destructive"
                              aria-label={t('bitableFormRequired')}
                            >
                              *
                            </span>
                          ) : null}
                          <span className="text-label font-normal text-muted-foreground">
                            {fieldTypeLabel(field.type)}
                          </span>
                        </label>
                        {cellInput(field, draftRecord, {
                          label: field.name,
                          forceEditable: true,
                          onValueChange: (value) => updateFormValue(field.id, value),
                        })}
                        {missing ? (
                          <span
                            data-testid={`bitable-form-missing-${field.id}`}
                            className="text-label text-destructive"
                          >
                            {t('bitableFormFieldRequired', { name: field.name })}
                          </span>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  data-testid="bitable-form-submit"
                  onClick={submitForm}
                  disabled={!editable || formFields.length === 0}
                >
                  {formSubmitLabel}
                </Button>
                {!editable ? (
                  <span
                    data-testid="bitable-form-readonly"
                    className="text-label text-muted-foreground"
                  >
                    {t('bitableFormReadonlyHint')}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          {editable ? (
            <div
              data-testid="bitable-form-config"
              className="flex w-full flex-col gap-2 rounded-md border border-line-container bg-background/60 p-2"
            >
              <div className="text-label font-medium text-foreground">{t('bitableFormDesign')}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="grid gap-0.5 text-label text-muted-foreground">
                  {t('bitableFormTitleLabel')}
                  <Input
                    data-testid="bitable-form-title-input"
                    value={formConfig.title ?? ''}
                    onChange={(event) => commitFormConfig({ title: event.target.value })}
                    placeholder={formTitle}
                    className="h-8 w-full text-body"
                  />
                </label>
                <label className="grid gap-0.5 text-label text-muted-foreground">
                  {t('bitableFormDescriptionLabel')}
                  <Input
                    data-testid="bitable-form-description-input"
                    value={formConfig.description ?? ''}
                    onChange={(event) => commitFormConfig({ description: event.target.value })}
                    placeholder={t('bitableFormDescriptionPlaceholder')}
                    className="h-8 w-full text-body"
                  />
                </label>
                <label className="grid gap-0.5 text-label text-muted-foreground">
                  {t('bitableFormSubmitLabel')}
                  <Input
                    data-testid="bitable-form-submit-label-input"
                    value={formConfig.submitLabel ?? ''}
                    onChange={(event) => commitFormConfig({ submitLabel: event.target.value })}
                    placeholder={t('bitableFormSubmit')}
                    className="h-8 w-full text-body"
                  />
                </label>
                <label className="grid gap-0.5 text-label text-muted-foreground">
                  {t('bitableFormSuccessLabel')}
                  <Input
                    data-testid="bitable-form-success-input"
                    value={formConfig.successMessage ?? ''}
                    onChange={(event) => commitFormConfig({ successMessage: event.target.value })}
                    placeholder={t('bitableFormSuccess')}
                    className="h-8 w-full text-body"
                  />
                </label>
                <label className="grid gap-0.5 text-label text-muted-foreground sm:col-span-2">
                  {t('bitableFormCoverLabel')}
                  <Input
                    data-testid="bitable-form-cover-input"
                    value={formConfig.cover ?? ''}
                    onChange={(event) => commitFormConfig({ cover: event.target.value })}
                    placeholder={t('bitableFormCoverPlaceholder')}
                    className="h-8 w-full text-body"
                  />
                </label>
              </div>
              <div className="grid gap-1.5">
                <span className="text-label text-muted-foreground">{t('bitableFormFields')}</span>
                <div className="flex flex-wrap gap-1.5">
                  {eligibleFormFields.map((field) => {
                    const included = formFieldIdSet.has(field.id)
                    const required = included && formRequiredSet.has(field.id)
                    return (
                      <div
                        key={field.id}
                        className={cn(
                          'flex items-center gap-2 rounded-md border px-2 py-1 text-label',
                          included
                            ? 'border-primary/40 bg-background'
                            : 'border-line-container bg-muted/20 text-muted-foreground',
                        )}
                      >
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={included}
                            data-testid={`bitable-form-config-field-${field.id}`}
                            onChange={(event) => toggleFormField(field.id, event.target.checked)}
                          />
                          <span>{field.name}</span>
                        </label>
                        {included ? (
                          <label className="flex items-center gap-1 text-label text-muted-foreground">
                            <input
                              type="checkbox"
                              checked={required}
                              data-testid={`bitable-form-config-required-${field.id}`}
                              onChange={(event) =>
                                toggleFormRequired(field.id, event.target.checked)
                              }
                            />
                            <span>{t('bitableFormRequired')}</span>
                          </label>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </React.Fragment>
      ) : activeView.type === 'calendar' && calendarData ? (
        <div
          className="min-h-[320px] shrink-0 overflow-auto rounded-md border border-line-container bg-muted/20 p-3"
          data-testid="bitable-calendar"
        >
          {dateFields.length === 0 ? (
            <div
              className="rounded border border-dashed border-line-container px-3 py-8 text-center text-body text-muted-foreground"
              data-testid="bitable-calendar-empty"
            >
              {t('bitableCalendarNoDateField')}
            </div>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="bitable-calendar-prev"
                    aria-label={t('bitableCalendarPrev')}
                    onClick={() => setCalendarMonth(shiftCalendarMonthKey(calendarMonthKey, -1))}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="bitable-calendar-today"
                    onClick={() => setCalendarMonth(todayKey.slice(0, 7))}
                  >
                    {t('bitableCalendarToday')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="bitable-calendar-next"
                    aria-label={t('bitableCalendarNext')}
                    onClick={() => setCalendarMonth(shiftCalendarMonthKey(calendarMonthKey, 1))}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="ml-1 text-body font-medium" data-testid="bitable-calendar-month">
                    {formatCalendarMonthLabel(calendarMonthKey)}
                  </span>
                </div>
                <span
                  className="text-label text-muted-foreground"
                  data-testid="bitable-calendar-count"
                >
                  {t('bitableCalendarEventCount', { count: calendarData.items.length })}
                </span>
              </div>
              {calendarData.items.length === 0 ? (
                <p
                  className="mb-2 rounded border border-dashed border-line-container px-3 py-2 text-center text-label text-muted-foreground"
                  data-testid="bitable-calendar-empty"
                >
                  {t('bitableCalendarEmpty')}
                </p>
              ) : null}
              <div className="grid grid-cols-7 gap-1">
                {calendarWeekdays.map((weekday) => (
                  <div
                    key={weekday}
                    className="px-1 py-1 text-center text-label font-medium text-muted-foreground"
                  >
                    {weekday}
                  </div>
                ))}
                {calendarCells.map((dateKey, index) =>
                  dateKey ? (
                    <div
                      key={dateKey}
                      data-testid={`bitable-calendar-day-${dateKey}`}
                      className="min-h-20 rounded-md border border-line-container bg-background p-1.5"
                    >
                      <div
                        className={
                          dateKey === todayKey
                            ? 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-label font-medium text-primary-foreground'
                            : 'inline-flex h-5 min-w-5 items-center justify-center px-1 text-label text-muted-foreground'
                        }
                      >
                        {Number(dateKey.slice(8, 10))}
                      </div>
                      <div className="mt-1 grid gap-0.5">
                        {(calendarEvents.get(dateKey) ?? []).map((item) => (
                          <Tooltip
                            key={item.recordId}
                            content={item.title || t('bitableUntitledRecord')}
                          >
                            <div
                              data-testid={`bitable-calendar-event-${item.recordId}`}
                              className="truncate rounded bg-primary/10 px-1 py-0.5 text-label text-foreground"
                            >
                              {item.title || t('bitableUntitledRecord')}
                            </div>
                          </Tooltip>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div key={`empty-${index}`} className="min-h-20 rounded-md bg-transparent" />
                  ),
                )}
              </div>
            </>
          )}
        </div>
      ) : activeView.type === 'gantt' && ganttData ? (
        <div
          className="min-h-[180px] shrink-0 overflow-auto rounded-md border border-line-container bg-muted/20 p-3"
          data-testid="bitable-gantt"
        >
          {dateFields.length === 0 ? (
            <div
              className="rounded border border-dashed border-line-container px-3 py-8 text-center text-body text-muted-foreground"
              data-testid="bitable-gantt-empty"
            >
              {t('bitableGanttNoDateField')}
            </div>
          ) : ganttData.items.length === 0 ? (
            <div
              className="rounded border border-dashed border-line-container px-3 py-8 text-center text-body text-muted-foreground"
              data-testid="bitable-gantt-empty"
            >
              {t('bitableGanttEmpty')}
            </div>
          ) : (
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
                <span>
                  {table.fields.find((field) => field.id === ganttData.startFieldId)?.name ?? ''}
                  {' → '}
                  {table.fields.find((field) => field.id === ganttData.endFieldId)?.name ?? ''}
                </span>
                <span data-testid="bitable-gantt-range">
                  {formatGanttDate(ganttData.minMs)} – {formatGanttDate(ganttData.maxMs)}
                </span>
              </div>
              <div className="grid gap-1">
                {ganttData.items.map((item) => {
                  const hasDates = item.startMs !== undefined && item.endMs !== undefined
                  const totalRange = Math.max(1, ganttData.maxMs - ganttData.minMs)
                  const rawLeft = hasDates
                    ? ((item.startMs! - ganttData.minMs) / totalRange) * 100
                    : 0
                  const left = Math.max(0, Math.min(97, rawLeft))
                  const rawWidth = hasDates ? ((item.endMs! - item.startMs!) / totalRange) * 100 : 0
                  const width = Math.max(3, Math.min(100 - left, rawWidth))
                  return (
                    <div
                      key={item.recordId}
                      className="flex items-center gap-2 rounded-md border border-line-container bg-background p-1.5"
                      data-testid="bitable-gantt-row"
                    >
                      <Tooltip content={item.title || undefined}>
                        <div className="w-36 shrink-0 truncate text-body font-medium">
                          {item.title || t('bitableUntitledRecord')}
                        </div>
                      </Tooltip>
                      <div className="relative h-7 min-w-0 flex-1 overflow-hidden rounded bg-secondary/60">
                        {hasDates ? (
                          <Tooltip content={`${item.start} ~ ${item.end}`}>
                            <div
                              data-testid="bitable-gantt-bar"
                              className="absolute top-1 flex h-5 items-center rounded bg-primary px-1.5 text-label text-primary-foreground"
                              style={{ left: `${left}%`, width: `${width}%` }}
                            >
                              <span className="truncate">
                                {formatGanttDate(item.startMs!)} – {formatGanttDate(item.endMs!)}
                              </span>
                            </div>
                          </Tooltip>
                        ) : (
                          <span className="flex h-full items-center px-2 text-label text-muted-foreground">
                            {t('bitableGanttNoDate')}
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      ) : activeView.type === 'pivot' && pivotData ? (
        <div
          className="min-h-[180px] shrink-0 overflow-auto rounded-md border border-line-container bg-muted/20 p-2"
          data-testid="bitable-pivot"
        >
          {pivotData.rows.length === 0 ? (
            <div
              className="rounded border border-dashed border-line-container px-3 py-8 text-center text-body text-muted-foreground"
              data-testid="bitable-pivot-empty"
            >
              {t('bitablePivotEmptyRecords')}
            </div>
          ) : (
            <table className="w-full min-w-max border-separate border-spacing-0 text-body">
              <thead>
                <tr>
                  <th className="border-b border-line-container bg-muted/60 px-2 py-1.5 text-left text-label font-medium">
                    {table.fields.find((field) => field.id === pivotData.rowFieldId)?.name ?? ''}
                  </th>
                  {pivotData.columns.map((columnKey) => (
                    <th
                      key={columnKey}
                      className="border-b border-l border-line-container bg-muted/60 px-2 py-1.5 text-left text-label font-medium"
                      data-testid={`bitable-pivot-col-${columnKey}`}
                    >
                      {columnKey === '__all__'
                        ? t('bitablePivotResult')
                        : columnKey || t('bitablePivotEmptyKey')}
                    </th>
                  ))}
                  <th className="border-b border-l border-line-container bg-muted/60 px-2 py-1.5 text-left text-label font-medium">
                    {t('bitablePivotTotal')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pivotData.rows.map((rowKey) => (
                  <tr key={rowKey} data-testid={`bitable-pivot-row-${rowKey || 'empty'}`}>
                    <th
                      scope="row"
                      className="border-b border-line-container px-2 py-1.5 text-left font-medium"
                    >
                      {rowKey || t('bitablePivotEmptyKey')}
                    </th>
                    {pivotData.columns.map((columnKey) => (
                      <td
                        key={columnKey}
                        className="border-b border-l border-line-container px-2 py-1.5"
                        data-testid="bitable-pivot-cell"
                      >
                        {formatPivotNumber(pivotData.cells[rowKey]?.[columnKey] ?? 0)}
                      </td>
                    ))}
                    <td
                      className="border-b border-l border-line-container px-2 py-1.5 font-medium"
                      data-testid="bitable-pivot-row-total"
                    >
                      {formatPivotNumber(pivotData.rowTotals[rowKey] ?? 0)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/30 font-medium">
                  <th className="px-2 py-1.5 text-left">{t('bitablePivotTotal')}</th>
                  {pivotData.columns.map((columnKey) => (
                    <td
                      key={columnKey}
                      className="border-l border-line-container px-2 py-1.5"
                      data-testid="bitable-pivot-col-total"
                    >
                      {formatPivotNumber(pivotData.columnTotals[columnKey] ?? 0)}
                    </td>
                  ))}
                  <td
                    className="border-l border-line-container px-2 py-1.5"
                    data-testid="bitable-pivot-grand-total"
                  >
                    {formatPivotNumber(pivotData.grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      ) : activeView.type === 'dashboard' ? (
        <div
          className="min-h-[180px] shrink-0 overflow-auto rounded-md border border-line-container bg-muted/20 p-2"
          data-testid="bitable-dashboard"
        >
          {dashboardData.length === 0 ? (
            <div
              className="rounded border border-dashed border-line-container px-3 py-8 text-center text-body text-muted-foreground"
              data-testid="bitable-dashboard-empty"
            >
              {t('bitableDashboardEmpty')}
            </div>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {dashboardData.map(({ widget, value, slices }) => {
                const maxValue = Math.max(1, ...slices.map((slice) => Math.abs(slice.value)))
                const totalForPie = slices.reduce(
                  (total, slice) => total + Math.max(0, slice.value),
                  0,
                )
                let pieOffset = 0
                const pieStops = slices
                  .map((slice, index) => {
                    const start = totalForPie > 0 ? (pieOffset / totalForPie) * 100 : 0
                    pieOffset += Math.max(0, slice.value)
                    const end = totalForPie > 0 ? (pieOffset / totalForPie) * 100 : 0
                    return `${CHART_PALETTE[index % CHART_PALETTE.length]} ${start}% ${end}%`
                  })
                  .join(', ')
                return (
                  <div
                    key={widget.id}
                    className="grid gap-2 rounded-md border border-line-container bg-background p-3"
                    data-testid={`bitable-dashboard-widget-${widget.chart}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Tooltip content={dashboardWidgetTitle(widget)}>
                          <div
                            className="truncate text-body font-medium"
                            data-testid="bitable-dashboard-widget-title"
                          >
                            {dashboardWidgetTitle(widget)}
                          </div>
                        </Tooltip>
                        {widget.chart === 'kpi' ? (
                          <div
                            className="mt-1 text-display font-semibold tabular-nums"
                            data-testid="bitable-dashboard-kpi-value"
                          >
                            {formatPivotNumber(value)}
                          </div>
                        ) : null}
                      </div>
                      {editable ? (
                        <Button
                          variant="ghost"
                          size="icon-3xs"
                          data-testid="bitable-dashboard-remove"
                          aria-label={`${t('bitableDashboardDelete')} ${dashboardWidgetTitle(widget)}`}
                          onClick={() => removeDashboardWidget(widget.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                    {widget.chart === 'text' ? (
                      <div
                        className="whitespace-pre-wrap break-words text-body text-foreground"
                        data-testid="bitable-dashboard-text-block"
                      >
                        {widget.text?.trim() ? widget.text : t('bitableDashboardTextEmpty')}
                      </div>
                    ) : null}
                    {widget.chart === 'bar' || widget.chart === 'pie' ? (
                      slices.length === 0 ? (
                        <div className="rounded border border-dashed border-line-container px-3 py-6 text-center text-label text-muted-foreground">
                          {t('bitableDashboardEmpty')}
                        </div>
                      ) : widget.chart === 'pie' ? (
                        <div
                          className="flex items-center gap-3"
                          data-testid="bitable-dashboard-pie-wrap"
                        >
                          <div
                            className="h-24 w-24 shrink-0 rounded-full border border-line-container bg-secondary"
                            data-testid="bitable-dashboard-pie"
                            style={
                              totalForPie > 0
                                ? { background: `conic-gradient(${pieStops})` }
                                : undefined
                            }
                          />
                          <div className="grid min-w-0 gap-1 text-label">
                            {slices.map((slice, index) => (
                              <div key={slice.key} className="flex items-center gap-1.5">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{
                                    background: CHART_PALETTE[index % CHART_PALETTE.length],
                                  }}
                                />
                                <span className="truncate">
                                  {dashboardSliceLabel(widget, slice.key)}
                                </span>
                                <span className="ml-auto pl-2 tabular-nums text-muted-foreground">
                                  {formatPivotNumber(slice.value)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="grid gap-1.5" data-testid="bitable-dashboard-bars">
                          {slices.map((slice, index) => (
                            <div
                              key={slice.key}
                              className="flex items-center gap-2 text-label"
                              data-testid="bitable-dashboard-bar-row"
                            >
                              <Tooltip
                                key={slice.key}
                                content={dashboardSliceLabel(widget, slice.key)}
                              >
                                <span className="w-20 shrink-0 truncate">
                                  {dashboardSliceLabel(widget, slice.key)}
                                </span>
                              </Tooltip>
                              <div className="h-4 min-w-0 flex-1 overflow-hidden rounded bg-secondary">
                                <div
                                  className="h-full rounded"
                                  data-testid="bitable-dashboard-bar"
                                  style={{
                                    width: `${Math.max(2, (Math.abs(slice.value) / maxValue) * 100)}%`,
                                    background: CHART_PALETTE[index % CHART_PALETTE.length],
                                  }}
                                />
                              </div>
                              <span className="w-12 shrink-0 text-right tabular-nums">
                                {formatPivotNumber(slice.value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )
                    ) : null}
                    {editable ? (
                      <div
                        className="grid gap-1.5 border-t border-line-container pt-2 text-label"
                        data-testid="bitable-dashboard-widget-config"
                      >
                        <Input
                          aria-label={t('bitableDashboardTitle')}
                          data-testid="bitable-dashboard-widget-title-input"
                          value={widget.title ?? ''}
                          placeholder={t('bitableDashboardTitlePlaceholder')}
                          onChange={(event) =>
                            updateDashboardWidget(widget.id, { title: event.target.value })
                          }
                          className="h-7 text-label"
                        />
                        {widget.chart === 'text' ? (
                          <Textarea
                            aria-label={t('bitableDashboardTextContent')}
                            data-testid="bitable-dashboard-widget-text"
                            value={widget.text ?? ''}
                            placeholder={t('bitableDashboardTextPlaceholder')}
                            rows={3}
                            onChange={(event) =>
                              updateDashboardWidget(widget.id, { text: event.target.value })
                            }
                            className="font-[weight:inherit] w-full resize-y rounded-md border border-border bg-background px-2 py-1 text-label"
                          />
                        ) : null}
                        <div className="flex flex-wrap gap-1.5">
                          {widget.chart === 'bar' || widget.chart === 'pie' ? (
                            <NativeSelect
                              aria-label={t('bitableDashboardGroupField')}
                              data-testid="bitable-dashboard-widget-group"
                              value={widget.groupBy ?? groupableFields[0]?.id ?? ''}
                              onChange={(event) =>
                                updateDashboardWidget(widget.id, {
                                  groupBy: event.target.value || undefined,
                                })
                              }
                              className="h-7 w-28 text-label"
                            >
                              {groupableFields.map((field) => (
                                <option key={field.id} value={field.id}>
                                  {field.name}
                                </option>
                              ))}
                            </NativeSelect>
                          ) : null}
                          {widget.chart !== 'text' ? (
                            <>
                              <NativeSelect
                                aria-label={t('bitableDashboardValueField')}
                                data-testid="bitable-dashboard-widget-value"
                                value={widget.valueFieldId ?? ''}
                                onChange={(event) =>
                                  updateDashboardWidget(widget.id, {
                                    valueFieldId: event.target.value || undefined,
                                  })
                                }
                                className="h-7 w-28 text-label"
                              >
                                <option value="">{t('bitableDashboardValueCount')}</option>
                                {numberFields.map((field) => (
                                  <option key={field.id} value={field.id}>
                                    {field.name}
                                  </option>
                                ))}
                              </NativeSelect>
                              <NativeSelect
                                aria-label={t('bitableDashboardAggregation')}
                                data-testid="bitable-dashboard-widget-agg"
                                value={widget.aggregation}
                                disabled={!widget.valueFieldId}
                                onChange={(event) =>
                                  updateDashboardWidget(widget.id, {
                                    aggregation: event.target.value as BitablePivotAggregation,
                                  })
                                }
                                className="h-7 w-20 text-label"
                              >
                                {BITABLE_PIVOT_AGGREGATIONS.map((aggregation) => (
                                  <option key={aggregation} value={aggregation}>
                                    {pivotAggregationLabel(aggregation)}
                                  </option>
                                ))}
                              </NativeSelect>
                            </>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      ) : activeView.type === 'kanban' ? (
        <div
          className="min-h-[180px] shrink-0 overflow-auto rounded-md border border-line-container bg-muted/20 p-2"
          data-testid="bitable-kanban"
        >
          <div className="flex min-w-max items-start gap-2">
            {kanbanGroups.map((group) => (
              <div
                key={group.key || '__ungrouped'}
                className="w-64 shrink-0 rounded-md border border-line-container bg-background"
                data-testid={`bitable-kanban-col-${group.key || 'ungrouped'}`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-line-container bg-muted/40 px-2 py-1.5 text-label font-medium">
                  <span>{group.key || t('bitableUngrouped')}</span>
                  <span className="text-muted-foreground">{group.records.length}</span>
                </div>
                <div className="grid gap-2 p-2">
                  {group.records.length === 0 ? (
                    <div className="rounded border border-dashed border-line-container px-2 py-4 text-center text-label text-muted-foreground">
                      {t('bitableEmptyGroup')}
                    </div>
                  ) : null}
                  {group.records.map((record) => {
                    const title = bitableRecordTitle(table, record, doc)
                    const cardFields = groupField
                      ? [
                          groupField,
                          ...table.fields.filter((field) => field.id !== groupField.id).slice(0, 3),
                        ]
                      : table.fields.slice(0, 4)
                    return (
                      <div
                        key={record.id}
                        className="grid gap-1.5 rounded-md border border-line-container bg-background p-2 text-body shadow-elevation-sm"
                        data-testid="bitable-kanban-card"
                      >
                        <div className="break-words font-medium">
                          {title || t('bitableUntitledRecord')}
                        </div>
                        {cardFields.map((field) => (
                          <label
                            key={field.id}
                            className="grid gap-0.5 text-label text-muted-foreground"
                          >
                            <span>{field.name}</span>
                            {cellInput(field, record)}
                          </label>
                        ))}
                        {editable ? (
                          <div className="flex justify-end">
                            <Tooltip content={t('bitableDeleteRecord')}>
                              <span className="inline-flex">
                                <Button
                                  variant="ghost"
                                  size="icon-3xs"
                                  aria-label={`${t('bitableDeleteRecord')} ${title || record.id}`}
                                  disabled={isBitableRecordLocked(doc, record.id)}
                                  onClick={() => {
                                    if (isBitableRecordLocked(doc, record.id)) return
                                    patch((current) =>
                                      removeBitableRecord(current, table.id, record.id),
                                    )
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </span>
                            </Tooltip>
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="min-h-[160px] flex-1 overflow-auto rounded-md border border-line-container">
          <table
            data-testid="bitable-grid-table"
            data-row-height={gridRowHeight}
            className={cn(
              'w-full min-w-max border-separate border-spacing-0 text-body',
              gridRowHeight === 'compact' && '[&>tbody>tr>td]:py-0.5',
              gridRowHeight === 'tall' && '[&>tbody>tr>td]:py-3',
            )}
          >
            <thead className="sticky top-0 z-10 bg-muted/70">
              <tr>
                {editable ? (
                  <th className="w-8 border-b border-line-container px-2 py-2 text-center">
                    <input
                      type="checkbox"
                      aria-label={t('bitableSelectAllRecords')}
                      aria-checked={someVisibleSelected ? 'mixed' : allVisibleSelected}
                      checked={allVisibleSelected}
                      ref={(element) => {
                        if (element) element.indeterminate = someVisibleSelected
                      }}
                      onChange={(event) => toggleAllVisibleRecords(event.target.checked)}
                    />
                  </th>
                ) : null}
                <th className="w-10 border-b border-line-container px-2 py-2 text-left text-label font-medium text-muted-foreground">
                  #
                </th>
                {displayFields.map((field) => (
                  <th
                    key={field.id}
                    data-frozen-column={field.id === freezeFirstFieldId ? 'true' : undefined}
                    style={columnCellStyle(field.id)}
                    className={cn(
                      'relative min-w-[10rem] border-b border-l border-line-container px-2 py-2 text-left align-top font-medium',
                      field.id === freezeFirstFieldId &&
                        'sticky z-20 border-r border-line-container bg-muted',
                    )}
                  >
                    {editable ? (
                      <div className="grid gap-1">
                        <Input
                          aria-label={t('bitableFieldName')}
                          value={field.name}
                          onChange={(event) =>
                            patch((current) =>
                              updateBitableField(current, table.id, field.id, {
                                name: event.target.value,
                              }),
                            )
                          }
                          className="h-8 text-body font-medium"
                        />
                        <div className="flex items-center gap-1">
                          <NativeSelect
                            aria-label={`${t('bitableFieldType')} ${field.name}`}
                            value={field.type}
                            onChange={(event) =>
                              patch((current) =>
                                updateBitableField(current, table.id, field.id, {
                                  type: event.target.value as BitableFieldType,
                                }),
                              )
                            }
                            className="h-7 text-label"
                          >
                            {BITABLE_FIELD_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {fieldTypeLabel(type)}
                              </option>
                            ))}
                          </NativeSelect>
                          <Tooltip content={t('bitableDeleteField')}>
                            <span className="inline-flex shrink-0">
                              <Button
                                variant="ghost"
                                size="icon-2xs"
                                disabled={table.fields.length <= 1}
                                aria-label={`${t('bitableDeleteField')} ${field.name}`}
                                onClick={() =>
                                  patch((current) =>
                                    removeBitableField(current, table.id, field.id),
                                  )
                                }
                                className="shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </span>
                          </Tooltip>
                        </div>
                        {field.type === 'single_select' || field.type === 'multi_select' ? (
                          <FieldOptionsInput
                            field={field}
                            placeholder={t('bitableFieldOptions')}
                            onCommit={(options) =>
                              patch((current) =>
                                updateBitableField(current, table.id, field.id, { options }),
                              )
                            }
                          />
                        ) : null}
                        {field.type === 'formula' ? (
                          <Input
                            aria-label={`${t('bitableFieldFormula')} ${field.name}`}
                            data-testid="bitable-field-formula"
                            value={field.formula ?? ''}
                            onChange={(event) =>
                              patch((current) =>
                                updateBitableField(current, table.id, field.id, {
                                  formula: event.target.value,
                                }),
                              )
                            }
                            placeholder={t('bitableFieldFormulaPlaceholder')}
                            className="h-7 text-label"
                          />
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span>{field.name}</span>
                        <span className="rounded bg-background px-1.5 py-0.5 text-label font-normal text-muted-foreground">
                          {fieldTypeLabel(field.type)}
                        </span>
                      </div>
                    )}
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`${t('bitableResizeColumn')} ${field.name}`}
                      data-testid={`bitable-col-resize-${field.id}`}
                      onPointerDown={(event) => startColumnResize(field.id, event)}
                      onDoubleClick={() => resetColumnWidth(field.id)}
                      className="absolute right-0 top-0 z-10 h-full w-2 cursor-col-resize touch-none select-none hover:bg-primary/30"
                    />
                  </th>
                ))}
                {editable ? <th className="w-10 border-b border-l border-line-container" /> : null}
              </tr>
            </thead>
            <tbody>
              {table.records.length === 0 ? (
                <tr>
                  <td
                    colSpan={displayFields.length + (editable ? 3 : 1)}
                    className="px-3 py-8 text-center text-body text-muted-foreground"
                  >
                    {t('bitableEmptyRecords')}
                  </td>
                </tr>
              ) : visibleRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={displayFields.length + (editable ? 3 : 1)}
                    className="px-3 py-8 text-center text-body text-muted-foreground"
                    data-testid="bitable-no-matching-records"
                  >
                    {t('bitableNoMatchingRecords')}
                  </td>
                </tr>
              ) : (
                gridRowItems.map((rowItem) => {
                  if (rowItem.kind === 'group') {
                    const groupKey = rowItem.key
                    const collapsed = gridCollapsedKeys.includes(groupKey)
                    return (
                      <tr
                        key={`group:${groupKey}`}
                        data-testid="bitable-group-header"
                        data-group-key={groupKey}
                        className="bg-muted/40"
                      >
                        <td
                          colSpan={displayFields.length + (editable ? 3 : 1)}
                          className="border-b border-line-container px-2 py-1.5"
                        >
                          <Button
                            variant="bare"
                            size="auto"
                            type="button"
                            data-testid="bitable-group-toggle"
                            aria-expanded={!collapsed}
                            onClick={() => toggleGridGroupValue(groupKey)}
                            className="flex w-full items-center gap-1.5 text-left text-body font-medium"
                          >
                            <span className="text-label text-muted-foreground">
                              {collapsed ? (
                                <ChevronRight className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <span>{groupKey || t('bitableUngrouped')}</span>
                            <span
                              data-testid="bitable-group-count"
                              data-count={rowItem.count}
                              className="text-label font-normal text-muted-foreground"
                            >
                              {t('bitableRecordCount', { count: rowItem.count })}
                            </span>
                          </Button>
                        </td>
                      </tr>
                    )
                  }
                  const { record, recordIndex } = rowItem
                  const globalIndex = (gridPage - 1) * pageSize + recordIndex
                  const conditionalStyles = bitableConditionalFormatStyles(
                    table,
                    record,
                    activeView.conditionalFormats,
                    doc,
                  )
                  const rowConditionalClass = conditionalStyles.row
                    ? CONDITIONAL_STYLE_CLASSES[conditionalStyles.row]
                    : ''
                  return (
                    <tr
                      key={record.id}
                      data-conditional-row={conditionalStyles.row}
                      className="hover:bg-muted/20"
                    >
                      {editable ? (
                        <td
                          className={cn(
                            'border-b border-line-container px-2 py-1.5 text-center',
                            rowConditionalClass,
                          )}
                        >
                          <input
                            type="checkbox"
                            aria-label={t('bitableSelectRecord', { index: globalIndex + 1 })}
                            checked={visibleSelectedSet.has(record.id)}
                            onChange={(event) =>
                              toggleRecordSelected(record.id, event.target.checked)
                            }
                          />
                        </td>
                      ) : null}
                      <td
                        className={cn(
                          'border-b border-line-container px-2 py-1.5 text-label text-muted-foreground',
                          rowConditionalClass,
                        )}
                      >
                        {globalIndex + 1}
                      </td>
                      {displayFields.map((field) => {
                        const cellStyle = conditionalStyles.cells[field.id]
                        return (
                          <td
                            key={field.id}
                            data-frozen-column={
                              field.id === freezeFirstFieldId ? 'true' : undefined
                            }
                            data-conditional-format={cellStyle ?? undefined}
                            style={columnCellStyle(field.id)}
                            className={cn(
                              'border-b border-l border-line-container px-2 py-1.5 align-middle',
                              field.id === freezeFirstFieldId &&
                                'sticky z-10 border-r border-line-container bg-background',
                              rowConditionalClass,
                              cellStyle && CONDITIONAL_STYLE_CLASSES[cellStyle],
                            )}
                          >
                            {cellInput(field, record)}
                          </td>
                        )
                      })}
                      {editable ? (
                        <td
                          className={cn(
                            'border-b border-l border-line-container px-1 py-1.5 text-center',
                            rowConditionalClass,
                          )}
                        >
                          <Tooltip content={t('bitableCopyRecordText')}>
                            <span className="inline-flex">
                              <Button
                                variant="ghost"
                                size="icon-2xs"
                                data-testid={`bitable-share-record-${globalIndex + 1}`}
                                aria-label={`${t('bitableCopyRecordText')} ${globalIndex + 1}`}
                                disabled={isBitableRecordCopyBlocked(doc)}
                                onClick={() => copyRecordText(record)}
                              >
                                <ShareGlyph className="h-3.5 w-3.5" />
                              </Button>
                            </span>
                          </Tooltip>
                          {fileId ? (
                            <Tooltip content={t('bitableCopyRecordLink')}>
                              <span className="inline-flex">
                                <Button
                                  variant="ghost"
                                  size="icon-2xs"
                                  data-testid={`bitable-record-link-${globalIndex + 1}`}
                                  aria-label={`${t('bitableCopyRecordLink')} ${globalIndex + 1}`}
                                  disabled={isBitableShareBlocked(doc)}
                                  onClick={() => void copyRecordLink(record)}
                                >
                                  <Link2 className="h-3.5 w-3.5" />
                                </Button>
                              </span>
                            </Tooltip>
                          ) : null}
                          <Tooltip content={t('bitableDuplicateRecord')}>
                            <span className="inline-flex">
                              <Button
                                variant="ghost"
                                size="icon-2xs"
                                data-testid={`bitable-duplicate-record-${globalIndex + 1}`}
                                aria-label={`${t('bitableDuplicateRecord')} ${globalIndex + 1}`}
                                disabled={isBitableRecordCopyBlocked(doc)}
                                onClick={() => {
                                  if (isBitableRecordCopyBlocked(doc)) return
                                  patch((current) =>
                                    duplicateBitableRecords(current, table.id, [record.id]),
                                  )
                                }}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </Button>
                            </span>
                          </Tooltip>
                          <Tooltip content={t('bitableDeleteRecord')}>
                            <span className="inline-flex">
                              <Button
                                variant="ghost"
                                size="icon-2xs"
                                data-testid={`bitable-delete-record-${globalIndex + 1}`}
                                aria-label={`${t('bitableDeleteRecord')} ${globalIndex + 1}`}
                                disabled={
                                  isBitableRecordDeleteBlocked(doc) ||
                                  isBitableRecordLocked(doc, record.id)
                                }
                                onClick={() => {
                                  if (isBitableRecordDeleteBlocked(doc)) return
                                  if (isBitableRecordLocked(doc, record.id)) return
                                  patch((current) =>
                                    removeBitableRecord(current, table.id, record.id),
                                  )
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </span>
                          </Tooltip>
                        </td>
                      ) : null}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <div
        className="flex flex-wrap items-center gap-2 text-label text-muted-foreground"
        data-testid="bitable-summary"
      >
        {recordCopyHint ? (
          <StatusPill
            toneClassName="bg-secondary font-normal whitespace-normal"
            data-testid="bitable-record-copy-hint"
          >
            {recordCopyHint}
          </StatusPill>
        ) : null}
        {hasCheckbox ? (
          <StatusPill
            toneClassName="bg-secondary font-normal whitespace-normal"
            data-testid="bitable-checked-summary"
          >
            {t('bitableCheckedCount', { count: summary.checked })}
          </StatusPill>
        ) : null}
        {summary.numbers.slice(0, 4).map((item) => (
          <StatusPill
            key={item.fieldId}
            toneClassName="bg-secondary font-normal whitespace-normal"
            data-testid={`bitable-summary-${item.fieldId}`}
          >
            {t('bitableNumberSummary', {
              name: item.name,
              sum: Number.isInteger(item.sum) ? item.sum : item.sum.toFixed(2),
            })}
          </StatusPill>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {editable ? (
          <>
            <Button
              variant="outline"
              size="sm"
              data-testid="bitable-add-record"
              disabled={isBitableAddRecordBlocked(doc)}
              onClick={() => {
                if (isBitableAddRecordBlocked(doc)) return
                patch((current) => addBitableRecord(current, table.id))
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableAddRecord')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              data-testid="bitable-open-field-form"
              onClick={() => {
                setNewFieldName('')
                setNewFieldType('text')
                setNewFieldOptions('')
                setNewFieldFormula('')
                setNewFieldLinkTableId('')
                setNewFieldLinkMultiple(false)
                setNewFieldLinkBidirectional(false)
                setFieldError('')
                setFieldFormOpen(true)
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableAddField')}
            </Button>
          </>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          data-testid="bitable-export-csv"
          disabled={isBitableExportBlocked(doc)}
          onClick={exportCsv}
        >
          <Download className="mr-1 h-3.5 w-3.5" />
          {t('bitableExportCsv')}
        </Button>
        {editable ? (
          <>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              data-testid="bitable-import-csv-input"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void importCsvFile(file)
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              data-testid="bitable-import-csv"
              disabled={isBitableAddRecordBlocked(doc)}
              onClick={() => csvInputRef.current?.click()}
            >
              <Upload className="mr-1 h-3.5 w-3.5" />
              {t('bitableImportCsv')}
            </Button>
          </>
        ) : null}
        {csvStatus ? (
          <span
            data-testid="bitable-csv-status"
            className={cn(
              'text-label',
              csvStatus.kind === 'error' ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {csvStatus.text}
          </span>
        ) : null}
        {csvIssues ? (
          <span
            data-testid="bitable-csv-issues"
            className="inline-flex flex-wrap items-center gap-1 text-label text-destructive"
          >
            {csvIssues.issues.slice(0, 2).map((issue, index) => (
              <span
                key={`${issue.row}-${issue.column}-${index}`}
                data-testid={`bitable-csv-issue-${index}`}
              >
                {t('bitableCsvImportIssueLine', {
                  row: issue.row,
                  column: issue.column,
                  message: t(
                    issue.reason === 'invalid_number'
                      ? 'bitableCsvErrorInvalidNumber'
                      : 'bitableCsvErrorInvalidDate',
                  ),
                })}
              </span>
            ))}
            {csvIssues.issues.length > 2 ? (
              <span data-testid="bitable-csv-more-issues">
                {t('bitableCsvImportMoreIssues', { count: csvIssues.issues.length - 2 })}
              </span>
            ) : null}
            {csvIssues.errorCsv ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="bitable-csv-errors-download"
                onClick={downloadCsvErrors}
              >
                {t('bitableCsvDownloadErrors')}
              </Button>
            ) : null}
          </span>
        ) : null}
      </div>
    </div>
  )
}

function FieldOptionsInput({
  field,
  placeholder,
  onCommit,
}: {
  readonly field: BitableField
  readonly placeholder: string
  readonly onCommit: (options: string[]) => void
}) {
  const [value, setValue] = React.useState((field.options ?? []).join(', '))

  React.useEffect(() => {
    setValue((field.options ?? []).join(', '))
  }, [field.id, field.options])

  const commit = (): void => {
    const next = splitOptions(value)
    const current = field.options ?? []
    if (next.join('|') !== current.join('|')) onCommit(next)
    setValue((next.length > 0 ? next : ['选项一', '选项二']).join(', '))
  }

  return (
    <Input
      aria-label={placeholder}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          commit()
        }
      }}
      placeholder={placeholder}
      className="h-7 text-label"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
