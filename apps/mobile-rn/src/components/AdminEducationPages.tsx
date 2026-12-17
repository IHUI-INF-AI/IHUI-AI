// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 教务相关 9 个后台页的原生实现（答题卡 / 在线考试 / 编程题 / 班级成员 / 章节 / 付费配置 / 题库 / 学生与教师详情）。 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import {
  fetchApi,
  getExamById,
  getExamPaper,
  getExams,
  getMyRecords,
  startExam,
  submitExamRecord,
} from '@ihui/api-client'
import { EmptyState } from '@ihui/rn-app'
import { STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import {
  ActionButton,
  ActionRow,
  CardBox,
  FieldLine,
  InputInline,
  LabeledInput,
  LoadingLine,
  Notice,
  PageTitle,
  SegChips,
  asList,
  fmtDate,
  str,
  useAdminUi,
  type AdminPageProps,
} from './admin-extra-ui'

type Row = Record<string, unknown>

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchApi<T>(path, init)
  if (!res.success) throw new Error(res.error || '请求失败')
  return res.data as T
}

function taskBox(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[]
  const box = data as { list?: unknown; questions?: unknown; items?: unknown } | null
  return asList(box?.list ?? box?.questions ?? box?.items ?? data)
}

/* ==================== 答题卡 ==================== */

export function AdminAnswerCard({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [rows, setRows] = useState<Row[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (nextPage: number) => {
    setLoading(true)
    setError('')
    try {
      const res = await getMyRecords({ page: nextPage, pageSize: 20 })
      if (!res.success) throw new Error(res.error || '加载失败')
      const data = res.data as unknown as { list?: Row[]; total?: number } | undefined
      setRows(data?.list ?? [])
      setTotal(data?.total ?? data?.list?.length ?? 0)
      setPage(nextPage)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(1)
  }, [load])

  const statusLabel = (s: unknown) =>
    s === 'pending' ? '待提交' : s === 'submitted' ? '已交卷' : s === 'graded' ? '已批改' : str(s)

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="我的答题卡" subtitle={`共 ${total} 条答题记录`} />
      <Notice tk={tk} text={error} />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : rows.length === 0 ? (
        <EmptyState
          colorScheme={colorScheme}
          dense
          askAiLabel={false}
          title="暂无答题记录"
          desc="参加考试后答题记录会出现在这里"
        />
      ) : (
        rows.map((row, i) => (
          <View key={String(row.id ?? i)} style={{ gap: rnSpacing.xs }}>
            <FieldLine
              tk={tk}
              label={str(
                row.paperTitle ?? row.examTitle ?? `试卷 ${str(row.paperId ?? row.examId)}`,
              )}
              value={`得分 ${str(row.score)} · ${row.isPassed ? '已通过' : '未通过'} · ${statusLabel(row.status)}`}
            />
            <FieldLine
              tk={tk}
              label="时间"
              value={`开始 ${fmtDate(row.startedAt ?? row.createdAt)} · 交卷 ${fmtDate(row.submittedAt)} · 用时 ${str(row.duration)} 秒`}
            />
          </View>
        ))
      )}
      {rows.length > 0 ? (
        <ActionRow>
          <ActionButton
            label="上一页"
            variant="outline"
            disabled={page <= 1 || loading}
            onPress={() => void load(page - 1)}
          />
          <ActionButton
            label="下一页"
            variant="outline"
            disabled={rows.length < 20 || loading}
            onPress={() => void load(page + 1)}
          />
        </ActionRow>
      ) : null}
    </CardBox>
  )
}

/* ==================== 在线考试 ==================== */

interface ExamLite {
  id: string
  title: string
  duration?: number
}

interface QItem {
  id: string
  type?: string
  title?: string
  options?: unknown
  score?: number
}

function optionsOf(q: QItem): { key: string; label: string }[] {
  const raw = q.options
  if (Array.isArray(raw)) {
    return raw.map((o, i) => {
      if (o && typeof o === 'object') {
        const obj = o as Record<string, unknown>
        const key = String(obj.key ?? obj.value ?? i)
        return { key, label: String(obj.value ?? obj.label ?? key) }
      }
      return { key: String(o), label: String(o) }
    })
  }
  return []
}

function isChoiceType(t: string): boolean {
  return ['single_choice', 'single', 'multi_choice', 'multiple', 'judgment', 'judge'].includes(t)
}

function isMultiType(t: string): boolean {
  return ['multi_choice', 'multiple'].includes(t)
}

function isJudgeType(t: string): boolean {
  return ['judgment', 'judge'].includes(t)
}

function answerOf(type: string, raw: string): unknown {
  const t = type || 'single_choice'
  if (isMultiType(t))
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  if (isJudgeType(t)) return raw === 'true'
  return raw
}

