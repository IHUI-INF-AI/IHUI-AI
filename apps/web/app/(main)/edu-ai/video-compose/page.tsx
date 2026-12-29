// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { EDU_VIDEO_COMPOSE_STEPS, type EduVideoComposeStep } from '@ihui/types'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { extractUrlsFromResult as extractUrls } from '@ihui/shared/utils/extract-urls'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  ChevronRight,
  Clapperboard,
  Clock,
  FileText,
  Film,
  Images,
  RefreshCw,
  Subtitles,
} from 'lucide-react'

import { apiOrThrow, type ApiFailure } from '@/lib/api'
import { cn } from '@/lib/utils'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { openPaidConsentFromError, takePaidConsentToken } from '@/stores/ai-paid-consent-dialog'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  TapTarget,
  Textarea,
  StatusPill,
} from '@ihui/ui-react'

import { Empty, PageShell } from '@/components/common'
import { AiAlert, AiAssistButton } from '@/components/ai/ai-assist'

type ComposeStepName = EduVideoComposeStep
type ComposeStepStatus = 'pending' | 'running' | 'succeeded' | 'failed'

interface ComposeStep {
  name: ComposeStepName
  status: ComposeStepStatus
  result?: unknown
  error?: string
  startedAt?: number
  finishedAt?: number
}

interface ComposeTask {
  id: string
  userId: string
  prompt: string
  model?: string
  status: ComposeStepStatus
  steps: Record<ComposeStepName, ComposeStep>
  createdAt: number
  updatedAt: number
}

const STEP_KEYS: ComposeStepName[] = [...EDU_VIDEO_COMPOSE_STEPS]

const STATUS_LABEL_KEY: Record<ComposeStepStatus, string> = {
  pending: 'statusPending',
  running: 'statusRunning',
  succeeded: 'statusSucceeded',
  failed: 'statusFailed',
}

const STATUS_BADGE: Record<ComposeStepStatus, string> = {
  pending: 'bg-muted text-muted-foreground',
  running: 'bg-sky-500/10 text-sky-600',
  succeeded: 'bg-emerald-500/10 text-emerald-600',
  failed: 'bg-rose-500/10 text-rose-600',
}

const STATUS_NODE: Record<ComposeStepStatus, string> = {
  pending: 'border-line-container bg-muted text-muted-foreground',
  running: 'bg-sky-500/10 text-sky-600',
  succeeded: 'bg-emerald-500/10 text-emerald-600',
  failed: 'bg-rose-500/10 text-rose-600',
}

// pending 保留 Clock(等待);running/succeeded/failed 是 1:1 通用语义走真相源。
const STATUS_ICON: Record<ComposeStepStatus, React.ComponentType<{ className?: string }>> = {
  pending: Clock,
  running: semanticIconComponent('loading'),
  succeeded: semanticIconComponent('success'),
  failed: semanticIconComponent('error'),
}

const STEP_ICON: Record<ComposeStepName, React.ComponentType<{ className?: string }>> = {
  script: FileText,
  material: Images,
  compose: Film,
  subtitle: Subtitles,
}

/** 一键视频编排会顺序调用通义脚本、素材与合成模型，授权弹窗需一次性勾选本次会用到全部模型。 */
function composeRequiredPaidModels(
  taskModel: string,
): Array<{ providerCode: string; modelId: string }> {
  const models = ['qwen-plus', 'wanx-v1', taskModel || 'wan2.5-t2v-plus']
  return [...new Set(models)].map((modelId) => ({ providerCode: 'dashscope', modelId }))
}

function paidConsentHeaders(): Record<string, string> {
  const token = takePaidConsentToken('qwen-plus')
  return token ? { 'x-ihui-paid-consent': token } : {}
}

/** 从步骤 result 提取文本内容(脚本/字幕的 chat 补全结果) */
function extractText(result: unknown): string | null {
  if (typeof result === 'string') return result
  if (!result || typeof result !== 'object') return null
  const obj = result as Record<string, unknown>
  if (typeof obj.content === 'string' && obj.content) return obj.content
  const choices = obj.choices
  if (Array.isArray(choices)) {
    const first = choices[0] as Record<string, unknown> | undefined
    const message = first?.message as Record<string, unknown> | undefined
    if (typeof message?.content === 'string' && message.content) return message.content
  }
  return null
}

