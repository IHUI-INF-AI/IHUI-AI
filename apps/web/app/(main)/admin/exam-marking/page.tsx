// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CheckCircle2,
  ClipboardList,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { eduApi } from '@/lib/edu'
import { listPendingMarks } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  SearchInput,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ihui/ui-react'
import { type PageData } from '@ihui/api-client'
import { BackButton, ListPager } from '@/components/common'

interface MarkRecord {
  id: string
  userId: string
  nickname: string | null
  paperId: string
  paperTitle: string | null
  score: string
  totalScore: string | null
  passScore: string | null
  status: string
  answers: Array<{ questionId: string; answer: unknown; isCorrect?: boolean }> | null
  submittedAt: string | null
}

const PAGE_SIZE = 15

/** AI 整卷批改的单题结果(题干/作答由服务端查库补全,前端只负责展示)。 */
interface AiReviewItem {
  id: string
  stem: string
  studentAnswer: string
  correctAnswer: string
  maxScore: number
  score: number
  verdict: string
  comment: string
  errorType: string
}

function StateRow({
  colSpan,
  text,
  icon,
  className,
}: {
  colSpan: number
  text: string
  icon?: React.ReactNode
  className?: string
}) {
  return (
    <TableRow>
      <TableCell
        colSpan={colSpan}
        className={cn('px-3 py-10 text-center text-muted-foreground', className)}
      >
        {icon}
        {text}
      </TableCell>
    </TableRow>
  )
}

