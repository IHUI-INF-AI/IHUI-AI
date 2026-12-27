// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronDown,
  FileText,
  Folder,
  LayoutTemplate,
  Menu,
  MessageSquare,
  PackageOpen,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'

import { MasterChatPanel } from './MasterChatPanel'
import { MasterConversationArtifactsPanel } from './MasterConversationArtifactsPanel'
import { MasterCreatedAgentsPanel } from './MasterCreatedAgentsPanel'
import { MasterIdentityHeader } from './MasterIdentityHeader'
import { MasterMyTasksPanel } from './MasterMyTasksPanel'
import { hasHan, isTestDefinition, stripInternalIds } from './master-utils'
import { useAiPanelStore } from '@/stores/ai-panel'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

const REGISTRY_DELETE_OVERLAY_ID = 'master-registry-delete-dialog'

interface DefinitionView {
  id: string
  name: string
  displayName: string
  scope: string
  status: string
  version: number
  role: string
  tools: string[]
  isBuiltin: boolean
  updatedAt: string
  deletedAt?: string | null
  purgeAfter?: string | null
}

interface ApprovalView {
  id: string
  action?: string
  status: string
  definitionId?: string
  definitionName?: string
  definitionVersion?: number
  requestedAt?: string
  decidedAt?: string | null
  consumedAt?: string | null
  expiresAt?: string
  reason?: string | null
  impactHash?: string
  impactSnapshot?: Record<string, unknown>
  errorMessage?: string | null
}

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

interface MasterProfileView {
  displayName: string
  defaultDisplayName?: string
  maxLength?: number
  isCustom?: boolean
}

const DEFAULT_MASTER_NAME = '总管'

const ROLE_LABELS: Record<string, string> = {
  researcher: '研究',
  coder: '编码',
  reviewer: '审查',
  architect: '架构',
  debugger: '调试',
  'frontend-dev': '前端',
  'backend-dev': '后端',
  devops: '运维',
  'security-auditor': '安全',
  'test-engineer': '测试',
  custom: '自定义',
}

function statusText(status: string) {
  if (status === 'active') return '可用'
  if (status === 'disabled') return '已停用'
  if (status === 'deleted') return '已删除'
  return status
}

