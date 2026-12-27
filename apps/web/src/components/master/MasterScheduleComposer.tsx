// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 定时任务新建表单（2026-12-11 立）。
 *
 * 背景：定时任务的「建」原本只在总管对话里——控制台有列表却没入口，属于
 * 「能看不能加」。这里把确定性字段显式化：写清内容、选一种触发方式、
 * 可选指派给某个智能体到点干活。
 *
 * 纪律：
 * - 语义校验不在前端复刻：触发三选一、dispatchTo 与工作流互斥、每人 20 条配额
 *   全在 ai-service 的工具层，前端只做「必填项没填就别发请求」。
 * - 错误原样显示上游 message，不把「配额满」「调度器不可用」翻译成同一句「失败了」。
 * - 2026-12-19 拆分：纯转换/文案映射进 master-schedule-composer-model，
 *   触发与智能体两块表单进 MasterScheduleComposerFields，本文件只留状态与提交。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import { TapTarget, Button, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@ihui/api-client'

import { masterApi } from './master-api'
import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'
import { ScheduleAgentFields, ScheduleTriggerFields } from './MasterScheduleComposerFields'
import {
  SCHEDULE_FIELD_CLASS,
  draftOf,
  scheduleErrorHint,
  type ScheduleDraft,
  type ScheduleTranslator,
  type TriggerKind,
} from './master-schedule-composer-model'

export function MasterScheduleComposer({
  onCreated,
  onCancel,
  initial,
}: {
  onCreated: () => void
  onCancel: () => void
  /** 传了就是「改这一条」，不传是「新建一条」。 */
  initial?: ScheduleDraft | null
}) {
  const t = useTranslations('masterSchedule')
  const tr = t as unknown as ScheduleTranslator
  const seed = React.useMemo(() => (initial ? draftOf(initial) : null), [initial])
  const isEdit = Boolean(initial)
  const textRef = React.useRef<HTMLTextAreaElement>(null)
  // 新建/编辑表单展开后直接把光标放进要写的那一栏，少按一次 Tab。
  React.useEffect(() => {
    textRef.current?.focus()
  }, [])
  const [text, setText] = React.useState(seed?.text ?? '')
  const [kind, setKind] = React.useState<TriggerKind>(seed?.kind ?? 'daily')
  const [dailyAt, setDailyAt] = React.useState(seed?.dailyAt ?? '09:00')
  const [minutes, setMinutes] = React.useState(seed?.minutes ?? '60')
  const [at, setAt] = React.useState(seed?.at ?? '')
  const [agent, setAgent] = React.useState(seed?.agent ?? '')
  const [task, setTask] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  /**
   * 智能体名建议（2026-12-11）：自由输入容易把名字打歪，到点派活会静默找不到人。
   * 从注册表拉当前账号的智能体清单做 datalist 建议，输入框仍可自由填——
   * 工作台/自定义角色不在 definitions 里时不该被挡住。
   */
  const [agentNames, setAgentNames] = React.useState<string[]>([])

  React.useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const payload = await masterApi<{ items?: Array<{ name?: string; displayName?: string }> }>(
          '/api/agent-registry/definitions?mine=1&limit=100',
        )
        const names = (payload.items ?? [])
          .map((item) => (item.displayName || item.name || '').trim())
          .filter(Boolean)
        if (alive) setAgentNames(Array.from(new Set(names)))
      } catch {
        // 建议拉不到就退化成自由输入，不挡建任务
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const submit = React.useCallback(async () => {
    // 编辑时允许只改时间（文案留空就是「别动原来那句」）；新建必须有内容。
    if (!text.trim() && !isEdit) {
      toast.error(t('toastNeedText'))
      return
    }
    const payload: Record<string, unknown> = {}
    if (text.trim()) payload.text = text.trim()
    if (kind === 'always') {
      const targetAgentForAlways = agent.trim()
      if (!seed?.isWorkflow && !targetAgentForAlways) {
        toast.error(t('toastNeedAgentForAlways'))
        return
      }
      payload.everyMinutes = ALWAYS_ON_INTERVAL_MINUTES
      if (!isEdit) payload.startNow = true
    } else if (kind === 'daily') {
      if (!/^\d{1,2}:\d{2}$/.test(dailyAt)) {
        toast.error(t('toastTimeFormat'))
        return
      }
      payload.dailyAt = dailyAt
    } else if (kind === 'interval') {
      const value = Number(minutes)
      if (!Number.isFinite(value) || value < 5 || value > 1440) {
        toast.error(t('toastIntervalRange'))
        return
      }
      payload.everyMinutes = Math.round(value)
    } else {
      if (!at) {
        toast.error(t('toastNoTime'))
        return
      }
      const parsed = new Date(at)
      if (Number.isNaN(parsed.getTime())) {
        toast.error(t('toastBadTime'))
        return
      }
      payload.at = parsed.toISOString()
    }
    const targetAgent = agent.trim()
    if (seed?.isWorkflow) {
      // 工作流条目的编排留在原处：这一层不动 dispatchTo / task / mode。
    } else if (targetAgent) {
      payload.dispatchTo = targetAgent
      payload.task = task.trim() || text.trim() || seed?.text || ''
    } else if (isEdit && initial?.kind === 'dispatch') {
      // 原本是派活，智能体名被清空 = 明确改回「只提醒我」。
      payload.dispatchTo = ''
    }
    setBusy(true)
    try {
      const body = await fetchApi<unknown>(
        isEdit && initial
          ? `/api/master/schedule/${encodeURIComponent(initial.taskId)}`
          : '/api/master/schedule',
        {
          method: isEdit ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        },
      )
      if (!body.success) {
        toast.error(isEdit ? t('toastEditFail') : t('toastCreateFail'), {
          description: scheduleErrorHint(
            body.status ?? 0,
            {
              message: body.error,
              errorCode: body.errorCode,
            },
            tr,
          ),
        })
        return
      }
      if (isEdit) {
        toast.success(t('toastUpdated'))
      } else if (kind === 'always' && targetAgent) {
        toast.success(t('toastAlwaysStarted', { name: targetAgent }), {
          description: t('toastAlwaysStartedDesc', { minutes: ALWAYS_ON_INTERVAL_MINUTES }),
        })
      } else {
        toast.success(
          targetAgent ? t('toastScheduledAgent', { name: targetAgent }) : t('toastScheduledRemind'),
        )
      }
      onCreated()
    } catch {
      toast.error(isEdit ? t('toastEditFail') : t('toastCreateFail'), {
        description: t('toastNetworkDesc'),
      })
    } finally {
      setBusy(false)
    }
  }, [text, kind, dailyAt, minutes, at, agent, task, onCreated, isEdit, initial, seed])

  return (
    <div className="space-y-2.5 px-3 py-3">
      {isEdit && initial ? (
        <p className="truncate text-size-badge text-master-gold">
          {t('editing', { label: initial.text || initial.target || initial.taskId })}
        </p>
      ) : null}
      <div className="space-y-1">
        <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-text">
          {kind === 'always' ? t('labelAlwaysTask') : t('labelRemind')}
        </label>
        <Textarea
          id="schedule-text"
          ref={textRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder={kind === 'always' ? t('placeholderAlways') : t('placeholderRemind')}
          className={cn(SCHEDULE_FIELD_CLASS, 'resize-none leading-5')}
        />
      </div>

      <ScheduleTriggerFields
        kind={kind}
        onKind={setKind}
        dailyAt={dailyAt}
        onDailyAt={setDailyAt}
        minutes={minutes}
        onMinutes={setMinutes}
        at={at}
        onAt={setAt}
      />

      {seed?.isWorkflow ? (
        <p className="text-size-badge leading-4 text-master-ink-subtle">
          {t('workflowNote', { target: initial?.target || t('workflowTargetFallback') })}
        </p>
      ) : (
        <ScheduleAgentFields
          kind={kind}
          agent={agent}
          onAgent={setAgent}
          task={task}
          onTask={setTask}
          agentNames={agentNames}
          editDispatchTarget={isEdit && initial?.kind === 'dispatch' ? initial.target : null}
        />
      )}

      <div className="flex items-center justify-end gap-2 pt-0.5">
        <TapTarget
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-md px-2.5 py-1 text-size-label text-master-ink-muted hover:bg-master-soft disabled:opacity-40"
        >
          {t('cancel')}
        </TapTarget>
        <Button
          variant="bare"
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="h-auto inline-flex items-center gap-1 rounded-md bg-master-gold px-2.5 py-1 text-size-label font-medium text-master-surface hover:opacity-90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
          {isEdit ? t('saveEdit') : t('saveCreate')}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