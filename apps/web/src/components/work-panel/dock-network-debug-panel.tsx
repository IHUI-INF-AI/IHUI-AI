// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Download, Network, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, InputShell, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  dockedBrowserEmulate,
  dockedBrowserSetNetworkConditions,
  embeddedBrowserAgent,
  isTauri,
} from '@/lib/tauri-bridge'
import { saveDockJsonFile } from './dock-export'

type Translate = (key: string, values?: Record<string, string | number>) => string

type RuleAction = 'allow' | 'block' | 'mock' | 'redirect'

export interface DockNetworkRule {
  id: string
  pattern: string
  action: string
  note?: string
  hits: number
  status?: number
  headers?: Record<string, string>
  contentType?: string
  bodyPreview?: string
  bodyLength?: number
  redirectTo?: string
  requestHeaders?: Record<string, string>
  removeRequestHeaders?: string[]
}

export interface DockNetworkStats {
  blockedTotal: number
  builtinBlocked: number
  customBlocked: number
  mockedTotal: number
  redirectedTotal: number
  allowedTotal: number
  headerModifiedTotal: number
}

export interface DockNetworkSummary {
  total: number
  pending: number
}

export type DockAgentRequester = (
  action: string,
  params?: Record<string, unknown>,
) => Promise<Record<string, unknown>>

export interface DockNetworkDebugPanelProps {
  t: Translate
  /** 测试/宿主注入；默认走桌面端 embedded_browser_agent。 */
  agentRequest?: DockAgentRequester
  /** 测试/宿主注入；默认读取 network_requests 的缓冲总数。 */
  loadNetworkSummary?: () => Promise<DockNetworkSummary>
  /** 覆盖默认保存行为；未提供时桌面端弹保存框、网页端走浏览器下载。 */
  saveExport?: (fileName: string, json: string) => Promise<string | null>
}

const EMPTY_STATS: DockNetworkStats = {
  blockedTotal: 0,
  builtinBlocked: 0,
  customBlocked: 0,
  mockedTotal: 0,
  redirectedTotal: 0,
  allowedTotal: 0,
  headerModifiedTotal: 0,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function parseRule(value: unknown): DockNetworkRule | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || typeof value.pattern !== 'string') return null
  const rule: DockNetworkRule = {
    id: value.id,
    pattern: value.pattern,
    action: typeof value.action === 'string' ? value.action : 'block',
    hits: toNumber(value.hits) ?? 0,
  }
  if (typeof value.note === 'string') rule.note = value.note
  const status = toNumber(value.status)
  if (status !== undefined) rule.status = status
  if (isRecord(value.headers)) {
    rule.headers = Object.fromEntries(
      Object.entries(value.headers)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    )
  }
  if (typeof value.contentType === 'string') rule.contentType = value.contentType
  if (typeof value.bodyPreview === 'string') rule.bodyPreview = value.bodyPreview
  if (typeof value.bodyLength === 'number') rule.bodyLength = value.bodyLength
  if (typeof value.redirectTo === 'string') rule.redirectTo = value.redirectTo
  if (isRecord(value.requestHeaders)) {
    rule.requestHeaders = Object.fromEntries(
      Object.entries(value.requestHeaders)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    )
  }
  if (Array.isArray(value.removeRequestHeaders)) {
    rule.removeRequestHeaders = value.removeRequestHeaders.filter(
      (item): item is string => typeof item === 'string',
    )
  }
  return rule
}

function parseStats(value: unknown): DockNetworkStats {
  if (!isRecord(value)) return EMPTY_STATS
  return {
    blockedTotal: toNumber(value.blockedTotal) ?? 0,
    builtinBlocked: toNumber(value.builtinBlocked) ?? 0,
    customBlocked: toNumber(value.customBlocked) ?? 0,
    mockedTotal: toNumber(value.mockedTotal) ?? 0,
    redirectedTotal: toNumber(value.redirectedTotal) ?? 0,
    allowedTotal: toNumber(value.allowedTotal) ?? 0,
    headerModifiedTotal: toNumber(value.headerModifiedTotal) ?? 0,
  }
}

