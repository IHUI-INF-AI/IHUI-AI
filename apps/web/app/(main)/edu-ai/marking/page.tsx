// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  BarChart3,
  BookOpenCheck,
  CheckCircle,
  ClipboardCheck,
  FileText,
  Lightbulb,
  PenLine,
  Sparkles,
  TriangleAlert,
  XCircle,
} from 'lucide-react'

import { Button, Loading, Card, CardContent, Label, NativeSelect, Input } from '@ihui/ui-react'
import { uploadFileMultipart, resolveFileUrl } from '@ihui/api-client'

import { AiAlert } from '@/components/ai/ai-assist'
import { AiInputBar, type AiInputImage } from '@/components/ai/ai-input-bar'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PageShell } from '@/components/common'
import {
  MarkingAnalysisPanel,
  MarkingHistoryPanel,
  MarkingReportPanel,
} from './MarkingInsightPanels'

type MarkingTab = 'grade' | 'history' | 'analysis' | 'report'

const MARKING_TABS: Array<{
  key: MarkingTab
  labelKey: string
  Icon: React.ComponentType<{ className?: string }>
}> = [
  { key: 'grade', labelKey: 'tabGrade', Icon: PenLine },
  { key: 'history', labelKey: 'tabHistory', Icon: BookOpenCheck },
  { key: 'analysis', labelKey: 'tabAnalysis', Icon: BarChart3 },
  { key: 'report', labelKey: 'tabReport', Icon: FileText },
]

/** 学科选项(可选,供 AI 判断评分侧重) */
const SUBJECT_OPTIONS = [
  '数学',
  '语文',
  '英语',
  '物理',
  '化学',
  '生物',
  '历史',
  '地理',
  '政治',
] as const

const MAX_IMAGES = 6

interface VisionModel {
  id: string
  name: string
  provider: string
}

interface MarkingItem {
  question: string
  studentAnswer: string
  correctAnswer: string
  verdict: string
  score: number
  comment: string
  errorType: string
}

interface MarkingResult {
  score: number
  comment: string
  strengths: string[]
  weaknesses: string[]
  suggestions: string[]
  maxScore: number
  items: MarkingItem[]
  model: string
  modelFallback?: boolean
  error?: string
}

/** 判定档 → 视觉语义(未知判定按中性处理,不吞后端新值) */
function verdictTone(verdict: string): { className: string; Icon: typeof CheckCircle } {
  if (verdict.includes('正确') && !verdict.includes('部分')) {
    return { className: 'text-emerald-600', Icon: CheckCircle }
  }
  if (verdict.includes('部分')) return { className: 'text-amber-600', Icon: TriangleAlert }
  if (verdict.includes('错')) return { className: 'text-rose-600', Icon: XCircle }
  return { className: 'text-muted-foreground', Icon: ClipboardCheck }
}

function SectionList({
  icon,
  iconClass,
  items,
}: {
  icon: React.ComponentType<{ className?: string }>
  iconClass: string
  items: string[]
}) {
  const Icon = icon
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={`${i}-${item}`} className="flex items-start gap-2 text-body">
          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  )
}