/** 审批记录时间，用用户能直接对照的本地时间。 */
function formatMoment(value?: string) {
  if (!value) return '刚刚'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** 到期时间带“前”，历史记录时间不带。 */
function formatWhen(value?: string) {
  if (!value) return '尽快确认'
  return `${formatMoment(value)} 前`
}

function approvalStatusText(status: string) {
  if (status === 'pending') return '等你确认'
  if (status === 'approved') return '已批准，执行中'
  if (status === 'consumed') return '已执行'
  if (status === 'rejected') return '已拒绝'
  if (status === 'expired') return '已过期'
  if (status === 'failed') return '执行失败'
  return '状态未知'
}

function approvalStatusStyle(status: string) {
  if (status === 'consumed') return 'bg-master-green-soft text-master-green'
  if (status === 'approved') return 'bg-master-gold-soft text-master-gold'
  if (status === 'rejected' || status === 'failed') return 'bg-master-red-soft text-master-red'
  return 'bg-master-soft text-master-ink-muted'
}

interface ImpactFinding {
  domain?: string
  count?: number
  hint?: string
}

function findingsOf(value: unknown): ImpactFinding[] {
  return Array.isArray(value) ? (value as ImpactFinding[]) : []
}

/** 审批列表只给一句人话，详细项留给弹窗。 */
function impactSummary(snapshot?: Record<string, unknown>): string {
  if (!snapshot) return '删除前会重新检查运行、任务和会话引用'
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  const parts: string[] = []
  if (blocking.length > 0) parts.push(`${blocking.length} 个阻断项`)
  if (warnings.length > 0) parts.push(`${warnings.length} 个提醒`)
  if (unverified.length > 0) parts.push(`${unverified.length} 个未验证`)
  return parts.length > 0 ? `影响检查：${parts.join('、')}` : '影响检查：没有发现阻断项'
}

function impactDetails(snapshot?: Record<string, unknown>): string[] {
  if (!snapshot) return []
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  return [
    ...blocking.map((item) => `阻断：${item.hint || item.domain || '有引用'}`),
    ...warnings.map((item) => `提醒：${item.hint || item.domain || '有引用'}`),
    ...unverified.map((item) => `未验证：${item.domain || '未知范围'}`),
  ].slice(0, 5)
}

/** 内部标识自动生成，用户只需要起中文名。 */
function agentSlug(displayName: string): string {
  const ascii = displayName
    .normalize('NFKD')
    .replace(/[^\x00-\x7f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
  return `agent-${ascii || 'custom'}-${suffix}`
}

/** 审批目标优先用中文展示名；找不到时明确说“已停用或已删除”，不甩英文 slug。 */
function approvalDisplayName(item: ApprovalView, names: Record<string, string>): string {
  const mapped = item.definitionId ? names[item.definitionId] : ''
  if (mapped) return mapped
  if (item.definitionName && hasHan(item.definitionName)) return item.definitionName
  return '一个已停用或已删除的智能体'
}

/**
 * 删除确认统一走屏幕居中的 Modal，不再用右侧抽屉。
 * 这里刻意复用 feedback/Modal 的视觉参数（遮罩、居中、圆角、危险按钮），
 * 但不经由 feedback 的聚合入口，避免总管页拖着整套组件图一起编译。
 */
function ApprovalConfirmDialog({
  open,
  name,
  approval,
  deciding,
  onCancel,
  onConfirm,
  onReject,
}: {
  open: boolean
  name: string
  approval: ApprovalView | null
  deciding: 'approve' | 'reject' | null
  onCancel: () => void
  onConfirm: () => void
  onReject: () => void
}) {
  const busy = deciding !== null
  useEffect(() => {
    if (!open) return
    pushOverlay(REGISTRY_DELETE_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        if (!isTopOverlay(REGISTRY_DELETE_OVERLAY_ID)) return
        onCancel()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(REGISTRY_DELETE_OVERLAY_ID)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [busy, onCancel, open])

  if (!open) return null
  const details = impactDetails(approval?.impactSnapshot)
  const reason = stripInternalIds(approval?.reason?.trim() ?? '')

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-delete-title"
    >
      <div className="w-full max-w-md rounded-lg border border-master-line bg-master-canvas p-5 shadow-elevation-lg">
        <div className="flex items-start gap-2 pr-2">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <h2
              id="approval-delete-title"
              className="text-lg font-semibold leading-none tracking-tight"
            >
              确认删除
            </h2>
            <p className="mt-3 text-size-body-sm leading-6 text-master-ink-muted">
              将删除「{name || '这个智能体'}」，删除后不能恢复。
            </p>
            {approval?.requestedAt && (
              <p className="mt-2 text-size-caption text-master-ink-muted">
                发起于 {formatWhen(approval.requestedAt).replace(' 前', '')}
                {approval.definitionVersion ? ` · 定义版本 v${approval.definitionVersion}` : ''}
              </p>
            )}
            {reason && (
              <p className="mt-1 break-words text-size-caption text-master-ink-muted">
                发起原因：{reason}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-md border border-master-line bg-foreground/[0.03] px-3 py-2.5">
          <p className="text-size-label font-medium text-master-ink">
            {impactSummary(approval?.impactSnapshot)}
          </p>
          {details.length > 0 ? (
            <ul className="mt-1.5 space-y-0.5 text-size-caption leading-5 text-master-ink-muted">
              {details.map((item, index) => (
                <li key={`${index}-${item}`}>· {item}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-size-caption leading-5 text-master-ink-muted">
              删除前会再检查一次，新的引用会挡住这次操作。
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-7 rounded-md border border-master-line bg-foreground/5 px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            稍后处理
          </button>
          <button
            type="button"
            onClick={onReject}
            disabled={busy}
            className="h-7 rounded-md border border-master-line bg-master-canvas px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            {deciding === 'reject' ? '正在拒绝…' : '拒绝删除'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="h-7 rounded-md bg-destructive px-3 text-label font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {deciding === 'approve' ? '正在删除…' : '确认删除'}
          </button>
        </div>
      </div>
    </div>
  )
}

type ConsoleView = 'artifacts' | 'chat' | 'tasks' | 'registry' | 'approvals'

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      // cookie 鉴权下，API 的写方法要求这个头过 CSRF；Bearer 链路不受影响。
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0) {
    throw new Error(body.errorCode ? `${body.errorCode}: ${body.message}` : body.message)
  }
  return body.data as T
}

export function MasterRegistryConsole({
  initialView = 'registry',
  embedded = false,
}: {
  initialView?: ConsoleView
  /**
   * 2026-11-28 用户定档:总管不再单独做页。
   * embedded = true 时本组件只作为"右侧工作展示区"里的一块面板:
   * 不画顶部菜单栏、不画左栏导航,只保留当前对话产物 / 我的智能体 / 我的任务 / 待你确认。
   * 对话在 AI 面板里(`MasterAssistantPanel`),不在工作区。
   */
  embedded?: boolean
} = {}) {
  const [items, setItems] = useState<DefinitionView[]>([])
  const [approvals, setApprovals] = useState<ApprovalView[]>([])
  const [definitionNames, setDefinitionNames] = useState<Record<string, string>>({})
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('active')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [masterName, setMasterName] = useState(DEFAULT_MASTER_NAME)
  const [masterNameMax, setMasterNameMax] = useState(24)
  const [selected, setSelected] = useState<DefinitionView | null>(null)
  const [versions, setVersions] = useState<Array<Record<string, unknown>>>([])
  const [approval, setApproval] = useState<ApprovalView | null>(null)
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null)
  const [approvalTab, setApprovalTab] = useState<'pending' | 'history'>('pending')
  const [approvalLimit, setApprovalLimit] = useState(20)
  const [approvalTotal, setApprovalTotal] = useState(0)
  const [approvalApiCount, setApprovalApiCount] = useState(0)
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0)
  const [expiredApprovalCount, setExpiredApprovalCount] = useState(0)
  const [showCreate, setShowCreate] = useState(false)
  const [view, setView] = useState<ConsoleView>(initialView)
  const [chatKey, setChatKey] = useState(0)
  const [form, setForm] = useState({
    displayName: '',
    scope: 'personal',
    teamId: '',
    systemPrompt: '',
    tools: '',
  })

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams({ limit: '30' })
        if (query.trim()) params.set('q', query.trim())
        if (status) params.set('status', status)
        const allParams = new URLSearchParams({ limit: '100' })
        const approvalParams = new URLSearchParams()
        if (approvalTab === 'pending') approvalParams.set('status', 'pending')
        approvalParams.set('limit', String(approvalLimit))
        const [defs, apps, allDefs] = await Promise.all([
          api<{ items: DefinitionView[]; total: number }>(
            `/api/agent-registry/definitions?${params}`,
          ),
          api<{ items?: ApprovalView[]; total?: number }>(
            `/api/agent-registry/approvals?${approvalParams.toString()}`,
          ).catch(() => ({ items: [] as ApprovalView[], total: 0 })),
          api<{ items?: DefinitionView[]; total?: number }>(
            `/api/agent-registry/definitions?${allParams}`,
          ).catch(() => ({ items: [] as DefinitionView[], total: 0 })),
        ])
        setItems(defs.items)
        const names: Record<string, string> = {}
        for (const item of [...defs.items, ...(allDefs.items ?? [])]) {
          if (isTestDefinition(item.name)) continue
          const label = item.displayName?.trim()
          if (label) names[item.id] = label
        }
        setDefinitionNames(names)

        const rawApprovals = apps.items ?? []
        const now = Date.now()
        const expired = rawApprovals.filter(
          (item) =>
            item.status === 'pending' &&
            item.expiresAt &&
            new Date(item.expiresAt).getTime() <= now,
        )
        const pendingRaw = rawApprovals.filter(
          (item) =>
            item.status === 'pending' &&
            !isTestDefinition(item.definitionName) &&
            (!item.expiresAt || new Date(item.expiresAt).getTime() > now),
        )
        setPendingApprovalCount(pendingRaw.length)
        setExpiredApprovalCount(approvalTab === 'pending' ? expired.length : 0)
        setApprovalApiCount(rawApprovals.length)
        setApprovalTotal(apps.total ?? rawApprovals.length)
        setApprovals(
          rawApprovals.filter((item) => {
            if (isTestDefinition(item.definitionName)) return false
            if (approvalTab === 'history') return item.status !== 'pending'
            return (
              item.status === 'pending' &&
              (!item.expiresAt || new Date(item.expiresAt).getTime() > now)
            )
          }),
        )
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : '加载失败')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [approvalLimit, approvalTab, query, status],
  )

  useEffect(() => {
    // 当前对话产物由面板自己按 masterSessionId 读取,不拉注册表;
    // 否则未登录或注册表接口暂不可用时会弹错,而用户只是想在总管首页看这次产物。
    if (embedded && view === 'artifacts') {
      setLoading(false)
      return
    }
    void reload()
    if (view === 'approvals' && approvalTab === 'pending') {
      const timer = window.setInterval(() => void reload(true), 10_000)
      return () => window.clearInterval(timer)
    }
    return undefined
  }, [approvalTab, embedded, reload, view])

  useEffect(() => {
    // 审批、智能体库和任务页优先让出整宽；聊天入口仍在左侧，需要时再打开。
    if (embedded && (view === 'approvals' || view === 'registry' || view === 'tasks')) {
      useAiPanelStore.getState().closePanel()
    }
  }, [embedded, view])

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const profile = await api<MasterProfileView>('/api/master/profile')
        if (!alive) return
        setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
        if (profile.maxLength) setMasterNameMax(profile.maxLength)
      } catch {
        // 未登录或接口暂不可用时保持默认名，不阻断注册表和对话。
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const label =
      view === 'registry'
        ? '我的智能体'
        : view === 'approvals'
          ? '待你确认'
          : view === 'tasks'
            ? '我的任务'
            : '当前对话产物'
    document.title = `${masterName} · ${label}`
  }, [masterName, view])

  async function renameMaster(next: string) {
    const profile = await api<MasterProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName: next }),
    })
    setMasterName(profile.displayName || next)
    setMasterNameMax(profile.maxLength || masterNameMax)
    setNotice(`已改名为「${profile.displayName || next}」，下一轮对话会用它自称。`)
  }

  async function resetMaster() {
    const profile = await api<MasterProfileView>('/api/master/profile', { method: 'DELETE' })
    setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
    setNotice('已恢复默认名「总管」。')
  }

  function newConversation() {
    setChatKey((value) => value + 1)
    setView('chat')
  }

  function toggleCreate() {
    if (!showCreate) setView('registry')
    setShowCreate((value) => !value)
  }

  async function inspect(item: DefinitionView) {
    setSelected(item)
    setVersions([])
    try {
      const result = await api<{ items?: Array<Record<string, unknown>> }>(
        `/api/agent-registry/definitions/${item.id}/versions?limit=20`,
      )
      setVersions(result.items ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : '版本加载失败')
    }
  }

  async function toggle(item: DefinitionView) {
    try {
      const action = item.status === 'active' ? 'disable' : 'enable'
      await api(`/api/agent-registry/definitions/${item.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ifVersion: item.version }),
      })
      setNotice(`${item.displayName} 已${action === 'disable' ? '停用' : '启用'}`)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败')
    }
  }

  async function startDelete(item: DefinitionView) {
    try {
      const precheck = await api<{ precheckToken: string; impact?: unknown }>(
        `/api/agent-registry/definitions/${item.id}/precheck-delete`,
        { method: 'POST', body: JSON.stringify({}) },
      )
      const created = await api<{ approvalId: string; status: string; expiresAt: string }>(
        `/api/agent-registry/definitions/${item.id}`,
        {
          method: 'DELETE',
          body: JSON.stringify({
            precheckToken: precheck.precheckToken,
            reason: '控制台发起删除审批',
          }),
        },
      )
      const detail = await api<ApprovalView>(`/api/agent-registry/approvals/${created.approvalId}`)
      setApproval(detail)
      setApprovalTab('pending')
      setView('approvals')
      setNotice('删除确认已生成，请在「待你确认」中处理；未确认前不会删除。')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除预检失败')
    }
  }

  async function decide(approved: boolean) {
    if (!approval) return
    setDeciding(approved ? 'approve' : 'reject')
    setError('')
    try {
      await api(`/api/agent-registry/approvals/${approval.id}/${approved ? 'approve' : 'reject'}`, {
        method: 'POST',
        body: JSON.stringify(
          approved
            ? { typedName: approval.definitionName ?? '', reason: '控制台确认删除' }
            : { reason: '控制台拒绝' },
        ),
      })
      setNotice(approved ? '已批准并执行' : '已拒绝，未执行删除')
      setApproval(null)
      await reload()
    } catch (err) {
      const message = err instanceof Error ? err.message : '审批失败'
      if (message.includes('APPROVAL_EXPIRED')) {
        setApproval(null)
        setNotice('审批已过期，已刷新待确认列表')
        await reload()
      } else {
        setError(message)
      }
    } finally {
      setDeciding(null)
    }
  }

  // 页签一换，别的页签的浮层就必须收掉；任务页不能被审批抽屉压在右边。
  useEffect(() => {
    if (view !== 'approvals') {
      setApproval(null)
      setDeciding(null)
      setApprovalTab('pending')
    }
    if (view !== 'registry') setSelected(null)
  }, [view])

  async function create(event: FormEvent) {
    event.preventDefault()
    const displayName = form.displayName.trim()
    if (!displayName) {
      setError('请先给智能体起个中文名')
      return
    }
    try {
      await api('/api/agent-registry/definitions', {
        method: 'POST',
        body: JSON.stringify({
          name: agentSlug(displayName),
          displayName,
          scope: form.scope,
          teamId: form.scope === 'team' ? form.teamId.trim() || null : null,
          systemPrompt: form.systemPrompt,
          tools: form.tools
            .split(',')
            .map((tool) => tool.trim())
            .filter(Boolean),
        }),
      })
      setShowCreate(false)
      setForm({
        displayName: '',
        scope: 'personal',
        teamId: '',
        systemPrompt: '',
        tools: '',
      })
      setNotice('定义已创建')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建失败')
    }
  }

  function switchApprovalTab(next: 'pending' | 'history') {
    if (next === approvalTab) return
    setApprovalTab(next)
    setApproval(null)
    setDeciding(null)
    setApprovals([])
    setApprovalApiCount(0)
    setApprovalTotal(0)
    setExpiredApprovalCount(0)
    setApprovalLimit(20)
    setError('')
  }

  const navItems: Array<{
    key: ConsoleView
    label: string
    icon: typeof MessageSquare
    count?: number
    attention?: boolean
  }> = [
    { key: 'artifacts', label: '当前对话产物', icon: PackageOpen },
    { key: 'chat', label: masterName, icon: MessageSquare },
    { key: 'registry', label: '智能体库', icon: LayoutTemplate },
    { key: 'tasks', label: '我的任务', icon: Activity },
    {
      key: 'approvals',
      label: '待你确认',
      icon: ShieldCheck,
      attention: pendingApprovalCount > 0,
    },
  ]

  const visibleItems = items.filter((item) => !isTestDefinition(item.name))
  const projectItems = visibleItems.slice(0, 4)
  const approvalName = (item: ApprovalView) => approvalDisplayName(item, definitionNames)

  return (
    <div
      className={`relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden text-master-ink ${
        embedded ? 'bg-transparent' : 'bg-master-soft-4'
      }`}
    >
      <header
        className={`flex h-[60px] shrink-0 items-center gap-1 bg-master-soft-4 px-3 text-size-body text-master-ink-muted ${
          embedded ? 'hidden' : ''
        }`}
      >
        <Link
          href="/workspace"
          aria-label="返回工作空间"
          title="返回工作空间"
          className="mr-1 flex h-8 w-8 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft-4 hover:text-master-ink-muted"
        >
          <PanelLeft className="h-4 w-4" />
        </Link>
        <button
          type="button"
          aria-label="菜单"
          className="flex h-8 w-8 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-4"
        >
          <Menu className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="搜索"
          onClick={() => setView('registry')}
          className="flex h-8 w-8 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-4"
        >
          <Search className="h-4 w-4" />
        </button>
        <span className="mx-2 h-4 w-px bg-master-line" />
        {['文件', '编辑', '查看', '帮助'].map((label) => (
          <span
            key={label}
            className="cursor-default rounded-md px-2 py-1 text-size-body text-master-ink-subtle"
          >
            {label}
          </span>
        ))}
        <div className="ml-auto flex items-center gap-3 pr-1 text-size-caption text-master-ink-subtle">
          <Sparkles className="h-4 w-4 text-master-ink-faint" />
        </div>
      </header>

      <div className={`flex min-h-0 flex-1 overflow-hidden ${embedded ? '' : 'pt-6'}`}>
        <aside
          className={`flex w-[336px] shrink-0 flex-col overflow-hidden px-3 pb-3 max-lg:w-[280px] ${
            embedded ? 'hidden' : ''
          }`}
        >
          <button
            type="button"
            onClick={newConversation}
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-size-strong text-master-ink-muted transition hover:bg-master-soft-4"
          >
            <Plus className="h-[18px] w-[18px] text-master-ink-muted" />
            新建任务
          </button>

          <nav className="mt-1 space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = view === item.key
              const isMaster = item.key === 'chat'
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setView(item.key)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-size-strong transition ${
                    active
                      ? 'bg-master-soft-4 font-medium text-master-ink'
                      : 'text-master-ink-muted hover:bg-master-soft-4 hover:text-master-ink'
                  }`}
                >
                  {isMaster ? (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#252b39]">
                      <Bot className="h-4 w-4 text-master-green-soft" />
                    </span>
                  ) : (
                    <Icon className="h-[18px] w-[18px] shrink-0 text-master-ink-muted" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.attention && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-master-gold" />
                  )}
                </button>
              )
            })}
          </nav>

          <div className="mt-24 flex items-center justify-between px-2 text-size-body-sm text-master-ink-subtle">
            <span className="inline-flex items-center gap-1">
              项目
              <ChevronDown className="h-3.5 w-3.5" />
            </span>
            <button
              type="button"
              aria-label="新建项目"
              onClick={toggleCreate}
              className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition hover:bg-master-soft-4 hover:text-master-ink-muted"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 px-1">
            <div className="flex items-center gap-2 px-2 py-1.5 text-size-body font-medium text-master-ink-muted">
              <Folder className="h-4 w-4 text-master-ink-subtle" />
              IHUI-AI
            </div>
            <div className="mt-1 space-y-0.5 pl-6">
              {projectItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView('registry')
                    void inspect(item)
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-size-body-sm text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-master-ink-faint" />
                  <span className="min-w-0 flex-1 truncate">
                    {item.displayName || '未命名智能体'}
                  </span>
                  {item.status === 'active' && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-master-info" />
                  )}
                </button>
              ))}
              {projectItems.length === 0 && (
                <p className="px-2 py-2 text-size-body-sm text-master-ink-faint">暂无任务</p>
              )}
            </div>
          </div>

          <div className="mt-auto px-2 pb-1">
            <div className="flex items-center justify-between py-2 text-size-body-sm text-master-ink-subtle">
              <span className="inline-flex items-center gap-1">
                默认
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
              <button
                type="button"
                aria-label="新建默认任务"
                onClick={newConversation}
                className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition hover:bg-master-soft-4 hover:text-master-ink-muted"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <p className="px-2 pb-2 pt-1 text-size-body-sm text-master-ink-faint">暂无任务</p>
          </div>
        </aside>

        <main className={`min-w-0 flex-1 ${embedded ? '' : 'pb-3 pr-3'}`}>
          <div
            className={`flex h-full min-h-0 flex-col overflow-hidden bg-master-surface ${
              embedded
                ? 'rounded-none'
                : 'rounded-xl border border-master-soft-4 shadow-elevation-sm'
            }`}
          >
            {embedded && (
              <div className="flex h-9 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-master-soft-4 px-3 text-size-label">
                {(
                  [
                    { key: 'artifacts' as const, label: '当前对话产物' },
                    { key: 'registry' as const, label: '我的智能体' },
                    { key: 'tasks' as const, label: '我的任务' },
                    { key: 'approvals' as const, label: '待你确认' },
                  ] satisfies Array<{ key: ConsoleView; label: string }>
                ).map((item) => {
                  const active = view === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setView(item.key)}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1 transition ${
                        active
                          ? 'bg-master-ink font-medium text-white'
                          : 'text-master-ink-muted hover:bg-master-soft-2 hover:text-master-ink'
                      }`}
                    >
                      {item.label}
                      {item.key === 'approvals' && approvals.length > 0 && (
                        <span
                          className={`inline-flex h-4 min-w-4 items-center justify-center rounded-md px-1 text-size-badge tabular-nums ${
                            active
                              ? 'bg-master-surface/20 text-white'
                              : 'bg-master-gold-soft text-master-gold'
                          }`}
                        >
                          {approvals.length}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
            {view === 'artifacts' && <MasterConversationArtifactsPanel masterName={masterName} />}

            {view === 'chat' && (
              <>
                {pendingApprovalCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setApprovalTab('pending')
                      setView('approvals')
                    }}
                    className="mx-4 mt-3 flex shrink-0 items-center justify-between gap-3 rounded-md border border-master-gold-soft bg-master-gold-soft px-3 py-2 text-left text-size-label text-master-gold transition hover:bg-master-soft-3"
                  >
                    <span>有 {pendingApprovalCount} 条删除申请等你确认。</span>
                    <span className="shrink-0 font-medium underline underline-offset-2">
                      去处理
                    </span>
                  </button>
                )}
                <MasterIdentityHeader
                  name={masterName}
                  maxLength={masterNameMax}
                  onRename={renameMaster}
                  onReset={resetMaster}
                />
                <div className="min-h-0 flex-1">
                  <MasterChatPanel key={chatKey} masterName={masterName} />
                </div>
              </>
            )}

            {view === 'tasks' && <MasterMyTasksPanel masterName={masterName} />}

            {view === 'registry' && embedded && <MasterCreatedAgentsPanel />}

            {view === 'registry' && !embedded && (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-master-soft-3 px-7 py-6">
                  <div>
                    <h2 className="text-size-headline font-semibold leading-8 text-master-ink">
                      {embedded ? '你的智能体' : '智能体库'}
                    </h2>
                    <p className="mt-1 text-size-label text-master-ink-subtle">
                      {embedded
                        ? '总管带的下属都在这里。挑一个角色，把活交给它；删除前会先找你确认。'
                        : '挑一个角色，把活交给它。删除前会先找你确认。'}
                    </p>
                  </div>
                  {!embedded && (
                    <button
                      type="button"
                      onClick={toggleCreate}
                      className="inline-flex items-center gap-1.5 rounded-md bg-master-ink px-3.5 py-2 text-size-label font-medium text-white transition hover:bg-master-ink-muted"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {showCreate ? '收起新建' : '新建智能体'}
                    </button>
                  )}
                </div>

                {showCreate && (
                  <form
                    onSubmit={create}
                    className="grid shrink-0 gap-2 border-b border-master-soft-3 bg-master-canvas px-7 py-4 md:grid-cols-2"
                  >
                    <input
                      required
                      placeholder="智能体名称（中文）"
                      value={form.displayName}
                      onChange={(event) => setForm({ ...form, displayName: event.target.value })}
                      className="rounded-md border border-master-line-2 bg-master-surface px-3 py-2 text-size-label text-master-ink outline-none placeholder:text-master-ink-faint"
                    />
                    <div className="flex items-center rounded-md border border-master-line-2 bg-master-canvas px-3 py-2 text-size-caption text-master-ink-subtle">
                      内部标识由系统自动生成，不需要你起英文名。
                    </div>
                    <select
                      value={form.scope}
                      onChange={(event) => setForm({ ...form, scope: event.target.value })}
                      className="rounded-md border border-master-line-2 bg-master-surface px-3 py-2 text-size-label text-master-ink outline-none"
                    >
                      <option value="personal">个人</option>
                      <option value="team">团队（需先选团队）</option>
                    </select>
                    {form.scope === 'team' && (
                      <input
                        required
                        placeholder="团队 ID"
                        value={form.teamId}
                        onChange={(event) => setForm({ ...form, teamId: event.target.value })}
                        className="rounded-md border border-master-line-2 bg-master-surface px-3 py-2 text-size-label text-master-ink outline-none placeholder:text-master-ink-faint"
                      />
                    )}
                    <input
                      placeholder="可调用的工具（可留空）"
                      value={form.tools}
                      onChange={(event) => setForm({ ...form, tools: event.target.value })}
                      className="rounded-md border border-master-line-2 bg-master-surface px-3 py-2 text-size-label text-master-ink outline-none placeholder:text-master-ink-faint"
                    />
                    <textarea
                      required
                      placeholder="它是谁、负责什么、怎么做事"
                      value={form.systemPrompt}
                      onChange={(event) => setForm({ ...form, systemPrompt: event.target.value })}
                      className="min-h-24 rounded-md border border-master-line-2 bg-master-surface px-3 py-2 text-size-label text-master-ink outline-none placeholder:text-master-ink-faint md:col-span-2"
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-master-ink px-4 py-2.5 text-size-label font-medium text-white md:col-span-2"
                    >
                      保存智能体
                    </button>
                  </form>
                )}

                <div className="flex shrink-0 flex-wrap gap-2 px-7 py-3">
                  <input
                    placeholder="搜索智能体名称"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="min-w-56 flex-1 rounded-md border border-master-line-2 bg-master-canvas px-3 py-2 text-size-label text-master-ink outline-none placeholder:text-master-ink-faint focus:border-master-ink-faint"
                  />
                  <select
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    className="rounded-md border border-master-line-2 bg-master-canvas px-3 py-2 text-size-label text-master-ink-muted outline-none"
                  >
                    <option value="active">可用</option>
                    <option value="disabled">已停用</option>
                    <option value="deleted">已删除</option>
                    <option value="">全部</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void reload()}
                    className="rounded-md border border-master-line bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2"
                  >
                    刷新
                  </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-6">
                  {loading ? (
                    <p className="py-14 text-center text-size-label text-master-ink-faint">
                      加载中…
                    </p>
                  ) : visibleItems.length === 0 ? (
                    <p className="rounded-lg border border-master-soft-4 bg-master-canvas py-14 text-center text-size-label text-master-ink-faint">
                      这里还没有智能体
                    </p>
                  ) : (
                    <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
                      {visibleItems.map((item) => (
                        <article
                          key={item.id}
                          className="group flex min-h-[154px] flex-col rounded-lg border border-master-soft-4 bg-master-canvas p-4 transition hover:border-master-line-2 hover:bg-master-surface hover:shadow-elevation-md"
                        >
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-master-soft-3 text-master-ink-muted">
                              <LayoutTemplate className="h-[18px] w-[18px]" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <h3 className="line-clamp-2 text-size-strong font-semibold leading-6 text-master-ink">
                                {item.displayName || '未命名智能体'}
                              </h3>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-subtle">
                            <span className="rounded-md bg-master-soft-3 px-2 py-0.5">
                              {ROLE_LABELS[item.role] ?? item.role}
                            </span>
                            <span>{item.scope === 'team' ? '团队' : '个人'}</span>
                            {item.isBuiltin && <span>内置</span>}
                          </div>

                          <div className="mt-auto flex items-center justify-between border-t border-master-soft-3 pt-3">
                            <span className="inline-flex items-center gap-1.5 text-size-label text-master-ink-subtle">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  item.status === 'active'
                                    ? 'bg-master-green'
                                    : item.status === 'disabled'
                                      ? 'bg-master-ink-faint'
                                      : 'bg-master-line-3'
                                }`}
                              />
                              {statusText(item.status)}
                            </span>
                            <div className="flex items-center gap-2.5 text-size-label">
                              <button
                                type="button"
                                className="text-master-ink-muted transition hover:text-master-ink"
                                onClick={() => void inspect(item)}
                              >
                                详情
                              </button>
                              {item.status !== 'deleted' && (
                                <button
                                  type="button"
                                  className="text-master-ink-muted transition hover:text-master-ink"
                                  onClick={() => void toggle(item)}
                                >
                                  {item.status === 'active' ? '停用' : '启用'}
                                </button>
                              )}
                              {item.status !== 'deleted' && !item.isBuiltin && (
                                <button
                                  type="button"
                                  className="text-master-red transition hover:text-master-red"
                                  onClick={() => void startDelete(item)}
                                >
                                  删除
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {view === 'approvals' && (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 flex-wrap items-end justify-between gap-3 border-b border-master-soft-3 px-7 py-5">
                  <div>
                    <h2 className="text-size-headline font-semibold leading-8 text-master-ink">
                      {approvalTab === 'pending' ? '待你确认' : '已处理'}
                    </h2>
                    <p className="mt-1 text-size-label text-master-ink-subtle">
                      {approvalTab === 'pending'
                        ? '删除前，需要你点一下头；也可以直接拒绝。'
                        : '已经批准、拒绝或收起的申请，留在这里回看。'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex items-center gap-0.5 rounded-md border border-master-line bg-master-surface p-0.5"
                      role="tablist"
                      aria-label="审批记录"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={approvalTab === 'pending'}
                        onClick={() => switchApprovalTab('pending')}
                        className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-size-caption transition ${
                          approvalTab === 'pending'
                            ? 'bg-master-soft-3 text-master-ink-muted'
                            : 'text-master-ink-subtle hover:bg-master-canvas'
                        }`}
                      >
                        待你确认
                        {pendingApprovalCount > 0 && (
                          <span className="rounded bg-master-gold-soft px-1 text-size-badge text-master-gold">
                            {pendingApprovalCount}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={approvalTab === 'history'}
                        onClick={() => switchApprovalTab('history')}
                        className={`rounded px-2.5 py-1.5 text-size-caption transition ${
                          approvalTab === 'history'
                            ? 'bg-master-soft-3 text-master-ink-muted'
                            : 'text-master-ink-subtle hover:bg-master-canvas'
                        }`}
                      >
                        已处理
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void reload()}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                      刷新
                    </button>
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-7 py-5">
                  {((approvalTab === 'pending' && expiredApprovalCount > 0) ||
                    (approvals.length > 0 && approvalApiCount < approvalTotal)) && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-master-gold-soft bg-master-gold-soft px-3 py-2 text-size-caption text-master-gold">
                      <span>
                        {approvalTab === 'pending' && expiredApprovalCount > 0
                          ? `已自动隐藏 ${expiredApprovalCount} 条过期审批。`
                          : approvalTab === 'pending'
                            ? '还有更多待确认记录。'
                            : `共 ${approvalTotal} 条已处理记录。`}
                        {approvalApiCount < approvalTotal
                          ? ` 当前显示 ${approvalApiCount}/${approvalTotal} 条。`
                          : ''}
                      </span>
                      {approvalApiCount < approvalTotal && (
                        <button
                          type="button"
                          onClick={() => setApprovalLimit((value) => value + 20)}
                          className="rounded border border-[#e4d6bd] bg-master-surface px-2 py-1 text-size-caption text-master-gold"
                        >
                          加载更多
                        </button>
                      )}
                    </div>
                  )}
                  {approvals.length === 0 ? (
                    <p className="rounded-lg border border-master-soft-4 bg-master-canvas py-14 text-center text-size-label text-master-ink-faint">
                      {approvalTab === 'pending'
                        ? '没有待确认。删除申请会出现在这里，过期后会自动收起。'
                        : '还没有处理记录。批准、拒绝或过期的申请会留在这里。'}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {approvals.map((item) => {
                        const when = item.decidedAt || item.consumedAt || item.requestedAt
                        return (
                          <li
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-master-soft-4 bg-master-canvas px-4 py-3.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="flex flex-wrap items-center gap-2 text-size-body font-medium text-master-ink-muted">
                                <span className="min-w-0 break-words">
                                  删除「{approvalName(item)}」
                                </span>
                                {approvalTab === 'history' && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-size-badge ${approvalStatusStyle(item.status)}`}
                                  >
                                    {approvalStatusText(item.status)}
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 text-size-label text-master-ink-faint">
                                {approvalTab === 'pending' ? (
                                  <>
                                    {impactSummary(item.impactSnapshot)}
                                    {item.expiresAt ? ` · ${formatWhen(item.expiresAt)}确认` : ''}
                                  </>
                                ) : (
                                  <>
                                    {approvalStatusText(item.status)}
                                    {when ? ` · ${formatMoment(when)}` : ''}
                                    {item.expiresAt && item.status === 'expired'
                                      ? ` · 原定 ${formatWhen(item.expiresAt)}确认`
                                      : ''}
                                  </>
                                )}
                              </p>
                              {item.reason && (
                                <p className="mt-0.5 truncate text-size-caption text-master-ink-faint">
                                  原因：{stripInternalIds(item.reason)}
                                </p>
                              )}
                            </div>
                            {approvalTab === 'pending' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setApproval(item)
                                }}
                                className="rounded-md border border-master-line bg-master-surface px-3 py-1.5 text-size-label text-master-ink-muted transition hover:bg-master-soft-3"
                              >
                                去确认
                              </button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {view === 'registry' && selected && (
        // 豁免类别:方向性边缘影(右侧抽屉向左投影,档位表无方向位)
        <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-[430px] overflow-y-auto border-l border-master-soft-4 bg-master-surface p-6 text-master-ink-muted shadow-[-12px_0_40px_rgba(34,28,18,0.12)]">
          <section>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-size-heading font-semibold text-master-ink">
                  {selected.displayName || '未命名智能体'}
                </h2>
              </div>
              <button
                type="button"
                className="rounded-md border border-master-line-2 px-2.5 py-1 text-size-caption text-master-ink-muted"
                onClick={() => setSelected(null)}
              >
                关闭
              </button>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-3 text-size-label">
              <div>
                <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
                  编号
                </dt>
                <dd className="mt-1 break-all text-master-ink-muted">{selected.id}</dd>
              </div>
              <div>
                <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
                  版本
                </dt>
                <dd className="mt-1 tabular-nums text-master-ink-muted">{selected.version}</dd>
              </div>
              <div>
                <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
                  可用工具
                </dt>
                <dd className="mt-1 break-words text-master-ink-muted">
                  {selected.tools.join(', ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-size-badge uppercase tracking-[0.12em] text-master-ink-faint">
                  最近更新
                </dt>
                <dd className="mt-1 break-all text-master-ink-muted">{selected.updatedAt}</dd>
              </div>
            </dl>
            <h3 className="mt-7 text-size-caption uppercase tracking-[0.14em] text-master-ink-faint">
              历史版本
            </h3>
            <ul className="mt-2 divide-y divide-master-soft-3 overflow-hidden rounded-lg border border-master-soft-4">
              {versions.length === 0 && (
                <li className="px-3.5 py-3 text-size-label text-master-ink-faint">暂无版本</li>
              )}
              {versions.map((version) => (
                <li
                  key={String(version.version)}
                  className="px-3.5 py-2.5 text-size-label text-master-ink-muted"
                >
                  v{String(version.version)} · {String(version.changeKind ?? '')} ·{' '}
                  {String(version.createdAt ?? '')}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      )}

      <ApprovalConfirmDialog
        open={view === 'approvals' && Boolean(approval)}
        name={approval ? approvalName(approval) : ''}
        approval={approval}
        deciding={deciding}
        onCancel={() => setApproval(null)}
        onConfirm={() => void decide(true)}
        onReject={() => void decide(false)}
      />

      {(error || notice) && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 z-30 w-full max-w-xl -translate-x-1/2 px-4">
          {error && (
            <p className="rounded-md border border-master-red-soft bg-master-red-soft px-3.5 py-2.5 text-center text-size-label text-master-red shadow-elevation-lg">
              {error}
            </p>
          )}
          {notice && (
            <p className="mt-1 rounded-md border border-master-green-soft bg-master-green-soft px-3.5 py-2.5 text-center text-size-label text-master-green shadow-elevation-lg">
              {notice}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
