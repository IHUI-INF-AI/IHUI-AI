// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check, Copy, Download, FileText, ListTodo, RefreshCw, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { voiceSttFromBlob } from '@ihui/api-client'
import { Input, Loading, Button } from '@ihui/ui-react'
import { isSttFailureText } from '@/components/chat/stt-failure'
import { toast } from '@/components/common'
import { useCopyFeedback } from '@/hooks/use-copy-feedback'
import { fetchApi, fetchRaw } from '@/lib/api'
import { downloadBlob } from '@/lib/download'
import { isMeetingMinutesSource, previewExtOf, previewKindOf } from '@/lib/file-preview-kind'
import { cn } from '@/lib/utils'
import { useWebAuthStore } from '@/stores/auth-store'
import { isFutureTodoDateTime, suggestTodoDateTime } from './meeting-minutes-todo'

/**
 * 会议纪要面板(2026-12-26 立)。
 *
 * 统一文件查看器里的会议纪要入口：
 *  - 会议录音(m4a/mp3/wav/aac/flac ≤25MB)先走既有 STT 转写，再把转写稿送纪要接口；
 *  - 可提取正文的文档直接上传服务端提正文并整理纪要；
 *  - 结构化结果可预览、复制 Markdown、导出真实 OOXML Word。
 */

// STT 端点策略与 voice-note.tsx / voice-input.tsx 逐字一致(同源代理优先)
const STT_ENDPOINT =
  typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_AI_SERVICE_URL
    ? process.env.NEXT_PUBLIC_AI_SERVICE_URL
    : '/api/voice/stt'
const MAX_AUDIO_BYTES = 25 * 1024 * 1024
const MAX_DOC_BYTES = 20 * 1024 * 1024

export interface MeetingMinutesActionItem {
  task: string
  owner: string
  dueDate: string
}

export interface MeetingMinutesSpeaker {
  name: string
  role?: string
  points: string[]
}

export interface MeetingMinutesTopic {
  heading: string
  timeRange?: string
  summary?: string
  points: string[]
}

export interface MeetingMinutes {
  title: string
  overview: string
  speakers?: MeetingMinutesSpeaker[]
  topics: MeetingMinutesTopic[]
  decisions: string[]
  actionItems: MeetingMinutesActionItem[]
  risks: string[]
}

interface MinutesResponse {
  minutes: MeetingMinutes
  model: string | null
  usage: unknown
  extractedChars: number
  truncated: boolean
}

interface MeetingMinutesPanelProps {
  file: Blob
  name: string
  className?: string
  onClose?: () => void
}

type MinutesPhase = 'idle' | 'transcribing' | 'generating' | 'done'

function safeMinutesFileName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return cleaned || '会议纪要'
}

function minutesToMarkdown(
  minutes: MeetingMinutes,
  labels: {
    overview: string
    speakers: string
    topics: string
    decisions: string
    actionItems: string
    risks: string
    owner: string
    due: string
  },
): string {
  const blocks: string[] = [`# ${minutes.title || '会议纪要'}`]
  if (minutes.overview) blocks.push(`## ${labels.overview}\n\n${minutes.overview}`)
  const speakers = minutes.speakers ?? []
  if (speakers.length > 0) {
    const speakerBlocks = speakers
      .map((speaker) => {
        const points = speaker.points.map((point) => `- ${point}`).join('\n')
        const label = speaker.role ? `${speaker.name}（${speaker.role}）` : speaker.name
        return points ? `### ${label}\n${points}` : `### ${label}`
      })
      .join('\n\n')
    blocks.push(`## ${labels.speakers}\n\n${speakerBlocks}`)
  }
  if (minutes.topics.length > 0) {
    const topicBlocks = minutes.topics
      .map((topic) => {
        const title = topic.timeRange ? `[${topic.timeRange}] ${topic.heading}` : topic.heading
        const summary = topic.summary ? `${topic.summary}\n` : ''
        const points = topic.points.map((point) => `- ${point}`).join('\n')
        return [title, summary, points].filter(Boolean).join('\n')
      })
      .join('\n\n')
    blocks.push(`## ${labels.topics}\n\n${topicBlocks}`)
  }
  if (minutes.decisions.length > 0) {
    blocks.push(
      `## ${labels.decisions}\n\n${minutes.decisions.map((item, i) => `${i + 1}. ${item}`).join('\n')}`,
    )
  }
  if (minutes.actionItems.length > 0) {
    blocks.push(
      `## ${labels.actionItems}\n\n${minutes.actionItems
        .map(
          (item, i) =>
            `${i + 1}. ${item.task}（${labels.owner}${item.owner}；${labels.due}${item.dueDate}）`,
        )
        .join('\n')}`,
    )
  }
  if (minutes.risks.length > 0) {
    blocks.push(`## ${labels.risks}\n\n${minutes.risks.map((item) => `- ${item}`).join('\n')}`)
  }
  return blocks.join('\n\n')
}