export default function EduAiMarkingPage() {
  const t = useTranslations('eduAi.marking')
  const qc = useQueryClient()

  const [tab, setTab] = React.useState<MarkingTab>('grade')
  const [subject, setSubject] = React.useState('')
  const [requirement, setRequirement] = React.useState('')
  const [maxScore, setMaxScore] = React.useState('100')
  const [images, setImages] = React.useState<AiInputImage[]>([])
  const [model, setModel] = React.useState('')
  const [uploading, setUploading] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [result, setResult] = React.useState<MarkingResult | null>(null)

  /** 视觉可用模型清单:唯一来源是 ai-service 现读的 caps.supports_vision */
  const { data: modelsData } = useQuery({
    queryKey: ['ai-marking', 'vision-models'],
    queryFn: async () => {
      const r = await fetchApi<{ models: VisionModel[]; default: string | null }>(
        '/api/ai-marking/models',
        { method: 'GET' },
      )
      return unwrapApiResult(r)
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
  })
  const models = React.useMemo<VisionModel[]>(
    () => (modelsData?.models ?? []).map((m) => ({ ...m })),
    [modelsData],
  )

  const handlePickFiles = React.useCallback(
    async (files: File[]) => {
      setError(null)
      setUploading(true)
      try {
        const uploaded: AiInputImage[] = []
        for (const file of files) {
          const up = await uploadFileMultipart(file)
          if (!up.success || !up.data?.path) {
            throw new Error(up.error ?? t('uploadFailed'))
          }
          // 上传返回的 path 在未配 CDN 时是 /uploads/<id> 相对地址;ai-service 只认真实 http(s)
          uploaded.push({ url: resolveFileUrl(up.data.path), name: up.data.name })
        }
        setImages((prev) => [...prev, ...uploaded].slice(0, MAX_IMAGES))
      } catch (e) {
        setError(toUserFriendlyMessage(e))
      } finally {
        setUploading(false)
      }
    },
    [t],
  )

  const handleRemoveImage = React.useCallback((index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const canSubmit = !loading && !uploading && (images.length > 0 || requirement.trim().length > 0)

  async function handleGrade() {
    if (!canSubmit) return
    setLoading(true)
    setError(null)
    try {
      const parsedMax = Number.parseInt(maxScore.trim(), 10)
      const body: Record<string, unknown> = {
        maxScore: Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : 100,
        images: images.map((img) => img.url),
      }
      if (subject) body['subject'] = subject
      if (requirement.trim()) body['question'] = requirement.trim()
      if (model) body['model'] = model
      const r = await fetchApi<MarkingResult>('/api/ai-marking/grade', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!r.success) throw new Error(r.error)
      if (r.data.error) throw new Error(r.data.error)
      setResult(r.data)
      // 批改成功已落库,让记录/学情/报告页签立即拿到新数据
      void qc.invalidateQueries({ queryKey: ['ai-marking'] })
    } catch (e) {
      setError(toUserFriendlyMessage(e))
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageShell className="mx-auto w-full max-w-3xl space-y-4 py-2">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <PenLine className="h-6 w-6 text-primary" />
          {t('photoTitle')}
        </h1>
        <p className="text-label text-muted-foreground">{t('photoSubtitle')}</p>
      </header>

      <nav className="flex flex-wrap gap-1 rounded-lg bg-muted/40 p-1" role="tablist">
        {MARKING_TABS.map(({ key, labelKey, Icon }) => (
          <Button
            variant="bare"
            size="auto"
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-label transition-colors',
              tab === key
                ? 'bg-card font-medium text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="h-4 w-4" />
            {t(labelKey)}
          </Button>
        ))}
      </nav>

      {tab === 'grade' ? (
        <>
          <Card>
            <CardContent className="space-y-3 p-3">
              <AiInputBar
                value={requirement}
                onChange={setRequirement}
                onSubmit={handleGrade}
                placeholder={t('inputPlaceholder')}
                submitLabel={loading ? t('grading') : t('gradeBtn')}
                loading={loading}
                images={images}
                onPickFiles={handlePickFiles}
                onRemoveImage={handleRemoveImage}
                uploading={uploading}
                maxImages={MAX_IMAGES}
                models={models}
                model={model}
                onModelChange={setModel}
                autoLabel={t('modelAuto')}
                modelLabel={t('modelLabel')}
                cameraLabel={t('camera')}
                albumLabel={t('album')}
                removeLabel={t('removePhoto')}
              />

              {/* 可选设置默认收起(2026-12-11 简化):普通用户打开就是「拍照 → 开始批改」,
              学科/满分不填也能出结果(后端按整卷 100 分兜底),需要时再展开。 */}
              <details className="group rounded-md border border-line-divider">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-label text-muted-foreground">
                  <span className="truncate">
                    {t('settingsSummary', {
                      subject: subject || t('subjectAny'),
                      maxScore: maxScore || t('defaultMax'),
                    })}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="grid grid-cols-1 gap-3 px-3 pb-3 min-[640px]:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="mk-subject">{t('subject')}</Label>
                    <NativeSelect
                      id="mk-subject"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    >
                      <option value="">{t('subjectPlaceholder')}</option>
                      {SUBJECT_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="mk-max">{t('maxScore')}</Label>
                    <Input
                      id="mk-max"
                      type="number"
                      min={1}
                      max={1000}
                      value={maxScore}
                      onChange={(e) => setMaxScore(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </div>
                </div>
              </details>

              <p className="text-label text-muted-foreground">
                {t('photoHint', { count: MAX_IMAGES })}
              </p>

              {error && (
                <AiAlert
                  ctx={{ channel: 'list', errorCode: 'page.edu-ai.marking.error' }}
                  variant="danger"
                  description={error}
                />
              )}
            </CardContent>
          </Card>

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg py-8 text-muted-foreground">
              <Loading iconOnly size="md" className="h-5 w-5" />
              {t('grading')}
            </div>
          ) : result ? (
            <div className="space-y-4">
              <Card className="border-line-selected bg-primary/5">
                <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-4 p-3">
                  <Sparkles className="h-8 w-8 shrink-0 text-primary" />
                  <div>
                    <p className="text-label text-muted-foreground">{t('score')}</p>
                    <p className="text-3xl font-bold tracking-tight">
                      {result.score}
                      <span className="ml-1 text-base font-normal text-muted-foreground">
                        / {result.maxScore}
                      </span>
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-label text-muted-foreground">{t('modelUsed')}</p>
                    <p className="max-w-[220px] truncate text-body">
                      {result.model || t('modelAuto')}
                    </p>
                    {result.modelFallback ? (
                      <p className="text-label text-amber-600">{t('modelFallback')}</p>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="min-[640px]:p-3 space-y-1 p-3">
                  <h3 className="text-body font-medium">{t('comment')}</h3>
                  <p className="whitespace-pre-wrap text-body leading-relaxed text-muted-foreground">
                    {result.comment || t('noComment')}
                  </p>
                </CardContent>
              </Card>

              {result.items.length > 0 && (
                <Card>
                  <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                    <h3 className="text-body font-medium">{t('itemsTitle')}</h3>
                    <div className="space-y-2">
                      {result.items.map((item, index) => {
                        const tone = verdictTone(item.verdict)
                        const Icon = tone.Icon
                        return (
                          <div key={`${index}-${item.question}`} className="rounded-md p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-label text-muted-foreground">
                                {t('itemIndex', { index: index + 1 })}
                              </span>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 text-label',
                                  tone.className,
                                )}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                {item.verdict || t('verdictUnknown')}
                              </span>
                              <span className="ml-auto text-label tabular-nums">
                                {t('itemScore', { score: item.score })}
                              </span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap text-body">{item.question}</p>
                            {item.studentAnswer ? (
                              <p className="mt-1 whitespace-pre-wrap text-label text-muted-foreground">
                                {t('itemStudent')}
                                {item.studentAnswer}
                              </p>
                            ) : null}
                            {item.correctAnswer ? (
                              <p className="mt-1 whitespace-pre-wrap text-label text-muted-foreground">
                                {t('itemCorrect')}
                                {item.correctAnswer}
                              </p>
                            ) : null}
                            {item.comment ? (
                              <p className="mt-1 whitespace-pre-wrap text-label">{item.comment}</p>
                            ) : null}
                            {item.errorType ? (
                              <p className="mt-1 text-label text-rose-600">
                                {t('itemErrorType')}
                                {item.errorType}
                              </p>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-3">
                <Card>
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <h3 className="flex items-center gap-1.5 text-body font-medium">
                      <CheckCircle className="h-4 w-4 text-emerald-600" />
                      {t('strengths')}
                    </h3>
                    <SectionList
                      icon={CheckCircle}
                      iconClass="text-emerald-600"
                      items={result.strengths}
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <h3 className="flex items-center gap-1.5 text-body font-medium">
                      <XCircle className="h-4 w-4 text-rose-600" />
                      {t('weaknesses')}
                    </h3>
                    <SectionList
                      icon={XCircle}
                      iconClass="text-rose-600"
                      items={result.weaknesses}
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <h3 className="flex items-center gap-1.5 text-body font-medium">
                      <Lightbulb className="h-4 w-4 text-amber-600" />
                      {t('suggestions')}
                    </h3>
                    <SectionList
                      icon={Lightbulb}
                      iconClass="text-amber-600"
                      items={result.suggestions}
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            !error && (
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center text-muted-foreground">
                <Sparkles className="h-8 w-8" />
                <p className="text-body">{t('photoEmpty')}</p>
              </div>
            )
          )}
        </>
      ) : tab === 'history' ? (
        <MarkingHistoryPanel />
      ) : tab === 'analysis' ? (
        <MarkingAnalysisPanel />
      ) : (
        <MarkingReportPanel />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
