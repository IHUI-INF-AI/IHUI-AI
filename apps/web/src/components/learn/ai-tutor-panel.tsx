// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Sparkles, Lightbulb, HelpCircle, Send } from 'lucide-react'
import { Loading, Card, CardContent, Button, Input, StatusPill } from '@ihui/ui-react'
import {
  explainConcept,
  getHint,
  generateQuiz,
  getAiTutorHistory,
  type ExplainResult,
  type HintResult,
  type QuizResult,
  type TutorContext,
  type TutorHistoryItem,
} from '@/api/edu-api'

type Mode = 'explain' | 'hint' | 'quiz'

interface AiTutorPanelProps {
  /** 所在课程/章节标题 — 作为 context.chapter 注入学科 persona prompt(2026-09-30,G-978072) */
  chapterTitle?: string
  /** 章节知识点 — 作为 context.knowledge_points 注入 */
  knowledgePoints?: string[]
}

// 学科 value 是发给 /api/ai-tutor 系列接口的协议字面值(非界面文案,不得翻译),
// 以 \u 转义书写避免界面硬编码中文进入语言包之外的通道;展示文案改由 labelKey 在渲染处 t() 取词。
const SUBJECTS = [
  { value: '\u6570\u5b66', labelKey: 'subjectMath' },
  { value: '\u7269\u7406', labelKey: 'subjectPhysics' },
  { value: '\u5316\u5b66', labelKey: 'subjectChemistry' },
  { value: '\u751f\u7269', labelKey: 'subjectBiology' },
  { value: '\u82f1\u8bed', labelKey: 'subjectEnglish' },
  { value: '\u5386\u53f2', labelKey: 'subjectHistory' },
  { value: '\u5730\u7406', labelKey: 'subjectGeography' },
] as const

const MODES: {
  value: Mode
  labelKey: 'modeExplain' | 'modeHint' | 'modeQuiz'
  icon: React.ComponentType<{ className?: string }>
  tone: string
}[] = [
  { value: 'explain', labelKey: 'modeExplain', icon: Sparkles, tone: 'text-primary' },
  {
    value: 'hint',
    labelKey: 'modeHint',
    icon: Lightbulb,
    tone: 'text-amber-600 dark:text-amber-500',
  },
  {
    value: 'quiz',
    labelKey: 'modeQuiz',
    icon: HelpCircle,
    tone: 'text-emerald-600 dark:text-emerald-500',
  },
]

const SUBJECT_CHIP =
  'rounded-md border border-line-container px-2.5 py-1 text-xs leading-none transition-colors hover:bg-accent'