export function AdminAnswerOnline({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [exams, setExams] = useState<ExamLite[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [questions, setQuestions] = useState<QItem[]>([])
  const [recordId, setRecordId] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [remaining, setRemaining] = useState<number | null>(null)
  const [result, setResult] = useState<Row | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const loadExams = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getExams({ page: 1, pageSize: 100 })
      if (!res.success) throw new Error(res.error || '加载试卷失败')
      const data = res.data as { list?: ExamLite[] } | undefined
      const list = (data?.list ?? []).filter(
        (e) => !('isPublished' in e) || Boolean((e as unknown as Row).isPublished),
      )
      setExams(list)
      setSelectedId((prev) => prev || list[0]?.id || '')
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载试卷失败')
      setExams([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadExams()
  }, [loadExams])

  const submit = useCallback(
    async (auto = false) => {
      if (!recordId) return
      setBusy('submit')
      setError('')
      try {
        const payload = questions.map((q) => ({
          questionId: q.id,
          answer: answerOf(String(q.type ?? ''), answers[q.id] ?? ''),
        }))
        const res = await submitExamRecord(recordId, { answers: payload })
        if (!res.success) throw new Error(res.error || '交卷失败')
        const data = res.data as unknown as { result?: Row } | undefined
        setResult((data?.result ?? (res.data as unknown as Row) ?? {}) as Row)
        setRecordId('')
        setRemaining(null)
        if (auto) setError('答题时间已到，系统已自动交卷')
      } catch (e) {
        setError(e instanceof Error ? e.message : '交卷失败')
      } finally {
        setBusy('')
      }
    },
    [answers, questions, recordId],
  )

  useEffect(() => {
    if (remaining === null) return
    if (remaining <= 0) {
      void submit(true)
      return
    }
    const timer = setTimeout(() => setRemaining((n) => (n === null ? null : n - 1)), 1000)
    return () => clearTimeout(timer)
  }, [remaining, submit])

  const start = async (examId: string) => {
    if (!examId) return
    setBusy('start')
    setError('')
    setResult(null)
    setAnswers({})
    try {
      const [paperRes, qRes, startRes] = await Promise.all([
        getExamPaper<{ paper?: ExamLite }>(examId),
        getExamById(examId),
        startExam(examId),
      ])
      if (!qRes.success) throw new Error(qRes.error || '加载题目失败')
      if (!startRes.success) throw new Error(startRes.error || '开始考试失败')
      const data = qRes.data as { questions?: QItem[] } | undefined
      const qs = (data?.questions ?? []).filter(
        (q) => !String(q.type ?? '').startsWith('programming'),
      )
      setQuestions(qs)
      const sid = (startRes.data as { record?: { id?: string } } | undefined)?.record?.id ?? ''
      if (!sid) throw new Error('未拿到答题记录 ID')
      setRecordId(sid)
      const paper = paperRes.success
        ? (paperRes.data as { paper?: ExamLite } | undefined)?.paper
        : undefined
      const mins = Number(paper?.duration)
      setRemaining(Number.isFinite(mins) && mins > 0 ? Math.round(mins * 60) : null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '开始考试失败')
    } finally {
      setBusy('')
    }
  }

  const setAns = (qid: string, val: string) => setAnswers((prev) => ({ ...prev, [qid]: val }))

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="在线考试" subtitle="选择试卷后开始作答，倒计时结束自动交卷" />
      <Notice tk={tk} text={error} />
      <Notice
        tk={tk}
        tone="ok"
        text={result ? `交卷成功：得分 ${str(result.score ?? result.totalScore)}` : ''}
      />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : (
        <SegChips
          tk={tk}
          value={selectedId}
          options={exams.map((e) => ({ value: e.id, label: e.title }))}
          onChange={(v) => {
            setSelectedId(v)
            setRecordId('')
            setQuestions([])
            setResult(null)
          }}
        />
      )}
      {!recordId ? (
        <ActionRow>
          <ActionButton
            label="开始答题"
            loading={busy === 'start'}
            disabled={!selectedId}
            onPress={() => void start(selectedId)}
          />
          <ActionButton label="刷新试卷" variant="outline" onPress={() => void loadExams()} />
        </ActionRow>
      ) : (
        <>
          <Notice
            tk={tk}
            tone="muted"
            text={
              remaining === null
                ? '不限时'
                : `剩余 ${Math.floor(remaining / 60)} 分 ${remaining % 60} 秒`
            }
          />
          {questions.map((q, idx) => {
            const type = String(q.type ?? 'single_choice')
            const opts = optionsOf(q)
            const selected = answers[q.id] ?? ''
            const multi = isMultiType(type)
            const chosen = multi ? selected.split(',').filter(Boolean) : [selected]
            return (
              <View key={q.id} style={{ gap: rnSpacing['xs-loose'] }}>
                <FieldLine
                  tk={tk}
                  label={`第 ${idx + 1} 题（${str(q.score)} 分）`}
                  value={str(q.title)}
                />
                {isChoiceType(type) ? (
                  <View
                    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] }}
                  >
                    {(isJudgeType(type)
                      ? [
                          { key: 'true', label: '正确' },
                          { key: 'false', label: '错误' },
                        ]
                      : opts
                    ).map((opt) => {
                      const on = chosen.includes(opt.key)
                      return (
                        <Tappable
                          key={opt.key}
                          onPress={() => {
                            if (multi) {
                              const next = on
                                ? chosen.filter((k) => k !== opt.key)
                                : [...chosen, opt.key]
                              setAns(q.id, next.join(','))
                            } else {
                              setAns(q.id, opt.key)
                            }
                          }}
                          style={{
                            backgroundColor: on ? tk.brand.cta : tk.surface.inputBg,
                            borderColor: on ? tk.stroke.selected : tk.stroke.field,
                            borderRadius: rnRadiusFor.chip,
                            borderWidth: STROKE_WIDTH.base,
                            paddingHorizontal: rnSpacing.sm,
                            paddingVertical: rnSpacing.xs,
                          }}
                        >
                          <Text
                            style={{
                              color: on ? tk.brand.ctaForeground : tk.text.primary,
                              fontSize: rnType.bodySm.size,
                              lineHeight: rnType.bodySm.lineHeight,
                            }}
                          >
                            {opt.key}. {opt.label}
                          </Text>
                        </Tappable>
                      )
                    })}
                  </View>
                ) : (
                  <InputInline
                    tk={tk}
                    value={selected}
                    onChangeText={(v) => setAns(q.id, v)}
                    placeholder="填写答案"
                  />
                )}
              </View>
            )
          })}
          <ActionRow>
            <ActionButton
              label="交卷"
              loading={busy === 'submit'}
              onPress={() => void submit(false)}
            />
            <ActionButton
              label="放弃并返回"
              variant="outline"
              onPress={() => {
                setRecordId('')
                setQuestions([])
                setRemaining(null)
              }}
            />
          </ActionRow>
        </>
      )}
    </CardBox>
  )
}