export default function ExamMarkingPage() {
  const qc = useQueryClient()
  const [keyword, setKeyword] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [gradeId, setGradeId] = React.useState<string | null>(null)
  const [grades, setGrades] = React.useState<Record<string, { score: string; isCorrect: boolean }>>(
    {},
  )
  // 整卷 AI 批改状态:打开弹窗即请求,老师只做「采纳/微调」,不再从空白格手填
  const [aiLoading, setAiLoading] = React.useState(false)
  const [aiError, setAiError] = React.useState<string | null>(null)
  const [aiItems, setAiItems] = React.useState<AiReviewItem[]>([])
  const [aiComment, setAiComment] = React.useState('')
  const [aiMissing, setAiMissing] = React.useState<string[]>([])
  const aiTicket = React.useRef(0)

  const { data, isLoading, error } = useQuery({
    queryKey: ['exam-marking', keyword, page],
    queryFn: async (): Promise<PageData<MarkRecord>> => {
      const r = await listPendingMarks<PageData<MarkRecord>>({
        page,
        pageSize: PAGE_SIZE,
        ...(keyword || undefined ? { search: keyword || undefined } : {}),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const gradeMut = useMutation({
    mutationFn: () => {
      const current = records.find((r) => r.id === gradeId)
      const gradeList = (current?.answers ?? [])
        .filter(
          (a) => grades[a.questionId]?.score !== undefined && grades[a.questionId]?.score !== '',
        )
        .map((a) => ({
          questionId: a.questionId,
          score: Number(grades[a.questionId]?.score ?? 0),
          isCorrect: grades[a.questionId]?.isCorrect ?? false,
        }))
      if (gradeList.length === 0) {
        return Promise.reject(new Error('请至少为一道题评分'))
      }
      return eduApi(`/api/admin/exam/records/${gradeId}/grade`, {
        method: 'POST',
        body: JSON.stringify({ grades: gradeList }),
      })
    },
    onSuccess: () => {
      toast.success('评分成功')
      qc.invalidateQueries({ queryKey: ['exam-marking'] })
      closeDialog()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const records = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const current = records.find((r) => r.id === gradeId)
  const totalInputScore = current?.answers
    ? current.answers.reduce((sum, a) => sum + Number(grades[a.questionId]?.score ?? 0), 0)
    : 0
  const passScore = current?.passScore ? Number(current.passScore) : 0
  const isPassed = passScore > 0 ? totalInputScore >= passScore : false

  async function runAiReview(id: string) {
    const ticket = ++aiTicket.current
    setAiLoading(true)
    setAiError(null)
    setAiItems([])
    setAiComment('')
    setAiMissing([])
    setGrades({})
    try {
      const data = await eduApi<{
        items: AiReviewItem[]
        comment: string
        missing: string[]
      }>(`/api/admin/exam/records/${id}/ai-review`, { method: 'POST' })
      if (ticket !== aiTicket.current) return
      const list = data.items ?? []
      setAiItems(list)
      setAiComment(data.comment ?? '')
      setAiMissing(data.missing ?? [])
      const seed: Record<string, { score: string; isCorrect: boolean }> = {}
      for (const it of list) {
        seed[it.id] = { score: String(it.score), isCorrect: it.verdict === '正确' }
      }
      setGrades(seed)
    } catch (e) {
      if (ticket === aiTicket.current) setAiError((e as Error).message)
    } finally {
      if (ticket === aiTicket.current) setAiLoading(false)
    }
  }

  function openGrade(r: MarkRecord) {
    setGradeId(r.id)
    setGrades({})
    void runAiReview(r.id)
  }
  function closeDialog() {
    aiTicket.current += 1
    setGradeId(null)
    setGrades({})
    setAiItems([])
    setAiComment('')
    setAiMissing([])
    setAiError(null)
    setAiLoading(false)
  }
  function search() {
    setPage(1)
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-display font-bold tracking-tight">考试答题批阅</h1>
        <div className="flex items-center gap-2">
          <SearchInput
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && search()}
            placeholder="学生昵称 / 手机号"
            size="lg"
            wrapperClassName="w-56"
          />
          <Button size="sm" onClick={search}>
            <Search className="h-4 w-4" />
            搜索
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {['学生', '试卷', '当前得分', '合格分', '提交时间', '操作'].map((h) => (
                <TableHead key={h} className="px-3 py-2.5">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <StateRow
                colSpan={6}
                icon={<Loader2 className="mr-2 inline h-4 w-4 animate-spin" />}
                text="加载中..."
              />
            ) : error ? (
              <StateRow colSpan={6} className="text-destructive" text={(error as Error).message} />
            ) : records.length === 0 ? (
              <StateRow
                colSpan={6}
                icon={<ClipboardList className="mx-auto mb-2 h-8 w-8 opacity-40" />}
                text="暂无待批阅记录"
              />
            ) : (
              records.map((r) => (
                <TableRow key={r.id} className="hover:bg-muted/30">
                  <TableCell className="px-3 py-2.5 font-medium">
                    {r.nickname ?? r.userId.slice(0, 8)}
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    {r.paperTitle ?? r.paperId.slice(0, 8)}
                  </TableCell>
                  <TableCell className="px-3 py-2.5">{r.score}</TableCell>
                  <TableCell className="px-3 py-2.5">{r.passScore ?? '-'}</TableCell>
                  <TableCell className="px-3 py-2.5 text-label text-muted-foreground">
                    {r.submittedAt ?? '-'}
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    <Button
                      variant="link"
                      size="sm"
                      className="h-auto p-0"
                      onClick={() => openGrade(r)}
                    >
                      批改
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ListPager
        summary={`共 ${total} 条`}
        page={page}
        totalPages={totalPages}
        pageLabel={`${page} / ${totalPages}`}
        prevLabel={'上一页'}
        nextLabel={'下一页'}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <Dialog open={!!gradeId} onOpenChange={(o) => !o && closeDialog()}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>AI 批改试卷</DialogTitle>
          </DialogHeader>
          {current && (
            <div className="space-y-4">
              <div className="space-y-1 text-body">
                {(
                  [
                    ['学生', current.nickname ?? current.userId.slice(0, 8)],
                    ['试卷', current.paperTitle ?? '-'],
                    ['合格分数', current.passScore ?? '-'],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <span className="text-muted-foreground">{k}：</span>
                    <span className="font-medium">{v}</span>
                  </div>
                ))}
              </div>
              {aiLoading ? (
                <div className="flex items-center gap-2 rounded-md border p-6 text-body text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  AI 正在逐题批改(题干、答案、分值由系统自动读取)…
                </div>
              ) : aiError ? (
                <div className="space-y-3">
                  <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-body text-destructive">
                    AI 批改失败：{aiError}
                  </p>
                  <p className="text-label text-muted-foreground">
                    可点「重新批改」重试；确实无法调用 AI 时，才在下方手工补分。
                  </p>
                  {current.answers && current.answers.length > 0 ? (
                    <div className="max-h-[320px] space-y-2 overflow-y-auto">
                      {current.answers.map((a, idx) => (
                        <div
                          key={a.questionId}
                          className="flex items-center justify-between gap-3 rounded-md border p-2"
                        >
                          <span className="text-body">
                            题目 {idx + 1}
                            <span className="ml-2 text-label text-muted-foreground">
                              {typeof a.answer === 'string' ? a.answer : JSON.stringify(a.answer)}
                            </span>
                          </span>
                          <Input
                            type="number"
                            min="0"
                            step="0.5"
                            value={grades[a.questionId]?.score ?? ''}
                            onChange={(e) =>
                              setGrades((g) => ({
                                ...g,
                                [a.questionId]: {
                                  score: e.target.value,
                                  isCorrect: g[a.questionId]?.isCorrect ?? false,
                                },
                              }))
                            }
                            className="h-8 w-20"
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : aiItems.length > 0 ? (
                <div className="space-y-3">
                  {aiComment ? (
                    <p className="rounded-md bg-muted/50 p-3 text-body">
                      <Sparkles className="mr-1 inline h-4 w-4" />
                      {aiComment}
                    </p>
                  ) : null}
                  {aiMissing.length > 0 ? (
                    <p className="text-label text-amber-600">
                      有 {aiMissing.length} 道题 AI 没有给出判定，已留空待你补分，系统未代为编造。
                    </p>
                  ) : null}
                  <div className="max-h-[400px] space-y-3 overflow-y-auto p-1">
                    {aiItems.map((it, idx) => (
                      <div key={it.id} className="space-y-2 rounded-md border p-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-body font-medium">
                            题目 {idx + 1}
                            {it.stem ? `：${it.stem}` : ''}
                          </span>
                          <span
                            className={
                              it.verdict === '正确'
                                ? 'shrink-0 text-label text-emerald-600'
                                : it.verdict === '部分正确'
                                  ? 'shrink-0 text-label text-amber-600'
                                  : 'shrink-0 text-label text-rose-600'
                            }
                          >
                            {it.verdict}
                          </span>
                        </div>
                        <div className="text-body text-muted-foreground">
                          学生作答：{it.studentAnswer || '(未作答)'}
                        </div>
                        {it.correctAnswer ? (
                          <div className="text-label text-muted-foreground">
                            参考答案：{it.correctAnswer}
                          </div>
                        ) : null}
                        {it.comment ? <div className="text-body">{it.comment}</div> : null}
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-2">
                            <Label htmlFor={`score-${it.id}`} className="text-label">
                              AI 建议分
                            </Label>
                            <Input
                              id={`score-${it.id}`}
                              type="number"
                              min="0"
                              max={it.maxScore}
                              step="0.5"
                              value={grades[it.id]?.score ?? ''}
                              onChange={(e) =>
                                setGrades((g) => ({
                                  ...g,
                                  [it.id]: {
                                    score: e.target.value,
                                    isCorrect: g[it.id]?.isCorrect ?? false,
                                  },
                                }))
                              }
                              className="h-8 w-20"
                            />
                            <span className="text-label text-muted-foreground">
                              / {it.maxScore}
                            </span>
                          </div>
                          <label className="flex cursor-pointer items-center gap-1 text-label">
                            <input
                              type="checkbox"
                              checked={grades[it.id]?.isCorrect ?? false}
                              onChange={(e) =>
                                setGrades((g) => ({
                                  ...g,
                                  [it.id]: {
                                    score: g[it.id]?.score ?? '',
                                    isCorrect: e.target.checked,
                                  },
                                }))
                              }
                            />
                            判对
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-body text-muted-foreground">该试卷没有可批改的题目。</p>
              )}
              <div className="mt-3 flex items-center gap-2 pt-3 text-body">
                <span className="text-muted-foreground">总得分：</span>
                <span className="font-bold">{totalInputScore}</span>
                <span className="ml-4 text-muted-foreground">判定：</span>
                {totalInputScore === 0 ? (
                  <span className="text-muted-foreground">待批改</span>
                ) : isPassed ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    通过
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-600">
                    <XCircle className="h-4 w-4" />
                    不通过
                  </span>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeDialog}>
              取消
            </Button>
            {gradeId ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => void runAiReview(gradeId)}
                disabled={aiLoading}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                重新批改
              </Button>
            ) : null}
            <Button
              type="button"
              onClick={() => gradeMut.mutate()}
              disabled={gradeMut.isPending || aiLoading || Object.keys(grades).length === 0}
            >
              {gradeMut.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              采纳并保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
