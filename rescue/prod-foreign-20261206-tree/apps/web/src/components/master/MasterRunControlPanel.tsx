// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 运行控制面板（2026-11-28 按本机 TRAE 宝实机改为浅色）。
 *
 * 只调用显式 HTTP 控制面 `/api/master/runs/{runId}/pause|resume|talk|stop`，
 * 不复制 agent_ops 的执行逻辑，也不在前端伪造运行状态。控制面只作用于当前
 * AI 服务进程内的 single run；这一点直接写在界面上，避免把“提交成功”误读成
 * “跨实例一定能暂停”。
 */
'use client'

import { useEffect, useState, type FormEvent } from 'react'

interface RunControlResult {
  outcome?: string
  runStatus?: string
  checkpointId?: string | null
  detail?: string | null
  [key: string]: unknown
}

interface ControlReply {
  code?: number
  message?: string
  detail?: { code?: string; message?: string }
  data?: RunControlResult
}

type Action = 'pause' | 'resume' | 'stop'

const ACTION_LABELS: Record<Action, string> = {
  pause: '暂停',
  resume: '继续',
  stop: '停止',
}

const ACTION_STYLES: Record<Action, string> = {
  pause: 'border-master-gold-soft bg-master-gold-soft text-master-gold hover:bg-master-gold-soft',
  resume:
    'border-master-green-soft bg-master-green-soft text-master-green hover:bg-master-green-soft',
  stop: 'border-master-red-soft bg-master-red-soft text-master-red hover:bg-master-red-soft',
}

interface MasterRunControlPanelProps {
  masterName?: string
  /** 嵌进「我的任务」时不再撑满整页，只画一块紧凑控制卡。 */
  compact?: boolean
  /** 从任务卡片点「控制」时直接把编号带进来，用户不需要复制粘贴。 */
  initialRunId?: string
}

function describeResult(result: RunControlResult) {
  const outcome = String(result.outcome ?? result.runStatus ?? '')
  const outcomeText: Record<string, string> = {
    paused: '已暂停，它会停在下一个检查点。',
    already_paused: '它本来就是暂停着的。',
    resumed: '已经继续跑起来了。',
    stopped: '已经停下。',
    stopped_hard: '已经强制停下。',
    steered: '话已经带到了，下一轮它会看到。',
    paused_requested: '暂停请求已收到，会在下一个检查点停下。',
    already_terminal: '这条任务已经结束，不能再操作。',
    not_running: '它现在没在跑。',
    unknown_session: '没找到这条任务。',
    forbidden: '这条任务不归你管。',
    checkpoint_unavailable: '暂停收到了，但恢复点没保住，需要人工看一下。',
    no_checkpoint: '没有可恢复的暂停点。',
    not_paused: '它现在不在暂停状态。',
    owner_unverifiable: '归属判不清，先人工确认。',
    needs_confirmation: '上一轮有副作用，需要确认后才能继续。',
    resume_failed: '继续失败了，稍后再试。',
  }
  return outcomeText[outcome] || result.detail || '操作已经生效。'
}

