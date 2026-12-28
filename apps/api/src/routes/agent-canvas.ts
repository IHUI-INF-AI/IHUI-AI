// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent Canvas 路由(整图 DAG 执行 + 多端无限画布持久化)。
 *
 * 执行面:
 *  - POST /run  提交画布 DAG,注册整图执行,返回 { runId }(即 langgraph threadId)
 *    SSE 事件流复用 GET /api/agent-langgraph/:runId/stream(agent-langgraph 路由)。
 *
 * 画布持久化面(2026-12-16 立,Web / RN 共用同一账号同一份数据):
 *  - GET    /projects        我的画布列表(按更新时间倒序)
 *  - POST   /projects        新建画布
 *  - GET    /projects/:id    读取画布(含 document 与 version)
 *  - PUT    /projects/:id    保存画布(乐观锁: baseVersion 落后返回 409)
 *  - DELETE /projects/:id    删除画布(非属主一律 404)
 */

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { readFile, stat } from 'node:fs/promises'
import { z } from 'zod'
import { and, desc, eq, sql } from 'drizzle-orm'
import { aiCanvases } from '@ihui/database'
import {
  CANVAS_AI_ACTION_IDS,
  CANVAS_FILE_NODE_TYPE,
  CANVAS_NODE_SPECS,
  canvasCapabilityCounts,
  canvasFileExtOf,
  canvasFileNodeInfoOf,
  canvasFileNameFromUrl,
  canvasInputPortsOf,
  canvasOutputPortsOf,
  createAiPanelBoardDocument,
  createEmptyCanvasDocument,
  createStarterCanvasDocument,
  createWorkflowCanvasDocument,
  normalizeCanvasDocument,
  searchCanvasCapabilities,
  type CanvasCapabilityKind,
  type CanvasDocument,
} from '@ihui/shared/canvas'
import { db } from '../db/index.js'
import { requireAuth, requireSelf } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { toUserFriendlyMessage } from '@ihui/shared'
import { asTrimmedString as trimmedField } from '@ihui/shared/utils/trim-string'
import { resolveUploadedDiskPath } from '../utils/upload-paths.js'
import {
  DOCUMENT_TEXT_EXTS,
  OfficeConversionError,
  UnsupportedFormatError,
  decodePlainTextBuffer,
  extractDocumentText,
  sliceCanvasFileText,
  FileTooLargeError,
} from '../services/document-text-extract.js'
import {
  CanvasAiOperationError,
  applyCanvasAiOperationsWithCapabilities,
} from '../services/canvas-ai-ops.js'

/** POST /run 请求体:对齐 web CanvasDag(宽松透传 position 等额外字段) */
const runSchema = z.object({
  dag: z.looseObject({
    version: z.number().optional(),
    nodes: z
      .array(
        z.looseObject({
          id: z.string().min(1),
          type: z.enum(['agent', 'tool', 'human-review']),
          name: z.string().optional(),
          params: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .min(1),
    edges: z
      .array(
        z.looseObject({
          id: z.string().optional(),
          source: z.string().min(1),
          target: z.string().min(1),
        }),
      )
      .optional(),
  }),
  input: z.string().optional(),
})

/** ai-service 统一响应 {code, message, data} */
interface CanvasRunResp {
  code?: number
  message?: string
  data?: { runId?: string }
}

const projectIdParamSchema = z.object({ id: z.string().uuid() })

const createProjectSchema = z.object({
  title: z.string().max(200).optional(),
  document: z.record(z.string(), z.unknown()),
})

const updateProjectSchema = z.object({
  title: z.string().max(200).optional(),
  document: z.record(z.string(), z.unknown()),
  baseVersion: z.number().int().min(1).optional(),
})

const aiActionSchema = z.looseObject({
  action: z.enum(CANVAS_AI_ACTION_IDS),
  projectId: z.string().optional(),
  projectTitle: z.string().max(200).optional(),
  title: z.string().max(200).optional(),
  template: z.enum(['empty', 'starter', 'workflow', 'ai_panel_board']).optional(),
  operations: z.array(z.unknown()).max(200).optional(),
  limit: z.number().int().min(1).max(600).optional(),
  offset: z.number().int().min(0).max(10000).optional(),
  compact: z.boolean().optional(),
  nodeType: z.string().max(120).optional(),
  setActive: z.boolean().optional(),
  /** action=capabilities 的检索词与类别过滤 */
  query: z.string().max(200).optional(),
  kind: z.enum(['all', 'screen', 'site', 'panel', 'style', 'action', 'node']).optional(),
  /** action=read_file 的文件定位与提取参数字段 */
  nodeId: z.string().max(120).optional(),
  url: z.string().max(2048).optional(),
  name: z.string().max(240).optional(),
  filename: z.string().max(240).optional(),
  mimeType: z.string().max(120).optional(),
  maxChars: z.number().int().min(200).max(60_000).optional(),
  /** read_file 从该字符位置开始续读(中文/emoji 均按 UTF-16 码元计算) */
  charOffset: z.number().int().min(0).max(10_000_000).optional(),
})

const MAX_CANVAS_DOCUMENT_BYTES = 2_000_000
const MAX_CANVASES_PER_USER = 100

interface CanvasProjectRow {
  id: string
  userId: string
  title: string
  document: unknown
  version: number
  createdAt: Date | string
  updatedAt: Date | string
}

function isoDate(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value)
}

function safeCanvasTitle(raw: unknown, fallback: string): string {
  const fromRaw = typeof raw === 'string' ? raw.trim().slice(0, 200) : ''
  if (fromRaw) return fromRaw
  const fromFallback = typeof fallback === 'string' ? fallback.trim().slice(0, 200) : ''
  return fromFallback || '未命名画布'
}

function toCanvasProjectRecord(row: CanvasProjectRow) {
  const document = normalizeCanvasDocument(row.document)
  return {
    ...document,
    id: row.id,
    title: row.title,
    version: row.version,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  }
}

function documentTooLarge(document: unknown): boolean {
  try {
    return Buffer.byteLength(JSON.stringify(document) ?? '', 'utf8') > MAX_CANVAS_DOCUMENT_BYTES
  } catch {
    return true
  }
}

async function requireCanvasUser(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string | null> {
  await requireSelf(request, reply)
  if (reply.sent) return null
  const userId = request.userId
  if (!userId) {
    reply.status(401).send(error(401, '请先登录'))
    return null
  }
  return userId
}

/**
 * 画布表运行时自愈:生产库即使还没来得及跑 drizzle 迁移,首个画布请求也会幂等建表。
 * 与 drizzle/20261216230000_ai_canvases.sql 保持同一份 DDL;失败不缓存 rejected promise。
 */
let canvasSchemaPromise: Promise<void> | null = null
async function ensureAgentCanvasSchema(): Promise<void> {
  if (!canvasSchemaPromise) {
    const created = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "ai_canvases" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
          "title" varchar(200) DEFAULT '未命名画布' NOT NULL,
          "document" jsonb DEFAULT '{}'::jsonb NOT NULL,
          "version" integer DEFAULT 1 NOT NULL,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `)
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS "ai_canvases_user_updated_idx"
          ON "ai_canvases" ("user_id", "updated_at")
      `)
    })()
    canvasSchemaPromise = created.catch((err) => {
      canvasSchemaPromise = null
      throw err
    })
  }
  return canvasSchemaPromise
}

