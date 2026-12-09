// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体 · 编辑抽屉（T-EDIT-01，2026-12-04）。
 *
 * 之前：定义建完只能停用/删除，改名或调工具只能再跟总管说一遍。
 * 这次把后端已有的 update / versions / rollback 三个动作接到界面上：
 * - 保存走 `ifVersion` 乐观锁，别人先改过就明确报冲突，不覆盖；
 * - 版本历史只读，回滚是「新建一版等于旧内容」，不删任何版本；
 * - 工具候选来自当前账号已有定义的真实并集，不写死一份会漂移的清单。
 */
'use client'

import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { History, Loader2, RotateCcw, Save, X } from 'lucide-react'
import { AGENT_ROLE_VALUES } from '@ihui/shared'

import { Field, TokenListField, inputClass } from './master-form-fields'
import { masterRoleLabel } from './master-utils'

interface AgentDefinitionDetail {
  id: string
  name: string
  displayName: string
  description: string
  role: string
  status: string
  version: number
  scope: string
  systemPrompt?: string
  model?: string | null
  temperature?: number
  maxTokens?: number | null
  budget?: Record<string, unknown>
  permissions?: Record<string, unknown>
  memoryPolicy?: Record<string, unknown>
  tools: string[]
  skills: string[]
  concurrencyLimit: number
  isDispatchable: boolean
  updatedAt: string
}

interface VersionView {
  version: number
  changeSummary: string
  createdAt: string
}

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json()) as ApiBody<T>
  // 428 = 这次改动需要审批：后端仍以 code 0 返回 { requiresApproval, approvalId }，
  // 不能按"失败"吞掉，否则用户只看到一句 success。
  if (response.status === 428 && body.code === 0) return body.data as T
  if (!response.ok || body.code !== 0) {
    throw new Error(body.errorCode ? `${body.errorCode}: ${body.message}` : body.message)
  }
  return body.data as T
}

interface MasterAgentEditorProps {
  definitionId: string
  knownTools: string[]
  knownSkills: string[]
  onClose: () => void
  onSaved: (notice: string) => void
}

