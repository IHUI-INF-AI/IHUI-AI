// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Download, Network, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, InputShell, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { embeddedBrowserAgent, isTauri } from '@/lib/tauri-bridge'
import { saveDockJsonFile } from './dock-export'

type Translate = (key: string, values?: Record<string, string | number>) => string

type RuleAction = 'allow' | 'block' | 'mock' | 'redirect'

interface DockNetworkRule {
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

interface DockNetworkStats {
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

interface DockNetworkDebugPanelProps {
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
      Object.entries(value.headers).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    )
  }
  if (typeof value.contentType === 'string') rule.contentType = value.contentType
  if (typeof value.bodyPreview === 'string') rule.bodyPreview = value.bodyPreview
  if (typeof value.bodyLength === 'number') rule.bodyLength = value.bodyLength
  if (typeof value.redirectTo === 'string') rule.redirectTo = value.redirectTo
  if (isRecord(value.requestHeaders)) {
    rule.requestHeaders = Object.fromEntries(
      Object.entries(value.requestHeaders).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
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

function parseHeaderLines(
  text: string,
): { ok: true; value: Record<string, string> } | { ok: false } {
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
  return toFriendlyOr(error || code, fallback)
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

  const refresh = React.useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true)
      try {
        const res = await request('request_rules', { operation: 'list' })
        if (!mountedRef.current) return
        if (res.ok === false) {
          setLoadError(errorText(res, t('netActionFailed')))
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
          setLoadError(toFriendlyOr(err, t('netLoadFailed')))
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
        toast.error(t('aiNetworkRuleSaveFailed', { error: errorText(res, t('netActionFailed')) }))
        return
      }
      toast.success(t('aiNetworkRuleSaved'))
      resetForm()
      await refresh()
    } catch (err) {
      toast.error(
        t('aiNetworkRuleSaveFailed', {
          error: toFriendlyOr(err, t('netRequestFailed')),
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
        toast.error(t('aiNetworkRuleDeleteFailed', { error: errorText(res, t('netActionFailed')) }))
      } else {
        toast.success(t('aiNetworkRuleDeleted'))
      }
      await refresh()
    } catch (err) {
      toast.error(
        t('aiNetworkRuleDeleteFailed', {
          error: toFriendlyOr(err, t('netRequestFailed')),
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
        toast.error(t('aiNetworkExportFailed', { error: errorText(res, t('netExportFailed')) }))
        return
      }
      const har = res.har
      if (!isRecord(har)) {
        toast.error(t('aiNetworkExportFailed', { error: t('netExportMissing') }))
        return
      }
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)
      const saver =
        saveExport ??
        ((name: string, data: string) => saveDockJsonFile(name, data, t('netExportFailed')))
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
          error: toFriendlyOr(err, t('netRequestFailed')),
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
    <section className="px-4 py-2.5" data-testid="dock-network-debug">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-label font-medium text-foreground">
          <Network aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('aiNetworkTitle')}</span>
          <span className="shrink-0 text-size-badge font-normal text-muted-foreground">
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

      <div
        className="mt-1.5 text-size-badge text-muted-foreground"
        data-testid="dock-network-stats"
      >
        {t('aiNetworkSummary', {
          blocked: stats.blockedTotal,
          mocked: stats.mockedTotal,
          redirected: stats.redirectedTotal,
          header: stats.headerModifiedTotal,
          requests: summary.pending > 0 ? `${summary.total} (+${summary.pending})` : summary.total,
        })}
      </div>

      {showForm ? (
        <div
          className="mt-2 space-y-2 rounded-lg bg-background/60 p-2"
          data-testid="dock-network-rule-form"
        >
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label={t('aiNetworkActionAria')}
          >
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
              disabled={saving || !pattern.trim() || (action === 'redirect' && !redirectTo.trim())}
              data-testid="dock-network-save-rule"
              onClick={() => void handleAddRule()}
            >
              {t('aiNetworkSaveRule')}
            </Button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-1.5 text-size-badge text-muted-foreground">{t('aiNetworkLoading')}</div>
      ) : loadError ? (
        <div role="alert" className="mt-1.5 text-size-badge text-danger">
          {t('aiNetworkLoadFailed', { error: loadError })}
        </div>
      ) : rules.length === 0 ? (
        <div className="mt-1.5 text-size-badge text-muted-foreground">{t('aiNetworkEmpty')}</div>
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
                  'shrink-0 rounded-xs px-1 py-0.5 text-size-badge font-medium',
                  actionBadgeTone(rule.action),
                )}
              >
                {ruleSummary(rule)}
              </span>
              <div className="min-w-0 flex-1">
                <div
                  className="truncate text-size-caption text-foreground"
                  data-tooltip={rule.pattern}
                >
                  {rule.pattern}
                </div>
                {rule.bodyPreview ? (
                  <div
                    className="truncate text-size-badge text-muted-foreground"
                    data-tooltip={rule.bodyPreview}
                  >
                    {rule.bodyPreview}
                  </div>
                ) : null}
              </div>
              <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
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
      <div className="mt-1.5 text-size-badge text-muted-foreground">{t('aiNetworkHint')}</div>
    </section>
  )
}
