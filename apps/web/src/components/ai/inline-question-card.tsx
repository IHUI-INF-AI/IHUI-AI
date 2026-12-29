// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toggleOptionSelection } from '@ihui/shared/chat/question-response'
import { Loading, Button, Input, StatusPill } from '@ihui/ui-react'
import { Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Checkbox, Radio } from '@/components/form'
import type { PendingQuestion, PendingSubQuestion } from '@/stores/chat'
import type {
  QuestionAnswerPayload,
  QuestionResponseAction,
  QuestionResponseStatus,
} from '@/hooks/use-chat/question-response'

/** 卡片终态:answered/withdrawn 由本地提交决定;timeout 由 expiresAt 倒计时决定 */
type CardPhase = 'idle' | 'submitting' | 'answered' | 'withdrawn' | 'timeout'

/** 单个子题的本地作答态 */
interface DraftAnswer {
  selectedIds: string[]
  customText: string
}

const EMPTY_DRAFT: DraftAnswer = { selectedIds: [], customText: '' }

/** 换题时按推荐项生成初始作答:只默认预选,绝不自动提交 */
function buildInitialAnswers(subQuestions: PendingSubQuestion[]): Record<string, DraftAnswer> {
  const next: Record<string, DraftAnswer> = {}
  for (const sub of subQuestions) {
    const recommended = sub.recommendedOptionId
    next[sub.id] = {
      selectedIds:
        recommended && sub.options.some((option) => option.id === recommended) ? [recommended] : [],
      customText: '',
    }
  }
  return next
}

interface InlineQuestionCardProps {
  /** 挂起中的提问;null 时不渲染(两种聊天面共用同一组件) */
  question: PendingQuestion | null
  /** 结构化应答:阻塞式端点优先,404/失败自动回退旧链路(见 use-chat/send-answer.ts) */
  onSubmit: (
    response: QuestionAnswerPayload,
  ) => Promise<QuestionResponseStatus | void> | QuestionResponseStatus | void
  className?: string
}

/**
 * 聊天流内联提问卡(2026-11-08 立,替代原 QuestionDialog 弹窗)。
 *
 * 位置(2026-12-13 改):悬浮在 AI 输入框正上方的浮层(`ChatStreamPanel` 的
 * `floatingAboveInput` 插槽,absolute + bottom-full),**不是**消息流尾部内联卡、
 * 不是 Dialog/Sheet/Portal —— 不锁焦点、不拦全局快捷键,也不压矮消息区。
 *
 * 交互:Tab 顺序自然;原生 radio/checkbox 提供 Space 选择,Enter 由本组件补齐;
 * 提交按钮原生可 Enter 触发;Esc(焦点在卡内时)等价「撤回」。
 * 可收起(idle 档):收起后只留一条「模型在等你回答 · 展开」窄条,临时让出消息区。
 *
 * 多题批(2026-12-13):服务端 `questions[]` 非空时逐题渲染,每题独立选项与自定义输入;
 * 提交时 `answers[]` 与 `questions[]` 同序,单题仍走旧的 `selectedOptionIds/customText` 形状。
 *
 * 防重:提交中禁用 + `submitLockRef` 同步锁 —— 双击/连按 Enter 只发一次请求。
 *
 * 生命周期:提交后进入本地只读终态,卡片**不消失**;直到 SSE `question-resolved`
 * 结算帧到达,store 摘除 pendingQuestion,卡片才随流移除。
 */
