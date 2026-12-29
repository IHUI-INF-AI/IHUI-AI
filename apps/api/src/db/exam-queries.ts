// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, desc, asc, sql, inArray, arrayOverlaps } from 'drizzle-orm'
import { randomBytes } from 'node:crypto'
import { db } from './index.js'
import { asContainsTerm } from '../utils/like-escape.js'
import {
  examCategories,
  examPapers,
  examQuestions,
  examRecords,
  users,
  type ExamCategory,
  type ExamPaper,
  type ExamQuestion,
  type ExamRecord,
} from '@ihui/database'
// ihui_exam_score_sum/count:db 层不持有 fastify 实例,走模块级桥接函数打点
import { adjustExamScore } from '../plugins/business-metrics.js'

// =============================================================================
// Exam Categories
// =============================================================================

export async function findPublishedExamCategories(): Promise<ExamCategory[]> {
  return db
    .select()
    .from(examCategories)
    .where(eq(examCategories.status, 1))
    .orderBy(asc(examCategories.sort), asc(examCategories.createdAt))
}

export async function findAllExamCategories(): Promise<ExamCategory[]> {
  return db
    .select()
    .from(examCategories)
    .orderBy(asc(examCategories.sort), asc(examCategories.createdAt))
}

export async function findExamCategoryById(id: string): Promise<ExamCategory | undefined> {
  const rows = await db.select().from(examCategories).where(eq(examCategories.id, id)).limit(1)
  return rows[0]
}

interface CreateExamCategoryInput {
  name: string
  pid?: string | null
  sort?: number
  status?: number
}