const ACTIVE_CANVAS_TTL_SEC = 30 * 24 * 60 * 60
const CANVAS_HISTORY_LIMIT = 20
const CANVAS_HISTORY_TTL_SEC = 7 * 24 * 60 * 60
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function activeCanvasKey(userId: string): string {
  return `ai_canvas:active:${userId}`
}

function canvasHistoryKey(projectId: string): string {
  return `ai_canvas:history:${projectId}`
}

function canvasTemplateDocument(
  template: 'empty' | 'starter' | 'workflow' | 'ai_panel_board',
  titleArg?: string,
): CanvasDocument {
  const customTitle = trimmedField(titleArg)
  if (template === 'starter') return createStarterCanvasDocument(customTitle || '新的画布')
  if (template === 'workflow') return createWorkflowCanvasDocument(customTitle || '工作流画布')
  if (template === 'ai_panel_board') return createAiPanelBoardDocument(customTitle || 'AI 面板画布')
  return createEmptyCanvasDocument(customTitle || '未命名画布')
}

function truncateDataValue(value: unknown): unknown {
  if (typeof value !== 'string') return value
  if (value.startsWith('data:') && value.length > 240) {
    return `${value.slice(0, 120)}…[已省略 data URL 内容，原长 ${value.length} 字符]`
  }
  if (value.length > 4000) return `${value.slice(0, 4000)}…[已截断，原长 ${value.length} 字符]`
  return value
}

function compactNodeForAi(node: CanvasDocument['nodes'][number], includeData: boolean) {
  const data: Record<string, unknown> = {}
  if (includeData) {
    for (const [key, value] of Object.entries(node.data ?? {})) {
      data[key] = truncateDataValue(value)
    }
  }
  return {
    id: node.id,
    type: node.type,
    title: node.title,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    z: node.z,
    locked: Boolean(node.locked),
    ...(node.accent ? { accent: node.accent } : {}),
    ...(includeData ? { data } : {}),
  }
}

