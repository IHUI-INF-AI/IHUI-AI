// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import { TASK_EXECUTION_STATUSES, type TaskExecutionStatus } from '@ihui/types'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Activity, Bot, CheckCircle2, Network, Plus, RefreshCw, Send, XCircle } from 'lucide-react'
import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Textarea,
  NativeSelect,
  StatusPill,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { getA2ATaskStatus, listA2AAgents, registerA2AAgent, sendA2ATask } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell } from '@/components/common'

type TabKey = 'agents' | 'register' | 'tasks'

type TaskStatus = TaskExecutionStatus

/** 后端 /api/a2a/agents 返回的智能体 */
interface Agent {
  agent_id: string
  name: string
  capabilities: string[]
  endpoint?: string
  description?: string
}

/** GET /api/a2a/agents 响应 */
interface AgentListResponse {
  agents: Agent[]
  count: number
}

/** POST /api/a2a/agents/register 请求体 */
interface RegisterAgentPayload {
  id: string
  name: string
  description?: string
  capabilities?: string[]
  endpoint?: string
}

/** 注册表单(能力为逗号分隔字符串,提交时转数组) */
interface RegisterForm {
  id: string
  name: string
  description: string
  capabilities: string
  endpoint: string
}

/** POST /api/a2a/tasks 与 GET /api/a2a/tasks/{id}/status 返回的任务 */
interface Task {
  task_id?: string
  id?: string
  name?: string
  status: TaskStatus
  assigned_agent_id?: string
  input?: Record<string, unknown>
  result?: unknown
  error?: string
  created_at?: string
  updated_at?: string
}

const TASK_STATUSES: readonly TaskStatus[] = TASK_EXECUTION_STATUSES

function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value)
}

function isTask(value: unknown): value is Task {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    isTaskStatus((value as Task).status)
  )
}

function isAgentList(value: unknown): value is AgentListResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as AgentListResponse).agents)
  )
}

/** 解析 JSON 任务输入,空串返回 undefined,非法 JSON 或非对象时抛错 */
function parseTaskInput(raw: string): Record<string, unknown> | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch (e) {
    throw new Error(toFriendlyOr(e, 'JSON 解析失败'))
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('JSON 必须为对象')
  }
  return parsed as Record<string, unknown>
}