export async function createExamCategory(data: CreateExamCategoryInput): Promise<ExamCategory> {
  const rows = await db
    .insert(examCategories)
    .values({
      name: data.name,
      pid: data.pid,
      sort: data.sort,
      status: data.status,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建试卷分类失败')
  return row
}

interface UpdateExamCategoryInput {
  name?: string
  pid?: string | null
  sort?: number
  status?: number
}

export async function updateExamCategory(
  id: string,
  data: UpdateExamCategoryInput,
): Promise<ExamCategory | undefined> {
  const rows = await db
    .update(examCategories)
    .set({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.pid !== undefined ? { pid: data.pid } : {}),
      ...(data.sort !== undefined ? { sort: data.sort } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    })
    .where(eq(examCategories.id, id))
    .returning()
  return rows[0]
}

export async function deleteExamCategory(id: string): Promise<void> {
  await db.delete(examCategories).where(eq(examCategories.id, id))
}

// =============================================================================
// Exam Papers
// =============================================================================

interface PaperWithCategory extends ExamPaper {
  categoryName: string | null
}

/**
 * 分页查询已发布试卷。
 * 仅返回 is_published=true 的试卷，支持关键词搜索(title/description)、categoryId 单值与 cidList 数组筛选。
 */
export async function findPublishedPapers(opts: {
  page: number
  pageSize: number
  search?: string
  categoryId?: string
  cidList?: string[]
  paperType?: string
}): Promise<{ list: PaperWithCategory[]; total: number }> {
  const conds = [eq(examPapers.isPublished, true), eq(examPapers.status, 1)]
  if (opts.search) {
    conds.push(
      sql`(${examPapers.title} ILIKE ${`%${opts.search}%`} OR ${examPapers.description} ILIKE ${`%${opts.search}%`})`,
    )
  }
  if (opts.categoryId) conds.push(eq(examPapers.categoryId, opts.categoryId))
  if (opts.cidList && opts.cidList.length > 0) {
    // 2026-07-21 安全审计加固:用 Drizzle 参数化 arrayOverlaps 替代 sql.raw 字符串拼接,
    // 消除 SQL 注入隐患(Zod 已验证 cidList[i] 是 string,安全做法仍应用参数化)
    conds.push(arrayOverlaps(examPapers.cidList, opts.cidList))
  }
  if (opts.paperType) conds.push(eq(examPapers.paperType, opts.paperType))
  const where = and(...conds)
  const [rows, totalRows] = await Promise.all([
    db
      .select({ paper: examPapers, categoryName: examCategories.name })
      .from(examPapers)
      .leftJoin(examCategories, eq(examPapers.categoryId, examCategories.id))
      .where(where)
      .orderBy(desc(examPapers.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(examPapers)
      .where(where),
  ])
  const list: PaperWithCategory[] = rows.map((r) => ({ ...r.paper, categoryName: r.categoryName }))
  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/** 管理员分页查询全部试卷(含未发布),支持 categoryId 单值与 cidList 数组筛选。 */
export async function findAllPapers(opts: {
  page: number
  pageSize: number
  search?: string
  categoryId?: string
  cidList?: string[]
  paperType?: string
}): Promise<{ list: PaperWithCategory[]; total: number }> {
  const conds = []
  if (opts.search) {
    conds.push(
      sql`(${examPapers.title} ILIKE ${`%${opts.search}%`} OR ${examPapers.description} ILIKE ${`%${opts.search}%`})`,
    )
  }
  if (opts.categoryId) conds.push(eq(examPapers.categoryId, opts.categoryId))
  if (opts.cidList && opts.cidList.length > 0) {
    // 2026-07-21 安全审计加固:用 Drizzle 参数化 arrayOverlaps 替代 sql.raw 字符串拼接,
    // 消除 SQL 注入隐患(Zod 已验证 cidList[i] 是 string,安全做法仍应用参数化)
    conds.push(arrayOverlaps(examPapers.cidList, opts.cidList))
  }
  if (opts.paperType) conds.push(eq(examPapers.paperType, opts.paperType))
  const where = conds.length ? and(...conds) : undefined
  const [rows, totalRows] = await Promise.all([
    db
      .select({ paper: examPapers, categoryName: examCategories.name })
      .from(examPapers)
      .leftJoin(examCategories, eq(examPapers.categoryId, examCategories.id))
      .where(where)
      .orderBy(desc(examPapers.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(examPapers)
      .where(where),
  ])
  const list: PaperWithCategory[] = rows.map((r) => ({ ...r.paper, categoryName: r.categoryName }))
  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/** 按 id 列表批量查询已发布试卷,保持入参顺序。 */
export async function findPublishedPapersByIds(ids: string[]): Promise<PaperWithCategory[]> {
  if (ids.length === 0) return []
  const rows = await db
    .select({ paper: examPapers, categoryName: examCategories.name })
    .from(examPapers)
    .leftJoin(examCategories, eq(examPapers.categoryId, examCategories.id))
    .where(
      and(
        eq(examPapers.isPublished, true),
        eq(examPapers.status, 1),
        sql`${examPapers.id} = ANY(${ids})`,
      ),
    )
  const byId = new Map(rows.map((r) => [r.paper.id, { ...r.paper, categoryName: r.categoryName }]))
  return ids.map((id) => byId.get(id)).filter((p): p is PaperWithCategory => Boolean(p))
}

export async function findPaperById(id: string): Promise<ExamPaper | undefined> {
  const rows = await db.select().from(examPapers).where(eq(examPapers.id, id)).limit(1)
  return rows[0]
}

interface CreatePaperInput {
  title: string
  description?: string
  categoryId?: string
  cidList?: string[] | null
  paperType?: string
  totalScore?: string
  passScore?: string
  duration?: number
  isPublished?: boolean
  isRandom?: boolean
  questionDisordered?: boolean
  optionDisordered?: boolean
  difficulty?: number
  status?: number
  createdBy?: string
}

export async function createPaper(data: CreatePaperInput): Promise<ExamPaper> {
  const rows = await db
    .insert(examPapers)
    .values({
      title: data.title,
      description: data.description,
      categoryId: data.categoryId,
      cidList: data.cidList,
      totalScore: data.totalScore,
      passScore: data.passScore,
      duration: data.duration,
      isPublished: data.isPublished,
      isRandom: data.isRandom,
      questionDisordered: data.questionDisordered,
      optionDisordered: data.optionDisordered,
      difficulty: data.difficulty,
      status: data.status,
      createdBy: data.createdBy,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建试卷失败')
  return row
}

interface UpdatePaperInput {
  title?: string
  description?: string | null
  categoryId?: string | null
  cidList?: string[] | null
  paperType?: string
  totalScore?: string
  passScore?: string
  duration?: number
  isPublished?: boolean
  isRandom?: boolean
  questionDisordered?: boolean
  optionDisordered?: boolean
  difficulty?: number
  questionCount?: number
  status?: number
}

export async function updatePaper(
  id: string,
  data: UpdatePaperInput,
): Promise<ExamPaper | undefined> {
  const rows = await db
    .update(examPapers)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.cidList !== undefined ? { cidList: data.cidList } : {}),
      ...(data.paperType !== undefined ? { paperType: data.paperType } : {}),
      ...(data.totalScore !== undefined ? { totalScore: data.totalScore } : {}),
      ...(data.passScore !== undefined ? { passScore: data.passScore } : {}),
      ...(data.duration !== undefined ? { duration: data.duration } : {}),
      ...(data.isPublished !== undefined ? { isPublished: data.isPublished } : {}),
      ...(data.isRandom !== undefined ? { isRandom: data.isRandom } : {}),
      ...(data.questionDisordered !== undefined
        ? { questionDisordered: data.questionDisordered }
        : {}),
      ...(data.optionDisordered !== undefined ? { optionDisordered: data.optionDisordered } : {}),
      ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
      ...(data.questionCount !== undefined ? { questionCount: data.questionCount } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      updatedAt: new Date(),
    })
    .where(eq(examPapers.id, id))
    .returning()
  return rows[0]
}

export async function deletePaper(id: string): Promise<void> {
  await db.delete(examPapers).where(eq(examPapers.id, id))
}

// =============================================================================
// Exam Questions
// =============================================================================

export async function findQuestionsByPaperId(paperId: string): Promise<ExamQuestion[]> {
  return db
    .select()
    .from(examQuestions)
    .where(eq(examQuestions.paperId, paperId))
    .orderBy(asc(examQuestions.sortOrder), asc(examQuestions.createdAt))
}

export async function findQuestionById(id: string): Promise<ExamQuestion | undefined> {
  const rows = await db.select().from(examQuestions).where(eq(examQuestions.id, id)).limit(1)
  return rows[0]
}

interface CreateQuestionInput {
  type: string
  title: string
  options?: unknown
  answer?: unknown
  analysis?: string
  score?: string
  sortOrder?: number
}

export async function createQuestion(
  paperId: string,
  data: CreateQuestionInput,
): Promise<ExamQuestion> {
  const rows = await db
    .insert(examQuestions)
    .values({
      paperId,
      type: data.type,
      title: data.title,
      options: data.options,
      answer: data.answer,
      analysis: data.analysis,
      score: data.score,
      sortOrder: data.sortOrder,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建题目失败')
  // 同步题目数量到试卷
  await syncQuestionCount(paperId)
  return row
}

interface UpdateQuestionInput {
  type?: string
  title?: string
  options?: unknown
  answer?: unknown
  analysis?: string | null
  score?: string
  sortOrder?: number
}

export async function updateQuestion(
  id: string,
  data: UpdateQuestionInput,
): Promise<ExamQuestion | undefined> {
  const rows = await db
    .update(examQuestions)
    .set({
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.options !== undefined ? { options: data.options } : {}),
      ...(data.answer !== undefined ? { answer: data.answer } : {}),
      ...(data.analysis !== undefined ? { analysis: data.analysis } : {}),
      ...(data.score !== undefined ? { score: data.score } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
    })
    .where(eq(examQuestions.id, id))
    .returning()
  return rows[0]
}

export async function deleteQuestion(id: string): Promise<void> {
  const question = await findQuestionById(id)
  await db.delete(examQuestions).where(eq(examQuestions.id, id))
  if (question) {
    await syncQuestionCount(question.paperId)
  }
}

/** 同步试卷的题目数量(question_count)。 */
async function syncQuestionCount(paperId: string): Promise<void> {
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(examQuestions)
    .where(eq(examQuestions.paperId, paperId))
  const count = Number(rows[0]?.count ?? 0)
  await db
    .update(examPapers)
    .set({ questionCount: count, updatedAt: new Date() })
    .where(eq(examPapers.id, paperId))
}

// =============================================================================
// Exam Records
// =============================================================================

/**
 * 分页查询当前用户的答题记录。
 */
export async function findMyExamRecords(
  userId: string,
  opts: { page: number; pageSize: number; search?: string },
): Promise<{
  list: ExamRecord[]
  total: number
  stats: { submitted: number; graded: number; passed: number }
}> {
  const conds = [eq(examRecords.userId, userId)]
  if (opts.search) {
    conds.push(sql`${examRecords.id}::text ILIKE ${asContainsTerm(opts.search)}`)
  }
  const where = and(...conds)
  const [list, totalRows, statRows] = await Promise.all([
    db
      .select()
      .from(examRecords)
      .where(where)
      .orderBy(desc(examRecords.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(examRecords)
      .where(where),
    db
      .select({
        submitted: sql<number>`COUNT(*) FILTER (WHERE ${examRecords.status} <> 'pending')::int`,
        graded: sql<number>`COUNT(*) FILTER (WHERE ${examRecords.status} = 'graded')::int`,
        passed: sql<number>`COUNT(*) FILTER (WHERE ${examRecords.isPassed} = true)::int`,
      })
      .from(examRecords)
      .where(eq(examRecords.userId, userId)),
  ])
  return {
    list,
    total: Number(totalRows[0]?.count ?? 0),
    stats: {
      submitted: Number(statRows[0]?.submitted ?? 0),
      graded: Number(statRows[0]?.graded ?? 0),
      passed: Number(statRows[0]?.passed ?? 0),
    },
  }
}

/** 学员考试报告聚合：全量统计总考试数、通过数与平均分。 */
export async function getUserExamReportStats(userId: string): Promise<{
  total: number
  passed: number
  avgScore: number
}> {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      passed: sql<number>`count(*) filter (where ${examRecords.isPassed} = true)::int`,
      avgScore: sql<number>`coalesce(round(avg(coalesce(${examRecords.score}, 0))), 0)::int`,
    })
    .from(examRecords)
    .where(eq(examRecords.userId, userId))
  return {
    total: Number(row?.total ?? 0),
    passed: Number(row?.passed ?? 0),
    avgScore: Number(row?.avgScore ?? 0),
  }
}

/** 查询学员全部考试记录（错题本聚合使用，避免只取前 100 条漏题）。 */
export async function findAllMyExamRecords(userId: string): Promise<ExamRecord[]> {
  return db
    .select()
    .from(examRecords)
    .where(eq(examRecords.userId, userId))
    .orderBy(desc(examRecords.createdAt))
}

export async function findExamRecordById(id: string): Promise<ExamRecord | undefined> {
  const rows = await db.select().from(examRecords).where(eq(examRecords.id, id)).limit(1)
  return rows[0]
}

/**
 * 管理员查询全站答题记录(分页,支持搜索)。
 */

/**
 * 开始答题：创建一条 pending 记录。
 * 同一用户同一试卷可多次答题(每次创建新记录)。
 */
export async function createExamRecord(paperId: string, userId: string): Promise<ExamRecord> {
  const rows = await db
    .insert(examRecords)
    .values({
      paperId,
      userId,
      status: 'pending',
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建答题记录失败')
  return row
}

interface GradedAnswer {
  questionId: string
  answer: unknown
  isCorrect: boolean
  score: number
}

interface ExamAnswerInput {
  questionId: string
  answer: unknown
}

interface GradeExamResult {
  gradedAnswers: GradedAnswer[]
  totalScore: number
  hasSubjective: boolean
}

/**
 * 纯判分函数(不触 DB):客观题自动判分 + 逐题明细。
 * - 按 questionId 去重,仅保留首次出现的答案(防止同一题重复计分)。
 * - 不在本试卷 questions 内的答案按 0 分计,不参与得分。
 * - single_choice/judgment: 直接比较答案。
 * - multi_choice: 排序后比较数组。
 * - fill_blank: 逐空比较(去空格)。
 * - subjective: 不自动判分,isCorrect=false,score=0,需人工评分。
 */
/**
 * 判分标量归一化。
 *
 * jsonb 的 `answer` 经驱动读回时，形如 "2"/"4" 的 JSON 字符串会被转成数字，
 * 而答题端提交的选项 key 恒为字符串（"2"/"4"）。用 Object.is 直接比会把正确题判错，
 * 因此单选自判断一律先归一为去空格后的字符串；数组题逐项归一后再排序比较。
 */
function normalizeAnswerScalar(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return String(value)
}

export function gradeExamAnswers(
  questions: readonly ExamQuestion[],
  answers: readonly ExamAnswerInput[],
): GradeExamResult {
  const seen = new Set<string>()
  let totalScore = 0
  let hasSubjective = false
  const gradedAnswers: GradedAnswer[] = []

  for (const a of answers) {
    if (seen.has(a.questionId)) continue
    seen.add(a.questionId)

    const q = questions.find((qq) => qq.id === a.questionId)
    if (!q) {
      gradedAnswers.push({
        questionId: a.questionId,
        answer: a.answer,
        isCorrect: false,
        score: 0,
      })
      continue
    }

    let isCorrect = false
    if (q.type === 'single_choice' || q.type === 'judgment') {
      isCorrect = normalizeAnswerScalar(a.answer) === normalizeAnswerScalar(q.answer)
    } else if (q.type === 'multi_choice') {
      const ans = Array.isArray(a.answer) ? a.answer.map(normalizeAnswerScalar).sort() : []
      const correct = Array.isArray(q.answer) ? q.answer.map(normalizeAnswerScalar).sort() : []
      isCorrect = ans.length === correct.length && ans.every((v, i) => v === correct[i])
    } else if (q.type === 'fill_blank') {
      const ans = Array.isArray(a.answer) ? a.answer : [a.answer]
      const correct = Array.isArray(q.answer) ? q.answer : [q.answer]
      isCorrect =
        ans.length === correct.length &&
        ans.every((v, i) => String(v).trim() === String(correct[i]).trim())
    } else if (q.type === 'subjective') {
      // 主观题不自动判分,标记待人工评分
      hasSubjective = true
    }
    const score = isCorrect ? Number(q.score) : 0
    totalScore += score
    gradedAnswers.push({ questionId: a.questionId, answer: a.answer, isCorrect, score })
  }

  return { gradedAnswers, totalScore, hasSubjective }
}

/**
 * 提交试卷并自动判分(客观题)。
 * - single_choice/judgment: 直接比较答案。
 * - multi_choice: 排序后比较数组。
 * - fill_blank: 逐空比较(去空格)。
 * - subjective: 不自动判分,isCorrect=false,score=0,需人工评分。
 * - 状态:有主观题 ⇒ submitted(已提交待人工阅卷);无主观题 ⇒ graded(自动判分完成)。
 *   与 exam-extended-queries.ts 状态机(answering→submitted→graded)一致。
 *
 * 返回判分结果(得分/是否通过/用时/逐题明细)。
 */
export async function submitExamRecord(
  id: string,
  userId: string,
  answers: Array<{ questionId: string; answer: unknown }>,
): Promise<{ score: number; isPassed: boolean; duration: number; answers: GradedAnswer[] }> {
  const record = await findExamRecordById(id)
  if (!record) throw new Error('答题记录不存在')
  if (record.userId !== userId) throw new Error('无权操作该答题记录')
  if (record.status === 'submitted' || record.status === 'graded') throw new Error('该试卷已提交')

  const questions = await findQuestionsByPaperId(record.paperId)
  const { gradedAnswers, totalScore, hasSubjective } = gradeExamAnswers(questions, answers)

  const paper = await findPaperById(record.paperId)
  const isPassed = totalScore >= Number(paper?.passScore ?? 60)
  const duration = Math.floor((Date.now() - record.startedAt.getTime()) / 1000)
  const finalStatus = hasSubjective ? 'submitted' : 'graded'

  await db
    .update(examRecords)
    .set({
      answers: gradedAnswers,
      score: String(totalScore),
      isPassed,
      status: finalStatus,
      submittedAt: new Date(),
      duration,
    })
    .where(eq(examRecords.id, id))

  return { score: totalScore, isPassed, duration, answers: gradedAnswers }
}

// =============================================================================
// Admin: 主观题人工评分 + 记录管理
// =============================================================================

interface ManualGradeItem {
  questionId: string
  score: number // 该题得分(0 ~ 题目分值)
  isCorrect?: boolean
}

/**
 * 管理员对主观题进行人工评分。
 * - 仅更新主观题答案的 score/isCorrect,其余答案保持不变。
 * - 重新汇总总分与是否通过,将状态置为 'graded'(全部判分完成),与
 *   exam-extended-queries.ts 的 submitted→graded 流转一致,不得回写 submitted。
 */
export async function gradeSubjectiveAnswers(
  recordId: string,
  grades: ManualGradeItem[],
): Promise<{ score: number; isPassed: boolean; status: string }> {
  const record = await findExamRecordById(recordId)
  if (!record) throw new Error('答题记录不存在')
  if (record.status === 'pending') throw new Error('该试卷尚未提交,无法评分')

  const questions = await findQuestionsByPaperId(record.paperId)
  const existingAnswers = (record.answers as GradedAnswer[] | null) ?? []
  const gradeMap = new Map(grades.map((g) => [g.questionId, g]))

  let totalScore = 0
  const updatedAnswers: GradedAnswer[] = existingAnswers.map((a) => {
    const q = questions.find((qq) => qq.id === a.questionId)
    const grade = gradeMap.get(a.questionId)
    if (grade && q) {
      const finalScore = Math.min(Math.max(0, grade.score), Number(q.score))
      totalScore += finalScore
      return { ...a, score: finalScore, isCorrect: grade.isCorrect ?? finalScore > 0 }
    }
    // 非主观题或未传入评分的答案保持原分
    totalScore += a.score
    return a
  })

  const paper = await findPaperById(record.paperId)
  const isPassed = totalScore >= Number(paper?.passScore ?? 60)

  await db
    .update(examRecords)
    .set({
      answers: updatedAnswers,
      score: String(totalScore),
      isPassed,
      status: 'graded', // 人工评分完成:submitted→graded,终态不得回写 submitted
    })
    .where(eq(examRecords.id, recordId))

  // ihui_exam_score_sum/count:提交判分时已按上一终态计过一次,人工阅卷只平移增量,
  // 避免同一答题记录被整笔重复累计(sum 恰等于该记录终态分数,count 不再 +1)
  adjustExamScore(totalScore - Number(record.score ?? 0))
  return { score: totalScore, isPassed, status: 'graded' }
}

/** Admin: 删除答题记录。 */
export async function deleteExamRecord(id: string): Promise<void> {
  await db.delete(examRecords).where(eq(examRecords.id, id))
}

/**
 * Admin: 分页查询答题记录(含试卷标题 + 用户昵称)。
 * 替代原 findAdminExamRecords,返回更丰富的关联信息。
 */
interface AdminExamRecordRow extends ExamRecord {
  paperTitle: string | null
  nickname: string | null
}

export async function findAdminExamRecordsRich(opts: {
  page: number
  pageSize: number
  search?: string
  paperId?: string
  status?: string
  ranked?: boolean
}): Promise<{
  list: AdminExamRecordRow[]
  total: number
  stats: { submitted: number; graded: number; passed: number }
}> {
  const conds = []
  if (opts.paperId) conds.push(eq(examRecords.paperId, opts.paperId))
  if (opts.status) conds.push(eq(examRecords.status, opts.status))
  if (opts.ranked) conds.push(inArray(examRecords.status, ['submitted', 'graded']))
  let where = conds.length ? and(...conds) : undefined
  if (opts.search) {
    const searchCond = sql`${examRecords.userId} IN (SELECT id FROM users WHERE nickname ILIKE ${asContainsTerm(opts.search)} OR phone ILIKE ${asContainsTerm(opts.search)})`
    where = where ? and(where, searchCond) : searchCond
  }
  const orderBy = opts.ranked
    ? [desc(examRecords.score), asc(examRecords.submittedAt), desc(examRecords.createdAt)]
    : [desc(examRecords.createdAt)]
  const [rows, totalRows, statRows] = await Promise.all([
    db
      .select({
        record: examRecords,
        paperTitle: examPapers.title,
        nickname: users.nickname,
      })
      .from(examRecords)
      .innerJoin(examPapers, eq(examRecords.paperId, examPapers.id))
      .leftJoin(users, eq(examRecords.userId, users.id))
      .where(where)
      .orderBy(...orderBy)
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(examRecords)
      .where(where),
    db
      .select({
        submitted: sql<number>`COUNT(*) FILTER (WHERE ${examRecords.status} <> 'pending')`,
        graded: sql<number>`COUNT(*) FILTER (WHERE ${examRecords.status} = 'graded')`,
        passed: sql<number>`COUNT(*) FILTER (WHERE ${examRecords.isPassed} = true)`,
      })
      .from(examRecords)
      .where(where),
  ])
  const list: AdminExamRecordRow[] = rows.map((r) => ({
    ...r.record,
    paperTitle: r.paperTitle,
    nickname: r.nickname,
  }))
  const stats = statRows[0]
  return {
    list,
    total: Number(totalRows[0]?.count ?? 0),
    stats: {
      submitted: Number(stats?.submitted ?? 0),
      graded: Number(stats?.graded ?? 0),
      passed: Number(stats?.passed ?? 0),
    },
  }
}

// =============================================================================
// Random Questions — 随机抽题
// =============================================================================

/** 题库数量不足错误,携带可用数量与需求数量便于前端提示。 */
export class InsufficientQuestionsError extends Error {
  constructor(
    public readonly available: number,
    public readonly required: number,
  ) {
    super(`题库数量不足:需要 ${required} 题,当前筛选池中仅 ${available} 题`)
    this.name = 'InsufficientQuestionsError'
  }
}

/** FNV-1a 哈希:将种子字符串映射为 32 位无符号整数。无 seed 时用时间戳+CSPRNG 回退。 */
function hashSeed(seed?: string): number {
  // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成试卷种子
  // 风险:Math.random 可预测 → 攻击者预测试卷抽题顺序 → 作弊风险
  if (!seed) return (Date.now() ^ randomBytes(4).readUInt32BE(0)) >>> 0
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** mulberry32 PRNG:给定 32 位种子,返回 [0,1) 伪随机数生成器(可重现)。 */
function mulberry32(a: number): () => number {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 确定性种子抽题:从 items 中按 seed 随机抽取 count 个,不重复。
 * - 同 seed + 同 items 顺序 → 结果一致(可重现)。
 * - items.length <= count 时全部返回(不丢弃)。
 * - 无 seed 时退化为不可重现的随机抽样。
 * 纯函数,不触 DB,便于单元测试。
 */
export function pickWithSeed<T>(items: readonly T[], count: number, seed?: string): T[] {
  if (count <= 0 || items.length === 0) return []
  if (items.length <= count) return [...items]
  const rng = mulberry32(hashSeed(seed))
  const arr = [...items]
  // Fisher-Yates shuffle(部分,仅前 count 个落位即可)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng() * (arr.length - i))
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr.slice(0, count)
}

interface RandomQuestionInput {
  examId?: string // 关联试卷(可选,限定题库池范围)
  questionTypes: string[] // 题型筛选
  difficulties?: number[] // 难度筛选(1-5)
  knowledgePointIds?: string[] // 知识点池(任一命中即入选)
  count: number // 抽题数量
  seed?: string // 随机种子(同 seed 同结果)
}

/**
 * 随机抽题:按题型/难度/知识点池筛选题库 → 数量校验 → seed 随机抽取。
 * - 题库不足时抛 InsufficientQuestionsError(由路由层捕获返回 400)。
 * - 使用应用层 seed + Fisher-Yates shuffle,避免大题库 ORDER BY RANDOM() 全表排序。
 */
export async function randomGetQuestionList(
  opts: RandomQuestionInput,
): Promise<{ list: ExamQuestion[]; total: number }> {
  const conds = []
  if (opts.examId) conds.push(eq(examQuestions.paperId, opts.examId))
  if (opts.questionTypes.length > 0) {
    conds.push(inArray(examQuestions.type, opts.questionTypes))
  }
  if (opts.difficulties && opts.difficulties.length > 0) {
    conds.push(inArray(examQuestions.difficulty, opts.difficulties))
  }
  if (opts.knowledgePointIds && opts.knowledgePointIds.length > 0) {
    // 2026-07-21 安全审计加固:用 Drizzle 参数化 arrayOverlaps 替代 sql.raw 字符串拼接,
    // 消除 SQL 注入隐患(Zod 已验证 id 是 uuid,安全做法仍应用参数化)
    conds.push(arrayOverlaps(examQuestions.knowledgePointIds, opts.knowledgePointIds))
  }
  const where = conds.length ? and(...conds) : undefined
  const pool = await db.select().from(examQuestions).where(where)
  if (pool.length < opts.count) {
    throw new InsufficientQuestionsError(pool.length, opts.count)
  }
  const picked = pickWithSeed(pool, opts.count, opts.seed)
  return { list: picked, total: pool.length }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