async function defaultAgentRequest(
  action: string,
  params: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  if (!isTauri()) {
    return { ok: true, rules: [], count: 0, stats: {}, total: 0, pendingRequests: 0 }
  }
  return await embeddedBrowserAgent(action, params)
}

async function defaultLoadNetworkSummary(): Promise<DockNetworkSummary> {
  if (!isTauri()) return { total: 0, pending: 0 }
  const res = await embeddedBrowserAgent('network_requests', { limit: 1, includeBodies: false })
  return {
    total: toNumber(res.total) ?? 0,
    pending: toNumber(res.pendingRequests) ?? 0,
  }
}

function parseHeaderLines(text: string): { ok: true; value: Record<string, string> } | { ok: false } {
  const value: Record<string, string> = {}
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const idx = line.indexOf(':')
    if (idx <= 0) return { ok: false }
    const name = line.slice(0, idx).trim()
    const val = line.slice(idx + 1).trim()
    if (!name) return { ok: false }
    value[name] = val
  }
  return { ok: true, value }
}

function errorText(res: Record<string, unknown>, fallback: string): string {
  const error = typeof res.error === 'string' ? res.error : ''
  const code = typeof res.code === 'string' ? res.code : ''
  return error || code || fallback
}

function actionLabelKey(action: RuleAction): string {
  switch (action) {
    case 'allow':
      return 'aiNetworkActionAllow'
    case 'block':
      return 'aiNetworkActionBlock'
    case 'mock':
      return 'aiNetworkActionMock'
    default:
      return 'aiNetworkActionRedirect'
  }
}

function actionBadgeTone(action: string): string {
  if (action === 'allow') return 'bg-emerald-500/10 text-emerald-600'
  if (action === 'mock') return 'bg-sky-500/10 text-sky-600'
  if (action === 'redirect') return 'bg-amber-500/10 text-amber-600'
  return 'bg-danger/10 text-danger'
}

function defaultStatusFor(action: RuleAction): string {
  if (action === 'mock') return '200'
  if (action === 'redirect') return '302'
  return ''
}