function catalogPayload() {
  const capabilityCounts = canvasCapabilityCounts()
  const capabilityTotal = Object.values(capabilityCounts).reduce((sum, count) => sum + count, 0)
  return {
    capabilities: {
      action: 'capabilities',
      total: capabilityTotal,
      byKind: capabilityCounts,
      usage:
        '用 { action: "capabilities", query?: "课表", kind?: "screen|site|panel|style|action|node", limit?: 40 } 检索(功能动作只列画布内可执行项);screen 含功能目录界面 screen:<route> 与全站页面 screen:web:<站内路径>(管理后台/设置/开发者/资讯等全站路由,只带 path+label、放进画布后 Web 端内嵌打开,路径里 :param 动态段须在 data.path 补成真实值、data.params 传查询参数);site 是全站能力目录 site:<能力ID>(来自 CAPABILITY_CATALOG,含 Agent 可调用工具与仅界面/规划中能力,可搜标题/说明/工具名/页面路径/状态),放进画布落成 site:capability 全站能力节点(data.capability=能力ID、data.args=JSON 参数,输出节点上下文并把目录元信息放到 siteCapability:{id,title,domain,domainLabel,status,statusLabel,agentTool,uiHref,inputFields,requiredFields,args,invocation:{callable,state,reason,tool,uiHref,args,missingRequiredFields,invalidFields,unknownFields},execution?:{ok,status,tool,args,data,error,invokedAt}},其中 invocation.state=ready|missing-args|invalid-args|ui-only|planned|unavailable 直接告诉下游参数是否就绪(agent-ready 会校验必填项、字段类型、非对象 JSON 与未登记扩展字段),execution 是真实调用 Agent 工具后的统一回执(参数被改动后旧结果自动失效),下游用 {{upstream.output.siteCapability.agentTool}}、{{upstream.output.siteCapability.invocation.callable}}、{{upstream.output.siteCapability.invocation.reason}}、{{upstream.output.siteCapability.execution.status}}、{{upstream.output.siteCapability.execution.data.xxx}} 等引用);apply 的 add_node 可直接传 capability 字段一键落节点(如 capability:"screen:EduSchedule"、"site:content.generate"、"style:compact");apply 的 run_node 可运行任意可运行节点:action:invoke 功能调用节点(执行其 action 与 args)、surface:screen 功能界面节点(输出界面上下文 {kind,label,route,path,params,mobileOnly,webOnly})、style:theme 画布样式节点(输出样式上下文 {kind,preset,label,nodeRadius,gridGap,hideMiniMap})、内容不为空的文本/脚本/图片/视频/音频/文件节点(输出内容上下文 {kind,title,text,chars} / {kind,title,url,prompt} / {kind,title,url,filename,mimeType,size},空内容节点返回失败)、通用工作节点 control/context/knowledge/document/data/tool/environment/app/agent/site:capability(输出节点上下文 {kind:"node",nodeType,title,label,group,description,fields,inputs,inputCount,value?,strategy?,siteCapability?}:fields 为解析上游模板后的配置字段,control:merge 会按 strategy=all|first|last|merge 算出 value,site:capability 附带全站能力目录元信息、解析后的 args 与 invocation 调用就绪度;参数就绪时 run_node 会真实调用其 Agent 工具并把结果写入 execution(ok/status/tool/args/data/error/invokedAt)并进入下游模板,未就绪时只输出能力上下文不报错)与 AI 面板节点 ai-panel:*(输出面板上下文 {kind:"panel",nodeType,tab,title,label,group,description}),结果写回 runStatus/runSummary/runOutput 并推给下游;把上游 out 连线到下游目标端口(默认 in,合并汇聚为 a/b,智能体为 in/context)后,下游功能调用 args、功能界面 data.path/data.params、工作节点配置字段都可用 {{upstream.output.xxx}} 引用最近一路上游,或多路输入用 {{inputs.<目标端口>.output.xxx}} 精确引用对应入口的上游输出互不覆盖(如 capability:"{{upstream.output.capabilities.0.id}}"、path:"{{upstream.output.path}}"、params 里引用 {{upstream.output.params.week}}、query:"{{upstream.output.text}}"、path:"{{upstream.output.url}}"、site:capability 的 args 里引用 {{upstream.output.text}} 或 {{inputs.a.output.fields.content}}),功能界面节点的 data.path 与 data.params 均支持上游模板,data.params 支持 JSON 对象或 id=123&tab=2 查询串并拼入打开地址;apply 的 run_nodes({ nodeIds?: [...] , all?: true }) 一键运行节点链路:按节点间连线拓扑排序先跑上游再跑下游,自动补全所选节点的可运行上游(功能调用/功能界面/画布样式/全站能力节点、内容不为空的文本/脚本/图片/视频/音频/文件节点、工作节点与 AI 面板节点),返回 ran/succeeded/failed/results;链路中参数就绪的 site:capability 节点会真实调用对应 Agent 工具并把 execution 传给下游,不传 nodeIds 时需 all:true 运行整张画布全部可运行节点',
    },
    types: CANVAS_NODE_SPECS.map((spec) => ({
      type: spec.type,
      label: spec.label,
      category: spec.category,
      group: spec.group,
      description: spec.description,
      defaultWidth: spec.defaultWidth,
      defaultHeight: spec.defaultHeight,
      inputs: (spec.inputs ?? canvasInputPortsOf(spec.type)).map((port) => ({
        id: port.id,
        label: port.label,
        dataType: port.dataType,
      })),
      outputs: (spec.outputs ?? canvasOutputPortsOf(spec.type)).map((port) => ({
        id: port.id,
        label: port.label,
        dataType: port.dataType,
      })),
      configFields: (spec.configFields ?? []).map((field) => ({
        key: field.key,
        label: field.label,
        kind: field.kind,
        options: field.options?.map((option) => ({
          value: option.value,
          label: option.label,
        })),
        defaultValue: field.defaultValue,
      })),
    })),
  }
}