export function MasterRunControlPanel({
  masterName = '总管',
  compact = false,
  initialRunId = '',
}: MasterRunControlPanelProps) {
  const [runId, setRunId] = useState(initialRunId)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<Action | 'talk' | null>(null)
  const [result, setResult] = useState<RunControlResult | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!initialRunId) return
    setRunId(initialRunId)
    setResult(null)
    setError('')
  }, [initialRunId])

  async function call(action: Action | 'talk', body?: Record<string, unknown>) {
    const id = runId.trim()
    if (!id || busy) return
    setBusy(action)
    setError('')
    setResult(null)
    try {
      const response = await fetch(`/api/master/runs/${encodeURIComponent(id)}/${action}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      const payload = (await response.json().catch(() => ({}))) as ControlReply
      if (!response.ok || payload.code !== 0 || !payload.data) {
        const code = payload.detail?.code || payload.message || `HTTP ${response.status}`
        const text = payload.detail?.message || payload.message || '控制请求失败'
        throw new Error(`${code}: ${text}`)
      }
      setResult(payload.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '控制请求失败')
    } finally {
      setBusy(null)
    }
  }

  async function talk(event: FormEvent) {
    event.preventDefault()
    const text = message.trim()
    if (!text) return
    await call('talk', { message: text })
    setMessage('')
  }

  return (
    <section
      className={
        compact
          ? 'rounded-xl border border-master-soft-4 bg-master-surface p-4'
          : 'flex h-full min-h-0 flex-col bg-master-surface'
      }
    >
      <header className={compact ? '' : 'shrink-0 border-b border-master-soft-4 px-7 py-6'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              className={
                compact
                  ? 'text-size-strong font-semibold leading-6 text-master-ink'
                  : 'text-size-headline font-semibold leading-8 text-master-ink'
              }
            >
              {compact ? '精确控制某条任务' : '任务运行'}
            </h2>
            <p
              className={
                compact
                  ? 'mt-1 text-size-caption leading-5 text-master-ink-subtle'
                  : 'mt-1 max-w-[760px] text-size-body-sm leading-6 text-master-ink-subtle'
              }
            >
              {`卡住的任务，可以让${masterName}暂停、继续，或者补一句话。`}
            </p>
          </div>
          <span className="rounded-md border border-master-line-2 px-2.5 py-1 text-size-caption text-master-ink-subtle">
            只影响当前这条任务
          </span>
        </div>
      </header>

      <div className={compact ? 'mt-3' : 'min-h-0 flex-1 overflow-y-auto px-7 py-6'}>
        <div className={compact ? '' : 'w-full max-w-[820px]'}>
          <label
            htmlFor="master-run-id"
            className="mb-1.5 block text-size-label text-master-ink-subtle"
          >
            任务编号
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              value={runId}
              onChange={(event) => setRunId(event.target.value)}
              placeholder="粘贴任务编号"
              id="master-run-id"
              aria-label="runId"
              className="min-w-0 flex-1 rounded-md border border-master-line-2 bg-master-canvas px-3 py-2.5 text-size-label text-master-ink-muted outline-none placeholder:text-master-ink-faint focus:border-master-ink-faint"
            />
            {(Object.keys(ACTION_LABELS) as Action[]).map((action) => (
              <button
                key={action}
                type="button"
                disabled={!runId.trim() || busy !== null}
                onClick={() => void call(action)}
                className={`rounded-md border px-3.5 py-2.5 text-size-label font-medium transition disabled:opacity-25 ${ACTION_STYLES[action]}`}
              >
                {busy === action ? '处理中' : ACTION_LABELS[action]}
              </button>
            ))}
          </div>

          <form onSubmit={talk} className={compact ? 'mt-4' : 'mt-6'}>
            <label
              htmlFor="master-run-talk"
              className="mb-1.5 block text-size-label text-master-ink-subtle"
            >
              给它补一句话
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="例如：先别改样式，把接口接上"
                id="master-run-talk"
                aria-label="中途提示"
                maxLength={8000}
                className="min-w-0 flex-1 rounded-md border border-master-line-2 bg-master-canvas px-3 py-2.5 text-size-body-sm text-master-ink-muted outline-none placeholder:text-master-ink-faint focus:border-master-ink-faint"
              />
              <button
                type="submit"
                disabled={!runId.trim() || !message.trim() || busy !== null}
                className="rounded-md border border-master-line bg-master-surface px-3.5 py-2.5 text-size-label font-medium text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-25"
              >
                {busy === 'talk' ? '发送中' : '发送'}
              </button>
            </div>
          </form>

          {error && (
            <p className="mt-5 rounded-md border border-[#e8c9b4] bg-master-orange-soft px-3.5 py-2.5 text-size-label leading-5 text-master-orange">
              {error}
            </p>
          )}
          {result && (
            <div className="mt-5 rounded-xl border border-master-green-soft bg-master-green-soft px-4 py-3 text-size-body-sm text-master-green">
              <p data-testid="run-control-result" className="font-medium">
                {describeResult(result)}
              </p>
            </div>
          )}

          <p
            className={`${compact ? 'mt-5' : 'mt-7'} border-t border-master-soft-3 pt-3 text-size-label leading-5 text-master-ink-faint`}
          >
            任务已经结束、或者不在这台机器上跑时，会直接告诉你原因，不会把“提交成功”当成“已经暂停”。
          </p>
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
