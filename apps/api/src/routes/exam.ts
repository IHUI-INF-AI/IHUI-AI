// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { checkAuth } from '../plugins/auth.js'
import { requireAdmin, isJwtSystemAdmin } from '../plugins/require-permission.js'
import { db } from '../db/index.js'
import {
  examExam,
  examPaperQuestionRule,
  examSignUp,
  examWrongQuestion,
  examRecords,
} from '@ihui/database'
import { eq, sql, and, desc, inArray } from 'drizzle-orm'
import {
  findPublishedExamCategories,
  findAllExamCategories,
  findExamCategoryById,
  createExamCategory,
  updateExamCategory,
  deleteExamCategory,
  findPublishedPapers,
  findPublishedPapersByIds,
  findAllPapers,
  findPaperById,
  findQuestionsByPaperId,
  findQuestionById,
  findMyExamRecords,
  findExamRecordById,
  createExamRecord,
  submitExamRecord,
  createPaper,
  updatePaper,
  deletePaper,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  findAdminExamRecordsRich,
  gradeSubjectiveAnswers,
  deleteExamRecord,
  randomGetQuestionList,
  InsufficientQuestionsError,
} from '../db/exam-queries.js'
import {
  findChapterList,
  findChapterById,
  createChapter,
  updateChapter,
  deleteChapter,
  findSectionList,
  findSectionListByChapterIds,
  findSectionById,
  createSection,
  updateSection,
  deleteSection,
  updateChapterSortOrder,
  updateSectionSortOrder,
  findSignupList,
  findMarkRecordList,
  batchCreateWrongQuestions,
  findWrongQuestionsByUser,
  markWrongQuestionResolved,
  getWrongQuestionStats,
  type CreateOrUpdateWrongQuestionInput,
  enrollExam,
  startAnswering,
  submitExam,
  gradeExam,
  completeExam,
  getExamRecordStatus,
} from '../db/exam-extended-queries.js'
import { success, error } from '../utils/response.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { resolveDefaultChatModel } from '../utils/retired-providers.js'
import {
  ensureLlmPointsBalance,
  readMaxCompletionTokens,
  settleLlmPointsUsage,
} from '../services/ai-points-billing.js'
import { estimateTokens } from '../services/context-manager-service.js'
import { releasePointsHold } from '../services/points-service.js'
import { isAppError } from '../errors/AppError.js'
import { contentEqual } from '@ihui/shared'

/** F-168:答题记录属主判定。查询函数只按 id,调用点必须显式比对 userId。 */
async function isExamRecordOwner(recordId: string, userId: string): Promise<boolean> {
  const record = await getExamRecordStatus(recordId)
  return !!record && record.userId === userId
}

const QUESTION_TYPES = [
  'single_choice',
  'multi_choice',
  'judgment',
  'fill_blank',
  'subjective',
] as const

// 前端 api-client 'single' | 'multiple' | 'judge' | 'fill' | 'essay'
// 数据库     single_choice | multi_choice | judgment | fill_blank | subjective
const QUESTION_TYPE_TO_API: Record<
  (typeof QUESTION_TYPES)[number],
  'single' | 'multiple' | 'judge' | 'fill' | 'essay'
> = {
  single_choice: 'single',
  multi_choice: 'multiple',
  judgment: 'judge',
  fill_blank: 'fill',
  subjective: 'essay',
}

const QUESTION_TYPE_FROM_API: Record<
  'single' | 'multiple' | 'judge' | 'fill' | 'essay',
  (typeof QUESTION_TYPES)[number]
> = {
  single: 'single_choice',
  multiple: 'multi_choice',
  judge: 'judgment',
  fill: 'fill_blank',
  essay: 'subjective',
}

function toApiQuestionType(t: string): 'single' | 'multiple' | 'judge' | 'fill' | 'essay' {
  return (
    (QUESTION_TYPE_TO_API as Record<string, 'single' | 'multiple' | 'judge' | 'fill' | 'essay'>)[
      t
    ] ?? 'single'
  )
}

// 答案投影为可读文本:数组顿号连接、布尔对/错、对象 JSON(供小程序题目回顾逐字展示)
function formatAnswerText(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined
  if (typeof v === 'boolean') return v ? '对' : '错'
  if (Array.isArray(v)) return v.map((x) => String(x)).join('、')
  if (typeof v === 'object') return JSON.stringify(v)
  const s = String(v)
  return s === '' ? undefined : s
}

function fromApiQuestionType(
  t: 'single' | 'multiple' | 'judge' | 'fill' | 'essay',
): (typeof QUESTION_TYPES)[number] {
  return QUESTION_TYPE_FROM_API[t] ?? 'single_choice'
}

// 题目选项:DB 存 [{key,text}] 或 [{key,value}],前端 api-client 期望 {key,value}[] 或 null
function normalizeOptionsForApi(raw: unknown): { key: string; value: string }[] | null {
  if (!Array.isArray(raw)) return null
  return raw.map((o) => {
    if (o && typeof o === 'object') {
      const obj = o as Record<string, unknown>
      const key = String(obj.key ?? '')
      const value = String(obj.value ?? obj.text ?? '')
      return { key, value }
    }
    return { key: String(o), value: String(o) }
  })
}

const paperTypeSchema = z.enum(['normal', 'random', 'mock', 'exam'])

// =============================================================================
// Zod schemas
// =============================================================================

const idParamSchema = z.strictObject({ id: z.uuid({ error: '无效的 ID' }) })

const papersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  categoryId: z
    .unknown()
    .transform((v) => (v === '' || v === null || v === undefined ? undefined : v))
    .pipe(z.uuid({ error: '无效的分类 ID' }).optional())
    .optional(),
  cidList: z
    .unknown()
    .transform((v) => {
      if (v === '' || v === null || v === undefined) return undefined
      if (Array.isArray(v)) return v
      return String(v)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    })
    .pipe(
      z
        .array(z.uuid({ error: '无效的分类 ID' }))
        .max(100)
        .optional(),
    )
    .optional(),
  paperType: paperTypeSchema.optional(),
})

const createExamCategorySchema = z.object({
  name: z.string().min(1).max(100),
  pid: z.uuid().nullable().optional(),
  sort: z.number().int().min(0).optional(),
  status: z.number().int().min(0).max(1).optional(),
})

const updateExamCategorySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  pid: z.uuid().nullable().optional(),
  sort: z.number().int().min(0).optional(),
  status: z.number().int().min(0).max(1).optional(),
})

const adminRecordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  paperId: z.uuid().optional(),
  status: z.string().max(20).optional(),
  // 成绩排名：仅取已交卷/已评分记录，按分数从高到低排序后再分页，避免前端只拿第一页重排导致排名失真
  ranked: z.enum(['1', 'true']).optional(),
})

const gradeSubjectiveSchema = z.object({
  grades: z
    .array(
      z.object({
        questionId: z.uuid(),
        score: z.number().min(0),
        isCorrect: z.boolean().optional(),
      }),
    )
    .min(1, '评分项不能为空'),
})

const createPaperSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  categoryId: z.uuid().optional(),
  cidList: z
    .array(z.uuid({ error: '无效的分类 ID' }))
    .max(100)
    .optional(),
  paperType: paperTypeSchema.optional(),
  totalScore: z.string().optional(),
  passScore: z.string().optional(),
  duration: z.number().int().min(1).max(600).optional(),
  isPublished: z.boolean().optional(),
  isRandom: z.boolean().optional(),
  questionDisordered: z.boolean().optional(),
  optionDisordered: z.boolean().optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  status: z.number().int().optional(),
})

const updatePaperSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
  cidList: z
    .array(z.uuid({ error: '无效的分类 ID' }))
    .max(100)
    .nullable()
    .optional(),
  paperType: paperTypeSchema.optional(),
  totalScore: z.string().optional(),
  passScore: z.string().optional(),
  duration: z.number().int().min(1).max(600).optional(),
  isPublished: z.boolean().optional(),
  isRandom: z.boolean().optional(),
  questionDisordered: z.boolean().optional(),
  optionDisordered: z.boolean().optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  status: z.number().int().optional(),
})

const createQuestionSchema = z.object({
  // 兼容:前端 api-client 用 'single' | 'multiple' | 'judge' | 'fill' | 'essay'
  type: z
    .union([z.enum(QUESTION_TYPES), z.enum(['single', 'multiple', 'judge', 'fill', 'essay'])])
    .transform((t) =>
      (QUESTION_TYPES as readonly string[]).includes(t)
        ? (t as (typeof QUESTION_TYPES)[number])
        : fromApiQuestionType(t as 'single' | 'multiple' | 'judge' | 'fill' | 'essay'),
    ),
  title: z.string().min(1),
  options: z.unknown().optional(),
  answer: z.unknown().optional(),
  analysis: z.string().optional(),
  score: z.string().optional(),
  sortOrder: z.number().int().min(0).optional(),
})

const updateQuestionSchema = z.object({
  type: z
    .union([z.enum(QUESTION_TYPES), z.enum(['single', 'multiple', 'judge', 'fill', 'essay'])])
    .transform((t) =>
      (QUESTION_TYPES as readonly string[]).includes(t)
        ? (t as (typeof QUESTION_TYPES)[number])
        : fromApiQuestionType(t as 'single' | 'multiple' | 'judge' | 'fill' | 'essay'),
    )
    .optional(),
  title: z.string().min(1).optional(),
  options: z.unknown().nullable().optional(),
  answer: z.unknown().nullable().optional(),
  analysis: z.string().nullable().optional(),
  score: z.string().optional(),
  sortOrder: z.number().int().min(0).optional(),
})

const submitExamSchema = z.object({
  answers: z
    .array(
      z
        .object({
          questionId: z.uuid(),
          // 兼容:前端 api-client submitAnswer 用 answer,原 userAnswer 保留
          userAnswer: z.unknown().optional(),
          answer: z.unknown().optional(),
        })
        .transform((a) => ({
          questionId: a.questionId,
          answer: a.answer ?? a.userAnswer,
        })),
    )
    .min(1, '答案不能为空')
    .max(500),
})

const randomQuestionsSchema = z.object({
  examId: z.uuid().optional(),
  questionTypes: z.array(z.enum(QUESTION_TYPES)).min(1, '至少选择一种题型').max(20),
  difficulties: z.array(z.number().int().min(1).max(5)).max(10).optional(),
  knowledgePointIds: z.array(z.uuid()).max(100).optional(),
  count: z.number().int().min(1).max(500),
  seed: z.string().max(200).optional(),
})

const submitAnswersSchema = z.object({
  examId: z.uuid({ error: '无效的试卷 ID' }),
  examRecordId: z.uuid().optional(),
  // 兼容:前端 api-client submitAnswer 用 answer,原 userAnswer 保留
  answers: z
    .array(
      z
        .object({
          questionId: z.uuid(),
          userAnswer: z.unknown().optional(),
          answer: z.unknown().optional(),
        })
        .transform((a) => ({
          questionId: a.questionId,
          userAnswer: a.userAnswer ?? a.answer,
        })),
    )
    .min(1, '答案不能为空')
    .max(500),
})

const wrongQuestionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  examId: z
    .unknown()
    .transform((v) => (v === '' || v === null || v === undefined ? undefined : v))
    .pipe(z.uuid({ error: '无效的试卷 ID' }).optional())
    .optional(),
  isResolved: z
    .unknown()
    .transform((v) => {
      if (v === '' || v === null || v === undefined) return undefined
      return v === 'true'
    })
    .pipe(z.boolean().optional())
    .optional(),
})

const resolveQuestionParamSchema = z.strictObject({
  questionId: z.uuid({ error: '无效的题目 ID' }),
})

// ----- 试卷分类/题库分类/阅卷 schemas -----

const updateCategoryWithIdSchema = updateExamCategorySchema.extend({
  id: z.uuid({ error: '无效的 ID' }),
})

const deleteCategorySchema = z.object({
  id: z.uuid({ error: '无效的 ID' }),
})

const autoMarkPaperSchema = z.object({
  recordId: z.uuid({ error: '无效的记录 ID' }),
  paperId: z.uuid({ error: '无效的试卷 ID' }),
})

const manualMarkPaperSchema = z.object({
  recordId: z.uuid({ error: '无效的记录 ID' }),
  scores: z
    .array(
      z.object({
        questionId: z.uuid(),
        score: z.number().min(0),
        isCorrect: z.boolean().optional(),
      }),
    )
    .min(1, '评分项不能为空'),
})

const checkSubmittedSchema = z.object({
  recordId: z.uuid({ error: '无效的记录 ID' }),
  paperId: z.uuid({ error: '无效的试卷 ID' }),
})

// ----- 章节/小节/排序/报名/待评分 schemas -----

const chapterIdParamSchema = z.object({
  id: z.uuid({ error: '无效的 ID' }),
  chapterId: z.uuid({ error: '无效的章节 ID' }),
})

const sectionParamSchema = z.object({
  id: z.uuid({ error: '无效的 ID' }),
  chapterId: z.uuid({ error: '无效的章节 ID' }),
  sectionId: z.uuid({ error: '无效的小节 ID' }),
})

const createChapterSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  sort: z.number().int().min(0).optional(),
})

const updateChapterSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  sort: z.number().int().min(0).optional(),
})

const createSectionSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  questionIds: z.array(z.uuid()).max(100).optional(),
  sort: z.number().int().min(0).optional(),
})

const updateSectionSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  questionIds: z.array(z.uuid()).max(100).nullable().optional(),
  sort: z.number().int().min(0).optional(),
})

const sortOrderSchema = z.object({
  type: z.enum(['chapter', 'section']),
  items: z
    .array(
      z.object({
        id: z.uuid(),
        sort: z.number().int().min(0),
      }),
    )
    .min(1, '排序项不能为空')
    .max(100),
})

const signupsQuerySchema = z.object({
  paperId: z.uuid().optional(),
  userId: z.uuid().optional(),
})

const pendingMarksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  paperId: z.uuid().optional(),
  search: z.string().max(200).optional(),
})

// ----- 状态机 schemas -----

const recordIdParamSchema = z.object({
  recordId: z.uuid({ error: '无效的记录 ID' }),
})

const gradeStatusSchema = z.object({
  score: z.number().min(0).max(100),
})

// =============================================================================
// 路由：公共端点(需登录) + Admin 端点
// =============================================================================