export function MasterAgentEditor({
  definitionId,
  knownTools,
  knownSkills,
  onClose,
  onSaved,
}: MasterAgentEditorProps) {
  const [detail, setDetail] = useState<AgentDefinitionDetail | null>(null)
  const [tab, setTab] = useState<'edit' | 'versions'>('edit')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [displayName, setDisplayName] = useState('')
  const [description, setDescription] = useState('')
  const [role, setRole] = useState('custom')
  const [model, setModel] = useState('')
  // 同屏可能开两个编辑器（定义 + 团队定义），datalist 的 id 必须各用各的，否则建议列表串台。
  const modelListId = `master-agent-models-${useId()}`
  const [temperature, setTemperature] = useState('')
  const [concurrency, setConcurrency] = useState('2')
  const [maxTurns, setMaxTurns] = useState('')
  const [permissionMode, setPermissionMode] = useState('')
  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [isDispatchable, setIsDispatchable] = useState(true)
  const [systemPrompt, setSystemPrompt] = useState('')
  const [tools, setTools] = useState<string[]>([])
  const [skills, setSkills] = useState<string[]>([])

  const [versions, setVersions] = useState<VersionView[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [rollbackTarget, setRollbackTarget] = useState<VersionView | null>(null)

  const fill = useCallback((view: AgentDefinitionDetail) => {
    setDetail(view)
    setDisplayName(view.displayName ?? '')
    setDescription(view.description ?? '')
    setRole(view.role || 'custom')
    setModel(view.model ?? '')
    setTemperature(typeof view.temperature === 'number' ? String(view.temperature) : '')
    setConcurrency(String(view.concurrencyLimit ?? 2))
    const budgetMaxTurns = view.budget?.maxTurns
    setMaxTurns(typeof budgetMaxTurns === 'number' ? String(budgetMaxTurns) : '')
    const defPermMode = view.permissions?.mode
    setPermissionMode(typeof defPermMode === 'string' ? defPermMode : '')
    setMemoryEnabled(view.memoryPolicy?.enabled !== false)
    setIsDispatchable(view.isDispatchable !== false)
    setSystemPrompt(view.systemPrompt ?? '')
    setTools(Array.isArray(view.tools) ? view.tools : [])
    setSkills(Array.isArray(view.skills) ? view.skills : [])
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      setLoading(true)
      try {
        const view = await api<AgentDefinitionDetail>(
          `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
        )
        if (alive) fill(view)
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : '读取失败')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [definitionId, fill])

  const loadVersions = useCallback(async () => {
    setVersionsLoading(true)
    try {
      const body = await api<{ items?: VersionView[] }>(
        `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/versions?limit=50`,
      )
      setVersions(body.items ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : '版本历史读取失败')
    } finally {
      setVersionsLoading(false)
    }
  }, [definitionId])

  useEffect(() => {
    if (tab === 'versions' && versions.length === 0) void loadVersions()
  }, [tab, versions.length, loadVersions])

  const toolOptions = useMemo(() => {
    const merged = new Set<string>([...knownTools, ...tools])
    return Array.from(merged).sort()
  }, [knownTools, tools])

  const skillOptions = useMemo(() => {
    const merged = new Set<string>([...knownSkills, ...skills])
    return Array.from(merged).sort()
  }, [knownSkills, skills])

  async function save() {
    if (!detail || saving) return
    if (!displayName.trim()) {
      setError('显示名不能为空')
      return
    }
    setSaving(true)
    setError('')
    try {
      // O73 预算维:轮次上限写进已持久化的 budget JSON 列(保留 timeout_s 等其余键);
      // 留空＝删掉 maxTurns 键,执行层回落智能体默认轮次。
      const nextBudget: Record<string, unknown> = { ...(detail.budget ?? {}) }
      if (maxTurns.trim()) {
        nextBudget.maxTurns = Math.min(100, Math.max(1, Math.round(Number(maxTurns) || 1)))
      } else {
        delete nextBudget.maxTurns
      }
      // O73 权限维：只动 permissions.mode，保留其余策略键；留空＝删 mode 键，回落派发/环境默认。
      const nextPermissions: Record<string, unknown> = { ...(detail.permissions ?? {}) }
      if (permissionMode) {
        nextPermissions.mode = permissionMode
      } else {
        delete nextPermissions.mode
      }
      // O73 记忆维：只动 memoryPolicy.enabled，保留其余策略键；开启＝删键回落默认开。
      const nextMemoryPolicy: Record<string, unknown> = { ...(detail.memoryPolicy ?? {}) }
      if (memoryEnabled) {
        delete nextMemoryPolicy.enabled
      } else {
        nextMemoryPolicy.enabled = false
      }
      const updated = await api<AgentDefinitionDetail>(
        `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ifVersion: detail.version,
            displayName: displayName.trim(),
            description: description.trim(),
            role,
            model: model.trim() ? model.trim() : null,
            ...(temperature.trim() ? { temperature: Number(temperature) } : {}),
            concurrencyLimit: Math.min(8, Math.max(1, Number(concurrency) || 2)),
            budget: nextBudget,
            permissions: nextPermissions,
            memoryPolicy: nextMemoryPolicy,
            isDispatchable,
            systemPrompt,
            tools,
            skills,
            changeSummary: '在我的智能体里编辑',
            reason: '本人编辑',
          }),
        },
      )
      fill(updated)
      onSaved(`已保存「${updated.displayName}」，现在是 v${updated.version}。`)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  async function rollback() {
    if (!detail || !rollbackTarget || saving) return
    setSaving(true)
    setError('')
    try {
      const result = await api<{ requiresApproval?: boolean; approvalId?: string }>(
        `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/rollback`,
        {
          method: 'POST',
          body: JSON.stringify({
            targetVersion: rollbackTarget.version,
            ifVersion: detail.version,
            reason: '在我的智能体里回滚',
          }),
        },
      )
      if (result.requiresApproval) {
        setError('这次回滚需要审批：回到对话里跟总管说一声，或在「待你确认」里处理。')
      } else {
        onSaved(`已回到 v${rollbackTarget.version} 的内容（生成了新版本，旧版本都还在）。`)
        onClose()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '回滚失败')
    } finally {
      setSaving(false)
    }
    setRollbackTarget(null)
  }

  return (
    <div className="fixed inset-0 z-modal flex justify-end">
      <button
        type="button"
        aria-label="关闭编辑"
        className="absolute inset-0 bg-black/35"
        onClick={() => {
          if (!saving) onClose()
        }}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-editor-title"
        className="relative flex h-full w-full max-w-[560px] flex-col bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <h3
              id="agent-editor-title"
              className="truncate text-size-title font-semibold text-master-ink"
            >
              {detail ? `编辑「${detail.displayName || detail.name}」` : '编辑智能体'}
            </h3>
            <p className="mt-0.5 text-size-caption text-master-ink-subtle">
              {detail ? `v${detail.version} · 保存会生成新版本，可随时回到旧版` : '正在读取…'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="关闭"
            className="rounded-md p-1.5 text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex shrink-0 gap-1 px-4 pt-2">
          {(['edit', 'versions'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1 rounded-t-md px-3 py-2 text-size-label transition ${
                tab === key
                  ? 'bg-master-canvas font-medium text-master-ink'
                  : 'text-master-ink-muted hover:bg-master-soft-2'
              }`}
            >
              {key === 'edit' ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <History className="h-3.5 w-3.5" />
              )}
              {key === 'edit' ? '基本信息' : '版本历史'}
            </button>
          ))}
        </div>

        {error && (
          <p className="mx-5 mt-3 rounded-md bg-master-red-soft px-3 py-2 text-size-label text-master-red">
            {error}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">正在读取…</p>
          ) : tab === 'edit' && detail ? (
            <div className="space-y-4">
              <Field label="显示名">
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={24}
                  className={inputClass}
                />
              </Field>

              <Field label="一句话描述">
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={200}
                  className={inputClass}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="角色">
                  <select
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                    className={inputClass}
                  >
                    {AGENT_ROLE_VALUES.map((value) => (
                      <option key={value} value={value}>
                        {masterRoleLabel(value)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="并发上限">
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={concurrency}
                    onChange={(event) => setConcurrency(event.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="模型">
                  <input
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder="留空跟随默认"
                    list={modelListId}
                    className={inputClass}
                  />
                  {/* 建议值只放已经真跑通的：本机 Ollama 两个、公共中继免费档；其余按服务端实际支持的写。
                      用 datalist 而不是下拉，是为了保留"手填任意模型名"的余地。 */}
                  <datalist id={modelListId}>
                    <option value="ollama/qwen3.5:4b" />
                    <option value="ollama/qwen2.5:7b-local" />
                    <option value="pollinations/openai-fast" />
                  </datalist>
                </Field>
                <Field label="温度">
                  <input
                    type="number"
                    min={0}
                    max={2}
                    step={0.1}
                    value={temperature}
                    onChange={(event) => setTemperature(event.target.value)}
                    placeholder="留空跟随默认"
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field label="轮次上限">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxTurns}
                  onChange={(event) => setMaxTurns(event.target.value)}
                  placeholder="留空按默认轮次"
                  className={inputClass}
                />
                <span className="mt-1 block text-size-caption text-master-ink-muted">
                  单个任务最多跑多少轮；设了就用这个上限，留空跟随智能体默认。
                </span>
              </Field>

              <Field label="权限档">
                <select
                  value={permissionMode}
                  onChange={(event) => setPermissionMode(event.target.value)}
                  className={inputClass}
                >
                  <option value="">跟随派发／环境默认</option>
                  <option value="default">默认（写操作需审批）</option>
                  <option value="acceptEdits">自动批准编辑</option>
                  <option value="plan">只读（禁止写操作）</option>
                </select>
                <span className="mt-1 block text-size-caption text-master-ink-muted">
                  派发没单独指定时按这个档跑；只读档最严，自动批准编辑档省事但放行改动。
                </span>
              </Field>

              <label className="flex items-center gap-2 text-size-label text-master-ink-muted">
                <input
                  type="checkbox"
                  checked={memoryEnabled}
                  onChange={(event) => setMemoryEnabled(event.target.checked)}
                />
                启用记忆闭环（关掉＝无状态，不记会话历史）
              </label>

              <label className="flex items-center gap-2 text-size-label text-master-ink-muted">
                <input
                  type="checkbox"
                  checked={isDispatchable}
                  onChange={(event) => setIsDispatchable(event.target.checked)}
                />
                允许总管把它派出去干活
              </label>

              <TokenListField
                label="工具"
                hint="候选来自你已有的智能体；也可以直接输名字回车"
                value={tools}
                options={toolOptions}
                onChange={setTools}
              />

              <TokenListField
                label="技能"
                hint="同上，留空表示不额外挂技能"
                value={skills}
                options={skillOptions}
                onChange={setSkills}
              />

              <Field label="提示词">
                <textarea
                  value={systemPrompt}
                  onChange={(event) => setSystemPrompt(event.target.value)}
                  rows={9}
                  placeholder="告诉它：你是谁、怎么做事、什么情况下先停下来问"
                  className={`${inputClass} resize-y leading-6`}
                />
              </Field>
            </div>
          ) : tab === 'versions' ? (
            <div>
              {versionsLoading ? (
                <p className="py-16 text-center text-size-label text-master-ink-faint">
                  正在读取版本…
                </p>
              ) : versions.length === 0 ? (
                <p className="py-16 text-center text-size-label text-master-ink-faint">
                  还没有历史版本。
                </p>
              ) : (
                <ul className="space-y-2">
                  {versions.map((item) => {
                    const current = item.version === detail?.version
                    return (
                      <li
                        key={item.version}
                        className="flex items-start justify-between gap-3 rounded-lg border border-master-soft-4 bg-master-canvas px-3.5 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-size-label font-medium text-master-ink">
                            v{item.version}
                            {current ? ' · 当前' : ''}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-size-caption leading-5 text-master-ink-subtle">
                            {item.changeSummary || '无变更说明'}
                          </p>
                          <p className="mt-0.5 text-size-badge text-master-ink-faint">
                            {new Date(item.createdAt).toLocaleString('zh-CN')}
                          </p>
                        </div>
                        {!current && (
                          <button
                            type="button"
                            onClick={() => setRollbackTarget(item)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                          >
                            <RotateCcw className="h-3 w-3" />
                            回到这版
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {tab === 'edit' && detail && (
          <footer className="flex shrink-0 justify-end gap-2 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-md border border-master-line px-3.5 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-md bg-master-ink px-3.5 py-2 text-size-label font-medium text-master-surface transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              保存
            </button>
          </footer>
        )}

        {rollbackTarget && (
          <div className="absolute inset-0 z-10 flex items-center justify-center px-4">
            <button
              type="button"
              aria-label="关闭回滚确认"
              className="absolute inset-0 bg-black/35"
              onClick={() => setRollbackTarget(null)}
            />
            <div
              role="dialog"
              aria-modal="true"
              className="relative w-full max-w-[420px] rounded-xl border border-master-line-3 bg-master-surface p-5 shadow-elevation-xl"
            >
              <h4 className="text-size-strong font-semibold text-master-ink">
                回到 v{rollbackTarget.version}？
              </h4>
              <p className="mt-1.5 text-size-label leading-5 text-master-ink-muted">
                会把这一版的内容复制成新的一版，当前版本和中间版本都保留，不会丢。
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRollbackTarget(null)}
                  className="rounded-md border border-master-line px-3 py-1.5 text-size-label text-master-ink-muted"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void rollback()}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-master-ink px-3 py-1.5 text-size-label text-master-surface disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3 w-3 animate-spin" />}
                  确认回滚
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
