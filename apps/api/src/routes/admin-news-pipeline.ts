// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 后台资讯生产流水线路由（仅管理员）。
 *
 * GET  /api/admin/news/pipeline/config        读取配置
 * PUT  /api/admin/news/pipeline/config        保存配置（分步模型 / 开关 / 预算 / 批大小）
 * POST /api/admin/news/pipeline/run           运行一轮流水线
 * GET  /api/admin/news/pipeline/runs          最近运行记录
 * GET  /api/admin/news/pipeline/articles      最近条目与诊断/人工评分
 * POST /api/admin/news/pipeline/feedback      保存人工评分更正
 * GET  /api/admin/news/pipeline/select-bench  SelectBench 人工反馈校准（含门槛扫描）
 * POST /api/admin/news/pipeline/select-bench/models  SelectBench 同批样本多模型并排对比
 * POST /api/admin/news/pipeline/relation-bench 关系评测（JSONL 金标 / 结构化样本，输出混淆矩阵与门槛扫描）
 * POST /api/admin/news/pipeline/prefilter-bench 预筛评测（pass/reject/either，准确率/覆盖率/F1）
 * POST /api/admin/news/pipeline/writing-bench 写作质量评测（防编造核验/分类/必含事实/禁用词/翻译/长度）
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../plugins/require-permission.js'
import {
  getNewsPipelineConfig,
  listNewsPipelineArticles,
  listNewsPipelineRuns,
  runNewsPipeline,
  runNewsSelectBench,
  runNewsSelectBenchModelComparison,
  saveNewsPipelineConfig,
  submitNewsArticleFeedback,
} from '../services/news-pipeline.js'
import { runNewsRelationBench } from '../services/news-eval.js'
import { runNewsPrefilterBench, runNewsWritingBench } from '../services/news-quality-eval.js'
import { getNewsModelTelemetrySummary } from '../services/news-model-telemetry.js'
import { error, success } from '../utils/response.js'

const configSchema = z.object({
  enabled: z.boolean().optional(),
  useModel: z.boolean().optional(),
  models: z
    .object({
      prefilter: z.string().max(120).optional(),
      scoreFirst: z.string().max(120).optional(),
      scoreSecond: z.string().max(120).optional(),
      write: z.string().max(120).optional(),
      factCheck: z.string().max(120).optional(),
    })
    .optional(),
  budgetLimit: z.coerce.number().int().min(0).max(200).optional(),
  batchSize: z.coerce.number().int().min(1).max(30).optional(),
})

const runSchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).optional(),
  articleIds: z.array(z.string().uuid()).max(30).optional(),
  force: z.boolean().optional(),
})

const feedbackSchema = z.object({
  articleId: z.string().uuid(),
  humanScore: z.number().int().min(0).max(100).nullable().optional(),
  overrideSelected: z.boolean().nullable().optional(),
  correctedFields: z
    .object({
      title: z.string().max(160).optional(),
      summary: z.string().max(400).optional(),
      reason: z.string().max(240).optional(),
      category: z.string().max(24).optional(),
    })
    .optional(),
  note: z.string().max(500).optional(),
})

const limitQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(80).optional(),
})

const selectBenchModelsSchema = z.object({
  models: z.array(z.string().trim().min(1).max(120)).min(1).max(4),
  limit: z.coerce.number().int().min(1).max(20).optional(),
  samples: z
    .array(
      z.object({
        id: z.string().max(120).optional(),
        title: z.string().min(1).max(400),
        summary: z.string().max(4000).default(''),
        sourceTier: z.enum(['T1', 'T1_5', 'T2']),
        expectedSelected: z.boolean().optional(),
        expectedDecision: z.enum(['select', 'reject', 'either']).optional(),
      }),
    )
    .max(20)
    .optional(),
})

const relationLabelSchema = z.enum(['SAME_OCCURRENCE', 'SAME_STORY', 'UNRELATED', 'ROUNDUP'])

const relationArticleSchema = z.object({
  title: z.string().min(1).max(400),
  source: z.string().max(200).optional(),
  summary: z.string().max(4000).optional(),
  url: z.string().max(1000).optional(),
  firstParty: z.boolean().optional(),
  publishedAt: z.string().max(64).nullable().optional(),
})