export const examRoutes: FastifyPluginAsync = async (server) => {
  const eidParam = z.object({ eid: z.string() })
  const sidParam = z.object({ sid: z.string() })
  const widParam = z.object({ wid: z.string() })
  const ridParam = z.object({ rid: z.string() })

  // ===========================================================================
  // 公共端点（需登录）
  // ===========================================================================

  // GET /exam/categories - 启用的试卷分类列表
  server.get('/exam/categories', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const list = await findPublishedExamCategories()
    return reply.send(success({ list }))
  })

  // GET /exam/papers - 已发布试卷列表(分页,支持搜索 + categoryId 筛选)
  server.get('/exam/papers', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = papersQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { list, total } = await findPublishedPapers({
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      search: parsed.data.search,
      categoryId: parsed.data.categoryId,
      cidList: parsed.data.cidList,
      paperType: parsed.data.paperType,
    })
    return reply.send(
      success({
        list,
        total,
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
      }),
    )
  })

  // GET /exam/papers/:id - 试卷详情(不含答案)
  server.get('/exam/papers/:id', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const paper = await findPaperById(parsed.data.id)
    if (!paper || !paper.isPublished || paper.status !== 1) {
      return reply.status(404).send(error(404, '试卷不存在'))
    }
    return reply.send(success({ paper }))
  })

  // GET /exam/papers/by-ids - 按 id 列表批量查询已发布试卷
  server.get('/exam/papers/by-ids', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const idsParam = (request.query as { ids?: string }).ids ?? ''
    const ids = idsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (ids.length === 0) return reply.send(success({ list: [] }))
    const list = await findPublishedPapersByIds(ids)
    return reply.send(success({ list }))
  })

  // GET /exam/papers/:id/questions - 试卷题目(不含正确答案,用于答题)
  // 响应: { exam: Exam, questions: ExamQuestion[] }  匹配前端 api-client getExamById
  server.get('/exam/papers/:id/questions', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const paper = await findPaperById(parsed.data.id)
    if (!paper || !paper.isPublished || paper.status !== 1) {
      return reply.status(404).send(error(404, '试卷不存在'))
    }
    const questions = await findQuestionsByPaperId(parsed.data.id)
    // 剥离正确答案与解析,仅返回答题所需字段 + 题型映射
    const safeQuestions = questions.map((q) => ({
      id: q.id,
      examId: q.paperId,
      type: toApiQuestionType(q.type),
      title: q.title,
      options: normalizeOptionsForApi(q.options),
      score: Number(q.score),
      sortOrder: q.sortOrder,
    }))
    const exam = {
      id: paper.id,
      title: paper.title,
      description: paper.description ?? '',
      courseId: null as string | null,
      duration: paper.duration,
      totalScore: Number(paper.totalScore),
      passScore: Number(paper.passScore),
      questionCount: paper.questionCount,
      attemptCount: 0,
      maxAttempts: 999,
      startTime: null as string | null,
      endTime: null as string | null,
      status: paper.isPublished ? 'published' : 'draft',
      createdAt: paper.createdAt.toISOString(),
    }
    return reply.send(success({ exam, questions: safeQuestions }))
  })

  // POST /exam/papers/:id/start - 开始答题(创建 pending 记录)
  server.post('/exam/papers/:id/start', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const paper = await findPaperById(parsed.data.id)
    if (!paper || !paper.isPublished || paper.status !== 1) {
      return reply.status(404).send(error(404, '试卷不存在'))
    }
    const userId = request.userId!
    const record = await createExamRecord(parsed.data.id, userId)
    // ihui_exam_started_total + question_used(按试卷分类,question_bank 无实体,标签用 category)
    server.recordExamStarted()
    server.recordExamQuestionUsed(String(paper.categoryId ?? 'uncategorized'), paper.questionCount)
    return reply.status(201).send(success({ record }))
  })

  // POST /exam/records/:id/submit - 提交试卷(自动判分)
  server.post('/exam/records/:id/submit', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const bodyParsed = submitExamSchema.safeParse(request.body)
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    try {
      const result = await submitExamRecord(
        parsed.data.id,
        userId,
        bodyParsed.data.answers as Array<{ questionId: string; answer: unknown }>,
      )
      // ihui_exam_submitted_total + score_sum/score_count(成对累加,avg=sum/count)
      server.recordExamSubmitted()
      server.recordExamScore(result.score)
      return reply.send(success({ result }))
    } catch (e) {
      const msg = (e as Error).message
      if (msg.includes('不存在') || msg.includes('无权')) {
        return reply.status(404).send(error(404, msg))
      }
      if (msg.includes('已提交')) {
        return reply.status(409).send(error(409, msg))
      }
      throw e
    }
  })

  // GET /exam/records - 我的答题记录(分页)
  // 响应: PageData<ExamRecord>,匹配前端 api-client getMyRecords
  server.get('/exam/records', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        examId: z.uuid().optional(),
        search: z.string().trim().max(100).optional(),
      })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const { list, total, stats } = await findMyExamRecords(userId, {
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      search: parsed.data.search || undefined,
    })
    return reply.send(
      success({
        list,
        total,
        stats,
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
      }),
    )
  })

  // GET /exam/records/check-submitted - 检查用户是否已提交某考试(扁平 boolean)
  // 响应: boolean,匹配前端 api-client checkSubmitted
  server.get('/exam/records/check-submitted', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z
      .object({
        examId: z.uuid({ error: '无效的试卷 ID' }),
      })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    // 查询最新一条该试卷的已提交记录
    const rows = await db
      .select()
      .from(examRecords)
      .where(and(eq(examRecords.userId, userId), eq(examRecords.paperId, parsed.data.examId)))
      .orderBy(desc(examRecords.submittedAt))
      .limit(1)
    const submitted = rows[0]
      ? rows[0].status === 'submitted' ||
        rows[0].status === 'graded' ||
        rows[0].status === 'completed'
      : false
    return reply.send(success(submitted))
  })

  // GET /exam/records/:id - 答题记录详情(含正确答案)
  // 响应: ExamResult 形状(扁平),匹配前端 api-client getResult
  server.get('/exam/records/:id', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const record = await findExamRecordById(parsed.data.id)
    if (!record || record.userId !== userId) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    const questions = await findQuestionsByPaperId(record.paperId)
    const qMap = new Map(questions.map((q) => [q.id, q]))
    const paper = await findPaperById(record.paperId)
    const storedAnswers =
      (record.answers as Array<{
        questionId: string
        answer: unknown
        isCorrect?: boolean
        score?: number
      }> | null) ?? []
    const totalScore = Number(record.score ?? 0)
    const correctCount = storedAnswers.filter((a) => a.isCorrect).length
    const wrongCount = storedAnswers.filter((a) => a.isCorrect === false).length
    const unansweredCount = Math.max(0, questions.length - storedAnswers.length)
    // 扁平 ExamResult 形状
    const result = {
      examId: record.paperId,
      score: totalScore,
      totalScore: paper ? Number(paper.totalScore) : totalScore,
      isPassed: !!record.isPassed,
      correctCount,
      wrongCount,
      unansweredCount,
      duration: record.duration ?? 0,
      submittedAt: record.submittedAt
        ? new Date(record.submittedAt).toISOString()
        : new Date(record.createdAt).toISOString(),
      details: storedAnswers.map((a) => {
        const q = qMap.get(a.questionId)
        return {
          questionId: a.questionId,
          title: q?.title ?? '',
          userAnswer: (a.answer ?? null) as string | string[],
          correctAnswer: (q?.answer ?? null) as string | string[],
          isCorrect: !!a.isCorrect,
          score: a.score ?? 0,
          analysis: q?.analysis ?? null,
        }
      }),
    }
    return reply.send(success(result))
  })

  // GET /exam/:id/result - 答题结果(小程序 exam/list 已完成记录 → result 页调用)
  // :id = examRecords.id。与 GET /exam/records/:id 同源,按小程序 ExamResultInfo 扁平形状投影;
  // 名次/总人数按同卷已提交记录实时聚合(score 高者在前,当前记录得分参与排名)。
  server.get('/exam/:id/result', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const record = await findExamRecordById(parsed.data.id)
    if (!record || record.userId !== userId) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    const paper = await findPaperById(record.paperId)
    const questions = await findQuestionsByPaperId(record.paperId)
    const storedAnswers =
      (record.answers as Array<{
        questionId: string
        answer: unknown
        isCorrect?: boolean
      }> | null) ?? []
    const submittedStatuses = ['submitted', 'graded', 'completed'] as const
    const [peers] = await db
      .select({
        total: sql<number>`count(*)::int`,
        better: sql<number>`(count(*) filter (where ${examRecords.score} > ${Number(record.score ?? 0)}))::int`,
      })
      .from(examRecords)
      .where(
        and(
          eq(examRecords.paperId, record.paperId),
          inArray(examRecords.status, [...submittedStatuses]),
        ),
      )
    return reply.send(
      success({
        score: Number(record.score ?? 0),
        pass: !!record.isPassed,
        rank: peers ? (peers.better ?? 0) + 1 : undefined,
        total: peers?.total ?? undefined,
        duration: record.duration ?? 0,
        correct: storedAnswers.filter((a) => a.isCorrect).length,
        wrong: storedAnswers.filter((a) => a.isCorrect === false).length,
        unanswered: Math.max(0, questions.length - storedAnswers.length),
        passScore: paper ? Number(paper.passScore) : undefined,
        totalScore: paper ? Number(paper.totalScore) : undefined,
      }),
    )
  })

  // GET /exam/:id/review - 答题记录逐题回顾(小程序 result 页"题目回顾"区)
  // :id = examRecords.id;myAnswer/correctAnswer 投影为可读文本(数组顿号连接、布尔对/错)。
  server.get('/exam/:id/review', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const record = await findExamRecordById(parsed.data.id)
    if (!record || record.userId !== userId) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    const questions = await findQuestionsByPaperId(record.paperId)
    const qMap = new Map(questions.map((q) => [q.id, q]))
    const storedAnswers =
      (record.answers as Array<{
        questionId: string
        answer: unknown
        isCorrect?: boolean
        score?: unknown
      }> | null) ?? []
    const list = storedAnswers.map((a) => {
      const q = qMap.get(a.questionId)
      return {
        id: a.questionId,
        title: q?.title ?? '',
        type: q ? toApiQuestionType(q.type) : undefined,
        myAnswer: formatAnswerText(a.answer),
        correctAnswer: formatAnswerText(q?.answer),
        analysis: q?.analysis ?? undefined,
        isCorrect: !!a.isCorrect,
        score: Number(a.score ?? 0),
      }
    })
    return reply.send(success({ list }))
  })

  // POST /exam/random-questions - 随机抽题(按题型/难度/知识点池筛选 + seed 可重现)
  server.post('/exam/random-questions', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = randomQuestionsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const { list, total } = await randomGetQuestionList(parsed.data)
      return reply.send(success({ list, total, count: list.length }))
    } catch (e) {
      if (e instanceof InsufficientQuestionsError) {
        return reply.status(400).send(error(400, e.message))
      }
      throw e
    }
  })

  // ===========================================================================
  // Wrong Questions 错题本端点（需登录）— 自动入库 + 列表 + 统计 + 标记掌握
  // ===========================================================================

  // POST /exam/papers/:examId/submit-answers - 通过 examId 提交答案(含自动错题判定)
  // 路径含 examId,匹配前端 api-client submitAnswer(/exam/records/{examId}/submit)
  // 响应: ExamResult 形状(扁平),匹配前端 api-client ExamResult
  server.post('/exam/papers/:examId/submit-answers', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const examParam = z
      .object({ examId: z.uuid({ error: '无效的试卷 ID' }) })
      .safeParse(request.params)
    if (!examParam.success) {
      return reply.status(400).send(error(400, examParam.error.issues[0]?.message ?? '参数错误'))
    }
    const parsed = z
      .object({
        answers: z
          .array(
            z
              .object({
                questionId: z.uuid(),
                answer: z.unknown().optional(),
                userAnswer: z.unknown().optional(),
              })
              .transform((a) => ({ questionId: a.questionId, answer: a.answer ?? a.userAnswer })),
          )
          .min(1, '答案不能为空'),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const { examId } = examParam.data
    const { answers } = parsed.data

    const paper = await findPaperById(examId)
    if (!paper) {
      return reply.status(404).send(error(404, '试卷不存在'))
    }

    const questions = await findQuestionsByPaperId(examId)
    const qMap = new Map(questions.map((q) => [q.id, q]))

    let totalScore = 0
    const wrongRecords: CreateOrUpdateWrongQuestionInput[] = []
    const gradedAnswers = answers.map((a) => {
      const q = qMap.get(a.questionId)
      if (!q) {
        return { questionId: a.questionId, userAnswer: a.answer, isCorrect: false, score: 0 }
      }
      let isCorrect = false
      if (q.type === 'single_choice' || q.type === 'judgment') {
        isCorrect = contentEqual(a.answer, q.answer)
      } else if (q.type === 'multi_choice') {
        const ans = Array.isArray(a.answer) ? [...a.answer].sort() : []
        const correct = Array.isArray(q.answer) ? [...q.answer].sort() : []
        isCorrect = contentEqual(ans, correct)
      } else if (q.type === 'fill_blank') {
        const ans = Array.isArray(a.answer) ? a.answer : [a.answer]
        const correct = Array.isArray(q.answer) ? q.answer : [q.answer]
        isCorrect =
          ans.length === correct.length &&
          ans.every((v, i) => String(v).trim() === String(correct[i]).trim())
      }
      // subjective 不自动判分,不计入错题
      const score = isCorrect ? Number(q.score) : 0
      totalScore += score
      if (!isCorrect && q.type !== 'subjective') {
        wrongRecords.push({
          userId,
          questionId: a.questionId,
          paperId: examId,
          paperTitle: paper.title,
          userAnswer: JSON.stringify(a.answer),
          rightAnswer: JSON.stringify(q.answer),
        })
      }
      return { questionId: a.questionId, userAnswer: a.answer, isCorrect, score }
    })

    await batchCreateWrongQuestions(wrongRecords)

    const correctCount = gradedAnswers.filter((a) => a.isCorrect).length
    const wrongCount = wrongRecords.length
    const unansweredCount = questions.length - answers.length
    const isPassed = totalScore >= Number(paper.passScore)
    // 响应: 扁平 ExamResult 形状,匹配 api-client ExamResult
    const result = {
      examId,
      score: totalScore,
      totalScore: Number(paper.totalScore),
      isPassed,
      correctCount,
      wrongCount,
      unansweredCount: Math.max(0, unansweredCount),
      duration: 0,
      submittedAt: new Date().toISOString(),
      details: gradedAnswers.map((a) => {
        const q = qMap.get(a.questionId)
        return {
          questionId: a.questionId,
          title: q?.title ?? '',
          userAnswer: (a.userAnswer ?? null) as string | string[],
          correctAnswer: (q?.answer ?? null) as string | string[],
          isCorrect: a.isCorrect,
          score: a.score,
          analysis: q?.analysis ?? null,
        }
      }),
    }
    return reply.send(success(result))
  })

  // POST /exam/submit-answers - 提交答案(含自动错题判定)  body 含 examId
  // 兼容老接口
  server.post('/exam/submit-answers', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = submitAnswersSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const { examId, answers } = parsed.data

    const paper = await findPaperById(examId)
    if (!paper) {
      return reply.status(404).send(error(404, '试卷不存在'))
    }

    const questions = await findQuestionsByPaperId(examId)
    const qMap = new Map(questions.map((q) => [q.id, q]))

    let totalScore = 0
    const wrongRecords: CreateOrUpdateWrongQuestionInput[] = []
    const gradedAnswers = answers.map((a) => {
      const q = qMap.get(a.questionId)
      if (!q) {
        return { questionId: a.questionId, userAnswer: a.userAnswer, isCorrect: false, score: 0 }
      }
      let isCorrect = false
      if (q.type === 'single_choice' || q.type === 'judgment') {
        isCorrect = contentEqual(a.userAnswer, q.answer)
      } else if (q.type === 'multi_choice') {
        const ans = Array.isArray(a.userAnswer) ? [...a.userAnswer].sort() : []
        const correct = Array.isArray(q.answer) ? [...q.answer].sort() : []
        isCorrect = contentEqual(ans, correct)
      } else if (q.type === 'fill_blank') {
        const ans = Array.isArray(a.userAnswer) ? a.userAnswer : [a.userAnswer]
        const correct = Array.isArray(q.answer) ? q.answer : [q.answer]
        isCorrect =
          ans.length === correct.length &&
          ans.every((v, i) => String(v).trim() === String(correct[i]).trim())
      }
      // subjective 不自动判分,不计入错题
      const score = isCorrect ? Number(q.score) : 0
      totalScore += score
      if (!isCorrect && q.type !== 'subjective') {
        wrongRecords.push({
          userId,
          questionId: a.questionId,
          paperId: examId,
          paperTitle: paper.title,
          userAnswer: JSON.stringify(a.userAnswer),
          rightAnswer: JSON.stringify(q.answer),
        })
      }
      return { questionId: a.questionId, userAnswer: a.userAnswer, isCorrect, score }
    })

    const wrongQuestions = await batchCreateWrongQuestions(wrongRecords)

    return reply.send(
      success({
        score: totalScore,
        totalQuestions: answers.length,
        correctCount: gradedAnswers.filter((a) => a.isCorrect).length,
        wrongCount: wrongRecords.length,
        answers: gradedAnswers,
        wrongQuestions,
      }),
    )
  })

  // GET /exam/wrong-questions/stats - 错题统计(必须在 :questionId 动态路由前注册)
  server.get('/exam/wrong-questions/stats', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const stats = await getWrongQuestionStats(userId)
    return reply.send(success({ stats }))
  })

  // GET /exam/wrong-questions - 用户错题列表(分页,支持 examId/isResolved 筛选)
  server.get('/exam/wrong-questions', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = wrongQuestionsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const { list, total } = await findWrongQuestionsByUser(userId, {
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      paperId: parsed.data.examId,
      isMastered: parsed.data.isResolved,
    })
    return reply.send(
      success({
        list,
        total,
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
      }),
    )
  })

  // PUT /exam/wrong-questions/:questionId/resolve - 标记错题已掌握
  server.put('/exam/wrong-questions/:questionId/resolve', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = resolveQuestionParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const updated = await markWrongQuestionResolved(userId, parsed.data.questionId)
    if (!updated) {
      return reply.status(404).send(error(404, '错题记录不存在'))
    }
    return reply.send(success({ wrong: updated }))
  })

  // POST /exam/wrong-questions/:questionId/explain - AI 讲解错题(G-978072)
  // 首次调用经 ai-service /api/llm/complete 生成讲解并持久化(ai_explanation),此后直接回放缓存。
  server.post('/exam/wrong-questions/:questionId/explain', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = resolveQuestionParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const [row] = await db
      .select()
      .from(examWrongQuestion)
      .where(
        and(
          eq(examWrongQuestion.userId, userId),
          eq(examWrongQuestion.questionId, parsed.data.questionId),
        ),
      )
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '错题记录不存在'))
    if (row.aiExplanation) {
      return reply.send(success({ explanation: row.aiExplanation, cached: true }))
    }
    const question = await findQuestionById(row.questionId)
    if (!question) return reply.status(404).send(error(404, '题目不存在或已删除'))
    const systemPrompt =
      '你是一位耐心、严谨的学科老师。学生做错了题,请给出讲解:先指出他错在哪里(对照他的答案),再一步步推导出正确答案,最后给出一条可迁移的思路总结。用中文,300 字以内,面向该题所处学段的学生。'
    const userContent = [
      `题目:${question.title}`,
      question.options ? `选项:${JSON.stringify(question.options)}` : '',
      `正确答案:${JSON.stringify(question.answer)}`,
      question.analysis ? `参考解析:${question.analysis}` : '',
      `学生的答案:${row.userAnswer ?? '(未作答)'}`,
    ]
      .filter(Boolean)
      .join('\n')
    // 2026-11-26:首次讲解是真实 LLM 生成,必须预扣+结算;已缓存回放仍免费。
    const explainModel = resolveDefaultChatModel()
    const explainPromptTokens = Math.max(1, estimateTokens(`${systemPrompt}\n${userContent}`))
    const explainReference = `exam-explain:${row.id}:${request.id}`
    const explainAllowed = await ensureLlmPointsBalance(
      request,
      reply,
      explainModel,
      explainPromptTokens,
      readMaxCompletionTokens({ max_tokens: 1200 }),
      { source: 'llm_chat', referenceId: explainReference },
    )
    if (!explainAllowed) return

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30_000)
    let explanation: string
    try {
      const res = await aiServiceFetch(request, '/api/llm/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent },
          ],
          temperature: 0.3,
          max_tokens: 1200,
          model: explainModel,
          metadata: { source: 'exam-explain', userId, questionId: row.questionId },
        }),
        signal: controller.signal,
      })
      if (!res.ok) {
        await releasePointsHold({
          userId,
          source: 'llm_chat',
          referenceId: explainReference,
        }).catch(() => undefined)
        return reply.status(502).send(error(502, `AI 服务返回 ${res.status}`))
      }
      const json = (await res.json()) as {
        content?: string
        error?: boolean
        error_message?: string
        stub?: boolean
        model?: string
        usage?: {
          prompt_tokens?: number
          completion_tokens?: number
          total_tokens?: number
        }
      }
      if (json.error || json.stub || !json.content) {
        await releasePointsHold({
          userId,
          source: 'llm_chat',
          referenceId: explainReference,
        }).catch(() => undefined)
        return reply.status(502).send(error(502, json.error_message ?? 'AI 讲解生成失败'))
      }
      explanation = json.content
      const promptUsed = Math.max(
        0,
        Number(json.usage?.prompt_tokens ?? explainPromptTokens) || explainPromptTokens,
      )
      const completionUsed = Math.max(
        0,
        Number(json.usage?.completion_tokens ?? 0) ||
          (json.usage?.total_tokens
            ? Math.max(0, Number(json.usage.total_tokens) - promptUsed)
            : 0) ||
          Math.max(1, estimateTokens(explanation)),
      )
      try {
        await settleLlmPointsUsage({
          userId,
          modelId: json.model?.trim() || explainModel,
          promptTokens: promptUsed,
          completionTokens: completionUsed,
          source: 'llm_chat',
          description: `错题讲解 ${explainModel}`,
          referenceId: explainReference,
          holdReferenceId: explainReference,
        })
      } catch (e) {
        request.log.error({ err: e, userId, explainReference }, '[exam/explain] 积分结算失败')
      }
    } catch (e) {
      await releasePointsHold({
        userId,
        source: 'llm_chat',
        referenceId: explainReference,
      }).catch(() => undefined)
      request.log.error(e)
      const msg = e instanceof Error && e.name === 'AbortError' ? 'AI 讲解超时' : 'AI 讲解生成失败'
      return reply.status(502).send(error(502, msg))
    } finally {
      clearTimeout(timer)
    }
    await db
      .update(examWrongQuestion)
      .set({ aiExplanation: explanation, updatedAt: new Date() })
      .where(eq(examWrongQuestion.id, row.id))
    return reply.send(success({ explanation, cached: false }))
  })

  // ===========================================================================
  // Status Machine 报名状态机端点（需登录）
  // draft→enrolled→answering→submitted→graded→completed
  // ===========================================================================

  // POST /exam/:id/enroll - 报名(draft→enrolled,幂等)
  server.post('/exam/:id/enroll', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const paper = await findPaperById(parsed.data.id)
    if (!paper || !paper.isPublished) {
      return reply.status(404).send(error(404, '试卷不存在或未发布'))
    }
    const userId = request.userId!
    const record = await enrollExam(userId, parsed.data.id)
    return reply.status(201).send(success({ record }))
  })

  // POST /exam/records/:recordId/start - 开始答题(enrolled→answering)
  server.post('/exam/records/:recordId/start', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = recordIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    // F-168(2026-11-08):start/submit-exam/status 三个端点只判登录,凭他人 recordId
    // 即可替人开考/交卷/看答题明细。入口先按属主收敛,不匹配与不存在同档 404。
    if (!(await isExamRecordOwner(parsed.data.recordId, request.userId!))) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    try {
      const record = await startAnswering(parsed.data.recordId, request.userId!)
      server.recordExamStarted()
      return reply.send(success({ record }))
    } catch (e) {
      if (isAppError(e)) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message))
      }
      throw e
    }
  })

  // POST /exam/records/:recordId/submit-exam - 提交试卷(answering→submitted)
  // 注:路径用 submit-exam 避免与现有 /exam/records/:id/submit(含判分)冲突
  server.post('/exam/records/:recordId/submit-exam', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = recordIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    // F-168:交卷同样必须验证记录属主。
    if (!(await isExamRecordOwner(parsed.data.recordId, request.userId!))) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    try {
      const record = await submitExam(parsed.data.recordId, request.userId!)
      server.recordExamSubmitted()
      return reply.send(success({ record }))
    } catch (e) {
      if (isAppError(e)) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message))
      }
      throw e
    }
  })

  // GET /exam/records/:recordId/status - 查询答题记录状态
  server.get('/exam/records/:recordId/status', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = recordIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const record = await getExamRecordStatus(parsed.data.recordId)
    // F-168:状态查询同样按属主收敛,不匹配按不存在处理。
    if (!record || record.userId !== request.userId) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    return reply.send(success({ status: record.status, record }))
  })

  // POST /exam/records/:recordId/grade - 评分(submitted→graded,admin)
  server.post(
    '/exam/records/:recordId/grade',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const parsed = recordIdParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const bodyParsed = gradeStatusSchema.safeParse(request.body)
      if (!bodyParsed.success) {
        return reply.status(400).send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const record = await gradeExam(parsed.data.recordId, bodyParsed.data.score)
        // 评分打点已下沉到 gradeExam(db 层):按相对上一终态的增量平移 sum,此处不再重复累计
        return reply.send(success({ record }))
      } catch (e) {
        if (isAppError(e)) {
          return reply.status(e.statusCode).send(error(e.statusCode, e.message))
        }
        throw e
      }
    },
  )

  // POST /exam/records/:recordId/complete - 完成(graded→completed,admin)
  server.post(
    '/exam/records/:recordId/complete',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const parsed = recordIdParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const record = await completeExam(parsed.data.recordId)
        return reply.send(success({ record }))
      } catch (e) {
        if (isAppError(e)) {
          return reply.status(e.statusCode).send(error(e.statusCode, e.message))
        }
        throw e
      }
    },
  )

  // ===========================================================================
  // Composition 作文考试端点（需登录）
  // ===========================================================================

  // GET /exam/composition/list - 作文考试列表
  server.get('/exam/composition/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { page, pageSize, keyword, status } = z
      .object({
        page: z.coerce.number().optional().default(1),
        // P1 修复(2026-08-06): 分页 pageSize 补上限
        pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
        keyword: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (keyword) conditions.push(sql`${examExam.name} ILIKE ${`%${keyword}%`}`)
    if (status) conditions.push(eq(examExam.status, status))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(examExam)
      .where(where)
      .orderBy(desc(examExam.id))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(examExam)
      .where(where)
    return reply.send(
      success({
        list,
        total: total[0]?.count ?? 0,
        page: Number(page),
        pageSize: Number(pageSize),
      }),
    )
  })

  // GET /exam/composition/:eid - 作文考试详情
  server.get('/exam/composition/:eid', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { eid } = eidParam.parse(request.params)
    const result = await db
      .select()
      .from(examExam)
      .where(eq(examExam.id, Number(eid)))
      .limit(1)
    if (!result[0]) return reply.status(404).send(error(404, '考试不存在'))
    return reply.send(success({ exam: result[0] }))
  })

  // GET /exam/composition/rule/list - 抽题规则列表
  server.get('/exam/composition/rule/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { paperId } = z.object({ paperId: z.coerce.number().optional() }).parse(request.query)
    const conditions = []
    if (paperId) conditions.push(eq(examPaperQuestionRule.paperId, Number(paperId)))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(examPaperQuestionRule)
      .where(where)
      .orderBy(desc(examPaperQuestionRule.createdAt))
    return reply.send(success({ list }))
  })

  // GET /exam/papers/:examId/chapters - 试卷章节列表(public)
  // 响应: ExamChapter[]  直接数组,匹配前端 api-client getExamChapters
  server.get('/exam/papers/:examId/chapters', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z
      .object({ examId: z.uuid({ error: '无效的试卷 ID' }) })
      .safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await findChapterList(parsed.data.examId)
    // 统计每个章节的题目数(从 sections.questionIds 累加)
    const chapterIds = rows.map((r) => r.id)
    const sectionCountByChapter = new Map<string, number>()
    if (chapterIds.length > 0) {
      // DB-24:一条 IN 查询按章节分桶,替代逐章 findSectionList 的 N+1。
      const sectionsByChapter = await findSectionListByChapterIds(chapterIds)
      for (const cid of chapterIds) {
        const sections = sectionsByChapter.get(cid) ?? []
        let count = 0
        for (const s of sections) {
          const ids = Array.isArray(s.questionIds) ? (s.questionIds as string[]) : []
          count += ids.length
        }
        sectionCountByChapter.set(cid, count)
      }
    }
    const result = rows.map((c) => ({
      id: c.id,
      examId: c.paperId,
      title: c.title,
      description: c.description ?? '',
      questionCount: sectionCountByChapter.get(c.id) ?? 0,
      sort: c.sort,
    }))
    return reply.send(success(result))
  })

  // ----- Composition signup 报名 -----
  //
  // 整个报名域的归属判据共用同一条结论(不得在此之外的分支重新假设):
  //   exam_sign_up.member_id 是 integer 且无外键(schema/relation-tables.ts,旧 Java 遗留
  //   ID 空间);request.userId 是 users.id = uuid(schema/users.ts)。两套 ID 空间互不相通,
  //   服务端可推导的映射不存在 —— 前序票(2026-09-25)据此把本域 7 处闸门全部 fail-close
  //   到管理员档。
  //   **2026-09-25 起归属列已落地**(迁移 20260925100000_exam_sign_up_owner_uuid):
  //   exam_sign_up.user_id uuid 可空、指向 users.id。闸门从 fail-close 换成**按归属放行**:
  //   归属可证的行(user_id = request.userId,服务端写入)本人可读写;
  //   **NULL 归属行(建列前的历史存量)仍 fail-close** —— 归属未知 ≠ 归属成立,
  //   只走管理员显式 memberId 路径,禁止 `IS NULL OR =` 一并放行。
  //   历史行**禁止回填**(按手机号/姓名回填 = 制造假归属;users.phone ↔ edu_members.mobile
  //   两侧都无唯一约束,一次串号即把他人报名面整体交出去,前序票已实测并否证)。
  //   member_id 列保留 notNull(历史兼容):新报名(member 自助)写 memberId=0(无遗留会员
  //   关联,归属由 user_id 承载);管理员代建仍写显式 memberId 且不写 user_id(归属未知)。
  //   对照:同文件的错题本面同判据(exam_wrong_question.user_id 本身就是 uuid,直接 eq)。
  //
  // GET /exam/composition/signup/list - 报名列表(管理查询面,保持管理员档)
  // P0 收口(2026-09-25,数据泄露):原实现只有 checkAuth,且不传 memberId 时 where 退化成
  // sql`TRUE` ⇒ 任何登录用户都能翻全表。C 方案(2026-09-25)落地后本端点**仍保持管理员档**:
  // 它是"按 member_id 查任意会员"的管理查询面,归属放行语义(只看自己的)不适用于它 ——
  // 会员自助面由 GET /signup/my 承载。管理员也必须显式给 memberId。
  // 为什么选"必须带 memberId"而不是给管理员开一条"我要看全表"的语义:
  //   ① 全仓零调用方(grep `composition/signup/list` 只命中本文件 ⇒ 没有任何 UI 依赖无界读数),
  //      在无 caller 的情况下新增"管理员无界导出整表 PII"属新能力(AGENTS §24),不在本票范围;
  //   ② 一旦该形态存在,管理员凭据被盗即等价整表导出;而按 member 查询的能力已经够用。
  //   将来若真做报名后台,应新增**独立**的管理员列表端点并配分页上限 + 审计,而不是把这里改宽。
  server.get('/exam/composition/signup/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { examId, memberId, status, page, pageSize } = z
      .object({
        examId: z.coerce.number().optional(),
        memberId: z.coerce.number().optional(),
        status: z.string().optional(),
        page: z.coerce.number().optional().default(1),
        // P1 修复(2026-08-06): 分页 pageSize 补上限
        pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
      })
      .parse(request.query)
    if (!isJwtSystemAdmin(request)) {
      return reply
        .status(403)
        .send(error(403, '无权查看考试报名记录:登录身份与报名表 member_id 之间无映射可校验归属'))
    }
    if (memberId === undefined) {
      return reply.status(400).send(error(400, '缺少 memberId:无法从登录身份推断'))
    }
    // conditions[0] 恒为 member_id 约束 ⇒ where 结构上不可能退化成无条件全表
    const conditions = [
      eq(examSignUp.memberId, memberId),
      ...(examId ? [eq(examSignUp.examId, Number(examId))] : []),
      ...(status ? [eq(examSignUp.status, status)] : []),
    ]
    const where = and(...conditions)
    const list = await db
      .select()
      .from(examSignUp)
      .where(where)
      .orderBy(desc(examSignUp.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return reply.send(success({ list, page: Number(page), pageSize: Number(pageSize) }))
  })

  // GET /exam/composition/signup/my - 我的报名列表
  // 响应: PageData<ExamSignUp>(list, total, page, pageSize),匹配前端 api-client getMySignUps
  server.get('/exam/composition/signup/my', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const {
      memberId,
      page = 1,
      pageSize = 20,
    } = z
      .object({
        memberId: z.coerce.number().optional(),
        page: z.coerce.number().optional().default(1),
        // P1 修复(2026-08-06): 分页 pageSize 补上限
        pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
      })
      .parse(request.query)
    // P0 修复(2026-09-25,数据泄露):原 `memberId || Number(request.userId) || 0` 对
    // UUID 恒返回 NaN ⇒ NaN || 0 = 0 ⇒ where 退化成 sql`TRUE` ⇒ 凡请求不带 memberId,本端点
    // 就把 exam_sign_up **整表**(所有用户的报名)返回给调用者。
    // C 方案(2026-09-25,本票):exam_sign_up.user_id 归属列已落地(迁移 20260925100000),
    // 会员档从 fail-close 换成**按归属放行**:
    //   非管理员 ⇒ where = eq(examSignUp.userId, request.userId),只回本人报名。
    //   **NULL 归属行不放行** —— 归属未知 ≠ 归属成立,eq 对 NULL 行天然不命中,
    //   不得写成 `IS NULL OR =` 一并放行(那会把历史无主行整体交给任意登录用户)。
    //   member 自报的 memberId 参数对非管理员**无效**(参数不能代替归属)。
    //   管理员档不变:必须显式 memberId 否则 400(按遗留 member_id 查任意会员的管理面)。
    //   绝不保留"缺参数即查全表"这条兜底。
    if (!isJwtSystemAdmin(request)) {
      const where = eq(examSignUp.userId, request.userId!)
      const list = await db
        .select()
        .from(examSignUp)
        .where(where)
        .orderBy(desc(examSignUp.createdAt))
        .limit(Number(pageSize))
        .offset((Number(page) - 1) * Number(pageSize))
      const totalRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(examSignUp)
        .where(where)
      // 响应: PageData<ExamSignUp> 扁平形状(与前端 api-client getMySignUps 契约一致)
      const flatList = list.map((s) => ({
        id: String(s.id),
        examId: String(s.examId),
        userId: String(s.memberId),
        status: s.status,
        signedAt: s.createdAt.toISOString(),
      }))
      return reply.send(
        success({
          list: flatList,
          total: Number(totalRows[0]?.count ?? 0),
          page: Number(page),
          pageSize: Number(pageSize),
        }),
      )
    }
    if (memberId === undefined) {
      return reply
        .status(400)
        .send(error(400, '缺少 memberId:管理员按遗留会员编号查询必须显式给参'))
    }
    const where = eq(examSignUp.memberId, memberId)
    const list = await db
      .select()
      .from(examSignUp)
      .where(where)
      .orderBy(desc(examSignUp.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    const totalRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(examSignUp)
      .where(where)
    // 响应: PageData<ExamSignUp> 扁平形状
    const flatList = list.map((s) => ({
      id: String(s.id),
      examId: String(s.examId),
      userId: String(s.memberId),
      status: s.status,
      signedAt: s.createdAt.toISOString(),
    }))
    return reply.send(
      success({
        list: flatList,
        total: Number(totalRows[0]?.count ?? 0),
        page: Number(page),
        pageSize: Number(pageSize),
      }),
    )
  })

  // GET /exam/composition/signup/:sid - 报名详情
  // P0 收口(2026-09-25,越权读取):原实现拿到 sid 就按主键查,**没有任何归属校验** ⇒ 任意登录
  // 用户可用 sid 递增枚举他人报名详情(examId / member_id / status / completedTime)。
  // C 方案(2026-09-25,本票):user_id 归属列落地,闸门从"仅管理员"换成**按归属放行**:
  //   非管理员 ⇒ where 必须**同时**含 eq(id, sid) 与 eq(user_id, request.userId),AND 而非择一;
  //   不满足(含 NULL 归属的历史行)⇒ 404(不披露存在性)。
  //   管理员档不变:按 sid 读任意行。
  server.get('/exam/composition/signup/:sid', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { sid } = sidParam.parse(request.params)
    // conditions[0] 恒为 id 约束;非管理员追加归属约束 ⇒ where 结构上不可能无归属全表读
    const conditions = [eq(examSignUp.id, Number(sid))]
    if (!isJwtSystemAdmin(request)) {
      // NULL 归属行在此天然不命中(eq 对 NULL 为假),继续只走管理员显式路径
      conditions.push(eq(examSignUp.userId, request.userId!))
    }
    const result = await db
      .select()
      .from(examSignUp)
      .where(and(...conditions))
      .limit(1)
    if (!result[0]) return reply.status(404).send(error(404, '报名记录不存在'))
    return reply.send(success({ signup: result[0] }))
  })

  // POST /exam/composition/signup - 创建报名
  // body 兼容:前端 api-client saveSignUp 传 { eid };后端原生用 { examId, memberId, status }
  // 响应: 扁平 ExamSignUp,匹配前端 api-client ExamSignUp
  server.post('/exam/composition/signup', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const isAdmin = isJwtSystemAdmin(request)
    const body = z
      .object({
        eid: z.union([z.number().int(), z.string()]).optional(),
        examId: z.number().int().optional(),
        memberId: z.number().int().optional(),
        status: z.string().max(50).default('pending'),
      })
      .transform((b) => ({
        examId: b.examId ?? (typeof b.eid === 'number' ? b.eid : Number(b.eid)),
        // 非管理员路径忽略此值:自报的 memberId 不构成归属凭据(可伪造他人数据);
        // 管理员代建路径才消费它(管理员档 = 显式声明替哪个遗留会员建)。
        memberId: b.memberId ?? 0,
        status: b.status,
      }))
      .parse(request.body)
    if (!Number.isFinite(body.examId)) {
      return reply.status(400).send(error(400, '无效的考试 ID'))
    }
    // C 方案(2026-09-25,本票):user_id 归属列落地,会员自助报名从 fail-close 放开。
    //   归属由**服务端**按 request.userId 写入(与 skills.ts resolveServerAuthor 同姿态),
    //   不接受请求体自报 userId/memberId —— 自报字段当归属凭据 = 可伪造他人数据
    //   (P0 修复前的缺陷形态,前序票 2026-09-25 已收口)。
    //   memberId=0:会员无法自证遗留会员编号,0 = "无遗留会员关联,归属由 user_id 承载"
    //   (列保留 notNull 是历史兼容,0 是显式哨兵值,admin 按 memberId=0 可圈出新报名)。
    //   status 由服务端钉成 'pending':自报 status 同样不构成事实(报名从待确认起步)。
    if (!isAdmin) {
      const [created] = await db
        .insert(examSignUp)
        .values({
          memberId: 0,
          examId: body.examId,
          userId: request.userId!,
          status: 'pending',
        })
        .returning()
      if (!created) {
        return reply.status(500).send(error(500, '创建报名失败'))
      }
      // 响应: 扁平 ExamSignUp 形状
      const result = {
        id: String(created.id),
        examId: String(created.examId),
        userId: String(created.memberId),
        status: created.status,
        signedAt: created.createdAt.toISOString(),
      }
      return reply.status(201).send(success(result))
    }
    // 管理员代建档(不变):显式 memberId 必填;user_id 不写 —— 管理员不知道目标用户的
    // uuid,写管理员自己的 id 会制造假归属,留 NULL 让该行继续只走管理员路径。
    if (!Number.isInteger(body.memberId) || body.memberId <= 0) {
      return reply.status(400).send(error(400, '无效的 memberId'))
    }
    const memberId = body.memberId
    const [created] = await db
      .insert(examSignUp)
      .values({
        memberId,
        examId: body.examId,
        status: body.status,
      })
      .returning()
    if (!created) {
      return reply.status(500).send(error(500, '创建报名失败'))
    }
    // 响应: 扁平 ExamSignUp 形状
    const result = {
      id: String(created.id),
      examId: String(created.examId),
      userId: String(created.memberId),
      status: created.status,
      signedAt: created.createdAt.toISOString(),
    }
    return reply.status(201).send(success(result))
  })

  // PUT /exam/composition/signup/:sid - 修改报名
  // P0 收口(2026-09-25,越权写入):原实现按 sid 直接 UPDATE,无归属校验 ⇒ 任意登录用户可改
  // 他人报名状态/交卷时间(改 status 即等价篡改他人考试结果)。
  // C 方案(2026-09-25,本票):user_id 归属列落地,非管理员按**归属 AND 条件**放行:
  //   where 必须**同时**含 eq(id, sid) 与 eq(user_id, request.userId);不满足(含 NULL 归属
  //   历史行)⇒ 404。管理员档不变(按 sid 改任意行)。
  server.put('/exam/composition/signup/:sid', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { sid } = sidParam.parse(request.params)
    const body = z
      .object({
        status: z.string().max(50).optional(),
        completedTime: z.iso.datetime().optional(),
      })
      .parse(request.body)
    const conditions = [eq(examSignUp.id, Number(sid))]
    if (!isJwtSystemAdmin(request)) {
      conditions.push(eq(examSignUp.userId, request.userId!))
    }
    const [updated] = await db
      .update(examSignUp)
      .set({
        ...(body.status !== undefined && { status: body.status }),
        ...(body.completedTime !== undefined && { completedTime: new Date(body.completedTime) }),
        updatedAt: new Date(),
      })
      .where(and(...conditions))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '报名记录不存在'))
    return reply.send(success({ signup: updated }))
  })

  // DELETE /exam/composition/signup/:sid - 删除报名
  // P0 收口(2026-09-25,越权删除):原实现按 sid 直接 DELETE 且**不校验影响行数** ⇒ 任意登录
  // 用户可按 sid 抹掉他人报名(且删不中也不报错,是一个静默的破坏面)。
  // C 方案(2026-09-25,本票):user_id 归属列落地,非管理员按**归属 AND 条件**放行:
  //   where 必须**同时**含 eq(id, sid) 与 eq(user_id, request.userId);不满足(含 NULL 归属
  //   历史行)⇒ 404。管理员档不变。改用 .returning() 校验影响行数,静默删除面一并收掉。
  server.delete('/exam/composition/signup/:sid', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { sid } = sidParam.parse(request.params)
    const conditions = [eq(examSignUp.id, Number(sid))]
    if (!isJwtSystemAdmin(request)) {
      conditions.push(eq(examSignUp.userId, request.userId!))
    }
    const deleted = await db
      .delete(examSignUp)
      .where(and(...conditions))
      .returning()
    if (!deleted || deleted.length === 0) {
      return reply.status(404).send(error(404, '报名记录不存在'))
    }
    return reply.send(success({ ok: true }))
  })

  // POST /exam/composition/signup/:sid/submit - 提交答卷
  // 已收口(2026-09-25,P0):原 handler 只有 checkAuth + sidParam.parse,
  // .where(eq(examSignUp.id, Number(sid))) 不含任何归属条件 ⇒ 任意登录用户可按 sid 把
  // **他人**报名标为 completed(篡改他人考试结果)。
  // C 方案(2026-09-25,本票 = 前序票注释里预留的解阻判据②,已兑现):exam_sign_up.user_id
  // 归属列落地(迁移 20260925100000),闸门从"仅管理员"换成**按归属放行**:
  //   非管理员 ⇒ where 必须**同时**含 `eq(examSignUp.id, Number(sid))` 与
  //   `eq(examSignUp.userId, request.userId)`,两者是 AND 而非择一;
  //   历史 NULL 归属行(建列前的存量)仍**只走管理员路径**(归属未知 ≠ 归属成立),
  //   不得用 `IS NULL OR =` 一并放行 —— NULL 行在 eq 条件下天然不命中 ⇒ 404。
  // 鉴权顺序铁律(§5):先鉴权(checkAuth ⇒ 401)→ 再授权(归属条件进 where)→ 再校参数
  // (sidParam)→ 最后动作(UPDATE)。
  server.post('/exam/composition/signup/:sid/submit', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { sid } = sidParam.parse(request.params)
    const conditions = [eq(examSignUp.id, Number(sid))]
    if (!isJwtSystemAdmin(request)) {
      conditions.push(eq(examSignUp.userId, request.userId!))
    }
    const [updated] = await db
      .update(examSignUp)
      .set({
        status: 'completed',
        completedTime: new Date(),
        updatedAt: new Date(),
      })
      .where(and(...conditions))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '报名记录不存在'))
    return reply.send(success({ signup: updated }))
  })

  // ===========================================================================
  // Wrong book 错题本端点（需登录）
  // ===========================================================================

  // GET /exam/wrong/list - 错题本列表
  server.get('/exam/wrong/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize, paperId, isMastered } = z
      .object({
        page: z.coerce.number().optional().default(1),
        // P1 修复(2026-08-06): 分页 pageSize 补上限
        pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
        paperId: z.string().optional(),
        isMastered: z.string().optional(),
      })
      .parse(request.query)
    const conditions = [eq(examWrongQuestion.userId, userId)]
    if (paperId) conditions.push(eq(examWrongQuestion.paperId, paperId))
    if (isMastered !== undefined)
      conditions.push(eq(examWrongQuestion.isMastered, isMastered === 'true'))
    const list = await db
      .select()
      .from(examWrongQuestion)
      .where(and(...conditions))
      .orderBy(desc(examWrongQuestion.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(examWrongQuestion)
      .where(and(...conditions))
    return reply.send(
      success({
        list,
        total: total[0]?.count ?? 0,
        page: Number(page),
        pageSize: Number(pageSize),
      }),
    )
  })

  // PUT /exam/wrong/:wid/master - 标记错题为已掌握
  server.put('/exam/wrong/:wid/master', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { wid } = widParam.parse(request.params)
    const userId = request.userId!
    const [updated] = await db
      .update(examWrongQuestion)
      .set({
        isMastered: true,
        updatedAt: new Date(),
      })
      .where(and(eq(examWrongQuestion.id, wid), eq(examWrongQuestion.userId, userId)))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '错题记录不存在'))
    return reply.send(success({ wrong: updated }))
  })

  // ===========================================================================
  // 试卷分类 / 题库分类管理（paper/category & question-lib/category）
  // 复用 exam_categories 表（无 type 字段，两端点行为对称）
  // ===========================================================================

  // POST /exam/paper/category - 创建试卷分类（admin）
  server.post('/exam/paper/category', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = createExamCategorySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const category = await createExamCategory(parsed.data)
    return reply.status(201).send(success({ category }))
  })

  // GET /exam/paper/category/list - 试卷分类列表（auth）
  server.get('/exam/paper/category/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const list = await findPublishedExamCategories()
    return reply.send(success({ list }))
  })

  // PUT /exam/paper/category - 更新试卷分类（admin, body 含 id）
  server.put('/exam/paper/category', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = updateCategoryWithIdSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { id, ...data } = parsed.data
    const existing = await findExamCategoryById(id)
    if (!existing) {
      return reply.status(404).send(error(404, '分类不存在'))
    }
    const category = await updateExamCategory(id, data)
    return reply.send(success({ category }))
  })

  // DELETE /exam/paper/category - 删除试卷分类（admin, query 或 body 含 id）
  server.delete('/exam/paper/category', { preHandler: requireAdmin }, async (request, reply) => {
    const bodyObj = (request.body ?? {}) as Record<string, unknown>
    const queryObj = request.query as Record<string, unknown>
    const parsed = deleteCategorySchema.safeParse(bodyObj.id ? bodyObj : queryObj)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findExamCategoryById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '分类不存在'))
    }
    await deleteExamCategory(parsed.data.id)
    return reply.send(success({ ok: true }))
  })

  // POST /exam/question-lib/category - 创建题库分类（admin）
  server.post(
    '/exam/question-lib/category',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const parsed = createExamCategorySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const category = await createExamCategory(parsed.data)
      return reply.status(201).send(success({ category }))
    },
  )

  // GET /exam/question-lib/category/list - 题库分类列表（auth）
  server.get('/exam/question-lib/category/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const list = await findPublishedExamCategories()
    return reply.send(success({ list }))
  })

  // PUT /exam/question-lib/category - 更新题库分类（admin, body 含 id）
  server.put(
    '/exam/question-lib/category',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const parsed = updateCategoryWithIdSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { id, ...data } = parsed.data
      const existing = await findExamCategoryById(id)
      if (!existing) {
        return reply.status(404).send(error(404, '分类不存在'))
      }
      const category = await updateExamCategory(id, data)
      return reply.send(success({ category }))
    },
  )

  // DELETE /exam/question-lib/category - 删除题库分类（admin, query 或 body 含 id）
  server.delete(
    '/exam/question-lib/category',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const bodyObj = (request.body ?? {}) as Record<string, unknown>
      const queryObj = request.query as Record<string, unknown>
      const parsed = deleteCategorySchema.safeParse(bodyObj.id ? bodyObj : queryObj)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findExamCategoryById(parsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '分类不存在'))
      }
      await deleteExamCategory(parsed.data.id)
      return reply.send(success({ ok: true }))
    },
  )

  // ===========================================================================
  // 阅卷与提交检查（mark & check-submitted）
  // ===========================================================================

  // POST /exam/auth-api/mark/paper - 自动阅卷（admin, body 含 recordId/paperId）
  // 基于记录中已存储的答案重新对客观题判分，更新 score/status
  server.post('/exam/auth-api/mark/paper', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = autoMarkPaperSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { recordId, paperId } = parsed.data
    const record = await findExamRecordById(recordId)
    if (!record) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    if (record.paperId !== paperId) {
      return reply.status(400).send(error(400, 'recordId 与 paperId 不匹配'))
    }
    // F-693:自动重判仅允许「已提交待判」的记录,防止把 graded/completed 回退成 submitted
    if (record.status !== 'submitted') {
      return reply.status(409).send(error(409, `当前状态 ${record.status} 不可自动重判`))
    }
    const questions = await findQuestionsByPaperId(paperId)
    const storedAnswers =
      (record.answers as Array<{ questionId: string; answer: unknown }> | null) ?? []
    let totalScore = 0
    let hasSubjective = false
    const graded = questions.map((q) => {
      const a = storedAnswers.find((sa) => sa.questionId === q.id)
      let isCorrect = false
      let score = 0
      if (a) {
        if (q.type === 'single_choice' || q.type === 'judgment') {
          isCorrect = contentEqual(a.answer, q.answer)
        } else if (q.type === 'multi_choice') {
          const ans = Array.isArray(a.answer) ? [...a.answer].sort() : []
          const correct = Array.isArray(q.answer) ? [...q.answer].sort() : []
          isCorrect = contentEqual(ans, correct)
        } else if (q.type === 'fill_blank') {
          const ans = Array.isArray(a.answer) ? a.answer : [a.answer]
          const correct = Array.isArray(q.answer) ? q.answer : [q.answer]
          isCorrect =
            ans.length === correct.length &&
            ans.every((v, i) => String(v).trim() === String(correct[i]).trim())
        } else if (q.type === 'subjective') {
          hasSubjective = true
        }
        score = isCorrect ? Number(q.score) : 0
      }
      totalScore += score
      return { questionId: q.id, answer: a?.answer, isCorrect, score }
    })
    const paper = await findPaperById(paperId)
    const isPassed = totalScore >= Number(paper?.passScore ?? 60)
    const finalStatus = hasSubjective ? 'submitted' : 'graded'
    const [updated] = await db
      .update(examRecords)
      .set({
        answers: graded,
        score: String(totalScore),
        isPassed,
        status: finalStatus,
        submittedAt: record.submittedAt ?? new Date(),
      })
      .where(eq(examRecords.id, recordId))
      .returning()
    return reply.send(
      success({
        record: updated,
        score: totalScore,
        isPassed,
        status: finalStatus,
        answers: graded,
      }),
    )
  })

  // POST /exam/record/manual/mark/paper - 手动阅卷（admin, body 含 recordId/scores）
  // 对主观题进行人工评分，复用 gradeSubjectiveAnswers
  server.post(
    '/exam/record/manual/mark/paper',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const parsed = manualMarkPaperSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { recordId, scores } = parsed.data
      const existing = await findExamRecordById(recordId)
      if (!existing) {
        return reply.status(404).send(error(404, '答题记录不存在'))
      }
      try {
        const result = await gradeSubjectiveAnswers(recordId, scores)
        return reply.send(success({ result }))
      } catch (e) {
        const msg = (e as Error).message
        if (msg.includes('尚未提交')) {
          return reply.status(409).send(error(409, msg))
        }
        throw e
      }
    },
  )

  // GET /exam/auth-api/record/check-submitted - 检查是否已提交（auth, query 含 recordId/paperId）
  server.get('/exam/auth-api/record/check-submitted', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = checkSubmittedSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { recordId, paperId } = parsed.data
    const record = await findExamRecordById(recordId)
    if (!record) {
      return reply.status(404).send(error(404, '答题记录不存在'))
    }
    if (record.paperId !== paperId) {
      return reply.status(400).send(error(400, 'recordId 与 paperId 不匹配'))
    }
    const submitted =
      record.status === 'submitted' || record.status === 'graded' || record.status === 'completed'
    return reply.send(
      success({
        submitted,
        status: record.status,
        recordId,
        paperId,
      }),
    )
  })

  // ===========================================================================
  // Admin 端点（需管理员权限）
  // ===========================================================================

  server.register(async (child) => {
    // 统一 admin 鉴权
    child.addHook('preHandler', requireAdmin)

    // GET /admin/exam/papers - 管理员试卷列表(含未发布,分页,支持 categoryId 筛选)
    child.get('/admin/exam/papers', async (request, reply) => {
      const parsed = papersQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { list, total } = await findAllPapers({
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
        search: parsed.data.search,
        categoryId: parsed.data.categoryId,
        cidList: parsed.data.cidList,
        paperType: parsed.data.paperType,
      })
      return reply.send(
        success({
          list,
          total,
          page: parsed.data.page,
          pageSize: parsed.data.pageSize,
        }),
      )
    })

    // GET /admin/exam/papers/:id - 管理员试卷详情
    child.get('/admin/exam/papers/:id', async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const paper = await findPaperById(parsed.data.id)
      if (!paper) {
        return reply.status(404).send(error(404, '试卷不存在'))
      }
      return reply.send(success({ paper }))
    })

    // POST /admin/exam/papers - 创建试卷
    child.post('/admin/exam/papers', async (request, reply) => {
      const parsed = createPaperSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const paper = await createPaper({
        ...parsed.data,
        createdBy: request.userId,
      })
      return reply.status(201).send(success({ paper }))
    })

    // PUT /admin/exam/papers/:id - 更新试卷
    child.put('/admin/exam/papers/:id', async (request, reply) => {
      const idParsed = idParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = updatePaperSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findPaperById(idParsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '试卷不存在'))
      }
      const paper = await updatePaper(idParsed.data.id, parsed.data)
      return reply.send(success({ paper }))
    })

    // DELETE /admin/exam/papers/:id - 删除试卷
    child.delete('/admin/exam/papers/:id', async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findPaperById(parsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '试卷不存在'))
      }
      await deletePaper(parsed.data.id)
      return reply.send(success({ ok: true }))
    })

    // POST /admin/exam/papers/:id/questions - 创建题目
    child.post('/admin/exam/papers/:id/questions', async (request, reply) => {
      const idParsed = idParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = createQuestionSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findPaperById(idParsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '试卷不存在'))
      }
      const question = await createQuestion(idParsed.data.id, parsed.data)
      return reply.status(201).send(success({ question }))
    })

    // PUT /admin/exam/questions/:id - 更新题目
    child.put('/admin/exam/questions/:id', async (request, reply) => {
      const idParsed = idParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = updateQuestionSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findQuestionById(idParsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '题目不存在'))
      }
      const question = await updateQuestion(idParsed.data.id, parsed.data)
      return reply.send(success({ question }))
    })

    // DELETE /admin/exam/questions/:id - 删除题目
    child.delete('/admin/exam/questions/:id', async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findQuestionById(parsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '题目不存在'))
      }
      await deleteQuestion(parsed.data.id)
      return reply.send(success({ ok: true }))
    })

    // GET /admin/exam/papers/:id/questions - 管理员题目列表(含完整答案)
    child.get('/admin/exam/papers/:id/questions', async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findPaperById(parsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '试卷不存在'))
      }
      const questions = await findQuestionsByPaperId(parsed.data.id)
      return reply.send(success({ list: questions }))
    })

    // GET /admin/exam/records - 全站答题记录(分页,支持搜索/paperId/status 筛选,含试卷标题+用户昵称)
    child.get('/admin/exam/records', async (request, reply) => {
      const parsed = adminRecordsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { list, total, stats } = await findAdminExamRecordsRich({
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
        search: parsed.data.search,
        paperId: parsed.data.paperId,
        status: parsed.data.status,
        ranked: parsed.data.ranked === '1' || parsed.data.ranked === 'true',
      })
      return reply.send(
        success({
          list,
          total,
          stats,
          page: parsed.data.page,
          pageSize: parsed.data.pageSize,
        }),
      )
    })

    // GET /admin/exam/records/:id - 管理员查看任意答题记录详情
    child.get('/admin/exam/records/:id', async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const record = await findExamRecordById(parsed.data.id)
      if (!record) {
        return reply.status(404).send(error(404, '答题记录不存在'))
      }
      const questions = await findQuestionsByPaperId(record.paperId)
      return reply.send(success({ record, questions }))
    })

    // POST /admin/exam/records/:id/grade - 主观题人工评分
    child.post('/admin/exam/records/:id/grade', async (request, reply) => {
      const idParsed = idParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = gradeSubjectiveSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findExamRecordById(idParsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '答题记录不存在'))
      }
      try {
        const result = await gradeSubjectiveAnswers(idParsed.data.id, parsed.data.grades)
        return reply.send(success({ result }))
      } catch (e) {
        const msg = (e as Error).message
        if (msg.includes('尚未提交')) {
          return reply.status(409).send(error(409, msg))
        }
        throw e
      }
    })

    // POST /admin/exam/records/:id/ai-review - 整卷 AI 逐题给分(替代逐题手填分数)
    // 服务端自己把题干/满分/参考答案/学生作答拼齐,前端只负责展示「AI 建议分 + 理由」。
    child.post('/admin/exam/records/:id/ai-review', async (request, reply) => {
      const idParsed = idParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const record = await findExamRecordById(idParsed.data.id)
      if (!record) {
        return reply.status(404).send(error(404, '答题记录不存在'))
      }
      const [questions, paper] = await Promise.all([
        findQuestionsByPaperId(record.paperId),
        findPaperById(record.paperId),
      ])
      if (questions.length === 0) {
        return reply.status(409).send(error(409, '该试卷没有题目,无法 AI 批改'))
      }
      const saved = (record.answers as Array<{ questionId: string; answer: unknown }> | null) ?? []
      const answerMap = new Map(saved.map((a) => [a.questionId, a.answer]))
      const textOf = (v: unknown): string => {
        if (v === null || v === undefined) return ''
        if (Array.isArray(v)) return v.map((x) => String(x)).join(', ')
        if (typeof v === 'object') return JSON.stringify(v)
        return String(v)
      }
      const items = questions.map((q) => ({
        id: q.id,
        stem: q.title ?? '',
        studentAnswer: textOf(answerMap.get(q.id)),
        correctAnswer: textOf((q as { answer?: unknown }).answer),
        maxScore: Math.max(1, Math.round(Number(q.score ?? 10))),
        type: String(q.type ?? ''),
      }))
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 120_000)
      try {
        const res = await aiServiceFetch(request, '/api/ai-marking/exam-grade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items }),
          signal: controller.signal,
        })
        if (!res.ok) {
          return reply.status(502).send(error(502, `AI 服务返回 ${res.status}`))
        }
        const json = (await res.json()) as {
          items?: Array<Record<string, unknown>>
          missing?: string[]
          comment?: string
          maxScore?: number
          model?: string
          error?: string
        }
        if (json.error) {
          return reply.status(502).send(error(502, json.error))
        }
        // 把题干/学生作答一并回给前端:前端只展示,不再自己拼题目来源
        const byId = new Map(items.map((it) => [it.id, it]))
        const merged = (json.items ?? []).map((it) => {
          const src = byId.get(String(it.id ?? ''))
          return {
            ...it,
            stem: src?.stem ?? '',
            studentAnswer: src?.studentAnswer ?? '',
            correctAnswer: src?.correctAnswer ?? '',
          }
        })
        return reply.send(
          success({
            paperTitle: paper?.title ?? null,
            items: merged,
            missing: json.missing ?? [],
            comment: json.comment ?? '',
            maxScore: json.maxScore ?? null,
            model: json.model ?? '',
          }),
        )
      } finally {
        clearTimeout(timer)
      }
    })

    // DELETE /admin/exam/records/:id - 删除答题记录
    child.delete('/admin/exam/records/:id', async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findExamRecordById(parsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '答题记录不存在'))
      }
      await deleteExamRecord(parsed.data.id)
      return reply.send(success({ ok: true }))
    })

    // ----- Categories Admin -----

    // GET /admin/exam/categories - 全部分类列表(含禁用)
    child.get('/admin/exam/categories', async (_request, reply) => {
      const list = await findAllExamCategories()
      return reply.send(success({ list }))
    })

    // POST /admin/exam/categories - 创建分类
    child.post('/admin/exam/categories', async (request, reply) => {
      const parsed = createExamCategorySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const allCategories = await findAllExamCategories()
      if (parsed.data.pid && !allCategories.some((c) => c.id === parsed.data.pid)) {
        return reply.status(400).send(error(400, '上级分类不存在'))
      }
      const category = await createExamCategory(parsed.data)
      return reply.status(201).send(success({ category }))
    })

    // PUT /admin/exam/categories/:id - 更新分类
    child.put('/admin/exam/categories/:id', async (request, reply) => {
      const idParsed = idParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = updateExamCategorySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findExamCategoryById(idParsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '分类不存在'))
      }
      if (parsed.data.pid) {
        if (parsed.data.pid === idParsed.data.id) {
          return reply.status(400).send(error(400, '上级分类不能选择自身'))
        }
        const allCategories = await findAllExamCategories()
        const byId = new Map(allCategories.map((c) => [c.id, c]))
        if (!byId.has(parsed.data.pid)) {
          return reply.status(400).send(error(400, '上级分类不存在'))
        }
        let cursor = byId.get(parsed.data.pid)
        const visited = new Set<string>()
        while (cursor && !visited.has(cursor.id)) {
          visited.add(cursor.id)
          if (cursor.pid === idParsed.data.id) {
            return reply.status(400).send(error(400, '上级分类不能选择自身的下级分类'))
          }
          cursor = cursor.pid ? byId.get(cursor.pid) : undefined
        }
      }
      const category = await updateExamCategory(idParsed.data.id, parsed.data)
      return reply.send(success({ category }))
    })

    // DELETE /admin/exam/categories/:id - 删除分类
    child.delete('/admin/exam/categories/:id', async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findExamCategoryById(parsed.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '分类不存在'))
      }
      await deleteExamCategory(parsed.data.id)
      return reply.send(success({ ok: true }))
    })

    // ----- Chapters 章节管理 -----
    // (章节列表由顶层公共 /exam/papers/:examId/chapters 提供,避免与 admin 重复)

    // POST /exam/papers/:id/chapters - 创建章节
    child.post('/exam/papers/:id/chapters', async (request, reply) => {
      const idParsed = idParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = createChapterSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const chapter = await createChapter({
        paperId: idParsed.data.id,
        title: parsed.data.title,
        description: parsed.data.description,
        sort: parsed.data.sort,
      })
      return reply.status(201).send(success({ chapter }))
    })

    // PUT /exam/papers/:id/chapters/:chapterId - 更新章节
    child.put('/exam/papers/:id/chapters/:chapterId', async (request, reply) => {
      const paramsParsed = chapterIdParamSchema.safeParse(request.params)
      if (!paramsParsed.success) {
        return reply
          .status(400)
          .send(error(400, paramsParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = updateChapterSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findChapterById(paramsParsed.data.chapterId)
      if (!existing) {
        return reply.status(404).send(error(404, '章节不存在'))
      }
      const chapter = await updateChapter(paramsParsed.data.chapterId, parsed.data)
      return reply.send(success({ chapter }))
    })

    // DELETE /exam/papers/:id/chapters/:chapterId - 删除章节
    child.delete('/exam/papers/:id/chapters/:chapterId', async (request, reply) => {
      const paramsParsed = chapterIdParamSchema.safeParse(request.params)
      if (!paramsParsed.success) {
        return reply
          .status(400)
          .send(error(400, paramsParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findChapterById(paramsParsed.data.chapterId)
      if (!existing) {
        return reply.status(404).send(error(404, '章节不存在'))
      }
      await deleteChapter(paramsParsed.data.chapterId)
      return reply.send(success({ ok: true }))
    })

    // ----- Sections 小节管理 -----

    // GET /exam/papers/:id/chapters/:chapterId/sections - 小节列表
    child.get('/exam/papers/:id/chapters/:chapterId/sections', async (request, reply) => {
      const paramsParsed = chapterIdParamSchema.safeParse(request.params)
      if (!paramsParsed.success) {
        return reply
          .status(400)
          .send(error(400, paramsParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const list = await findSectionList(paramsParsed.data.chapterId)
      return reply.send(success({ list }))
    })

    // POST /exam/papers/:id/chapters/:chapterId/sections - 创建小节
    child.post('/exam/papers/:id/chapters/:chapterId/sections', async (request, reply) => {
      const paramsParsed = chapterIdParamSchema.safeParse(request.params)
      if (!paramsParsed.success) {
        return reply
          .status(400)
          .send(error(400, paramsParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const parsed = createSectionSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existingChapter = await findChapterById(paramsParsed.data.chapterId)
      if (!existingChapter) {
        return reply.status(404).send(error(404, '章节不存在'))
      }
      const section = await createSection({
        chapterId: paramsParsed.data.chapterId,
        title: parsed.data.title,
        description: parsed.data.description,
        questionIds: parsed.data.questionIds,
        sort: parsed.data.sort,
      })
      return reply.status(201).send(success({ section }))
    })

    // PUT /exam/papers/:id/chapters/:chapterId/sections/:sectionId - 更新小节
    child.put(
      '/exam/papers/:id/chapters/:chapterId/sections/:sectionId',
      async (request, reply) => {
        const paramsParsed = sectionParamSchema.safeParse(request.params)
        if (!paramsParsed.success) {
          return reply
            .status(400)
            .send(error(400, paramsParsed.error.issues[0]?.message ?? '参数错误'))
        }
        const parsed = updateSectionSchema.safeParse(request.body)
        if (!parsed.success) {
          return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
        }
        const existing = await findSectionById(paramsParsed.data.sectionId)
        if (!existing) {
          return reply.status(404).send(error(404, '小节不存在'))
        }
        const section = await updateSection(paramsParsed.data.sectionId, parsed.data)
        return reply.send(success({ section }))
      },
    )

    // DELETE /exam/papers/:id/chapters/:chapterId/sections/:sectionId - 删除小节
    child.delete(
      '/exam/papers/:id/chapters/:chapterId/sections/:sectionId',
      async (request, reply) => {
        const paramsParsed = sectionParamSchema.safeParse(request.params)
        if (!paramsParsed.success) {
          return reply
            .status(400)
            .send(error(400, paramsParsed.error.issues[0]?.message ?? '参数错误'))
        }
        const existing = await findSectionById(paramsParsed.data.sectionId)
        if (!existing) {
          return reply.status(404).send(error(404, '小节不存在'))
        }
        await deleteSection(paramsParsed.data.sectionId)
        return reply.send(success({ ok: true }))
      },
    )

    // ----- Sort Order 排序 -----

    // PUT /exam/sort-order - 批量更新排序(body: { type, items: [{id, sort}] })
    child.put('/exam/sort-order', async (request, reply) => {
      const parsed = sortOrderSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      if (parsed.data.type === 'chapter') {
        await updateChapterSortOrder(parsed.data.items)
      } else {
        await updateSectionSortOrder(parsed.data.items)
      }
      return reply.send(success({ ok: true }))
    })

    // ----- Signups 报名 -----

    // GET /exam/signups - 报名列表(支持 paperId/userId 筛选)
    child.get('/exam/signups', async (request, reply) => {
      const parsed = signupsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const list = await findSignupList({
        paperId: parsed.data.paperId,
        userId: parsed.data.userId,
      })
      return reply.send(success({ list }))
    })

    // ----- Mark Records 待评分记录 -----

    // GET /exam/records/pending-marks - 待评分答题记录列表
    child.get('/exam/records/pending-marks', async (request, reply) => {
      const parsed = pendingMarksQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { list, total } = await findMarkRecordList({
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
        paperId: parsed.data.paperId,
        search: parsed.data.search,
      })
      return reply.send(
        success({
          list,
          total,
          page: parsed.data.page,
          pageSize: parsed.data.pageSize,
        }),
      )
    })

    // ----- Composition admin 作文考试管理 -----

    // POST /admin/exam/composition - 创建考试
    child.post('/admin/exam/composition', async (request, reply) => {
      const body = z
        .object({
          name: z.string().min(1).max(100),
          code: z.string().min(1).max(100),
          startTime: z.iso.datetime(),
          endTime: z.iso.datetime(),
          image: z.string().min(1).max(1000),
          status: z.string().max(50).default('draft'),
          phrase: z.string().max(255).default(''),
          introduction: z.string().max(3000).default(''),
        })
        .parse(request.body)
      const [created] = await db
        .insert(examExam)
        .values({
          name: body.name,
          code: body.code,
          startTime: new Date(body.startTime),
          endTime: new Date(body.endTime),
          image: body.image,
          status: body.status,
          phrase: body.phrase,
          introduction: body.introduction,
        })
        .returning()
      return reply.status(201).send(success({ exam: created }))
    })

    // PUT /admin/exam/composition/:eid - 修改考试
    child.put('/admin/exam/composition/:eid', async (request, reply) => {
      const { eid } = eidParam.parse(request.params)
      const body = z
        .object({
          name: z.string().min(1).max(100).optional(),
          code: z.string().min(1).max(100).optional(),
          startTime: z.iso.datetime().optional(),
          endTime: z.iso.datetime().optional(),
          image: z.string().max(1000).optional(),
          status: z.string().max(50).optional(),
          phrase: z.string().max(255).optional(),
          introduction: z.string().max(3000).optional(),
        })
        .parse(request.body)
      const [updated] = await db
        .update(examExam)
        .set({
          ...(body.name !== undefined && { name: body.name }),
          ...(body.code !== undefined && { code: body.code }),
          ...(body.startTime !== undefined && { startTime: new Date(body.startTime) }),
          ...(body.endTime !== undefined && { endTime: new Date(body.endTime) }),
          ...(body.image !== undefined && { image: body.image }),
          ...(body.status !== undefined && { status: body.status }),
          ...(body.phrase !== undefined && { phrase: body.phrase }),
          ...(body.introduction !== undefined && { introduction: body.introduction }),
          updatedAt: new Date(),
        })
        .where(eq(examExam.id, Number(eid)))
        .returning()
      if (!updated) return reply.status(404).send(error(404, '考试不存在'))
      return reply.send(success({ exam: updated }))
    })

    // DELETE /admin/exam/composition/:eid - 删除考试
    child.delete('/admin/exam/composition/:eid', async (request, reply) => {
      const { eid } = eidParam.parse(request.params)
      await db.delete(examExam).where(eq(examExam.id, Number(eid)))
      return reply.send(success({ ok: true }))
    })

    // POST /admin/exam/composition/rule - 新增抽题规则
    child.post('/admin/exam/composition/rule', async (request, reply) => {
      const body = z
        .object({
          paperId: z.number().int(),
          ruleJson: z.unknown(),
        })
        .parse(request.body)
      const [created] = await db
        .insert(examPaperQuestionRule)
        .values({
          paperId: body.paperId,
          ruleJson: body.ruleJson,
        })
        .returning()
      return reply.status(201).send(success({ rule: created }))
    })

    // PUT /admin/exam/composition/rule/:rid - 修改抽题规则
    child.put('/admin/exam/composition/rule/:rid', async (request, reply) => {
      const { rid } = ridParam.parse(request.params)
      const body = z
        .object({
          paperId: z.number().int().optional(),
          ruleJson: z.unknown().optional(),
        })
        .parse(request.body)
      const [updated] = await db
        .update(examPaperQuestionRule)
        .set({
          ...(body.paperId !== undefined && { paperId: body.paperId }),
          ...(body.ruleJson !== undefined && { ruleJson: body.ruleJson }),
          updatedAt: new Date(),
        })
        .where(eq(examPaperQuestionRule.id, Number(rid)))
        .returning()
      if (!updated) return reply.status(404).send(error(404, '抽题规则不存在'))
      return reply.send(success({ rule: updated }))
    })

    // DELETE /admin/exam/composition/rule/:rid - 删除抽题规则
    child.delete('/admin/exam/composition/rule/:rid', async (request, reply) => {
      const { rid } = ridParam.parse(request.params)
      await db.delete(examPaperQuestionRule).where(eq(examPaperQuestionRule.id, Number(rid)))
      return reply.send(success({ ok: true }))
    })
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