/** 步骤耗时(秒);startedAt/finishedAt 齐全时才返回 */
function stepElapsedSeconds(step: ComposeStep): number | null {
  if (typeof step.startedAt === 'number' && typeof step.finishedAt === 'number') {
    return Math.max(0, Math.round((step.finishedAt - step.startedAt) / 1000))
  }
  return null
}

function StepResultView({ step }: { step: ComposeStep }) {
  const t = useTranslations('eduAi.video')
  const titleKey = `${step.name}Result`

  // material:素材 URL 列表;compose:合成视频 URL(优先)
  if (step.name === 'material' || step.name === 'compose') {
    const urls = extractUrls(step.result)
    if (urls.length > 0) {
      return (
        <div className="space-y-2">
          <p className="text-label font-medium text-muted-foreground">{t(titleKey)}</p>
          {step.name === 'compose' ? (
            /* eslint-disable-next-line jsx-a11y/media-has-caption -- AI 合成视频，无可用字幕 */
            <video src={urls[0]} controls className="max-h-64 w-full rounded-md bg-black" />
          ) : null}
          <ul className="space-y-1">
            {urls.map((url, i) => (
              <li key={`${i}-${url}`}>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-label text-primary hover:underline"
                >
                  {url}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )
    }
  }

  const text = extractText(step.result)
  if (text) {
    return (
      <div className="space-y-1.5">
        <p className="text-label font-medium text-muted-foreground">{t(titleKey)}</p>
        <pre className="whitespace-pre-wrap break-words text-label leading-relaxed">{text}</pre>
      </div>
    )
  }

  return (
    <pre className="whitespace-pre-wrap break-words text-label text-muted-foreground">
      {typeof step.result === 'string' ? step.result : JSON.stringify(step.result, null, 2)}
    </pre>
  )
}

export default function EduAiVideoComposePage() {
  const t = useTranslations('eduAi.video')

  const [prompt, setPrompt] = React.useState('')
  const [model, setModel] = React.useState('')
  const [creating, setCreating] = React.useState(false)
  const [createError, setCreateError] = React.useState<string | null>(null)
  const [tasks, setTasks] = React.useState<ComposeTask[]>([])
  const [viewTaskId, setViewTaskId] = React.useState<string | null>(null)
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({})
  const [regenerating, setRegenerating] = React.useState<{
    taskId: string
    step: ComposeStepName
  } | null>(null)
  const [regenerateError, setRegenerateError] = React.useState<string | null>(null)

  const viewTask =
    (viewTaskId ? tasks.find((task) => task.id === viewTaskId) : undefined) ?? tasks[0] ?? null

  // 轮询:存在 pending/running 任务时每 3s 拉取最新状态,直到进入终态
  const activeTask =
    tasks.find((task) => task.status === 'pending' || task.status === 'running') ?? null

  React.useEffect(() => {
    if (!activeTask) return
    let disposed = false
    let inFlight = false
    const refresh = async (): Promise<void> => {
      if (inFlight || disposed) return
      inFlight = true
      try {
        const latest = await apiOrThrow<ComposeTask>(`/api/ai-video-compose/${activeTask.id}`)
        if (disposed) return
        setTasks((prev) => prev.map((task) => (task.id === latest.id ? latest : task)))
      } catch {
        // 轮询失败静默跳过,下一周期重试
      } finally {
        inFlight = false
      }
    }
    void refresh()
    const timer = setInterval(() => {
      void refresh()
    }, 3000)
    return () => {
      disposed = true
      clearInterval(timer)
    }
  }, [activeTask])

  const handleCreate = async (): Promise<void> => {
    const content = prompt.trim()
    if (!content || creating) return
    const taskModel = model.trim() || 'wan2.5-t2v-plus'
    const requiredModels = composeRequiredPaidModels(taskModel)
    setCreating(true)
    setCreateError(null)
    try {
      const task = await apiOrThrow<ComposeTask>('/api/ai-video-compose', {
        method: 'POST',
        headers: paidConsentHeaders(),
        body: JSON.stringify({ prompt: content, model: model.trim() || undefined }),
      })
      setTasks((prev) => [task, ...prev])
      setViewTaskId(task.id)
      setPrompt('')
    } catch (e) {
      const failure = e as ApiFailure
      if (failure.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
        const modelId = failure.message.match(/「([^」]+)」/)?.[1] ?? 'qwen-plus'
        openPaidConsentFromError(
          failure.errorCode,
          { providerCode: 'dashscope', modelId, requiredModels },
          failure.message,
          undefined,
          () => {
            void handleCreate()
          },
        )
      }
      setCreateError(toUserFriendlyMessage(failure))
    } finally {
      setCreating(false)
    }
  }

  const handleRegenerate = async (taskId: string, step: ComposeStepName): Promise<void> => {
    if (regenerating) return
    const requiredModels = composeRequiredPaidModels('wan2.5-t2v-plus')
    setRegenerating({ taskId, step })
    setRegenerateError(null)
    try {
      const task = await apiOrThrow<ComposeTask>(`/api/ai-video-compose/${taskId}/regenerate`, {
        method: 'POST',
        headers: paidConsentHeaders(),
        body: JSON.stringify({ step }),
      })
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)))
      setViewTaskId(task.id)
    } catch (e) {
      const failure = e as ApiFailure
      if (failure.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
        const modelId = failure.message.match(/「([^」]+)」/)?.[1] ?? 'qwen-plus'
        openPaidConsentFromError(
          failure.errorCode,
          { providerCode: 'dashscope', modelId, requiredModels },
          failure.message,
          undefined,
          () => {
            void handleRegenerate(taskId, step)
          },
        )
      }
      setRegenerateError(toUserFriendlyMessage(failure))
    } finally {
      setRegenerating(null)
    }
  }

  const toggleExpand = (taskId: string, step: ComposeStepName): void => {
    const key = `${taskId}:${step}`
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const failedStep = viewTask
    ? STEP_KEYS.map((key) => viewTask.steps[key]).find((step) => step.status === 'failed')
    : undefined

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <Clapperboard className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {/* 创建区 */}
      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="video-prompt">{t('promptLabel')}</Label>
            <Textarea
              id="video-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t('promptPlaceholder')}
              maxLength={300}
              rows={4}
              className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-50"
            />
            <p className="text-right text-label text-muted-foreground">{prompt.length}/300</p>
          </div>

          <div className="flex flex-col gap-3 min-[480px]:flex-row">
            <div className="min-w-0 flex-1">
              <Input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={t('modelPlaceholder')}
                className="h-9"
                aria-label={t('modelPlaceholder')}
              />
            </div>
            <Button
              onClick={() => {
                void handleCreate()
              }}
              disabled={!prompt.trim() || creating}
              className="gap-1.5"
            >
              {creating ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <Clapperboard className="h-4 w-4" />
              )}
              {creating ? t('creating') : t('createBtn')}
            </Button>
          </div>

          {createError && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.edu-ai.video-compose.error' }}
              variant="danger"
              title={t('error')}
              description={createError}
              closable
              onClose={() => setCreateError(null)}
            />
          )}
        </CardContent>
      </Card>

      {/* 流程展示 */}
      {viewTask && (
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-body font-medium">{viewTask.prompt}</p>
              <StatusPill
                className={cn(
                  'inline-flex items-center rounded-md px-2 py-0.5 text-label',
                  STATUS_BADGE[viewTask.status],
                )}
              >
                {t(STATUS_LABEL_KEY[viewTask.status])}
              </StatusPill>
            </div>
            <p className="mb-3 break-all text-label text-muted-foreground">
              {t('taskId')}: {viewTask.id}
            </p>

            <ol>
              {STEP_KEYS.map((stepKey, index) => {
                const step = viewTask.steps[stepKey]
                const isLast = index === STEP_KEYS.length - 1
                const StepIcon = STEP_ICON[stepKey]
                const StatusIcon = STATUS_ICON[step.status]
                const elapsed = stepElapsedSeconds(step)
                const expandKey = `${viewTask.id}:${stepKey}`
                const isExpanded = Boolean(expanded[expandKey])
                const isRegenerating =
                  regenerating?.taskId === viewTask.id && regenerating.step === stepKey
                return (
                  <li key={stepKey} className="relative flex gap-3 pb-4 last:pb-0">
                    {!isLast && (
                      <span
                        className="absolute left-[15px] top-8 h-[calc(100%-1rem)] w-px bg-line-container"
                        aria-hidden="true"
                      />
                    )}
                    <div
                      className={cn(
                        'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        STATUS_NODE[step.status],
                      )}
                    >
                      <StatusIcon
                        className={cn('h-4 w-4', step.status === 'running' && 'animate-spin')}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="flex items-center gap-1.5 text-body font-medium">
                          <StepIcon className="h-4 w-4 text-muted-foreground" />
                          {t(`step${stepKey.charAt(0).toUpperCase()}${stepKey.slice(1)}`)}
                        </span>
                        <StatusPill
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-0.5 text-label',
                            STATUS_BADGE[step.status],
                          )}
                        >
                          {t(STATUS_LABEL_KEY[step.status])}
                        </StatusPill>
                        {elapsed !== null && (
                          <span className="flex items-center gap-1 text-label text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {t('elapsed')}: {elapsed}s
                          </span>
                        )}
                      </div>

                      {step.status === 'succeeded' && (
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={() => toggleExpand(viewTask.id, stepKey)}
                          className="mt-1 flex items-center gap-0.5 text-label text-primary hover:underline"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                          {t('detail')}
                        </Button>
                      )}

                      {step.status === 'failed' && step.error && (
                        <p className="mt-1 break-words text-label text-rose-600">{step.error}</p>
                      )}
                      {step.status === 'failed' && (
                        <Button
                          size="xs"
                          variant="outline"
                          className="mt-2 gap-1.5 px-2 text-label"
                          disabled={Boolean(regenerating)}
                          onClick={() => {
                            void handleRegenerate(viewTask.id, stepKey)
                          }}
                        >
                          {isRegenerating ? (
                            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          {t('regenerate')}
                        </Button>
                      )}

                      {isExpanded && step.status === 'succeeded' && (
                        <div className="mt-2 rounded-md bg-muted/40 p-3">
                          <StepResultView step={step} />
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>

            {regenerateError && (
              <AiAlert
                ctx={{ channel: 'list', errorCode: 'page.edu-ai.video-compose.error' }}
                variant="danger"
                title={t('error')}
                description={regenerateError}
                closable
                onClose={() => setRegenerateError(null)}
                className="mt-3"
              />
            )}
            {viewTask.status === 'failed' && !regenerateError && (
              <AiAlert
                ctx={{ channel: 'list', errorCode: 'page.edu-ai.video-compose.error' }}
                variant="danger"
                title={t('error')}
                description={failedStep?.error ?? t('error')}
                className="mt-3"
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* 历史任务(会话态) */}
      <Card>
        <CardContent className="min-[640px]:p-3 p-3">
          {tasks.length === 0 ? (
            <Empty
              icon={Clapperboard}
              title={t('noTasks')}
              action={
                <AiAssistButton
                  ctx={{ channel: 'list', errorCode: 'eduAi.videoCompose_noTasks' }}
                />
              }
            />
          ) : (
            <ul className="space-y-1">
              {tasks.map((task) => {
                const TaskStatusIcon = STATUS_ICON[task.status]
                const isViewing = viewTask?.id === task.id
                return (
                  <li key={task.id}>
                    <TapTarget
                      type="button"
                      onClick={() => setViewTaskId(task.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-accent',
                        isViewing && 'bg-accent',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line-container',
                          STATUS_NODE[task.status],
                        )}
                      >
                        <TaskStatusIcon
                          className={cn('h-3.5 w-3.5', task.status === 'running' && 'animate-spin')}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 block text-body">{task.prompt}</span>
                        <span className="block text-label text-muted-foreground">
                          {t('taskId')}: {task.id}
                        </span>
                      </span>
                      <StatusPill
                        className={cn(
                          'shrink-0 rounded-md px-2 py-0.5 text-label',
                          STATUS_BADGE[task.status],
                        )}
                      >
                        {t(STATUS_LABEL_KEY[task.status])}
                      </StatusPill>
                    </TapTarget>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