const relationCaseSchema = z.object({
  caseId: z.string().min(1).max(120),
  a: relationArticleSchema,
  b: relationArticleSchema,
  samplingContext: z
    .object({
      benchmarkSplit: z.string().max(60).optional(),
      samplingStratum: z.string().max(60).optional(),
    })
    .optional(),
  gold: z.object({ relation: relationLabelSchema }),
  prediction: z
    .object({
      relation: relationLabelSchema.nullable().optional(),
      confidence: z.number().min(0).max(1).nullable().optional(),
      error: z.string().max(300).nullable().optional(),
    })
    .optional(),
})

const relationBenchSchema = z
  .object({
    goldJsonl: z.string().max(500_000).optional(),
    cases: z.array(relationCaseSchema).max(300).optional(),
    thresholds: z.array(z.number().min(0).max(1)).max(12).optional(),
    split: z.string().max(60).optional(),
  })
  .refine((value) => Boolean(value.goldJsonl?.trim()) || Boolean(value.cases?.length), {
    message: '请提供 goldJsonl 或 cases 标注样本',
  })

const benchInputSchema = z.object({
  title: z.string().min(1).max(400),
  summary: z.string().max(8000).default(''),
  content: z.string().max(20_000).optional(),
  sourceName: z.string().max(200).default('外部样本'),
  sourceTier: z.enum(['T1', 'T1_5', 'T2']).default('T2'),
  participationMode: z.enum(['editorial', 'hot_signal', 'isolated']).optional(),
  url: z.string().max(1000).optional(),
})

const prefilterBenchCaseSchema = z.object({
  caseId: z.string().min(1).max(120),
  input: benchInputSchema,
  gold: z.enum(['pass', 'reject', 'either']),
  prediction: z
    .object({
      decision: z.enum(['pass', 'reject']).nullable().optional(),
      error: z.string().max(300).nullable().optional(),
    })
    .optional(),
})

const prefilterBenchSchema = z
  .object({
    goldJsonl: z.string().max(500_000).optional(),
    cases: z.array(prefilterBenchCaseSchema).max(300).optional(),
  })
  .refine((value) => Boolean(value.goldJsonl?.trim()) || Boolean(value.cases?.length), {
    message: '请提供 goldJsonl 或 cases 预筛标注样本',
  })

const writingCategorySchema = z.enum([
  '模型发布',
  '产品应用',
  '开源项目',
  '融资并购',
  '芯片算力',
  '研究评测',
  '政策安全',
  '行业动态',
])

const writingBenchCaseSchema = z.object({
  caseId: z.string().min(1).max(120),
  input: benchInputSchema,
  output: z
    .object({
      title: z.string().max(400),
      summary: z.string().max(8000),
      reason: z.string().max(1000).optional(),
      category: z.string().max(40).optional(),
      tags: z.array(z.string().max(40)).max(12).optional(),
      translationExcerpt: z.string().max(4000).optional(),
    })
    .optional(),
  error: z.string().max(300).nullable().optional(),
  gold: z
    .object({
      category: writingCategorySchema.optional(),
      requiredFacts: z.array(z.string().max(120)).max(40).optional(),
      forbiddenTerms: z.array(z.string().max(120)).max(40).optional(),
      translationNeeded: z.boolean().optional(),
    })
    .optional(),
})

const writingBenchSchema = z
  .object({
    goldJsonl: z.string().max(500_000).optional(),
    cases: z.array(writingBenchCaseSchema).max(300).optional(),
  })
  .refine((value) => Boolean(value.goldJsonl?.trim()) || Boolean(value.cases?.length), {
    message: '请提供 goldJsonl 或 cases 写作标注样本',
  })

function currentAdminId(request: { user?: { id?: string; userId?: string } }): string {
  return request.user?.id ?? request.user?.userId ?? 'admin'
}