/* ==================== 编程题 ==================== */

export function AdminAnswerProgramming({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [exams, setExams] = useState<ExamLite[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [question, setQuestion] = useState<QItem | null>(null)
  const [recordId, setRecordId] = useState('')
  const [language, setLanguage] = useState('javascript')
  const [code, setCode] = useState('')
  const [output, setOutput] = useState('')
  const [passed, setPassed] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const loadExams = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getExams({ page: 1, pageSize: 100 })
      if (!res.success) throw new Error(res.error || '加载试卷失败')
      const data = res.data as { list?: ExamLite[] } | undefined
      const list = data?.list ?? []
      setExams(list)
      setSelectedId((prev) => prev || list[0]?.id || '')
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载试卷失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadExams()
  }, [loadExams])

  const start = async (examId: string) => {
    if (!examId) return
    setBusy('start')
    setError('')
    setOutput('')
    setPassed(null)
    try {
      const [qRes, startRes] = await Promise.all([getExamById(examId), startExam(examId)])
      if (!qRes.success) throw new Error(qRes.error || '加载题目失败')
      if (!startRes.success) throw new Error(startRes.error || '开始失败')
      const list = (qRes.data as { questions?: QItem[] } | undefined)?.questions ?? []
      const q = list.find((x) => String(x.type ?? '').includes('program')) ?? list[0] ?? null
      if (!q) throw new Error('该试卷没有编程题')
      setQuestion(q)
      const sid = (startRes.data as { record?: { id?: string } } | undefined)?.record?.id ?? ''
      if (!sid) throw new Error('未拿到答题记录 ID')
      setRecordId(sid)
    } catch (e) {
      setError(e instanceof Error ? e.message : '开始失败')
    } finally {
      setBusy('')
    }
  }

  const run = async () => {
    if (!question) return
    setBusy('run')
    setError('')
    try {
      const data = await apiJson<Row>('/api/admin/edu/answer/run-code', {
        method: 'POST',
        body: JSON.stringify({ language, code, questionId: question.id }),
      })
      setPassed(Boolean(data.pass))
      setOutput(str(data.output ?? ''))
    } catch (e) {
      setError(e instanceof Error ? e.message : '运行失败')
    } finally {
      setBusy('')
    }
  }

  const submit = async () => {
    if (!question || !recordId) return
    setBusy('submit')
    setError('')
    try {
      const res = await submitExamRecord(recordId, {
        answers: [{ questionId: question.id, answer: { language, code } }],
      })
      if (!res.success) throw new Error(res.error || '交卷失败')
      setOutput('提交成功')
    } catch (e) {
      setError(e instanceof Error ? e.message : '交卷失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="编程题" subtitle="选试卷、写代码、运行测试并提交" />
      <Notice tk={tk} text={error} />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : (
        <SegChips
          tk={tk}
          value={selectedId}
          options={exams.map((e) => ({ value: e.id, label: e.title }))}
          onChange={(v) => {
            setSelectedId(v)
            setQuestion(null)
            setRecordId('')
          }}
        />
      )}
      {!question ? (
        <ActionButton
          label="开始编程题"
          loading={busy === 'start'}
          disabled={!selectedId}
          onPress={() => void start(selectedId)}
        />
      ) : (
        <>
          <FieldLine tk={tk} label="题目" value={str(question.title)} />
          <LabeledInput
            tk={tk}
            label="语言"
            value={language}
            onChangeText={setLanguage}
            placeholder="javascript"
          />
          <LabeledInput
            tk={tk}
            label="代码"
            value={code}
            onChangeText={setCode}
            placeholder="在这里写代码"
            multiline
          />
          <Notice tk={tk} tone={passed === false ? 'danger' : 'muted'} text={output} />
          <ActionRow>
            <ActionButton label="运行测试" loading={busy === 'run'} onPress={() => void run()} />
            <ActionButton
              label="提交答案"
              loading={busy === 'submit'}
              onPress={() => void submit()}
            />
            <ActionButton
              label="返回选题"
              variant="outline"
              onPress={() => {
                setQuestion(null)
                setRecordId('')
              }}
            />
          </ActionRow>
        </>
      )}
    </CardBox>
  )
}

/* ==================== 班级成员 ==================== */

export function AdminClassMembers({ colorScheme, params, query }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [classId, setClassId] = useState(params.classId ?? query.classId ?? '')
  const [members, setMembers] = useState<Row[]>([])
  const [newUserId, setNewUserId] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const load = useCallback(async () => {
    const cid = classId.trim()
    if (!cid) return setError('请填写班级 ID')
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<unknown>(
        `/api/admin/edu/classes/${encodeURIComponent(cid)}/members?page=1&pageSize=50`,
      )
      setMembers(taskBox(data))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setMembers([])
    } finally {
      setLoading(false)
    }
  }, [classId])

  const add = async () => {
    const uid = newUserId.trim()
    if (!uid) return setError('请填写要添加的用户 ID')
    setBusy('add')
    setError('')
    setOkText('')
    try {
      await apiJson(`/api/admin/edu/classes/${encodeURIComponent(classId.trim())}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId: uid }),
      })
      setNewUserId('')
      setOkText('成员已添加')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '添加失败')
    } finally {
      setBusy('')
    }
  }

  const remove = async (id: string) => {
    setBusy(`del-${id}`)
    setError('')
    setOkText('')
    try {
      await apiJson(
        `/api/admin/edu/classes/${encodeURIComponent(classId.trim())}/members/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      )
      setOkText('成员已移除')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '移除失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="班级成员管理" subtitle="输入班级 ID 查看、添加或移除成员" />
        <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
          <InputInline
            tk={tk}
            value={classId}
            onChangeText={setClassId}
            placeholder="班级 ID"
            onSubmitEditing={() => void load()}
          />
          <ActionButton label="加载成员" loading={loading} onPress={() => void load()} />
        </View>
        <LabeledInput
          tk={tk}
          label="添加成员（用户 ID）"
          value={newUserId}
          onChangeText={setNewUserId}
          placeholder="userId"
        />
        <ActionRow>
          <ActionButton
            label="添加成员"
            loading={busy === 'add'}
            disabled={!classId.trim()}
            onPress={() => void add()}
          />
        </ActionRow>
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="成员列表" subtitle={`共 ${members.length} 人`} />
        {loading ? (
          <LoadingLine tk={tk} />
        ) : members.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无成员数据"
            desc="填写班级 ID 后点「加载成员」"
          />
        ) : (
          members.map((m) => {
            const id = String(m.id ?? m.userId ?? '')
            return (
              <View key={id} style={{ gap: rnSpacing.xs }}>
                <FieldLine
                  tk={tk}
                  label={str(m.userName ?? m.nickname ?? m.userId)}
                  value={`用户 ID ${str(m.userId)} · 角色 ${str(m.role)} · ${m.status === 1 || m.status === 'active' ? '正常' : str(m.status)}`}
                />
                <FieldLine tk={tk} label="加入时间" value={fmtDate(m.joinedAt ?? m.createdAt)} />
                <ActionButton
                  label="移除"
                  variant="destructive"
                  loading={busy === `del-${id}`}
                  onPress={() => void remove(id)}
                />
              </View>
            )
          })
        )}
      </CardBox>
    </>
  )
}