export function AiTutorPanel({ chapterTitle, knowledgePoints }: AiTutorPanelProps) {
  const t = useTranslations('learn.tutor')
  const [subject, setSubject] = React.useState<string>(SUBJECTS[0].value)
  const [mode, setMode] = React.useState<Mode>('explain')
  const [question, setQuestion] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [explain, setExplain] = React.useState<ExplainResult | null>(null)
  const [hint, setHint] = React.useState<HintResult | null>(null)
  const [quiz, setQuiz] = React.useState<QuizResult | null>(null)
  const [history, setHistory] = React.useState<TutorHistoryItem[]>([])

  const loadHistory = React.useCallback(async () => {
    try {
      const d = await getAiTutorHistory(5)
      setHistory(d.list ?? [])
    } catch {
      // 历史加载失败不打断主流程
    }
  }, [])

  React.useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const context: TutorContext = React.useMemo(
    () => ({
      ...(chapterTitle ? { chapter: chapterTitle } : {}),
      ...(knowledgePoints && knowledgePoints.length > 0
        ? { knowledge_points: knowledgePoints }
        : {}),
    }),
    [chapterTitle, knowledgePoints],
  )

  function resetResults() {
    setExplain(null)
    setHint(null)
    setQuiz(null)
    setError(null)
  }

  async function handleAsk() {
    if (!question.trim()) return
    setLoading(true)
    resetResults()
    try {
      if (mode === 'explain') {
        setExplain(await explainConcept(subject, question.trim(), context))
      } else if (mode === 'hint') {
        setHint(await getHint(subject, question.trim(), context))
      } else {
        setQuiz(await generateQuiz(subject, context, 3))
      }
      void loadHistory()
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="flex h-full flex-col">
      <CardContent className="min-[640px]:p-3 flex h-full flex-col gap-4 p-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="section-title-sm">{t('title')}</span>
        </div>

        <div className="space-y-2">
          <div className="text-label text-muted-foreground">{t('subject')}</div>
          <div className="flex flex-wrap gap-1.5">
            {SUBJECTS.map((item) => (
              <Button
                variant="bare"
                size="auto"
                key={item.value}
                type="button"
                onClick={() => setSubject(item.value)}
                className={
                  item.value === subject
                    ? `${SUBJECT_CHIP} bg-primary/10 border-line-selected text-primary`
                    : SUBJECT_CHIP
                }
              >
                {t(item.labelKey)}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-label text-muted-foreground">{t('mode')}</div>
          <div className="flex gap-1.5">
            {MODES.map((m) => {
              const active = m.value === mode
              const Icon = m.icon
              return (
                <Button
                  variant="bare"
                  key={m.value}
                  type="button"
                  onClick={() => {
                    setMode(m.value)
                    resetResults()
                  }}
                  className={`flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-line-container text-label font-medium leading-none transition-colors ${
                    active
                      ? 'border-line-selected bg-primary/10 text-primary'
                      : 'border-line-container hover:bg-accent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t(m.labelKey)}</span>
                </Button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-label text-muted-foreground">
            {mode === 'quiz' ? t('quizDirection') : t('yourQuestion')}
          </div>
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleAsk()
              }
            }}
            placeholder={mode === 'quiz' ? t('quizPlaceholder') : t('questionPlaceholder')}
            className="h-9 text-body"
          />
          <Button
            size="sm"
            className="w-full"
            disabled={loading || (mode !== 'quiz' && !question.trim())}
            onClick={handleAsk}
          >
            {loading ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{mode === 'quiz' ? t('generateQuiz') : t('ask')}</span>
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto text-body">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-label text-destructive">
              {error}
            </div>
          )}

          {explain && (
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="text-label font-medium text-primary">{t('modeExplain')}</div>
                <div className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-body leading-relaxed">
                  {explain.answer}
                </div>
              </div>
              {explain.knowledge_points && explain.knowledge_points.length > 0 && (
                <div className="space-y-1">
                  <div className="text-label text-muted-foreground">{t('knowledgePoints')}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {explain.knowledge_points.map((k, i) => (
                      <StatusPill key={i} className="rounded-md bg-muted px-2 py-0.5 text-label">
                        {k}
                      </StatusPill>
                    ))}
                  </div>
                </div>
              )}
              {explain.follow_up_questions && explain.follow_up_questions.length > 0 && (
                <div className="space-y-1">
                  <div className="text-label text-muted-foreground">{t('followUp')}</div>
                  <ul className="space-y-1 text-label">
                    {explain.follow_up_questions.map((q, i) => (
                      <li key={i} className="rounded-md bg-muted/30 px-2 py-1">
                        {i + 1}. {q}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {hint && (
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="text-label font-medium text-amber-600 dark:text-amber-500">
                  {t('modeHint')}
                </div>
                <div className="whitespace-pre-wrap rounded-md bg-amber-500/5 p-3 text-body leading-relaxed">
                  {hint.hint}
                </div>
              </div>
              {hint.next_step_hint && (
                <div className="space-y-1">
                  <div className="text-label text-muted-foreground">{t('nextStep')}</div>
                  <div className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-label leading-relaxed">
                    {hint.next_step_hint}
                  </div>
                </div>
              )}
              {hint.encouragement && (
                <div className="text-label italic text-muted-foreground">{hint.encouragement}</div>
              )}
            </div>
          )}

          {quiz && quiz.quizzes && quiz.quizzes.length > 0 && (
            <div className="space-y-3">
              <div className="text-label font-medium text-emerald-600 dark:text-emerald-500">
                {t('quizCount', { count: quiz.quizzes.length })}
              </div>
              {quiz.quizzes.map((item, i) => (
                <div key={i} className="space-y-1 rounded-md bg-muted/30 p-3">
                  <div className="text-body font-medium">
                    {i + 1}. {item.question_text}
                  </div>
                  {item.options && item.options.length > 0 && (
                    <div className="space-y-0.5 text-label text-muted-foreground">
                      {item.options.map((opt, j) => (
                        <div key={j}>{opt}</div>
                      ))}
                    </div>
                  )}
                  {item.answer && (
                    <div className="text-label text-emerald-700 dark:text-emerald-400">
                      {t('answerValue', { answer: item.answer })}
                    </div>
                  )}
                  {item.explanation && (
                    <div className="text-label text-muted-foreground">{item.explanation}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!error && !explain && !hint && !quiz && !loading && (
            <div className="flex h-full items-center justify-center text-center text-label text-muted-foreground">
              {t('emptyHint')}
            </div>
          )}

          {history.length > 0 && (
            <div className="space-y-1.5 pt-3">
              <div className="text-label text-muted-foreground">{t('history')}</div>
              <ul className="space-y-1">
                {history.map((h) => (
                  <li key={h.id} className="rounded-md bg-muted/30 px-2 py-1.5 text-label">
                    <span className="mr-1.5 font-medium text-primary">{h.subject || h.mode}</span>
                    <span className="line-clamp-1 inline">{h.question}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default AiTutorPanel
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