/** 逗号分隔字符串转数组(去空白、去空项) */
function parseCapabilities(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

/** 共享端点的统一错误提取(fetchAiServiceJson 语义:失败即抛) */
function unwrap<T>(r: { success: boolean; data?: T; error?: string }): T {
  if (!r.success) throw new Error(r.error ?? 'A2A 请求失败')
  return r.data as T
}

const STATUS_LABEL_KEYS: Record<TaskStatus, 'pending' | 'running' | 'completed' | 'failed'> = {
  pending: 'pending',
  running: 'running',
  completed: 'completed',
  failed: 'failed',
}

const STATUS_CLASSES: Record<TaskStatus, string> = {
  pending: 'bg-amber-500/10 text-amber-600',
  running: 'bg-sky-500/10 text-sky-600',
  completed: 'bg-emerald-500/10 text-emerald-600',
  failed: 'bg-rose-500/10 text-rose-600',
}

export default function A2APage() {
  const t = useTranslations('eduAi.a2a')
  const ct = useTranslations('common')

  const [tab, setTab] = React.useState<TabKey>('agents')

  // ---- 智能体列表 ----
  const [agents, setAgents] = React.useState<Agent[]>([])
  const [agentsLoading, setAgentsLoading] = React.useState(false)
  const [agentsError, setAgentsError] = React.useState<string | null>(null)

  // ---- 注册表单 ----
  const [form, setForm] = React.useState<RegisterForm>({
    id: '',
    name: '',
    description: '',
    capabilities: '',
    endpoint: '',
  })
  const [registerLoading, setRegisterLoading] = React.useState(false)
  const [registerError, setRegisterError] = React.useState<string | null>(null)
  const [registerSuccess, setRegisterSuccess] = React.useState(false)

  // ---- 任务派发 ----
  const [taskName, setTaskName] = React.useState('')
  const [taskDescription, setTaskDescription] = React.useState('')
  const [assignedAgentId, setAssignedAgentId] = React.useState('')
  const [taskInput, setTaskInput] = React.useState('')
  const [currentTask, setCurrentTask] = React.useState<Task | null>(null)
  const [sendLoading, setSendLoading] = React.useState(false)
  const [taskError, setTaskError] = React.useState<string | null>(null)

  // 轮询清理
  const stoppedRef = React.useRef(false)
  const pollTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    stoppedRef.current = false
    return () => {
      stoppedRef.current = true
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current)
        pollTimerRef.current = null
      }
    }
  }, [])

  async function loadAgents() {
    setAgentsLoading(true)
    setAgentsError(null)
    try {
      const data = unwrap<unknown>(await listA2AAgents())
      if (!isAgentList(data)) throw new Error('智能体列表返回格式异常')
      setAgents(data.agents)
    } catch (e) {
      setAgentsError(toUserFriendlyMessage(e))
    } finally {
      setAgentsLoading(false)
    }
  }

  React.useEffect(() => {
    void loadAgents()
  }, [])

  function handleTabChange(key: TabKey) {
    setTab(key)
    if (key === 'agents') void loadAgents()
  }

  // ---- 注册 ----
  async function handleRegister() {
    if (!form.id.trim() || !form.name.trim()) {
      setRegisterError(t('error'))
      return
    }
    setRegisterLoading(true)
    setRegisterError(null)
    setRegisterSuccess(false)
    try {
      const payload: RegisterAgentPayload = {
        id: form.id.trim(),
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        capabilities: parseCapabilities(form.capabilities),
        endpoint: form.endpoint.trim() || undefined,
      }
      unwrap(await registerA2AAgent(payload))
      setRegisterSuccess(true)
      setForm({ id: '', name: '', description: '', capabilities: '', endpoint: '' })
      await loadAgents()
    } catch (e) {
      setRegisterError(toUserFriendlyMessage(e))
    } finally {
      setRegisterLoading(false)
    }
  }

  // ---- 任务派发 ----
  async function pollTask(taskId: string) {
    if (stoppedRef.current) return
    try {
      const task = unwrap<unknown>(await getA2ATaskStatus(taskId))
      if (stoppedRef.current) return
      if (!isTask(task)) throw new Error('任务状态返回格式异常')
      setCurrentTask(task)
      if (task.status === 'completed' || task.status === 'failed') {
        setSendLoading(false)
        return
      }
    } catch (e) {
      if (stoppedRef.current) return
      setTaskError(toUserFriendlyMessage(e))
      setSendLoading(false)
      return
    }
    pollTimerRef.current = window.setTimeout(() => {
      pollTimerRef.current = null
      void pollTask(taskId)
    }, 3000)
  }

  async function handleSendTask() {
    if (!taskName.trim()) {
      setTaskError(t('error'))
      return
    }
    setSendLoading(true)
    setTaskError(null)
    setCurrentTask(null)
    try {
      const created = unwrap<unknown>(
        await sendA2ATask({
          name: taskName.trim(),
          description: taskDescription.trim() || undefined,
          input: parseTaskInput(taskInput),
          assigned_agent_id: assignedAgentId || undefined,
        }),
      )
      if (!isTask(created)) throw new Error('任务创建返回格式异常')
      const taskId = created.task_id ?? created.id
      if (!taskId) throw new Error('任务缺少 ID')
      setCurrentTask(created)
      await pollTask(taskId)
    } catch (e) {
      setTaskError(toUserFriendlyMessage(e))
      setSendLoading(false)
    }
  }

  const tabs: Array<{
    key: TabKey
    icon: React.ComponentType<{ className?: string }>
    label: string
  }> = [
    { key: 'agents', icon: Bot, label: t('tabAgents') },
    { key: 'register', icon: Plus, label: t('tabRegister') },
    { key: 'tasks', icon: Send, label: t('tabTasks') },
  ]

  const selectClassName =
    'flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

  const textareaClassName =
    'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <Network className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <div className="flex flex-wrap gap-2">
        {tabs.map(({ key, icon: Icon, label }) => (
          <Button
            key={key}
            type="button"
            variant={tab === key ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleTabChange(key)}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Button>
        ))}
      </div>

      {/* Tab1 智能体列表 */}
      {tab === 'agents' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-body text-muted-foreground">
              {t('tabAgents')} ({agents.length})
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={agentsLoading}
              onClick={() => void loadAgents()}
            >
              <RefreshCw className={cn('h-4 w-4', agentsLoading && 'animate-spin')} />
              {ct('refresh')}
            </Button>
          </div>

          {agentsLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg py-10 text-muted-foreground">
              <Loading iconOnly size="md" className="h-5 w-5" />
            </div>
          ) : agentsError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.a2a.error' }}
              variant="danger"
              description={agentsError}
            />
          ) : agents.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-10 text-center">
              <Bot className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('noAgents')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
              {agents.map((agent) => (
                <Card key={agent.agent_id} className="transition-colors hover:bg-accent">
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-body font-medium">{agent.name}</h3>
                      <StatusPill className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-label text-primary">
                        {agent.agent_id}
                      </StatusPill>
                    </div>
                    {agent.description && (
                      <p className="line-clamp-2 text-label text-muted-foreground">
                        {agent.description}
                      </p>
                    )}
                    {agent.capabilities.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {agent.capabilities.map((cap, i) => (
                          <span
                            key={`${agent.agent_id}-${i}-${cap}`}
                            className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                          >
                            {cap}
                          </span>
                        ))}
                      </div>
                    )}
                    {agent.endpoint && (
                      <p className="truncate font-mono text-label text-muted-foreground">
                        {agent.endpoint}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Tab2 注册智能体 */}
      {tab === 'register' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              {t('tabRegister')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="a2a-agent-id">{t('agentId')}</Label>
                <Input
                  id="a2a-agent-id"
                  value={form.id}
                  onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))}
                  placeholder="my-agent"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="a2a-agent-name">{t('agentName')}</Label>
                <Input
                  id="a2a-agent-name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="a2a-agent-desc">{t('description')}</Label>
              <Textarea
                id="a2a-agent-desc"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={3}
                className={textareaClassName}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="a2a-agent-caps">{t('capabilities')}</Label>
                <Input
                  id="a2a-agent-caps"
                  value={form.capabilities}
                  onChange={(e) => setForm((f) => ({ ...f, capabilities: e.target.value }))}
                  placeholder={t('capabilitiesHint')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="a2a-agent-endpoint">{t('endpoint')}</Label>
                <Input
                  id="a2a-agent-endpoint"
                  value={form.endpoint}
                  onChange={(e) => setForm((f) => ({ ...f, endpoint: e.target.value }))}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => void handleRegister()} disabled={registerLoading}>
                {registerLoading ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {t('register')}
              </Button>
              {registerError && (
                <AiAlert
                  ctx={{ channel: 'list', errorCode: 'page.a2a.error' }}
                  variant="danger"
                  description={registerError}
                  className="flex-1"
                />
              )}
              {registerSuccess && (
                <Alert variant="success" description={t('success')} className="flex-1" />
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Tab3 任务派发 */}
      {tab === 'tasks' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                {t('tabTasks')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="a2a-task-name">{t('taskName')}</Label>
                  <Input
                    id="a2a-task-name"
                    value={taskName}
                    onChange={(e) => setTaskName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="a2a-task-agent">{t('assignAgent')}</Label>
                  <NativeSelect
                    id="a2a-task-agent"
                    value={assignedAgentId}
                    onChange={(e) => setAssignedAgentId(e.target.value)}
                    className={selectClassName}
                  >
                    <option value="">-</option>
                    {agents.map((agent) => (
                      <option key={agent.agent_id} value={agent.agent_id}>
                        {agent.name} ({agent.agent_id})
                      </option>
                    ))}
                  </NativeSelect>
                  {agents.length === 0 && (
                    <p className="text-label text-muted-foreground">{t('noAgents')}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="a2a-task-desc">{t('description')}</Label>
                <Textarea
                  id="a2a-task-desc"
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  rows={3}
                  className={textareaClassName}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="a2a-task-input">{t('taskInput')}</Label>
                <Textarea
                  id="a2a-task-input"
                  value={taskInput}
                  onChange={(e) => setTaskInput(e.target.value)}
                  rows={4}
                  placeholder='{"question": "..."}'
                  className={cn(textareaClassName, 'font-mono text-label')}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => void handleSendTask()} disabled={sendLoading}>
                  {sendLoading ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {t('sendTask')}
                </Button>
                {taskError && (
                  <AiAlert
                    ctx={{ channel: 'list', errorCode: 'page.a2a.error' }}
                    variant="danger"
                    description={taskError}
                    className="flex-1"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          {currentTask ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  {t('taskStatus')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-medium">{currentTask.name ?? '-'}</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'h-auto border-transparent hover:bg-transparent',
                      cn(
                        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                        STATUS_CLASSES[currentTask.status],
                      ),
                    )}
                  >
                    {currentTask.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : currentTask.status === 'failed' ? (
                      <XCircle className="h-3.5 w-3.5" />
                    ) : (
                      <Loading iconOnly size="md" className={cn('h-3.5 w-3.5', 'animate-spin')} />
                    )}
                    {t(STATUS_LABEL_KEYS[currentTask.status])}
                  </Badge>
                </div>

                {currentTask.assigned_agent_id && (
                  <p className="text-label text-muted-foreground">
                    {t('assignAgent')}: {currentTask.assigned_agent_id}
                  </p>
                )}

                {(currentTask.status === 'pending' || currentTask.status === 'running') && (
                  <p className="flex items-center gap-1.5 text-label text-muted-foreground">
                    <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    {t('pollHint')}
                  </p>
                )}

                {currentTask.status === 'failed' && currentTask.error && (
                  <AiAlert
                    ctx={{ channel: 'list', errorCode: 'page.a2a.error' }}
                    variant="danger"
                    description={currentTask.error}
                  />
                )}

                {currentTask.status === 'completed' &&
                  currentTask.result !== undefined &&
                  currentTask.result !== null && (
                    <div className="space-y-1">
                      <p className="text-label font-medium text-muted-foreground">{t('result')}</p>
                      <pre className="overflow-x-auto rounded-md bg-muted/40 p-3 text-label whitespace-pre-wrap">
                        {JSON.stringify(currentTask.result, null, 2)}
                      </pre>
                    </div>
                  )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