export const adminNewsPipelineRoutes: FastifyPluginAsync = async (server) => {
  server.get('/news/pipeline/config', { preHandler: [requireAdmin] }, async (_request, reply) => {
    try {
      const config = await getNewsPipelineConfig()
      return success({ config, version: 2 })
    } catch (err) {
      server.log.error({ err }, 'read news pipeline config failed')
      reply.code(500)
      return error(500, '读取流水线配置失败')
    }
  })

  server.get('/news/pipeline/model-stats', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = z
      .object({ limit: z.coerce.number().int().min(1).max(500).optional() })
      .safeParse(request.query ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '查询参数无效')
    }
    try {
      const config = await getNewsPipelineConfig()
      const stats = getNewsModelTelemetrySummary({
        models: config.models,
        windowSize: parsed.data.limit ?? 200,
      })
      return success({ stats, useModel: config.useModel })
    } catch (err) {
      server.log.error({ err }, 'read news pipeline model stats failed')
      reply.code(500)
      return error(500, '读取模型调用统计失败')
    }
  })

  server.put('/news/pipeline/config', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = configSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '配置参数无效')
    }
    try {
      const existing = await getNewsPipelineConfig()
      const merged = {
        ...existing,
        ...parsed.data,
        models: { ...existing.models, ...(parsed.data.models ?? {}) },
      }
      const config = await saveNewsPipelineConfig(merged)
      return success({ config })
    } catch (err) {
      server.log.error({ err }, 'save news pipeline config failed')
      reply.code(500)
      return error(500, '保存流水线配置失败')
    }
  })

  server.post('/news/pipeline/run', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = runSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '运行参数无效')
    }
    try {
      const config = await getNewsPipelineConfig()
      const limit = parsed.data.limit ?? config.batchSize
      const summary = await runNewsPipeline({
        articleIds: parsed.data.articleIds,
        limit,
        force: parsed.data.force,
        triggeredBy: currentAdminId(request),
      })
      return success(summary)
    } catch (err) {
      server.log.error({ err }, 'news pipeline run failed')
      reply.code(500)
      return error(500, '流水线运行失败')
    }
  })

  server.get('/news/pipeline/runs', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = limitQuerySchema.safeParse(request.query ?? {})
    try {
      const runs = await listNewsPipelineRuns(parsed.success ? parsed.data.limit ?? 12 : 12)
      return success({ runs })
    } catch (err) {
      server.log.error({ err }, 'list news pipeline runs failed')
      reply.code(500)
      return error(500, '读取运行记录失败')
    }
  })

  server.get('/news/pipeline/articles', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = limitQuerySchema.safeParse(request.query ?? {})
    try {
      const articles = await listNewsPipelineArticles(
        parsed.success ? parsed.data.limit ?? 30 : 30,
      )
      return success({ articles })
    } catch (err) {
      server.log.error({ err }, 'list news pipeline articles failed')
      reply.code(500)
      return error(500, '读取流水线条目失败')
    }
  })

  server.post('/news/pipeline/feedback', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = feedbackSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '反馈参数无效')
    }
    try {
      const feedback = await submitNewsArticleFeedback({
        ...parsed.data,
        judgedBy: currentAdminId(request),
      })
      return success({ feedback })
    } catch (err) {
      const message = err instanceof Error ? err.message : '保存人工反馈失败'
      const status = message === '资讯条目不存在' ? 404 : 500
      reply.code(status)
      return error(status, message)
    }
  })

  server.get('/news/pipeline/select-bench', { preHandler: [requireAdmin] }, async (_request, reply) => {
    try {
      const report = await runNewsSelectBench()
      return success({ report })
    } catch (err) {
      server.log.error({ err }, 'news select bench failed')
      reply.code(500)
      return error(500, 'SelectBench 校准失败')
    }
  })

  server.post('/news/pipeline/select-bench/models', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = selectBenchModelsSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '多模型对比参数无效')
    }
    try {
      const comparison = await runNewsSelectBenchModelComparison({
        models: parsed.data.models,
        limit: parsed.data.limit,
        samples: parsed.data.samples,
      })
      return success({ comparison })
    } catch (err) {
      server.log.error({ err }, 'news select bench model comparison failed')
      reply.code(500)
      return error(500, err instanceof Error ? err.message : 'SelectBench 多模型对比失败')
    }
  })

  server.post('/news/pipeline/relation-bench', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = relationBenchSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '关系评测参数无效')
    }
    try {
      const report = runNewsRelationBench(parsed.data)
      return success({ report })
    } catch (err) {
      const message = err instanceof Error ? err.message : '关系评测失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.post('/news/pipeline/prefilter-bench', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = prefilterBenchSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '预筛评测参数无效')
    }
    try {
      const report = runNewsPrefilterBench(parsed.data)
      return success({ report })
    } catch (err) {
      const message = err instanceof Error ? err.message : '预筛评测失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.post('/news/pipeline/writing-bench', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = writingBenchSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '写作评测参数无效')
    }
    try {
      const report = runNewsWritingBench(parsed.data)
      return success({ report })
    } catch (err) {
      const message = err instanceof Error ? err.message : '写作评测失败'
      reply.code(400)
      return error(400, message)
    }
  })
}