/** 停靠浏览器网络调试：请求规则（放行改头/拦截/本地模拟/重定向）+ HAR 导出。 */
export function DockNetworkDebugPanel({
  t,
  agentRequest,
  loadNetworkSummary,
  saveExport,
}: DockNetworkDebugPanelProps) {
  const request = React.useMemo<DockAgentRequester>(
    () => agentRequest ?? defaultAgentRequest,
    [agentRequest],
  )
  const loadSummary = React.useMemo(
    () => loadNetworkSummary ?? defaultLoadNetworkSummary,
    [loadNetworkSummary],
  )
  const mountedRef = React.useRef(true)
  const [rules, setRules] = React.useState<DockNetworkRule[]>([])
  const [stats, setStats] = React.useState<DockNetworkStats>(EMPTY_STATS)
  const [summary, setSummary] = React.useState<DockNetworkSummary>({ total: 0, pending: 0 })
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [refreshing, setRefreshing] = React.useState(false)
  const [exporting, setExporting] = React.useState(false)
  const [deletingId, setDeletingId] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [showForm, setShowForm] = React.useState(false)
  const [pattern, setPattern] = React.useState('')
  const [action, setAction] = React.useState<RuleAction>('mock')
  const [status, setStatus] = React.useState('200')
  const [contentType, setContentType] = React.useState('')
  const [body, setBody] = React.useState('')
  const [headersText, setHeadersText] = React.useState('')
  const [requestHeadersText, setRequestHeadersText] = React.useState('')
  const [removeHeadersText, setRemoveHeadersText] = React.useState('')
  const [redirectTo, setRedirectTo] = React.useState('')
  const [condOpen, setCondOpen] = React.useState(false)
  const [condOffline, setCondOffline] = React.useState(false)
  const [condLatency, setCondLatency] = React.useState('0')
  const [condDownload, setCondDownload] = React.useState('0')
  const [condUpload, setCondUpload] = React.useState('0')
  const [condBusy, setCondBusy] = React.useState(false)
  const [envOpen, setEnvOpen] = React.useState(false)
  const [envWidth, setEnvWidth] = React.useState('')
  const [envHeight, setEnvHeight] = React.useState('')
  const [envColor, setEnvColor] = React.useState<'' | 'light' | 'dark' | 'auto'>('')
  const [envReduce, setEnvReduce] = React.useState<'' | 'reduce' | 'auto'>('')
  const [envTimezone, setEnvTimezone] = React.useState('')
  const [envLocale, setEnvLocale] = React.useState('')
  const [envBusy, setEnvBusy] = React.useState(false)

  const resetEnvFields = () => {
    setEnvWidth('')
    setEnvHeight('')
    setEnvColor('')
    setEnvReduce('')
    setEnvTimezone('')
    setEnvLocale('')
  }

  const applyEmulation = async (reset: boolean) => {
    if (envBusy) return
    setEnvBusy(true)
    try {
      if (!isTauri()) throw new Error('仅桌面端支持页面环境模拟')
      if (reset) {
        await dockedBrowserEmulate({ operation: 'reset' })
        resetEnvFields()
        toast.success(t('aiEmulateResetDone'))
        return
      }
      const params: Record<string, unknown> = {}
      const hasW = envWidth.trim() !== ''
      const hasH = envHeight.trim() !== ''
      if (hasW || hasH) {
        const w = Number(envWidth)
        const h = Number(envHeight)
        if (
          !hasW ||
          !hasH ||
          !Number.isFinite(w) ||
          !Number.isFinite(h) ||
          w < 100 ||
          w > 8000 ||
          h < 100 ||
          h > 8000 ||
          !Number.isInteger(w) ||
          !Number.isInteger(h)
        ) {
          toast.error(t('aiEmulateViewportInvalid'))
          return
        }
        params.viewport = { width: w, height: h, deviceScaleFactor: 1, mobile: false }
      }
      if (envColor === 'auto') params.colorScheme = null
      else if (envColor) params.colorScheme = envColor
      if (envReduce === 'auto') params.reducedMotion = null
      else if (envReduce === 'reduce') params.reducedMotion = 'reduce'
      if (envTimezone.trim()) params.timezone = envTimezone.trim()
      if (envLocale.trim()) params.locale = envLocale.trim()
      if (Object.keys(params).length === 0) {
        toast.error(t('aiEmulateEmpty'))
        return
      }
      await dockedBrowserEmulate(params)
      toast.success(t('aiEmulateApplied'))
    } catch (err) {
      toast.error(
        t('aiEmulateFailed', {
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setEnvBusy(false)
    }
  }

  const applyNetworkConditions = async (reset: boolean) => {
    if (condBusy) return
    const toNonNegInt = (raw: string): number => {
      const n = Number(raw.trim() || '0')
      return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), 1_000_000) : 0
    }
    setCondBusy(true)
    try {
      if (!isTauri()) throw new Error('仅桌面端支持弱网与离线模拟')
      await dockedBrowserSetNetworkConditions(
        reset
          ? { reset: true }
          : {
              offline: condOffline,
              latencyMs: toNonNegInt(condLatency),
              downloadKbps: toNonNegInt(condDownload),
              uploadKbps: toNonNegInt(condUpload),
            },
      )
      if (reset) {
        setCondOffline(false)
        setCondLatency('0')
        setCondDownload('0')
        setCondUpload('0')
        toast.success(t('aiNetworkConditionResetDone'))
      } else {
        toast.success(t('aiNetworkConditionApplied'))
      }
    } catch (err) {
      toast.error(
        t('aiNetworkConditionFailed', {
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setCondBusy(false)
    }
  }

  const refresh = React.useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true)
      try {
        const res = await request('request_rules', { operation: 'list' })
        if (!mountedRef.current) return
        if (res.ok === false) {
          setLoadError(errorText(res, 'request_rules failed'))
          return
        }
        const list = Array.isArray(res.rules)
          ? res.rules.map(parseRule).filter((item): item is DockNetworkRule => item !== null)
          : []
        setRules(list)
        setStats(parseStats(res.stats))
        setLoadError(null)
        try {
          const nextSummary = await loadSummary()
          if (mountedRef.current) setSummary(nextSummary)
        } catch {
          // 网络缓冲统计是可选的附属信息，读取失败不影响规则列表。
        }
      } catch (err) {
        if (mountedRef.current) {
          setLoadError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [loadSummary, request],
  )

  React.useEffect(() => {
    mountedRef.current = true
    void refresh()
    return () => {
      mountedRef.current = false
    }
  }, [refresh])

  const chooseAction = (next: RuleAction) => {
    setAction(next)
    setStatus(defaultStatusFor(next))
  }

  const resetForm = () => {
    setPattern('')
    setAction('mock')
    setStatus('200')
    setContentType('')
    setBody('')
    setHeadersText('')
    setRequestHeadersText('')
    setRemoveHeadersText('')
    setRedirectTo('')
    setShowForm(false)
  }

  const handleAddRule = async () => {
    if (saving) return
    const trimmedPattern = pattern.trim()
    if (!trimmedPattern) return
    const params: Record<string, unknown> = {
      operation: 'add',
      pattern: trimmedPattern,
      ruleAction: action,
    }
    if (action === 'allow') {
      const parsed = parseHeaderLines(requestHeadersText)
      if (!parsed.ok) {
        toast.error(t('aiNetworkRuleInvalidHeaders'))
        return
      }
      if (Object.keys(parsed.value).length > 0) params.requestHeaders = parsed.value
      const removed = removeHeadersText
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
      if (removed.length > 0) params.removeRequestHeaders = removed
    } else if (action === 'mock') {
      const parsed = parseHeaderLines(headersText)
      if (!parsed.ok) {
        toast.error(t('aiNetworkRuleInvalidHeaders'))
        return
      }
      const code = Number(status)
      if (status.trim() && Number.isFinite(code)) params.status = code
      if (contentType.trim()) params.contentType = contentType.trim()
      if (body) params.body = body
      if (Object.keys(parsed.value).length > 0) params.headers = parsed.value
    } else if (action === 'redirect') {
      if (!redirectTo.trim()) return
      const code = Number(status)
      if (status.trim() && Number.isFinite(code)) params.status = code
      params.redirectTo = redirectTo.trim()
    }
    setSaving(true)
    try {
      const res = await request('request_rules', params)
      if (res.ok === false) {
        toast.error(t('aiNetworkRuleSaveFailed', { error: errorText(res, 'request_rules failed') }))
        return
      }
      toast.success(t('aiNetworkRuleSaved'))
      resetForm()
      await refresh()
    } catch (err) {
      toast.error(
        t('aiNetworkRuleSaveFailed', {
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRule = async (rule: DockNetworkRule) => {
    if (deletingId) return
    setDeletingId(rule.id)
    try {
      const res = await request('request_rules', { operation: 'remove', id: rule.id })
      if (res.ok === false) {
        toast.error(t('aiNetworkRuleDeleteFailed', { error: errorText(res, 'request_rules failed') }))
      } else {
        toast.success(t('aiNetworkRuleDeleted'))
      }
      await refresh()
    } catch (err) {
      toast.error(
        t('aiNetworkRuleDeleteFailed', {
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setDeletingId(null)
    }
  }

  const handleExportHar = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const res = await request('network_har', {
        limit: 200,
        includeBodies: true,
        redact: true,
        redactQuery: true,
      })
      if (res.ok === false) {
        toast.error(t('aiNetworkExportFailed', { error: errorText(res, 'network_har failed') }))
        return
      }
      const har = res.har
      if (!isRecord(har)) {
        toast.error(t('aiNetworkExportFailed', { error: 'HAR payload missing' }))
        return
      }
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)
      const saver = saveExport ?? saveDockJsonFile
      const err = await saver(`ihui-network-${stamp}.har`, JSON.stringify(har, null, 2))
      if (err === 'canceled') return
      if (err) {
        toast.error(t('aiNetworkExportFailed', { error: err }))
        return
      }
      const count = toNumber(res.count) ?? 0
      const total = toNumber(res.total) ?? count
      toast.success(t('aiNetworkExported', { count, total }))
    } catch (err) {
      toast.error(
        t('aiNetworkExportFailed', {
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setExporting(false)
    }
  }

  const ruleSummary = (rule: DockNetworkRule): string => {
    if (rule.action === 'mock') {
      return `${t('aiNetworkKindMock', { status: rule.status ?? 200 })}${
        rule.contentType ? ` · ${rule.contentType}` : ''
      }`
    }
    if (rule.action === 'redirect') {
      return `${t('aiNetworkKindRedirect', { status: rule.status ?? 302 })}${
        rule.redirectTo ? ` · ${rule.redirectTo}` : ''
      }`
    }
    if (rule.action === 'allow') {
      const setCount = Object.keys(rule.requestHeaders ?? {}).length
      const removeCount = rule.removeRequestHeaders?.length ?? 0
      const extras: string[] = []
      if (setCount > 0) extras.push(`+${setCount}`)
      if (removeCount > 0) extras.push(`-${removeCount}`)
      return `${t('aiNetworkKindAllow')}${extras.length > 0 ? ` · ${extras.join(' ')}` : ''}`
    }
    return t('aiNetworkKindBlock')
  }

  return (
    <section className="border-b border-line-container px-4 py-2.5" data-testid="dock-network-debug">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-label font-medium text-foreground">
          <Network aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('aiNetworkTitle')}</span>
          <span className="shrink-0 text-[10px] font-normal text-muted-foreground">
            {t('aiNetworkRuleCount', { count: rules.length })}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            size="2xs"
            variant={showForm ? 'secondary' : 'tertiary'}
            disabled={saving}
            aria-expanded={showForm}
            data-testid="dock-network-add-rule"
            onClick={() => {
              if (showForm) resetForm()
              else setShowForm(true)
            }}
          >
            <Plus aria-hidden="true" className="h-3 w-3" />
            {showForm ? t('aiNetworkCancel') : t('aiNetworkAddRule')}
          </Button>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={t('aiNetworkRefresh')}
            disabled={refreshing}
            onClick={() => void refresh(true)}
          >
            <RefreshCw aria-hidden="true" className={cn(refreshing && 'animate-spin')} />
          </Button>
          <Button
            type="button"
            size="2xs"
            variant="tertiary"
            disabled={exporting}
            data-testid="dock-network-export-har"
            onClick={() => void handleExportHar()}
          >
            <Download aria-hidden="true" className="h-3 w-3" />
            {exporting ? t('aiNetworkExporting') : t('aiNetworkExportHar')}
          </Button>
        </div>
      </div>

      <div className="mt-1.5 text-[10px] text-muted-foreground" data-testid="dock-network-stats">
        {t('aiNetworkSummary', {
          blocked: stats.blockedTotal,
          mocked: stats.mockedTotal,
          redirected: stats.redirectedTotal,
          header: stats.headerModifiedTotal,
          requests: summary.pending > 0 ? `${summary.total} (+${summary.pending})` : summary.total,
        })}
      </div>

      <div className="mt-1.5">
        <Button
          type="button"
          size="2xs"
          variant={condOpen ? 'secondary' : 'tertiary'}
          aria-expanded={condOpen}
          data-testid="dock-network-conditions-toggle"
          onClick={() => setCondOpen((v) => !v)}
        >
          {t('aiNetworkConditionTitle')}
        </Button>
      </div>
      {condOpen ? (
        <div
          className="mt-1.5 space-y-2 rounded-lg bg-background/60 p-2"
          data-testid="dock-network-conditions"
        >
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('aiNetworkConditionTitle')}>
            <Button
              type="button"
              size="2xs"
              variant={condOffline ? 'secondary' : 'ghost'}
              aria-pressed={condOffline}
              data-testid="dock-network-conditions-offline"
              onClick={() => setCondOffline((v) => !v)}
            >
              {t('aiNetworkConditionOffline')}
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
              <Input
                value={condLatency}
                onChange={(e) => setCondLatency(e.target.value)}
                placeholder={t('aiNetworkConditionLatency')}
                aria-label={t('aiNetworkConditionLatency')}
                inputMode="numeric"
                data-testid="dock-network-conditions-latency"
                className="h-full min-w-0 flex-1 px-2.5 text-label"
              />
            </InputShell>
            <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
              <Input
                value={condDownload}
                onChange={(e) => setCondDownload(e.target.value)}
                placeholder={t('aiNetworkConditionDownload')}
                aria-label={t('aiNetworkConditionDownload')}
                inputMode="numeric"
                data-testid="dock-network-conditions-download"
                className="h-full min-w-0 flex-1 px-2.5 text-label"
              />
            </InputShell>
            <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
              <Input
                value={condUpload}
                onChange={(e) => setCondUpload(e.target.value)}
                placeholder={t('aiNetworkConditionUpload')}
                aria-label={t('aiNetworkConditionUpload')}
                inputMode="numeric"
                data-testid="dock-network-conditions-upload"
                className="h-full min-w-0 flex-1 px-2.5 text-label"
              />
            </InputShell>
          </div>
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              size="2xs"
              variant="ghost"
              disabled={condBusy}
              data-testid="dock-network-conditions-reset"
              onClick={() => void applyNetworkConditions(true)}
            >
              {t('aiNetworkConditionReset')}
            </Button>
            <Button
              type="button"
              size="2xs"
              variant="secondary"
              disabled={condBusy}
              data-testid="dock-network-conditions-apply"
              onClick={() => void applyNetworkConditions(false)}
            >
              {t('aiNetworkConditionApply')}
            </Button>
          </div>
          <div className="text-[10px] text-muted-foreground">{t('aiNetworkConditionHint')}</div>
        </div>
      ) : null}

      <div className="mt-1.5">
        <Button
          type="button"
          size="2xs"
          variant={envOpen ? 'secondary' : 'tertiary'}
          aria-expanded={envOpen}
          data-testid="dock-emulate-toggle"
          onClick={() => setEnvOpen((v) => !v)}
        >
          {t('aiEmulateTitle')}
        </Button>
      </div>
      {envOpen ? (
        <div
          className="mt-1.5 space-y-2 rounded-lg bg-background/60 p-2"
          data-testid="dock-emulate-panel"
        >
          <div className="grid grid-cols-2 gap-2">
            <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
              <Input
                value={envWidth}
                onChange={(e) => setEnvWidth(e.target.value)}
                placeholder={t('aiEmulateWidth')}
                aria-label={t('aiEmulateWidth')}
                inputMode="numeric"
                data-testid="dock-emulate-width"
                className="h-full min-w-0 flex-1 px-2.5 text-label"
              />
            </InputShell>
            <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
              <Input
                value={envHeight}
                onChange={(e) => setEnvHeight(e.target.value)}
                placeholder={t('aiEmulateHeight')}
                aria-label={t('aiEmulateHeight')}
                inputMode="numeric"
                data-testid="dock-emulate-height"
                className="h-full min-w-0 flex-1 px-2.5 text-label"
              />
            </InputShell>
          </div>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('aiEmulateColorScheme')}>
            {(['auto', 'light', 'dark'] as const).map((item) => (
              <Button
                key={item}
                type="button"
                size="2xs"
                variant={envColor === item ? 'secondary' : 'ghost'}
                aria-pressed={envColor === item}
                data-testid={`dock-emulate-color-${item}`}
                onClick={() => setEnvColor(envColor === item ? '' : item)}
              >
                {t(
                  item === 'auto'
                    ? 'aiEmulateColorAuto'
                    : item === 'light'
                      ? 'aiEmulateColorLight'
                      : 'aiEmulateColorDark',
                )}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('aiEmulateReduceMotion')}>
            <Button
              type="button"
              size="2xs"
              variant={envReduce === 'reduce' ? 'secondary' : 'ghost'}
              aria-pressed={envReduce === 'reduce'}
              data-testid="dock-emulate-reduce"
              onClick={() => setEnvReduce(envReduce === 'reduce' ? '' : 'reduce')}
            >
              {t('aiEmulateReduceMotion')}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
              <Input
                value={envTimezone}
                onChange={(e) => setEnvTimezone(e.target.value)}
                placeholder={t('aiEmulateTimezone')}
                aria-label={t('aiEmulateTimezone')}
                data-testid="dock-emulate-timezone"
                className="h-full min-w-0 flex-1 px-2.5 text-label"
              />
            </InputShell>
            <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
              <Input
                value={envLocale}
                onChange={(e) => setEnvLocale(e.target.value)}
                placeholder={t('aiEmulateLocale')}
                aria-label={t('aiEmulateLocale')}
                data-testid="dock-emulate-locale"
                className="h-full min-w-0 flex-1 px-2.5 text-label"
              />
            </InputShell>
          </div>
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              size="2xs"
              variant="ghost"
              disabled={envBusy}
              data-testid="dock-emulate-reset"
              onClick={() => void applyEmulation(true)}
            >
              {t('aiEmulateReset')}
            </Button>
            <Button
              type="button"
              size="2xs"
              variant="secondary"
              disabled={envBusy}
              data-testid="dock-emulate-apply"
              onClick={() => void applyEmulation(false)}
            >
              {t('aiEmulateApply')}
            </Button>
          </div>
          <div className="text-[10px] text-muted-foreground">{t('aiEmulateHint')}</div>
        </div>
      ) : null}

      {showForm ? (
        <div
          className="mt-2 space-y-2 rounded-lg bg-background/60 p-2"
          data-testid="dock-network-rule-form"
        >
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('aiNetworkActionAria')}>
            {(['allow', 'block', 'mock', 'redirect'] as const).map((item) => (
              <Button
                key={item}
                type="button"
                size="2xs"
                variant={action === item ? 'secondary' : 'ghost'}
                aria-pressed={action === item}
                onClick={() => chooseAction(item)}
              >
                {t(actionLabelKey(item))}
              </Button>
            ))}
          </div>
          <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
            <Input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder={t('aiNetworkPatternPlaceholder')}
              aria-label={t('aiNetworkPatternAria')}
              data-testid="dock-network-pattern"
              className="h-full min-w-0 flex-1 px-2.5 text-label"
            />
          </InputShell>
          {action === 'allow' ? (
            <div className="grid grid-cols-2 gap-2">
              <Textarea
                value={requestHeadersText}
                onChange={(e) => setRequestHeadersText(e.target.value)}
                placeholder={t('aiNetworkRequestHeadersPlaceholder')}
                aria-label={t('aiNetworkRequestHeaders')}
                className="min-h-14 text-label"
              />
              <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
                <Input
                  value={removeHeadersText}
                  onChange={(e) => setRemoveHeadersText(e.target.value)}
                  placeholder={t('aiNetworkRemoveHeadersPlaceholder')}
                  aria-label={t('aiNetworkRemoveHeaders')}
                  className="h-full min-w-0 flex-1 px-2.5 text-label"
                />
              </InputShell>
            </div>
          ) : null}
          {action === 'mock' ? (
            <>
              <div className="grid grid-cols-[84px_1fr] gap-2">
                <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
                  <Input
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    placeholder="200"
                    aria-label={t('aiNetworkStatusAria')}
                    inputMode="numeric"
                    className="h-full min-w-0 flex-1 px-2.5 text-label"
                  />
                </InputShell>
                <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
                  <Input
                    value={contentType}
                    onChange={(e) => setContentType(e.target.value)}
                    placeholder={t('aiNetworkContentTypePlaceholder')}
                    aria-label={t('aiNetworkContentType')}
                    className="h-full min-w-0 flex-1 px-2.5 text-label"
                  />
                </InputShell>
              </div>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t('aiNetworkBodyPlaceholder')}
                aria-label={t('aiNetworkBody')}
                className="min-h-16 text-label"
              />
              <Textarea
                value={headersText}
                onChange={(e) => setHeadersText(e.target.value)}
                placeholder={t('aiNetworkHeadersPlaceholder')}
                aria-label={t('aiNetworkHeaders')}
                className="min-h-14 text-label"
              />
            </>
          ) : null}
          {action === 'redirect' ? (
            <div className="grid grid-cols-[84px_1fr] gap-2">
              <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
                <Input
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  placeholder="302"
                  aria-label={t('aiNetworkStatusAria')}
                  inputMode="numeric"
                  className="h-full min-w-0 flex-1 px-2.5 text-label"
                />
              </InputShell>
              <InputShell className="flex h-8 items-center rounded-md bg-background px-0">
                <Input
                  value={redirectTo}
                  onChange={(e) => setRedirectTo(e.target.value)}
                  placeholder={t('aiNetworkRedirectPlaceholder')}
                  aria-label={t('aiNetworkRedirectTo')}
                  className="h-full min-w-0 flex-1 px-2.5 text-label"
                />
              </InputShell>
            </div>
          ) : null}
          <div className="flex items-center justify-end gap-1">
            <Button type="button" size="2xs" variant="ghost" disabled={saving} onClick={resetForm}>
              {t('aiNetworkCancel')}
            </Button>
            <Button
              type="button"
              size="2xs"
              variant="secondary"
              disabled={
                saving ||
                !pattern.trim() ||
                (action === 'redirect' && !redirectTo.trim())
              }
              data-testid="dock-network-save-rule"
              onClick={() => void handleAddRule()}
            >
              {t('aiNetworkSaveRule')}
            </Button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-1.5 text-[10px] text-muted-foreground">{t('aiNetworkLoading')}</div>
      ) : loadError ? (
        <div role="alert" className="mt-1.5 text-[10px] text-danger">
          {t('aiNetworkLoadFailed', { error: loadError })}
        </div>
      ) : rules.length === 0 ? (
        <div className="mt-1.5 text-[10px] text-muted-foreground">{t('aiNetworkEmpty')}</div>
      ) : (
        <div
          className="mt-1.5 max-h-[180px] space-y-1 overflow-y-auto"
          data-testid="dock-network-rule-list"
        >
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="flex items-center gap-2 rounded-md bg-background/60 px-2 py-1"
            >
              <span
                className={cn(
                  'shrink-0 rounded-xs px-1 py-0.5 text-[10px] font-medium',
                  actionBadgeTone(rule.action),
                )}
              >
                {ruleSummary(rule)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] text-foreground" title={rule.pattern}>
                  {rule.pattern}
                </div>
                {rule.bodyPreview ? (
                  <div className="truncate text-[10px] text-muted-foreground" title={rule.bodyPreview}>
                    {rule.bodyPreview}
                  </div>
                ) : null}
              </div>
              <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                {t('aiNetworkHits', { count: rule.hits })}
              </span>
              <Button
                type="button"
                size="icon-2xs"
                variant="icon-muted"
                aria-label={t('aiNetworkDeleteRule', { pattern: rule.pattern })}
                disabled={deletingId === rule.id}
                onClick={() => void handleDeleteRule(rule)}
              >
                {deletingId === rule.id ? (
                  <RefreshCw aria-hidden="true" className="animate-spin" />
                ) : (
                  <Trash2 aria-hidden="true" />
                )}
              </Button>
            </div>
          ))}
        </div>
      )}
      <div className="mt-1.5 text-[10px] text-muted-foreground">{t('aiNetworkHint')}</div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