export function MeetingMinutesPanel({ file, name, className, onClose }: MeetingMinutesPanelProps) {
  const t = useTranslations('docs.projectFiles')
  const token = useWebAuthStore((state) => state.token)
  const sourceKind = isMeetingMinutesSource(name)
    ? previewKindOf(previewExtOf(name)) === 'audio'
      ? 'audio'
      : 'document'
    : 'unsupported'

  const [topic, setTopic] = React.useState('')
  const [phase, setPhase] = React.useState<MinutesPhase>('idle')
  const [transcript, setTranscript] = React.useState('')
  const [result, setResult] = React.useState<MinutesResponse | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [exporting, setExporting] = React.useState(false)
  /** 正在确认提醒时间的行动项下标；null = 没有展开的时间选择。 */
  const [todoDraft, setTodoDraft] = React.useState<{ index: number; at: string } | null>(null)
  const [todoBusy, setTodoBusy] = React.useState<number | null>(null)
  const [todoDone, setTodoDone] = React.useState<Record<number, boolean>>({})
  const [todoError, setTodoError] = React.useState<string | null>(null)
  const { copied, copy: copyFeedback, reset: resetCopied } = useCopyFeedback()
  const requestSeq = React.useRef(0)

  const busy = phase === 'transcribing' || phase === 'generating'

  React.useEffect(() => {
    requestSeq.current += 1
    setTopic('')
    setPhase('idle')
    setTranscript('')
    setResult(null)
    setError(null)
    setExporting(false)
    setTodoDraft(null)
    setTodoBusy(null)
    setTodoDone({})
    setTodoError(null)
    resetCopied()
    // 只在文件身份变化时重置
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, name])

  React.useEffect(() => {
    return () => {
      requestSeq.current += 1
    }
  }, [])

  const requestMinutes = React.useCallback(
    async (audioTranscript?: string): Promise<MinutesResponse> => {
      const hintTitle = topic.trim()
      const res =
        sourceKind === 'audio'
          ? await fetchApi<MinutesResponse>('/api/office/minutes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                transcript: audioTranscript ?? '',
                title: hintTitle || undefined,
              }),
              timeoutMs: 180_000,
            })
          : await (async () => {
              const form = new FormData()
              if (hintTitle) form.append('title', hintTitle)
              form.append('file', file, name)
              return fetchApi<MinutesResponse>('/api/office/minutes', {
                method: 'POST',
                body: form,
                timeoutMs: 180_000,
              })
            })()
      if (!res.success) throw new Error(res.error || 'MINUTES_REQUEST_FAILED')
      return res.data
    },
    [file, name, sourceKind, topic],
  )

  const run = React.useCallback(async () => {
    if (sourceKind === 'unsupported') {
      setError(t('minutesUnsupported'))
      return
    }
    if (sourceKind === 'audio' && file.size > MAX_AUDIO_BYTES) {
      setError(t('minutesAudioTooLarge'))
      return
    }
    if (sourceKind === 'document' && file.size > MAX_DOC_BYTES) {
      setError(t('aiTooLarge'))
      return
    }
    const seq = ++requestSeq.current
    setError(null)
    setResult(null)
    setTranscript('')
    resetCopied()
    setTodoDraft(null)
    setTodoBusy(null)
    setTodoDone({})
    setTodoError(null)
    setPhase(sourceKind === 'audio' ? 'transcribing' : 'generating')
    try {
      let audioTranscript = ''
      if (sourceKind === 'audio') {
        try {
          audioTranscript = await voiceSttFromBlob({
            blob: file,
            filename: name,
            mimeType: file.type || 'application/octet-stream',
            // 空字符串让服务端自动识别会议语种（转写端点默认值为 zh）
            language: '',
            aiServiceUrl: STT_ENDPOINT,
            token: token ?? undefined,
          })
        } catch {
          throw new Error(t('minutesSttFailed'))
        }
        if (seq !== requestSeq.current) return
        if (isSttFailureText(audioTranscript)) throw new Error(t('minutesSttFailed'))
        audioTranscript = audioTranscript.trim()
        if (!audioTranscript) throw new Error(t('minutesEmpty'))
        setTranscript(audioTranscript)
        setPhase('generating')
      }
      const data = await requestMinutes(sourceKind === 'audio' ? audioTranscript : undefined)
      if (seq !== requestSeq.current) return
      setResult(data)
      setPhase('done')
    } catch (err) {
      if (seq !== requestSeq.current) return
      const message = err instanceof Error ? err.message : ''
      setPhase('idle')
      setError(message && !/^(AI_|MINUTES_)/.test(message) ? message : t('minutesFailed'))
    }
  }, [file, name, requestMinutes, resetCopied, sourceKind, t, token])

  const copy = async () => {
    if (!result) return
    await copyFeedback(
      minutesToMarkdown(result.minutes, {
        overview: t('minutesOverview'),
        speakers: t('minutesSpeakers'),
        topics: t('minutesTopics'),
        decisions: t('minutesDecisions'),
        actionItems: t('minutesActionItems'),
        risks: t('minutesRisks'),
        owner: t('minutesOwner', { value: '' }),
        due: t('minutesDue', { value: '' }),
      }),
    )
  }

  const exportWord = async () => {
    if (!result || exporting) return
    setExporting(true)
    try {
      const blob = await fetchRaw('/api/office/minutes/docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minutes: result.minutes }),
      })
      downloadBlob(blob, `${safeMinutesFileName(result.minutes.title)}.docx`)
      toast.success(t('minutesExported'))
    } catch {
      toast.error(t('minutesExportFailed'))
    } finally {
      setExporting(false)
    }
  }

  const openTodo = (index: number, item: MeetingMinutesActionItem) => {
    if (todoDone[index]) return
    setTodoError(null)
    setTodoDraft({ index, at: suggestTodoDateTime(item.dueDate) })
  }

  /**
   * 把行动项写成总管的一次性提醒（复用 /api/master/schedule，不另建待办表）。
   * 到点由总管在会话/绑定 IM 里提醒；失败时把原因留在行动项下方，不吞掉。
   */
  const submitTodo = async (index: number, item: MeetingMinutesActionItem) => {
    if (!result || !todoDraft || todoDraft.index !== index || todoBusy !== null) return
    if (!todoDraft.at) {
      setTodoError(t('minutesTodoTimeRequired'))
      return
    }
    if (!isFutureTodoDateTime(todoDraft.at)) {
      setTodoError(t('minutesTodoTimePast'))
      return
    }
    setTodoError(null)
    setTodoBusy(index)
    try {
      const when = new Date(todoDraft.at)
      const body = {
        title: t('minutesTodoTitle', { task: item.task }).trim().slice(0, 80),
        text: t('minutesTodoReminder', {
          task: item.task,
          owner: item.owner,
          due: item.dueDate,
          title: result.minutes.title,
        })
          .trim()
          .slice(0, 2000),
        at: when.toISOString(),
      }
      const res = await fetchApi<unknown>('/api/master/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.success) {
        const code = res.errorCode ?? ''
        if (code === 'SCHEDULE_QUOTA_REACHED') setTodoError(t('minutesTodoQuota'))
        else if (code === 'SCHEDULER_UNAVAILABLE' || code === 'SCHEDULE_LOGIN_REQUIRED') {
          setTodoError(t('minutesTodoUnavailable'))
        } else setTodoError(t('minutesTodoFailed'))
        return
      }
      setTodoDone((prev) => ({ ...prev, [index]: true }))
      setTodoDraft(null)
      toast.success(t('minutesTodoAddedToast'))
    } catch {
      setTodoError(t('minutesTodoFailed'))
      toast.error(t('minutesTodoFailed'))
    } finally {
      setTodoBusy(null)
    }
  }

  if (sourceKind === 'unsupported') {
    return (
      <div
        data-testid="meeting-minutes-panel"
        className={cn(
          'font-[weight:inherit] rounded-xl bg-muted/30 p-4 text-body text-muted-foreground',
          className,
        )}
      >
        {t('minutesUnsupported')}
      </div>
    )
  }

  const minutes = result?.minutes ?? null

  return (
    <section
      data-testid="meeting-minutes-panel"
      aria-label={t('minutesTitle')}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-xl bg-gradient-to-b from-violet-50/80 via-background to-background dark:from-violet-950/30',
        className,
      )}
    >
      <header className="flex items-start justify-between gap-2 px-3 py-2.5">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 rounded-lg bg-violet-600 p-1.5 text-white shadow-elevation-sm">
            <FileText className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h3 className="section-title-sm leading-5">{t('minutesTitle')}</h3>
            <p className="truncate text-size-caption text-muted-foreground">{name}</p>
          </div>
        </div>
        {onClose ? (
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            className="text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label={t('aiClose')}
            onClick={onClose}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {phase === 'idle' && !minutes ? (
          <div className="space-y-2.5 rounded-lg bg-background/70 p-3">
            <p className="font-[weight:inherit] text-label leading-relaxed text-muted-foreground">
              {t('minutesHint')}
            </p>
            <Input
              data-testid="meeting-minutes-title"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={120}
              placeholder={t('minutesTopicPlaceholder')}
              className="font-[weight:inherit] h-auto w-full rounded-md border border-line-container bg-background px-2.5 py-1.5 text-label shadow-none outline-none placeholder:text-muted-foreground focus:border-violet-500"
            />
            <Button
              data-testid="meeting-minutes-start"
              variant="brand-ai"
              type="button"
              className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-size-caption font-medium"
              onClick={() => void run()}
            >
              <Sparkles className="h-3 w-3" />
              {sourceKind === 'audio' ? t('minutesStartAudio') : t('minutesStart')}
            </Button>
          </div>
        ) : null}

        {busy ? (
          <div
            data-testid="meeting-minutes-loading"
            className="font-[weight:inherit] flex items-center gap-2 rounded-lg p-3 text-label text-muted-foreground"
          >
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            {phase === 'transcribing' ? t('minutesTranscribing') : t('minutesGenerating')}
          </div>
        ) : null}

        {error ? (
          <div
            data-testid="meeting-minutes-error"
            className="font-[weight:inherit] rounded-lg bg-destructive/5 p-3 text-label text-destructive"
          >
            <p>{error}</p>
            <Button
              variant="outline"
              type="button"
              className="mt-2 rounded-md px-2 py-1 text-size-caption hover:bg-destructive/10"
              onClick={() => void run()}
            >
              {t('retry')}
            </Button>
          </div>
        ) : null}

        {transcript ? (
          <details
            data-testid="meeting-minutes-transcript"
            className="rounded-lg bg-background/70 p-2.5 text-label"
          >
            <summary className="cursor-pointer text-size-caption text-muted-foreground">
              {t('minutesTranscript')}
            </summary>
            <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">
              {transcript}
            </p>
          </details>
        ) : null}

        {minutes ? (
          <div data-testid="meeting-minutes-result" className="space-y-3">
            <div className="rounded-xl bg-background p-3 shadow-elevation-sm">
              <h4 className="text-body font-semibold">{minutes.title}</h4>
              {minutes.overview ? (
                <p className="mt-1.5 text-label leading-relaxed text-muted-foreground">
                  {minutes.overview}
                </p>
              ) : null}
            </div>

            {(minutes.speakers ?? []).length > 0 ? (
              <section
                data-testid="meeting-minutes-speakers"
                className="rounded-xl bg-background p-3 shadow-elevation-sm"
              >
                <h5 className="text-size-caption font-semibold text-foreground">
                  {t('minutesSpeakers')}
                </h5>
                <div className="mt-2 space-y-2.5">
                  {(minutes.speakers ?? []).map((speaker, index) => (
                    <div key={`${speaker.name}-${index}`}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-label font-medium">{speaker.name}</span>
                        {speaker.role ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-size-caption text-muted-foreground">
                            {speaker.role}
                          </span>
                        ) : null}
                      </div>
                      {speaker.points.length > 0 ? (
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-label leading-relaxed text-muted-foreground">
                          {speaker.points.map((point, pointIndex) => (
                            <li key={pointIndex}>{point}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {minutes.topics.length > 0 ? (
              <section className="rounded-xl bg-background p-3 shadow-elevation-sm">
                <h5 className="text-size-caption font-semibold text-foreground">
                  {t('minutesTopics')}
                </h5>
                <div className="mt-2 space-y-2.5">
                  {minutes.topics.map((item, index) => (
                    <div key={`${item.heading}-${index}`}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.timeRange ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-size-caption tabular-nums text-muted-foreground">
                            {item.timeRange}
                          </span>
                        ) : null}
                        <p className="text-label font-medium">{item.heading}</p>
                      </div>
                      {item.summary ? (
                        <p className="mt-1 text-size-caption leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      ) : null}
                      {item.points.length > 0 ? (
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-label leading-relaxed text-muted-foreground">
                          {item.points.map((point, pointIndex) => (
                            <li key={pointIndex}>{point}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {minutes.decisions.length > 0 ? (
              <section className="rounded-xl bg-background p-3 shadow-elevation-sm">
                <h5 className="text-size-caption font-semibold text-foreground">
                  {t('minutesDecisions')}
                </h5>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-label leading-relaxed text-muted-foreground">
                  {minutes.decisions.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ol>
              </section>
            ) : null}

            {minutes.actionItems.length > 0 ? (
              <section className="rounded-xl bg-background p-3 shadow-elevation-sm">
                <h5 className="text-size-caption font-semibold text-foreground">
                  {t('minutesActionItems')}
                </h5>
                <ol className="mt-2 space-y-2">
                  {minutes.actionItems.map((item, index) => (
                    <li
                      key={`${item.task}-${index}`}
                      className="rounded-lg border border-line-container p-2 text-label"
                    >
                      <p className="font-medium leading-relaxed">{item.task}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-caption text-muted-foreground">
                        <span className="rounded bg-muted px-1.5 py-0.5">
                          {t('minutesOwner', { value: item.owner })}
                        </span>
                        <span className="rounded bg-muted px-1.5 py-0.5">
                          {t('minutesDue', { value: item.dueDate })}
                        </span>
                        {todoDone[index] ? (
                          <span
                            data-testid={`meeting-minutes-todo-done-${index}`}
                            className="ml-auto inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5"
                          >
                            <Check className="h-3 w-3" />
                            {t('minutesTodoAdded')}
                            <a
                              href="/master?view=schedule"
                              className="underline underline-offset-2 hover:text-foreground"
                            >
                              {t('minutesTodoView')}
                            </a>
                          </span>
                        ) : (
                          <Button
                            data-testid={`meeting-minutes-todo-${index}`}
                            variant="outline"
                            type="button"
                            className="ml-auto inline-flex items-center gap-1 rounded border border-line-divider px-2 py-1 hover:bg-muted"
                            onClick={() => openTodo(index, item)}
                          >
                            <ListTodo className="h-3 w-3" />
                            {t('minutesTodoAdd')}
                          </Button>
                        )}
                      </div>
                      {todoDraft?.index === index && !todoDone[index] ? (
                        <div
                          data-testid={`meeting-minutes-todo-form-${index}`}
                          className="mt-2 rounded-md border border-dashed border-line-container p-2"
                        >
                          <label
                            htmlFor={`meeting-minutes-todo-at-${index}`}
                            className="block text-size-caption text-muted-foreground"
                          >
                            {t('minutesTodoHint')}
                          </label>
                          <Input
                            id={`meeting-minutes-todo-at-${index}`}
                            data-testid={`meeting-minutes-todo-at-${index}`}
                            type="datetime-local"
                            value={todoDraft.at}
                            onChange={(event) => setTodoDraft({ index, at: event.target.value })}
                            className="mt-1 h-auto w-full rounded-md border border-line-container bg-background px-2 py-1 text-label shadow-none outline-none focus:border-violet-500"
                          />
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <Button
                              data-testid={`meeting-minutes-todo-confirm-${index}`}
                              variant="brand-ai"
                              type="button"
                              disabled={todoBusy === index}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-size-caption font-medium"
                              onClick={() => void submitTodo(index, item)}
                            >
                              {todoBusy === index ? (
                                <Loading iconOnly size="md" className="h-3 w-3" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                              {t('minutesTodoConfirm')}
                            </Button>
                            <Button
                              data-testid={`meeting-minutes-todo-cancel-${index}`}
                              variant="tertiary"
                              type="button"
                              disabled={todoBusy === index}
                              className="rounded-md border border-line-divider px-2 py-1 text-size-caption hover:bg-muted"
                              onClick={() => {
                                setTodoDraft(null)
                                setTodoError(null)
                              }}
                            >
                              {t('minutesTodoCancel')}
                            </Button>
                          </div>
                          {todoError ? (
                            <p
                              data-testid="meeting-minutes-todo-error"
                              className="mt-1.5 text-size-caption text-destructive"
                            >
                              {todoError}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {minutes.risks.length > 0 ? (
              <section className="rounded-xl bg-background p-3 shadow-elevation-sm">
                <h5 className="text-size-caption font-semibold text-foreground">
                  {t('minutesRisks')}
                </h5>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-label leading-relaxed text-muted-foreground">
                  {minutes.risks.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-size-caption text-muted-foreground">
              <span>{t('minutesSource', { chars: result?.extractedChars ?? 0 })}</span>
              {result?.truncated ? <span>{t('minutesTruncated')}</span> : null}
              {result?.model ? <span className="truncate">{result.model}</span> : null}
              <Button
                data-testid="meeting-minutes-export"
                variant="outline"
                type="button"
                disabled={exporting}
                className="ml-auto inline-flex items-center gap-1 rounded border border-line-divider px-2 py-1 hover:bg-muted"
                onClick={() => void exportWord()}
              >
                {exporting ? (
                  <Loading iconOnly size="md" className="h-3 w-3" />
                ) : (
                  <Download className="h-3 w-3" />
                )}
                {exporting ? t('minutesExporting') : t('minutesExportWord')}
              </Button>
              <Button
                data-testid="meeting-minutes-copy"
                variant="outline"
                type="button"
                className="inline-flex items-center gap-1 rounded border border-line-divider px-2 py-1 hover:bg-muted"
                onClick={() => void copy()}
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? t('minutesCopied') : t('minutesCopy')}
              </Button>
              <Button
                data-testid="meeting-minutes-regenerate"
                variant="outline"
                type="button"
                className="inline-flex items-center gap-1 rounded border border-line-divider px-2 py-1 hover:bg-muted"
                onClick={() => void run()}
              >
                <RefreshCw className="h-3 w-3" />
                {t('minutesRegenerate')}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