export function InlineQuestionCard({ question, onSubmit, className }: InlineQuestionCardProps) {
  const t = useTranslations('chat.question')
  const [answers, setAnswers] = React.useState<Record<string, DraftAnswer>>({})
  const [phase, setPhase] = React.useState<CardPhase>('idle')
  const [submitFailed, setSubmitFailed] = React.useState(false)
  // 收起态:只在 idle 生效(提交中/终态强制展开,避免用「等回答」窄条盖住已提交/已超时的事实)
  const [collapsed, setCollapsed] = React.useState(false)
  // 同步锁:React 状态更新是异步的,两次点击落在同一批次时只能靠 ref 拦住第二发
  const submitLockRef = React.useRef(false)

  const questionId = question?.questionId ?? null
  const cardId = questionId ? `inline-question-card-${questionId}` : undefined
  const allowCustom = question?.allowCustom ?? false

  // 多题批 → 统一成子题数组;单题合成一条,渲染/提交只走一条路径,避免两套 UI 漂移。
  const subQuestions = React.useMemo<PendingSubQuestion[]>(() => {
    if (!question) return []
    if (question.questions?.length) return question.questions
    return [
      {
        id: question.questionId,
        prompt: question.prompt,
        header: question.header,
        options: question.options,
        allowMultiple: question.allowMultiple,
        recommendedOptionId: question.recommendedOptionId,
        recommendedReason: question.recommendedReason,
      },
    ]
  }, [question])

  const isBatch = Boolean(question?.questions?.length)

  // 换新提问 → 清空本地作答态;每题有合法推荐项时默认预选(只预选,不自动提交)

  React.useEffect(() => {
    setAnswers(buildInitialAnswers(subQuestions))
    setPhase('idle')
    setSubmitFailed(false)
    setCollapsed(false)
    submitLockRef.current = false
    // 只在换题时重置;subQuestions 每次渲染都是新数组,放进依赖会把用户作答反复清空
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId])

  // expiresAt(ISO 字符串或毫秒时间戳)存在时走 1s 倒计时;归零 → 超时只读并禁用提交
  const expiresAtMs = React.useMemo(() => {
    const raw = question?.expiresAt
    if (raw === undefined || raw === null) return null
    const ms = typeof raw === 'number' ? raw : Date.parse(raw)
    return Number.isFinite(ms) ? ms : null
  }, [question?.expiresAt])
  const [remainingSeconds, setRemainingSeconds] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (expiresAtMs === null) {
      setRemainingSeconds(null)
      return
    }
    let timer: number | undefined
    const tick = (): void => {
      const left = expiresAtMs - Date.now()
      const seconds = Math.max(0, Math.ceil(left / 1000))
      setRemainingSeconds(seconds)
      if (left <= 0) {
        // 提交中的请求不因倒计时被改成超时——等服务端结果(它自会回 accepted/timeout)
        setPhase((prev) => (prev === 'idle' ? 'timeout' : prev))
        return
      }
      // 剩余超过 1 分钟时只按分钟口径显示,没必要每秒重渲染整张卡
      timer = window.setTimeout(tick, seconds > 60 ? 10_000 : 1_000)
    }
    tick()
    return () => {
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [expiresAtMs, questionId])

  if (!question) return null

  // 收起态:一条窄条仍占住输入框上方,保留「模型在等你」的事实与展开入口
  if (collapsed && phase === 'idle') {
    // 摘要取题干而不是分类小标题:用户想一眼回忆「它在问什么」,不是「它属于哪一类」
    const summary = subQuestions[0]?.prompt || question.header || ''
    return (
      <section
        id={cardId}
        aria-label={t('title')}
        data-testid="inline-question-card"
        data-question-id={question.questionId}
        data-question-phase={phase}
        data-question-collapsed="true"
        className={cn(
          'mx-auto flex w-full max-w-3xl items-center gap-2 rounded-lg border border-line-container-strong bg-popover px-3 py-2 text-body shadow-elevation-xl ring-1 ring-line-divider',
          className,
        )}
      >
        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-size-caption text-muted-foreground">
          {t('waitingForAnswer')}
          {summary ? ` · ${summary}` : ''}
        </p>
        <Button
          type="button"
          size="2xs"
          variant="ghost"
          aria-expanded={false}
          aria-controls={cardId}
          data-question-expand
          onClick={() => setCollapsed(false)}
        >
          {/* 展开 = 内容朝下铺开,所以用向下箭头;收起反之 */}
          <ChevronDown className="mr-1 size-3" aria-hidden />
          {t('expand')}
        </Button>
      </section>
    )
  }

  const disabled = phase !== 'idle'
  const canAnswer =
    subQuestions.length > 0 &&
    subQuestions.every((sub) => {
      const answer = answers[sub.id]
      if (!answer) return false
      return answer.selectedIds.length > 0 || (allowCustom && answer.customText.trim().length > 0)
    })
  // 2026-12-14 机主定案:到期未确认不再无限期卡住 —— 每题都有合法推荐项时,
  // 服务端在时限到达那一刻自动采纳推荐项并继续;卡片文案必须提前说清楚这件事。
  const autoAdoptAvailable =
    subQuestions.length > 0 &&
    subQuestions.every((sub) =>
      Boolean(sub.recommendedOptionId && sub.options.some((o) => o.id === sub.recommendedOptionId)),
    )
  const terminalLabel =
    phase === 'answered'
      ? t('statusAnswered')
      : phase === 'withdrawn'
        ? t('statusWithdrawn')
        : phase === 'timeout'
          ? autoAdoptAvailable
            ? t('statusAutoAdopting')
            : t('statusTimeout')
          : null

  const updateAnswer = (subId: string, update: (prev: DraftAnswer) => DraftAnswer): void => {
    setAnswers((prev) => {
      const current = prev[subId] ?? EMPTY_DRAFT
      return { ...prev, [subId]: update(current) }
    })
  }

  const selectOption = (sub: PendingSubQuestion, optionId: string): void => {
    if (disabled) return
    updateAnswer(sub.id, (prev) => ({
      ...prev,
      selectedIds: toggleOptionSelection(prev.selectedIds, optionId, sub.allowMultiple),
    }))
  }

  // 原生 radio/checkbox 只吃 Space;Enter 由这里补齐(仍按 aria 语义走同一个 select)
  const handleOptionKeyDown = (
    event: React.KeyboardEvent<HTMLElement>,
    sub: PendingSubQuestion,
    optionId: string,
  ): void => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    selectOption(sub, optionId)
  }

  const optionCardClass = (checked: boolean): string =>
    cn(
      'flex cursor-pointer items-start gap-2 rounded-lg border border-line-container px-2.5 py-2 transition-colors',
      checked
        ? 'border-line-selected bg-primary/5'
        : 'border-line-divider hover:border-line-container-strong hover:bg-accent/40',
      disabled && 'cursor-default opacity-80',
      'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-0 has-[:focus-visible]:outline-line-focus',
    )

  const renderOptionContent = (
    option: PendingSubQuestion['options'][number],
    isRecommended: boolean,
  ) => (
    <>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="break-words">{option.label}</span>
        {isRecommended && (
          <span
            data-testid="question-recommended-badge"
            className="inline-flex h-5 shrink-0 items-center rounded-md bg-cta px-1.5 pt-[calc(var(--spacing-2xs)_-_1px)] text-size-caption font-medium leading-none text-cta-foreground"
          >
            {t('recommended')}
          </span>
        )}
      </span>
      {option.description && (
        <span className="mt-0.5 block break-words text-size-label text-muted-foreground">
          {option.description}
        </span>
      )}
    </>
  )

  const respond = async (action: QuestionResponseAction): Promise<void> => {
    if (submitLockRef.current || phase !== 'idle') return
    if (action === 'answer' && !canAnswer) return
    submitLockRef.current = true
    setSubmitFailed(false)
    setPhase('submitting')
    const draftAnswers = subQuestions.map((sub) => {
      const answer = answers[sub.id] ?? EMPTY_DRAFT
      const customText = action === 'withdraw' ? '' : answer.customText.trim()
      return {
        id: sub.id,
        selectedOptionIds: action === 'withdraw' ? [] : answer.selectedIds,
        ...(customText ? { customText } : {}),
      }
    })
    const first = draftAnswers[0]
    try {
      const serverStatus = await onSubmit({
        questionId: question.questionId,
        action,
        selectedOptionIds: action === 'withdraw' ? [] : (first?.selectedOptionIds ?? []),
        ...(action === 'answer' && first?.customText ? { customText: first.customText } : {}),
        ...(isBatch && action === 'answer' ? { answers: draftAnswers } : {}),
      })
      // 服务端终态优先(如 accepted 但已超时);旧链路/失败回退时返回 void → 按本地动作收尾
      setPhase(serverStatus ?? (action === 'withdraw' ? 'withdrawn' : 'answered'))
    } catch {
      // 失败放开锁,允许原卡直接重试(不重复发请求:上一发已结束)
      submitLockRef.current = false
      setPhase('idle')
      setSubmitFailed(true)
    }
  }

  // Esc 只在焦点位于卡内时冒泡到这里;不注册全局快捷键,避免抢别的面板
  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Escape' || phase !== 'idle') return
    event.preventDefault()
    event.stopPropagation()
    void respond('withdraw')
  }

  const titleId = `inline-question-title-${question.questionId}`
  const promptId = (subId: string): string =>
    `inline-question-prompt-${question.questionId}-${subId}`

  return (
    <section
      id={cardId}
      aria-labelledby={titleId}
      data-testid="inline-question-card"
      data-question-id={question.questionId}
      data-question-phase={phase}
      data-question-batch={isBatch ? 'true' : undefined}
      // Esc 只拦卡内按键,不注册全局快捷键
      onKeyDownCapture={handleCardKeyDown}
      className={cn(
        // 悬浮层形态(2026-12-13):挂在输入框上方,用项目浮层同一套视觉
        // (bg-popover + line-container-strong 描边 + line-divider 紧边 + elevation-xl 投影)。
        // 投影取 xl(项目最高档,与 AI 悬浮球 hover 同档):本卡紧贴输入框、背景同为页底,
        // 只有抬到顶档才有离地感;ring 补足贴边处的细边界,让卡片轮廓从背景里"切"出来。
        // 题多/面板窄时在卡内滚动,不把输入框挤出视野。
        'font-[weight:inherit] mx-auto max-h-[min(60vh,32rem)] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-lg border border-line-container-strong bg-popover p-3 text-body shadow-elevation-xl ring-1 ring-line-divider',
        className,
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <p
          id={titleId}
          className="min-w-0 text-size-caption font-medium uppercase tracking-wide text-muted-foreground"
        >
          {question.header || t('title')}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {terminalLabel && (
            <StatusPill
              role="status"
              data-question-terminal={phase}
              className={cn(
                'text-size-caption',
                phase === 'timeout'
                  ? autoAdoptAvailable
                    ? // 「正在按推荐项继续」是过渡态而非失败,别用报错红吓人
                      'bg-muted text-muted-foreground'
                    : 'bg-destructive/10 text-destructive'
                  : phase === 'withdrawn'
                    ? 'bg-muted text-muted-foreground'
                    : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
              )}
            >
              {terminalLabel}
            </StatusPill>
          )}
          {phase === 'idle' && (
            <Button
              type="button"
              size="icon-2xs"
              variant="ghost"
              aria-label={t('collapse')}
              aria-expanded
              aria-controls={cardId}
              data-question-collapse
              onClick={() => setCollapsed(true)}
            >
              {/* 收起 = 卡片朝上折起,所以用向上箭头 */}
              <ChevronUp className="size-3.5" aria-hidden />
            </Button>
          )}
        </div>
      </div>

      {phase === 'idle' && (
        <div
          data-question-waiting
          className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-size-caption text-muted-foreground"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden />
            {t('waitingForAnswer')}
          </span>
          {remainingSeconds !== null && remainingSeconds > 0 && (
            <span className="tabular-nums">
              {remainingSeconds > 60
                ? t(autoAdoptAvailable ? 'expiresAdoptInMinutes' : 'expiresInMinutes', {
                    minutes: String(Math.ceil(remainingSeconds / 60)),
                  })
                : t(autoAdoptAvailable ? 'expiresAdoptIn' : 'expiresIn', {
                    seconds: String(remainingSeconds),
                  })}
            </span>
          )}
        </div>
      )}

      <div className="space-y-3">
        {subQuestions.map((sub, index) => {
          const answer = answers[sub.id] ?? EMPTY_DRAFT
          const recommendedOptionId = sub.recommendedOptionId ?? null
          const recommendedReason = sub.recommendedReason ?? ''
          const recommendedExists = Boolean(
            recommendedOptionId && sub.options.some((option) => option.id === recommendedOptionId),
          )
          const showSubHeader = Boolean(sub.header && sub.header !== question.header)
          // 只有自定义回答、没有任何选项时,"或输入自定义回答"里的"或"就说不通了
          const customPlaceholder =
            sub.options.length > 0 ? t('customPlaceholder') : t('customOnlyPlaceholder')
          const indexLabel = isBatch
            ? t('questionIndex', {
                index: String(index + 1),
                total: String(subQuestions.length),
              })
            : null
          return (
            <div key={sub.id} data-question-sub-id={sub.id}>
              {showSubHeader ? (
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <p className="min-w-0 text-size-caption font-medium uppercase tracking-wide text-muted-foreground">
                    {sub.header}
                  </p>
                  {indexLabel && (
                    <span className="shrink-0 text-size-caption tabular-nums text-muted-foreground">
                      {indexLabel}
                    </span>
                  )}
                </div>
              ) : (
                indexLabel && (
                  <p className="mb-1 text-right text-size-caption tabular-nums text-muted-foreground">
                    {indexLabel}
                  </p>
                )
              )}
              <p
                id={promptId(sub.id)}
                className="whitespace-pre-wrap break-words font-medium leading-relaxed"
              >
                {sub.prompt}
              </p>

              {recommendedExists && recommendedReason && (
                <div className="mt-1.5 rounded-md bg-primary/5 px-2 py-1.5 text-size-label text-muted-foreground">
                  <p className="flex items-start gap-1.5">
                    <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 break-words">
                      <span className="font-medium text-foreground">
                        {t('recommendedReasonLabel')}
                      </span>
                      {recommendedReason}
                    </span>
                  </p>
                  {allowCustom && !isBatch && (
                    <p className="mt-0.5 pl-5 text-size-caption text-muted-foreground">
                      {t('recommendedHint')}
                    </p>
                  )}
                </div>
              )}

              {sub.options.length > 0 &&
                (sub.allowMultiple ? (
                  <div
                    role="group"
                    aria-labelledby={promptId(sub.id)}
                    className="mt-1.5 space-y-1.5"
                  >
                    {sub.options.map((option) => {
                      const checked = answer.selectedIds.includes(option.id)
                      const isRecommended = recommendedOptionId === option.id
                      return (
                        <Checkbox
                          key={option.id}
                          value={option.id}
                          checked={checked}
                          disabled={disabled}
                          onChange={() => selectOption(sub, option.id)}
                          onKeyDown={(event) => handleOptionKeyDown(event, sub, option.id)}
                          className={optionCardClass(checked)}
                          labelClassName="min-w-0 flex-1 text-body"
                          label={renderOptionContent(option, isRecommended)}
                        />
                      )
                    })}
                  </div>
                ) : (
                  <Radio
                    ariaLabelledby={promptId(sub.id)}
                    className="mt-1.5 gap-1.5"
                    options={sub.options.map((option) => {
                      const checked = answer.selectedIds.includes(option.id)
                      const isRecommended = recommendedOptionId === option.id
                      return {
                        value: option.id,
                        disabled,
                        className: optionCardClass(checked),
                        labelClassName: 'min-w-0 flex-1 text-body',
                        label: renderOptionContent(option, isRecommended),
                      }
                    })}
                    value={answer.selectedIds[0]}
                    onChange={(v) => selectOption(sub, String(v))}
                  />
                ))}

              {sub.allowMultiple && (
                <p className="mt-1 text-size-caption text-muted-foreground">
                  {t('multiSelectHint')}
                </p>
              )}

              {allowCustom && (
                <Input
                  value={answer.customText}
                  onChange={(event) =>
                    updateAnswer(sub.id, (prev) => ({ ...prev, customText: event.target.value }))
                  }
                  disabled={disabled}
                  placeholder={customPlaceholder}
                  aria-label={customPlaceholder}
                  aria-describedby={promptId(sub.id)}
                  data-question-custom-input
                  data-question-sub-id={sub.id}
                  className="mt-2"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault()
                      void respond('answer')
                    }
                  }}
                />
              )}
            </div>
          )
        })}
      </div>

      {isBatch && !canAnswer && phase === 'idle' && (
        <p className="mt-2 text-right text-size-caption text-muted-foreground">
          {t('answerAllHint')}
        </p>
      )}

      {/* 按钮行吸底:多题批会撑出卡内滚动,提交入口必须始终在视野内(滚过内容用同色实底盖住) */}
      <div className="sticky bottom-0 z-10 -mx-3 -mb-3 mt-2 flex items-center justify-between gap-2 bg-popover px-3 pb-3 pt-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled}
          data-question-withdraw
          onClick={() => void respond('withdraw')}
        >
          {t('withdraw')}
        </Button>
        <div className="flex items-center gap-2">
          {submitFailed && (
            <span role="alert" className="text-size-caption text-destructive">
              {t('responseFailed')}
            </span>
          )}
          <Button
            type="button"
            size="sm"
            disabled={disabled || !canAnswer}
            data-question-submit
            onClick={() => void respond('answer')}
          >
            {phase === 'submitting' && <Loading iconOnly size="md" className="mr-1 size-3.5" />}
            {phase === 'submitting' ? t('submitting') : t('submit')}
          </Button>
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