export const agentCanvasRoutes: FastifyPluginAsync = async (server) => {
  const getActiveCanvasId = async (userId: string): Promise<string | null> => {
    try {
      const value = await server.redis.get(activeCanvasKey(userId))
      return typeof value === 'string' && UUID_RE.test(value) ? value : null
    } catch {
      return null
    }
  }

  const setActiveCanvasId = async (userId: string, projectId: string): Promise<void> => {
    try {
      await server.redis.set(activeCanvasKey(userId), projectId, 'EX', ACTIVE_CANVAS_TTL_SEC)
    } catch {
      /* 活跃画布只是上下文加速,Redis 抖动时回落到最近更新的画布 */
    }
  }

  const clearActiveCanvasId = async (userId: string, projectId?: string): Promise<void> => {
    try {
      const current = await getActiveCanvasId(userId)
      if (!projectId || current === projectId) await server.redis.del(activeCanvasKey(userId))
    } catch {
      /* 忽略 Redis 抖动 */
    }
  }

  const rememberCanvasSnapshot = async (row: CanvasProjectRow): Promise<void> => {
    try {
      const key = canvasHistoryKey(row.id)
      await server.redis.lpush(
        key,
        JSON.stringify({
          title: row.title,
          document: normalizeCanvasDocument(row.document),
          version: row.version,
          at: new Date().toISOString(),
        }),
      )
      await server.redis.ltrim(key, 0, CANVAS_HISTORY_LIMIT - 1)
      await server.redis.expire(key, CANVAS_HISTORY_TTL_SEC)
    } catch {
      /* 撤销快照非关键路径,失败不阻断 AI 操作 */
    }
  }

  const resolveCanvasRow = async (
    userId: string,
    projectIdArg?: unknown,
    projectTitleArg?: unknown,
    options: { required?: boolean; forbidImplicit?: boolean } = {},
  ): Promise<{ row: CanvasProjectRow | null; status?: number; message?: string }> => {
    const projectId = trimmedField(projectIdArg)
    const projectTitle = trimmedField(projectTitleArg)
    if (projectId) {
      if (!UUID_RE.test(projectId)) return { row: null, status: 400, message: 'projectId 格式非法' }
      const [row] = await db
        .select()
        .from(aiCanvases)
        .where(and(eq(aiCanvases.id, projectId), eq(aiCanvases.userId, userId)))
        .limit(1)
      return row ? { row } : { row: null, status: 404, message: '画布不存在' }
    }
    if (projectTitle) {
      const [row] = await db
        .select()
        .from(aiCanvases)
        .where(and(eq(aiCanvases.userId, userId), eq(aiCanvases.title, projectTitle)))
        .orderBy(desc(aiCanvases.updatedAt))
        .limit(1)
      return row
        ? { row }
        : { row: null, status: 404, message: `未找到标题为「${projectTitle}」的画布` }
    }
    if (options.forbidImplicit) {
      return { row: null, status: 400, message: '该操作需要明确指定 projectId 或 projectTitle' }
    }
    const activeId = await getActiveCanvasId(userId)
    if (activeId) {
      const [row] = await db
        .select()
        .from(aiCanvases)
        .where(and(eq(aiCanvases.id, activeId), eq(aiCanvases.userId, userId)))
        .limit(1)
      if (row) return { row }
    }
    const [latest] = await db
      .select()
      .from(aiCanvases)
      .where(eq(aiCanvases.userId, userId))
      .orderBy(desc(aiCanvases.updatedAt), desc(aiCanvases.createdAt))
      .limit(1)
    if (latest) return { row: latest }
    return options.required === false
      ? { row: null }
      : { row: null, status: 404, message: '当前还没有画布，请先使用 action=create 创建画布' }
  }

  const canCreateMoreCanvases = async (userId: string): Promise<boolean> => {
    const [{ total } = { total: 0 }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(aiCanvases)
      .where(eq(aiCanvases.userId, userId))
    return Number(total) < MAX_CANVASES_PER_USER
  }

  // ── 无限画布持久化:多端共享同一账号的同一份画布文档 ──

  // GET /projects — 我的画布列表(只回摘要,不回整份文档)
  server.get('/projects', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const activeId = await getActiveCanvasId(userId)
    const rows = await db
      .select({
        id: aiCanvases.id,
        title: aiCanvases.title,
        version: aiCanvases.version,
        createdAt: aiCanvases.createdAt,
        updatedAt: aiCanvases.updatedAt,
        nodeCount:
          sql<number>`CASE WHEN jsonb_typeof(${aiCanvases.document}->'nodes') = 'array' THEN jsonb_array_length(${aiCanvases.document}->'nodes') ELSE 0 END`.mapWith(
            Number,
          ),
        edgeCount:
          sql<number>`CASE WHEN jsonb_typeof(${aiCanvases.document}->'edges') = 'array' THEN jsonb_array_length(${aiCanvases.document}->'edges') ELSE 0 END`.mapWith(
            Number,
          ),
      })
      .from(aiCanvases)
      .where(eq(aiCanvases.userId, userId))
      .orderBy(desc(aiCanvases.updatedAt), desc(aiCanvases.createdAt))
    const activeProjectId = rows.some((row) => row.id === activeId) ? activeId : null
    return reply.send(
      success({
        activeProjectId,
        projects: rows.map((row) => ({
          id: row.id,
          title: row.title,
          nodeCount: Number(row.nodeCount ?? 0),
          edgeCount: Number(row.edgeCount ?? 0),
          version: row.version,
          createdAt: isoDate(row.createdAt),
          updatedAt: isoDate(row.updatedAt),
        })),
      }),
    )
  })

  // GET /projects/active — 当前对外声明的活跃画布(供 AI 创建/切换后前端自动跟随)
  server.get('/projects/active', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const resolved = await resolveCanvasRow(userId, undefined, undefined, { required: false })
    const row = resolved.row
    if (!row) return reply.send(success({ activeProjectId: null, project: null }))
    await setActiveCanvasId(userId, row.id)
    const record = toCanvasProjectRecord(row)
    return reply.send(
      success({
        activeProjectId: row.id,
        project: {
          id: record.id,
          title: record.title,
          version: record.version,
          nodeCount: record.nodes.length,
          edgeCount: record.edges.length,
          updatedAt: record.updatedAt,
        },
      }),
    )
  })

  // POST /projects/:id/active — 浏览器显式打开/创建画布时同步 AI 默认操作目标
  server.post('/projects/:id/active', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const params = projectIdParamSchema.safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, 'id 非法'))
    const resolved = await resolveCanvasRow(userId, params.data.id)
    if (!resolved.row) {
      return reply
        .status(resolved.status ?? 404)
        .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
    }
    await setActiveCanvasId(userId, resolved.row.id)
    return reply.send(success({ activeProjectId: resolved.row.id }))
  })

  // POST /projects — 新建画布
  server.post('/projects', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const parsed = createProjectSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [{ total } = { total: 0 }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(aiCanvases)
      .where(eq(aiCanvases.userId, userId))
    if (Number(total) >= MAX_CANVASES_PER_USER) {
      return reply.status(400).send(error(400, `画布数量已达上限(${MAX_CANVASES_PER_USER})`))
    }
    const normalized = normalizeCanvasDocument(parsed.data.document)
    const title = safeCanvasTitle(parsed.data.title, normalized.title)
    const document = { ...normalized, title }
    if (documentTooLarge(document)) {
      return reply.status(400).send(error(400, '画布内容过大,请精简节点或素材后再保存'))
    }
    const [row] = await db
      .insert(aiCanvases)
      .values({ userId, title, document, version: 1 })
      .returning()
    if (!row) return reply.status(500).send(error(500, '创建画布失败'))
    await setActiveCanvasId(userId, row.id)
    return reply.send(success({ project: toCanvasProjectRecord(row), activeProjectId: row.id }))
  })

  // GET /projects/:id — 读取单个画布(非属主一律 404)
  server.get('/projects/:id', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const params = projectIdParamSchema.safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, 'id 非法'))
    const [row] = await db
      .select()
      .from(aiCanvases)
      .where(and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '画布不存在'))
    return reply.send(success({ project: toCanvasProjectRecord(row) }))
  })

  // PUT /projects/:id — 保存画布(乐观锁)
  server.put('/projects/:id', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const params = projectIdParamSchema.safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, 'id 非法'))
    const parsed = updateProjectSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [existing] = await db
      .select()
      .from(aiCanvases)
      .where(and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId)))
      .limit(1)
    if (!existing) return reply.status(404).send(error(404, '画布不存在'))
    if (parsed.data.baseVersion !== undefined && existing.version !== parsed.data.baseVersion) {
      return reply.status(409).send(error(409, '画布版本冲突,请刷新后再保存'))
    }
    const normalized = normalizeCanvasDocument(parsed.data.document)
    const title = safeCanvasTitle(parsed.data.title, existing.title)
    const document = { ...normalized, title }
    if (documentTooLarge(document)) {
      return reply.status(400).send(error(400, '画布内容过大,请精简节点或素材后再保存'))
    }
    const condition =
      parsed.data.baseVersion !== undefined
        ? and(
            eq(aiCanvases.id, params.data.id),
            eq(aiCanvases.userId, userId),
            eq(aiCanvases.version, parsed.data.baseVersion),
          )
        : and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId))
    const [updated] = await db
      .update(aiCanvases)
      .set({
        title,
        document,
        version: sql`${aiCanvases.version} + 1`,
        updatedAt: new Date(),
      })
      .where(condition)
      .returning()
    if (!updated) {
      return reply.status(409).send(error(409, '画布版本冲突,请刷新后再保存'))
    }
    return reply.send(success({ project: toCanvasProjectRecord(updated) }))
  })

  // DELETE /projects/:id — 删除画布
  server.delete('/projects/:id', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const params = projectIdParamSchema.safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, 'id 非法'))
    const [deleted] = await db
      .delete(aiCanvases)
      .where(and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId)))
      .returning({ id: aiCanvases.id })
    if (!deleted) return reply.status(404).send(error(404, '画布不存在'))
    await clearActiveCanvasId(userId, deleted.id)
    return reply.send(success({ deleted: true, id: deleted.id }))
  })

  // POST /ai/action — AI 全权限画布操作统一入口(由 canvas_ops 工具经内部票调用)
  server.post('/ai/action', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const parsed = aiActionSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '画布动作参数错误'))
    }
    const body = parsed.data

    if (body.action === 'catalog') {
      return reply.send(success(catalogPayload()))
    }

    if (body.action === 'capabilities') {
      const kind =
        body.kind && body.kind !== 'all' ? (body.kind as CanvasCapabilityKind) : undefined
      const capabilities = searchCanvasCapabilities(body.query ?? '', {
        ...(kind ? { kind } : {}),
        ...(body.limit ? { limit: body.limit } : {}),
      })
      return reply.send(
        success({
          total: capabilities.length,
          byKind: canvasCapabilityCounts(),
          capabilities,
        }),
      )
    }

    if (body.action === 'read_file') {
      let canvasProjectId: string | null = null
      let nodeId: string | null = null
      let fileUrl = ''
      let fileName = ''
      let mimeType = ''
      if (body.nodeId) {
        const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle)
        if (!resolved.row) {
          return reply
            .status(resolved.status ?? 404)
            .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
        }
        const document = normalizeCanvasDocument(resolved.row.document)
        const node = document.nodes.find((item) => item.id === body.nodeId)
        if (!node) return reply.status(404).send(error(404, '文件节点不存在'))
        if (node.type !== CANVAS_FILE_NODE_TYPE) {
          return reply.status(400).send(error(400, '该节点不是文件节点(file:asset)'))
        }
        const info = canvasFileNodeInfoOf(node)
        canvasProjectId = resolved.row.id
        nodeId = node.id
        fileUrl = info.url
        fileName = info.filename
        mimeType = info.mimeType
        if (!fileUrl) return reply.status(400).send(error(400, '该文件节点尚未绑定文件'))
      } else if (body.url) {
        fileUrl = trimmedField(body.url)
      } else {
        return reply.status(400).send(error(400, 'read_file 需要 nodeId 或 url'))
      }
      const storedUrl = trimmedField(body.url)
      if (storedUrl && nodeId) fileUrl = storedUrl
      fileName =
        trimmedField(body.filename) ||
        trimmedField(body.name) ||
        fileName ||
        canvasFileNameFromUrl(fileUrl)
      mimeType = trimmedField(body.mimeType) || mimeType
      const ext = canvasFileExtOf(fileName)
      const isKnownTextExt = ext !== '' && DOCUMENT_TEXT_EXTS.has(ext)
      const diskPath = resolveUploadedDiskPath(fileUrl)
      if (!diskPath) {
        return reply.status(400).send(error(400, '仅支持读取本系统上传的文件（/uploads/... 地址）'))
      }
      let size = 0
      try {
        size = (await stat(diskPath)).size
      } catch {
        return reply.status(404).send(error(404, '文件不存在或已被清理'))
      }
      if (size > 20 * 1024 * 1024) {
        return reply.status(413).send(error(413, '文件超过 20MB，暂不支持提取正文'))
      }
      try {
        const buffer = await readFile(diskPath)
        let fullText: string
        if (isKnownTextExt) {
          try {
            fullText = (await extractDocumentText(buffer, fileName, mimeType)).trim()
          } catch (err) {
            if (!(err instanceof UnsupportedFormatError)) throw err
            const plain = decodePlainTextBuffer(buffer)
            if (plain === null) throw err
            fullText = plain.trim()
          }
        } else {
          // 任意未登记扩展名的纯文本/代码/配置/日志:按内容判定后直接读取,无需逐格式写表。
          const plain = decodePlainTextBuffer(buffer)
          if (plain === null) {
            return reply
              .status(400)
              .send(
                error(
                  400,
                  `文件 .${ext || '(无后缀)'} 是二进制或非 UTF-8/UTF-16 文本，暂不支持提取正文；请在画布文件节点中打开统一文件查看器查看`,
                ),
              )
          }
          fullText = plain.trim()
        }
        if (!fullText) {
          return reply.status(422).send(error(422, '文件未提取到正文文本'))
        }
        const charOffset = body.charOffset ?? 0
        if (charOffset >= fullText.length) {
          return reply
            .status(400)
            .send(error(400, `charOffset 超出文件字符数（共 ${fullText.length} 个字符）`))
        }
        const slice = sliceCanvasFileText(fullText, {
          charOffset,
          ...(body.maxChars !== undefined ? { maxChars: body.maxChars } : {}),
        })
        return reply.send(
          success({
            action: 'read_file',
            projectId: canvasProjectId,
            nodeId,
            file: {
              name: fileName,
              url: fileUrl,
              ext,
              mimeType,
              size,
            },
            text: slice.text,
            chars: slice.chars,
            charOffset: slice.charOffset,
            returnedChars: slice.returnedChars,
            truncated: slice.truncated,
            nextCharOffset: slice.nextCharOffset,
          }),
        )
      } catch (err) {
        if (err instanceof FileTooLargeError) {
          return reply.status(413).send(error(413, '文件过大，暂不支持提取正文'))
        }
        if (err instanceof UnsupportedFormatError) {
          return reply.status(415).send(error(415, '文件格式暂不支持提取正文'))
        }
        if (err instanceof OfficeConversionError) {
          return reply.status(422).send(error(422, 'Office 文件转换失败，请先打开文件确认内容'))
        }
        request.log.error({ err }, 'agent-canvas read_file failed')
        return reply.status(422).send(error(422, `读取文件失败：${toUserFriendlyMessage(err)}`))
      }
    }

    if (body.action === 'list') {
      const rows = await db
        .select({
          id: aiCanvases.id,
          title: aiCanvases.title,
          version: aiCanvases.version,
          createdAt: aiCanvases.createdAt,
          updatedAt: aiCanvases.updatedAt,
          nodeCount:
            sql<number>`CASE WHEN jsonb_typeof(${aiCanvases.document}->'nodes') = 'array' THEN jsonb_array_length(${aiCanvases.document}->'nodes') ELSE 0 END`.mapWith(
              Number,
            ),
          edgeCount:
            sql<number>`CASE WHEN jsonb_typeof(${aiCanvases.document}->'edges') = 'array' THEN jsonb_array_length(${aiCanvases.document}->'edges') ELSE 0 END`.mapWith(
              Number,
            ),
        })
        .from(aiCanvases)
        .where(eq(aiCanvases.userId, userId))
        .orderBy(desc(aiCanvases.updatedAt), desc(aiCanvases.createdAt))
      const activeId = await getActiveCanvasId(userId)
      return reply.send(
        success({
          activeProjectId: rows.some((row) => row.id === activeId) ? activeId : null,
          total: rows.length,
          projects: rows.map((row) => ({
            id: row.id,
            title: row.title,
            nodeCount: Number(row.nodeCount ?? 0),
            edgeCount: Number(row.edgeCount ?? 0),
            version: row.version,
            createdAt: isoDate(row.createdAt),
            updatedAt: isoDate(row.updatedAt),
          })),
        }),
      )
    }

    if (body.action === 'get') {
      const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle)
      if (!resolved.row) {
        return reply
          .status(resolved.status ?? 404)
          .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
      }
      const row = resolved.row
      await setActiveCanvasId(userId, row.id)
      const document = normalizeCanvasDocument(row.document)
      const filterType = trimmedField(body.nodeType)
      const matchedNodes = filterType
        ? document.nodes.filter((node) => node.type === filterType)
        : document.nodes
      const offset = body.offset ?? 0
      const limit = body.limit ?? 200
      const sliced = matchedNodes.slice(offset, offset + limit)
      const includeData = body.compact !== true
      return reply.send(
        success({
          activeProjectId: row.id,
          project: {
            id: row.id,
            title: row.title,
            version: row.version,
            createdAt: isoDate(row.createdAt),
            updatedAt: isoDate(row.updatedAt),
            nodeCount: document.nodes.length,
            matchedNodeCount: matchedNodes.length,
            edgeCount: document.edges.length,
            viewport: document.viewport,
            nodes: sliced.map((node) => compactNodeForAi(node, includeData)),
            edges: document.edges,
            nodeOffset: offset,
            returnedNodeCount: sliced.length,
            nextNodeOffset:
              offset + sliced.length < matchedNodes.length ? offset + sliced.length : null,
            filteredByType: filterType || null,
          },
        }),
      )
    }

    if (body.action === 'create') {
      if (!(await canCreateMoreCanvases(userId))) {
        return reply.status(400).send(error(400, `画布数量已达上限(${MAX_CANVASES_PER_USER})`))
      }
      const template = body.template ?? 'empty'
      const templateDoc = canvasTemplateDocument(template, body.title)
      const title = safeCanvasTitle(body.title, templateDoc.title)
      const document = { ...templateDoc, title }
      if (documentTooLarge(document)) {
        return reply.status(400).send(error(400, '画布内容过大,请精简节点或素材后再保存'))
      }
      const [row] = await db
        .insert(aiCanvases)
        .values({ userId, title, document, version: 1 })
        .returning()
      if (!row) return reply.status(500).send(error(500, '创建画布失败'))
      if (body.setActive !== false) await setActiveCanvasId(userId, row.id)
      return reply.send(
        success({
          projectId: row.id,
          activeProjectId: body.setActive !== false ? row.id : await getActiveCanvasId(userId),
          project: {
            id: row.id,
            title,
            template,
            version: row.version,
            nodeCount: document.nodes.length,
            edgeCount: document.edges.length,
            createdAt: isoDate(row.createdAt),
            updatedAt: isoDate(row.updatedAt),
          },
        }),
      )
    }

    if (body.action === 'rename') {
      const newTitle = trimmedField(body.title)
      if (!newTitle) return reply.status(400).send(error(400, '重命名需要提供新标题 title'))
      const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle)
      if (!resolved.row) {
        return reply
          .status(resolved.status ?? 404)
          .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
      }
      const row = resolved.row
      const document = {
        ...normalizeCanvasDocument(row.document),
        title: safeCanvasTitle(newTitle, row.title),
      }
      const [updated] = await db
        .update(aiCanvases)
        .set({
          title: document.title,
          document,
          version: sql`${aiCanvases.version} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(aiCanvases.id, row.id),
            eq(aiCanvases.userId, userId),
            eq(aiCanvases.version, row.version),
          ),
        )
        .returning()
      if (!updated) {
        return reply.status(409).send(error(409, '画布同时被其他操作修改，请重新读取后再试'))
      }
      await setActiveCanvasId(userId, row.id)
      return reply.send(
        success({
          projectId: row.id,
          title: updated.title,
          version: updated.version,
          activeProjectId: row.id,
        }),
      )
    }

    if (body.action === 'delete') {
      const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle, {
        forbidImplicit: true,
      })
      if (!resolved.row) {
        return reply
          .status(resolved.status ?? 404)
          .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
      }
      const row = resolved.row
      const [deleted] = await db
        .delete(aiCanvases)
        .where(and(eq(aiCanvases.id, row.id), eq(aiCanvases.userId, userId)))
        .returning({ id: aiCanvases.id })
      if (!deleted) return reply.status(404).send(error(404, '画布不存在'))
      await clearActiveCanvasId(userId, row.id)
      try {
        await server.redis.del(canvasHistoryKey(row.id))
      } catch {
        /* 忽略 Redis 抖动 */
      }
      return reply.send(success({ deleted: true, projectId: row.id, title: row.title }))
    }

    if (body.action === 'set_active') {
      const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle)
      if (!resolved.row) {
        return reply
          .status(resolved.status ?? 404)
          .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
      }
      const row = resolved.row
      await setActiveCanvasId(userId, row.id)
      const document = normalizeCanvasDocument(row.document)
      return reply.send(
        success({
          activeProjectId: row.id,
          project: {
            id: row.id,
            title: row.title,
            version: row.version,
            nodeCount: document.nodes.length,
            edgeCount: document.edges.length,
            updatedAt: isoDate(row.updatedAt),
          },
        }),
      )
    }

    if (body.action === 'duplicate') {
      const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle)
      if (!resolved.row) {
        return reply
          .status(resolved.status ?? 404)
          .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
      }
      if (!(await canCreateMoreCanvases(userId))) {
        return reply.status(400).send(error(400, `画布数量已达上限(${MAX_CANVASES_PER_USER})`))
      }
      const source = resolved.row
      const copyTitle = safeCanvasTitle(body.title, `${source.title} 副本`)
      const document = { ...normalizeCanvasDocument(source.document), title: copyTitle }
      if (documentTooLarge(document)) {
        return reply.status(400).send(error(400, '画布内容过大,无法复制'))
      }
      const [row] = await db
        .insert(aiCanvases)
        .values({ userId, title: copyTitle, document, version: 1 })
        .returning()
      if (!row) return reply.status(500).send(error(500, '复制画布失败'))
      if (body.setActive !== false) await setActiveCanvasId(userId, row.id)
      return reply.send(
        success({
          projectId: row.id,
          activeProjectId: body.setActive !== false ? row.id : await getActiveCanvasId(userId),
          sourceProjectId: source.id,
          project: {
            id: row.id,
            title: copyTitle,
            version: row.version,
            nodeCount: document.nodes.length,
            edgeCount: document.edges.length,
            createdAt: isoDate(row.createdAt),
            updatedAt: isoDate(row.updatedAt),
          },
        }),
      )
    }

    if (body.action === 'undo') {
      const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle)
      if (!resolved.row) {
        return reply
          .status(resolved.status ?? 404)
          .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
      }
      const row = resolved.row
      let snapshotRaw: string | null = null
      try {
        snapshotRaw = await server.redis.lpop(canvasHistoryKey(row.id))
      } catch {
        snapshotRaw = null
      }
      if (!snapshotRaw) {
        return reply.status(400).send(error(400, '没有可撤销的 AI 画布操作'))
      }
      let snapshot: { title?: unknown; document?: unknown }
      try {
        snapshot = JSON.parse(String(snapshotRaw)) as { title?: unknown; document?: unknown }
      } catch {
        return reply.status(400).send(error(400, '撤销快照损坏，无法恢复'))
      }
      const restoredTitle = safeCanvasTitle(snapshot.title, row.title)
      const document = { ...normalizeCanvasDocument(snapshot.document), title: restoredTitle }
      if (documentTooLarge(document)) {
        return reply.status(400).send(error(400, '撤销快照内容过大，无法恢复'))
      }
      const [updated] = await db
        .update(aiCanvases)
        .set({
          title: restoredTitle,
          document,
          version: sql`${aiCanvases.version} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(aiCanvases.id, row.id),
            eq(aiCanvases.userId, userId),
            eq(aiCanvases.version, row.version),
          ),
        )
        .returning()
      if (!updated) {
        try {
          await server.redis.lpush(canvasHistoryKey(row.id), String(snapshotRaw))
        } catch {
          /* 忽略 Redis 抖动 */
        }
        return reply.status(409).send(error(409, '画布同时被其他操作修改，请重新读取后再试'))
      }
      await setActiveCanvasId(userId, row.id)
      return reply.send(
        success({
          projectId: row.id,
          title: updated.title,
          version: updated.version,
          activeProjectId: row.id,
          summary: { nodeCount: document.nodes.length, edgeCount: document.edges.length },
        }),
      )
    }

    const operations = body.operations
    if (!Array.isArray(operations) || operations.length === 0) {
      return reply.status(400).send(error(400, 'apply 需要非空的 operations 数组'))
    }
    const resolved = await resolveCanvasRow(userId, body.projectId, body.projectTitle)
    if (!resolved.row) {
      return reply
        .status(resolved.status ?? 404)
        .send(error(resolved.status ?? 404, resolved.message ?? '画布不存在'))
    }
    const row = resolved.row
    let applied: Awaited<ReturnType<typeof applyCanvasAiOperationsWithCapabilities>>
    const invokeCanvasTool = async (
      tool: string,
      args: Record<string, unknown>,
    ): Promise<unknown> => {
      const resp = await aiServiceFetch(request, '/api/mcp/tools/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tool, arguments: args }),
        timeoutMs: 30_000,
      })
      const text = await resp.text().catch(() => '')
      let payload: unknown = null
      try {
        payload = text ? JSON.parse(text) : null
      } catch {
        payload = null
      }
      if (!resp.ok) {
        const record =
          payload && typeof payload === 'object' && !Array.isArray(payload)
            ? (payload as Record<string, unknown>)
            : null
        const detail =
          (typeof record?.detail === 'string' && record.detail) ||
          (typeof record?.message === 'string' && record.message) ||
          (typeof record?.error === 'string' && record.error) ||
          `HTTP ${resp.status}`
        throw new Error(`调用工具 ${tool} 失败：${detail}`)
      }
      return payload
    }
    try {
      applied = await applyCanvasAiOperationsWithCapabilities(
        normalizeCanvasDocument(row.document),
        operations,
        invokeCanvasTool,
      )
    } catch (err) {
      if (err instanceof CanvasAiOperationError) {
        return reply.status(400).send(error(400, err.message))
      }
      throw err
    }
    const title = safeCanvasTitle(applied.document.title, row.title)
    const document = { ...applied.document, title }
    if (documentTooLarge(document)) {
      return reply
        .status(400)
        .send(error(400, '操作后的画布内容超过上限，未保存，请减少节点或精简素材'))
    }
    await rememberCanvasSnapshot(row)
    const [updated] = await db
      .update(aiCanvases)
      .set({
        title,
        document,
        version: sql`${aiCanvases.version} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(aiCanvases.id, row.id),
          eq(aiCanvases.userId, userId),
          eq(aiCanvases.version, row.version),
        ),
      )
      .returning()
    if (!updated) {
      return reply.status(409).send(error(409, '画布同时被其他操作修改，请重新读取后再试'))
    }
    await setActiveCanvasId(userId, row.id)
    return reply.send(
      success({
        projectId: row.id,
        activeProjectId: row.id,
        title,
        version: updated.version,
        applied: applied.results.length,
        results: applied.results,
        summary: {
          nodeCount: document.nodes.length,
          edgeCount: document.edges.length,
        },
      }),
    )
  })

  // POST /run — 提交整图 DAG,注册执行并返回 runId(后续走 SSE stream)
  server.post('/run', async (request, reply) => {
    await requireAuth(request, reply)
    if (reply.sent) return
    const parsed = runSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const resp = await aiServiceFetch(request, '/api/langgraph/canvas/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dag: parsed.data.dag,
          input: parsed.data.input,
        }),
      })
      if (!resp.ok) {
        const text = await resp.text().catch(() => '')
        // ai-service 400(DAG 校验失败)原样透传给前端,便于提示环/重复 id 等问题
        const status = resp.status === 400 ? 400 : 502
        return reply
          .status(status)
          .send(error(status, `ai-service canvas run failed: ${resp.status} ${text.slice(0, 200)}`))
      }
      const payload = (await resp.json()) as CanvasRunResp
      if (payload.code !== 0 || !payload.data?.runId) {
        return reply.status(502).send(error(502, payload.message ?? 'ai-service 响应缺少 runId'))
      }
      return reply.send(success({ runId: payload.data.runId }))
    } catch (e) {
      request.log.error({ err: e }, 'agent-canvas run failed')
      return reply.status(502).send(error(502, toUserFriendlyMessage(e)))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