/* ==================== 课程章节 ==================== */

interface LessonRow {
  id: string
  title?: string
}

interface ChapterRow extends Row {
  id?: string
  title?: string
  sortOrder?: number
}

export function AdminCourseChapters({ colorScheme, params, query }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [lessons, setLessons] = useState<LessonRow[]>([])
  const [lessonId, setLessonId] = useState(params.lessonId ?? query.lessonId ?? '')
  const [chapters, setChapters] = useState<ChapterRow[]>([])
  const [loadingLessons, setLoadingLessons] = useState(false)
  const [loading, setLoading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const loadLessons = useCallback(async () => {
    setLoadingLessons(true)
    try {
      const data = await apiJson<unknown>('/api/admin/learn/lessons?page=1&pageSize=100')
      const list = taskBox(data).map((l) => ({
        id: String(l.id ?? ''),
        title: String(l.title ?? ''),
      }))
      setLessons(list.filter((l) => l.id))
      setLessonId((prev) => prev || list[0]?.id || '')
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载课程失败')
    } finally {
      setLoadingLessons(false)
    }
  }, [])

  const loadChapters = useCallback(async () => {
    const lid = lessonId.trim()
    if (!lid) return
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<unknown>(`/api/learn/lessons/${encodeURIComponent(lid)}`)
      const box = data as { chapters?: unknown } | null
      setChapters((asList(box?.chapters ?? data) as ChapterRow[]) ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载章节失败')
      setChapters([])
    } finally {
      setLoading(false)
    }
  }, [lessonId])

  useEffect(() => {
    void loadLessons()
  }, [loadLessons])

  useEffect(() => {
    if (lessonId) void loadChapters()
  }, [lessonId, loadChapters])

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setSortOrder('0')
  }

  const save = async () => {
    if (!lessonId.trim()) return setError('请选择课程')
    if (!title.trim()) return setError('请填写章节标题')
    setBusy('save')
    setError('')
    setOkText('')
    try {
      const base = `/api/admin/learn/lessons/${encodeURIComponent(lessonId.trim())}/chapters`
      const body = JSON.stringify({ title: title.trim(), sortOrder: Number(sortOrder) || 0 })
      await apiJson(editingId ? `${base}/${encodeURIComponent(editingId)}` : base, {
        method: editingId ? 'PUT' : 'POST',
        body,
      })
      setOkText('章节已保存')
      resetForm()
      await loadChapters()
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  const remove = async (id: string) => {
    setBusy(`del-${id}`)
    setError('')
    try {
      await apiJson(
        `/api/admin/learn/lessons/${encodeURIComponent(lessonId.trim())}/chapters/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      )
      setOkText('章节已删除')
      await loadChapters()
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="课程章节管理" subtitle="选择课程后维护章节标题与排序" />
        {loadingLessons ? (
          <LoadingLine tk={tk} />
        ) : lessons.length > 0 ? (
          <SegChips
            tk={tk}
            value={lessonId}
            options={lessons.map((l) => ({ value: l.id, label: l.title || l.id }))}
            onChange={(v) => {
              setLessonId(v)
              resetForm()
            }}
          />
        ) : (
          <LabeledInput
            tk={tk}
            label="课程 ID"
            value={lessonId}
            onChangeText={setLessonId}
            placeholder="lessonId"
          />
        )}
        <ActionRow>
          <ActionButton label="刷新章节" variant="outline" onPress={() => void loadChapters()} />
        </ActionRow>
        <LabeledInput
          tk={tk}
          label={editingId ? '编辑章节标题' : '新增章节标题'}
          value={title}
          onChangeText={setTitle}
          placeholder="章节标题"
        />
        <LabeledInput
          tk={tk}
          label="排序（数字越小越靠前）"
          value={sortOrder}
          onChangeText={setSortOrder}
          keyboardType="numeric"
        />
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        <ActionRow>
          <ActionButton
            label={editingId ? '保存修改' : '新增章节'}
            loading={busy === 'save'}
            onPress={() => void save()}
          />
          {editingId ? (
            <ActionButton label="取消编辑" variant="outline" onPress={resetForm} />
          ) : null}
        </ActionRow>
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="章节列表" subtitle={`共 ${chapters.length} 节`} />
        {loading ? (
          <LoadingLine tk={tk} />
        ) : chapters.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无章节"
            desc="上方可新增章节"
          />
        ) : (
          chapters.map((ch) => {
            const id = String(ch.id ?? '')
            return (
              <View key={id} style={{ gap: rnSpacing.xs }}>
                <FieldLine tk={tk} label={`排序 ${str(ch.sortOrder)}`} value={str(ch.title)} />
                <ActionRow>
                  <ActionButton
                    label="编辑"
                    variant="outline"
                    onPress={() => {
                      setEditingId(id)
                      setTitle(String(ch.title ?? ''))
                      setSortOrder(String(ch.sortOrder ?? 0))
                    }}
                  />
                  <ActionButton
                    label="删除"
                    variant="destructive"
                    loading={busy === `del-${id}`}
                    onPress={() => void remove(id)}
                  />
                </ActionRow>
              </View>
            )
          })
        )}
      </CardBox>
    </>
  )
}

/* ==================== 课程付费配置 ==================== */

export function AdminCoursePay({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [rows, setRows] = useState<Row[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [courseId, setCourseId] = useState('')
  const [payType, setPayType] = useState('1')
  const [payCrowd, setPayCrowd] = useState('1')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const load = useCallback(
    async (nextPage = page) => {
      setLoading(true)
      setError('')
      try {
        const data = await apiJson<unknown>(
          `/api/admin/zhs-legacy/pay?page=${nextPage}&pageSize=20`,
        )
        const box = data as { list?: Row[]; total?: number } | null
        const list = box?.list ?? taskBox(data)
        setRows(list)
        setTotal(box?.total ?? list.length)
        setPage(nextPage)
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败')
        setRows([])
      } finally {
        setLoading(false)
      }
    },
    [page],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  const resetForm = () => {
    setEditingId(null)
    setCourseId('')
    setPayType('1')
    setPayCrowd('1')
    setAmount('')
  }

  const save = async () => {
    if (!courseId.trim()) return setError('请填写课程 ID')
    setBusy('save')
    setError('')
    setOkText('')
    try {
      const body = JSON.stringify({
        courseId: courseId.trim(),
        payType: Number(payType) || 0,
        payCrowd: Number(payCrowd) || 0,
        amount: amount.trim(),
      })
      await apiJson(
        editingId
          ? `/api/admin/zhs-legacy/pay/${encodeURIComponent(editingId)}`
          : '/api/admin/zhs-legacy/pay',
        {
          method: editingId ? 'PUT' : 'POST',
          body,
        },
      )
      setOkText('付费配置已保存')
      resetForm()
      await load(1)
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  const remove = async (id: string) => {
    setBusy(`del-${id}`)
    setError('')
    try {
      await apiJson(`/api/admin/zhs-legacy/pay/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setOkText('已删除')
      await load(page)
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title={editingId ? '编辑课程付费配置' : '新增课程付费配置'}
          subtitle="按课程与人群配置付费类型和金额"
        />
        <LabeledInput
          tk={tk}
          label="课程 ID"
          value={courseId}
          onChangeText={setCourseId}
          placeholder="courseId"
        />
        <LabeledInput
          tk={tk}
          label="付费类型（数字）"
          value={payType}
          onChangeText={setPayType}
          keyboardType="numeric"
        />
        <LabeledInput
          tk={tk}
          label="付费人群（数字）"
          value={payCrowd}
          onChangeText={setPayCrowd}
          keyboardType="numeric"
        />
        <LabeledInput
          tk={tk}
          label="金额"
          value={amount}
          onChangeText={setAmount}
          placeholder="如 99.00"
          keyboardType="numeric"
        />
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        <ActionRow>
          <ActionButton
            label={editingId ? '保存修改' : '新增配置'}
            loading={busy === 'save'}
            onPress={() => void save()}
          />
          {editingId ? (
            <ActionButton label="取消编辑" variant="outline" onPress={resetForm} />
          ) : null}
        </ActionRow>
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="付费配置列表" subtitle={`共 ${total} 条`} />
        {loading ? (
          <LoadingLine tk={tk} />
        ) : rows.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无付费配置"
            desc="上方表单可新增"
          />
        ) : (
          rows.map((row, i) => {
            const id = String(row.id ?? i)
            return (
              <View key={id} style={{ gap: rnSpacing.xs }}>
                <FieldLine
                  tk={tk}
                  label={`课程 ${str(row.courseId)}${row.title ? ` · ${str(row.title)}` : ''}`}
                  value={`类型 ${str(row.payType)} · 人群 ${str(row.payCrowd)} · ¥${str(row.amount)}`}
                />
                <FieldLine tk={tk} label="创建人" value={str(row.nickname ?? row.creator)} />
                <ActionRow>
                  <ActionButton
                    label="编辑"
                    variant="outline"
                    onPress={() => {
                      setEditingId(id)
                      setCourseId(String(row.courseId ?? ''))
                      setPayType(String(row.payType ?? 1))
                      setPayCrowd(String(row.payCrowd ?? 1))
                      setAmount(String(row.amount ?? ''))
                    }}
                  />
                  <ActionButton
                    label="删除"
                    variant="destructive"
                    loading={busy === `del-${id}`}
                    onPress={() => void remove(id)}
                  />
                </ActionRow>
              </View>
            )
          })
        )}
        {rows.length > 0 ? (
          <ActionRow>
            <ActionButton
              label="上一页"
              variant="outline"
              disabled={page <= 1 || loading}
              onPress={() => void load(page - 1)}
            />
            <ActionButton
              label="下一页"
              variant="outline"
              disabled={rows.length < 20 || loading}
              onPress={() => void load(page + 1)}
            />
          </ActionRow>
        ) : null}
      </CardBox>
    </>
  )
}

/* ==================== 题库管理 ==================== */

const QUESTION_TYPES: readonly { value: string; label: string; apiType: string }[] = [
  { value: 'single', label: '单选', apiType: 'single_choice' },
  { value: 'multi', label: '多选', apiType: 'multi_choice' },
  { value: 'judgment', label: '判断', apiType: 'judgment' },
  { value: 'fill', label: '填空', apiType: 'fill_blank' },
  { value: 'subjective', label: '主观', apiType: 'subjective' },
  { value: 'programming', label: '编程', apiType: 'programming' },
]

export function AdminExamQuestions({ colorScheme, params }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const initialType =
    params.type && QUESTION_TYPES.some((t) => t.value === params.type) ? params.type : 'single'
  const [typeKey, setTypeKey] = useState(initialType)
  const [papers, setPapers] = useState<LessonRow[]>([])
  const [paperId, setPaperId] = useState(params.paperId ?? '')
  const [rows, setRows] = useState<Row[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [score, setScore] = useState('5')
  const [sortOrder, setSortOrder] = useState('0')
  const [optionsText, setOptionsText] = useState('')
  const [answerText, setAnswerText] = useState('')
  const [analysis, setAnalysis] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const apiType = useMemo(
    () => QUESTION_TYPES.find((t) => t.value === typeKey)?.apiType ?? 'single_choice',
    [typeKey],
  )

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const data = await apiJson<unknown>('/api/admin/exam/papers?page=1&pageSize=100')
        const list = taskBox(data).map((p) => ({
          id: String(p.id ?? ''),
          title: String(p.title ?? ''),
        }))
        if (!alive) return
        setPapers(list.filter((p) => p.id))
        setPaperId((prev) => prev || list[0]?.id || '')
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : '加载试卷失败')
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const load = useCallback(async () => {
    if (!paperId) return
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<unknown>(
        `/api/admin/exam/papers/${encodeURIComponent(paperId)}/questions`,
      )
      const list = taskBox(data).filter((q) => {
        const t = String(q.type ?? '')
        return t === apiType || t === typeKey
      })
      setRows(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载题目失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [apiType, paperId, typeKey])

  useEffect(() => {
    if (paperId) void load()
  }, [paperId, load])

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setScore('5')
    setSortOrder('0')
    setOptionsText('')
    setAnswerText('')
    setAnalysis('')
  }

  const parseMaybeJson = (text: string, label: string): unknown => {
    const clean = text.trim()
    if (!clean) return undefined
    try {
      return JSON.parse(clean) as unknown
    } catch {
      throw new Error(`${label}不是合法 JSON`)
    }
  }

  const save = async () => {
    if (!paperId) return setError('请选择试卷')
    if (!title.trim()) return setError('请填写题干')
    setBusy('save')
    setError('')
    setOkText('')
    try {
      const options = parseMaybeJson(optionsText, '选项')
      const answer = parseMaybeJson(answerText, '答案')
      const bodyObj: Record<string, unknown> = {
        type: apiType,
        title: title.trim(),
        score: Number(score) || 0,
        sortOrder: Number(sortOrder) || 0,
        analysis: analysis.trim() || undefined,
      }
      if (options !== undefined) bodyObj.options = options
      if (answer !== undefined) bodyObj.answer = answer
      const path = editingId
        ? `/api/admin/exam/questions/${encodeURIComponent(editingId)}`
        : `/api/admin/exam/papers/${encodeURIComponent(paperId)}/questions`
      await apiJson(path, { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(bodyObj) })
      setOkText('题目已保存')
      resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  const remove = async (id: string) => {
    setBusy(`del-${id}`)
    setError('')
    try {
      await apiJson(`/api/admin/exam/questions/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setOkText('题目已删除')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="题库管理" subtitle="按试卷与题型维护题目，选项/答案使用 JSON" />
        <SegChips
          tk={tk}
          value={typeKey}
          options={QUESTION_TYPES.map((t) => ({ value: t.value, label: t.label }))}
          onChange={(v) => {
            setTypeKey(v)
            resetForm()
          }}
        />
        {papers.length > 0 ? (
          <SegChips
            tk={tk}
            value={paperId}
            options={papers.map((p) => ({ value: p.id, label: p.title || p.id }))}
            onChange={(v) => {
              setPaperId(v)
              resetForm()
            }}
          />
        ) : (
          <LabeledInput
            tk={tk}
            label="试卷 ID"
            value={paperId}
            onChangeText={setPaperId}
            placeholder="paperId"
          />
        )}
        <LabeledInput
          tk={tk}
          label="题干"
          value={title}
          onChangeText={setTitle}
          placeholder="题目内容"
          multiline
        />
        <LabeledInput
          tk={tk}
          label="分值"
          value={score}
          onChangeText={setScore}
          keyboardType="numeric"
        />
        <LabeledInput
          tk={tk}
          label="排序"
          value={sortOrder}
          onChangeText={setSortOrder}
          keyboardType="numeric"
        />
        <LabeledInput
          tk={tk}
          label={'选项 JSON（如 ["A","B"] 或 [{"key":"A","value":"选项"}]）'}
          value={optionsText}
          onChangeText={setOptionsText}
          placeholder="可留空"
          multiline
        />
        <LabeledInput
          tk={tk}
          label={'答案 JSON（如 "A"、["A","B"]、true）'}
          value={answerText}
          onChangeText={setAnswerText}
          placeholder="可留空"
          multiline
        />
        <LabeledInput
          tk={tk}
          label="解析"
          value={analysis}
          onChangeText={setAnalysis}
          placeholder="可选"
          multiline
        />
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        <ActionRow>
          <ActionButton
            label={editingId ? '保存修改' : '新增题目'}
            loading={busy === 'save'}
            onPress={() => void save()}
          />
          {editingId ? (
            <ActionButton label="取消编辑" variant="outline" onPress={resetForm} />
          ) : null}
          <ActionButton label="刷新" variant="outline" onPress={() => void load()} />
        </ActionRow>
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title={`${QUESTION_TYPES.find((t) => t.value === typeKey)?.label ?? ''}题列表`}
          subtitle={`共 ${rows.length} 题`}
        />
        {loading ? (
          <LoadingLine tk={tk} />
        ) : rows.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无题目"
            desc="切换试卷或新增题目"
          />
        ) : (
          rows.map((q) => {
            const id = String(q.id ?? '')
            return (
              <View key={id} style={{ gap: rnSpacing.xs }}>
                <FieldLine
                  tk={tk}
                  label={`${str(q.score)} 分 · 排序 ${str(q.sortOrder)}`}
                  value={str(q.title)}
                />
                {q.analysis ? (
                  <Notice tk={tk} tone="muted" text={`解析：${str(q.analysis)}`} />
                ) : null}
                <ActionRow>
                  <ActionButton
                    label="编辑"
                    variant="outline"
                    onPress={() => {
                      setEditingId(id)
                      setTitle(String(q.title ?? ''))
                      setScore(String(q.score ?? 5))
                      setSortOrder(String(q.sortOrder ?? 0))
                      setOptionsText(q.options !== undefined ? JSON.stringify(q.options) : '')
                      setAnswerText(q.answer !== undefined ? JSON.stringify(q.answer) : '')
                      setAnalysis(String(q.analysis ?? ''))
                    }}
                  />
                  <ActionButton
                    label="删除"
                    variant="destructive"
                    loading={busy === `del-${id}`}
                    onPress={() => void remove(id)}
                  />
                </ActionRow>
              </View>
            )
          })
        )}
      </CardBox>
    </>
  )
}

/* ==================== 学生 / 教师详情 ==================== */

function AdminUserDetail({
  colorScheme,
  params,
  query,
  kind,
}: AdminPageProps & { kind: 'student' | 'teacher' }) {
  const { tk, card } = useAdminUi(colorScheme)
  const [userId, setUserId] = useState(query.id ?? params.id ?? '')
  const [user, setUser] = useState<Row | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const id = userId.trim()
    if (!id) return setError('请填写用户 ID')
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<unknown>(`/api/admin/users/${encodeURIComponent(id)}`)
      const box = data as { user?: Row } | null
      setUser(box?.user ?? (data as Row))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (userId.trim()) void load()
  }, [load, userId])

  const lessons = asList(user?.lessons)
  const courses = asList(user?.courses)

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle
        tk={tk}
        title={kind === 'student' ? '学生详情' : '教师详情'}
        subtitle="按用户 ID 查询档案、学习/授课统计"
      />
      <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
        <InputInline
          tk={tk}
          value={userId}
          onChangeText={setUserId}
          placeholder="用户 ID"
          onSubmitEditing={() => void load()}
        />
        <ActionButton label="查询" loading={loading} onPress={() => void load()} />
      </View>
      <Notice tk={tk} text={error} />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : user ? (
        <>
          <FieldLine
            tk={tk}
            label="昵称 / ID"
            value={`${str(user.nickname ?? user.name)} · ${str(user.id)}`}
          />
          <FieldLine
            tk={tk}
            label="手机 / 邮箱"
            value={`${str(user.phone)} / ${str(user.email)}`}
          />
          <FieldLine
            tk={tk}
            label="等级 / 状态"
            value={`${str(user.level)} · ${str(user.status)}`}
          />
          {kind === 'teacher' ? (
            <>
              <FieldLine
                tk={tk}
                label="职称 / 简介"
                value={`${str(user.title)} · ${str(user.intro)}`}
              />
              <FieldLine
                tk={tk}
                label="课程 / 学生 / 评分"
                value={`${str(user.courseCount)} 门 · ${str(user.studentCount)} 人 · ${str(user.rating)} 分`}
              />
            </>
          ) : (
            <FieldLine
              tk={tk}
              label="考试 / 证书"
              value={`${str(user.examCount)} 场考试 · ${str(user.certCount)} 张证书`}
            />
          )}
          <FieldLine tk={tk} label="注册时间" value={fmtDate(user.createdAt)} />
          {kind === 'student' && lessons.length > 0 ? (
            <>
              <PageTitle tk={tk} title="学习进度" />
              {lessons.map((l, i) => (
                <FieldLine
                  key={String(l.id ?? i)}
                  tk={tk}
                  label={str(l.title)}
                  value={`进度 ${str(l.progress)}%`}
                />
              ))}
            </>
          ) : null}
          {kind === 'teacher' && courses.length > 0 ? (
            <>
              <PageTitle tk={tk} title="授课列表" />
              {courses.map((c, i) => (
                <FieldLine
                  key={String(c.id ?? i)}
                  tk={tk}
                  label={str(c.title)}
                  value={`报名 ${str(c.signupCount)} 人 · 评分 ${str(c.rating)}`}
                />
              ))}
            </>
          ) : null}
        </>
      ) : !error ? (
        <Notice tk={tk} tone="muted" text="输入用户 ID 后点「查询」查看详情。" />
      ) : null}
    </CardBox>
  )
}

export function AdminStudentDetail(props: AdminPageProps) {
  return <AdminUserDetail {...props} kind="student" />
}

export function AdminTeacherDetail(props: AdminPageProps) {
  return <AdminUserDetail {...props} kind="teacher" />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
