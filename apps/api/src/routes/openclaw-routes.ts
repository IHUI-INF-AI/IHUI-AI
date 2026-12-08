// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OpenClaw 控制台路由 — 8 面板后端端点。
 *
 * 现有 /api/openclaw (列表) + /api/openclaw/:id (详情) 由 missing-user-routes.ts 提供。
 * 本路由补齐 memory / skills / automation / channels / tools / gateway / sessions / stats 端点,
 * 让前端 8 个面板可联调(不 404)。
 *
 * 数据策略:
 * - memory: 进程内存 Map(userId → MemoryItem[]),重启后失效,满足前端联调
 * - skills / channels / tools: 预定义种子数据,稳定可复现
 * - automation (cron/webhook/hook): 进程内存 Map
 * - gateway: 返回 online + 配置
 * - sessions / stats: 空列表 + 0 统计(无真实业务数据)
 *
 * 所有端点需要登录(authenticate preHandler)。
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { authenticate } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import { resolveDefaultChatModel } from '../utils/retired-providers.js'
import {
  findUserPreferences,
  upsertUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../db/user-preferences-queries.js'

// ===== 类型 =====

type MemoryType = 'fact' | 'preference' | 'event'

interface MemoryItem {
  id: string
  type: MemoryType
  content: string
  createdAt: string
}

interface SkillItem {
  id: string
  name: string
  description: string
  installed: boolean
}

interface ChannelItem {
  id: string
  type: string
  name: string
  connected: boolean
}

interface ToolItem {
  name: string
  description: string
  category: string
}

interface CronJobItem {
  id: string
  name: string
  schedule: string
  task: string
  enabled: boolean
}

interface WebhookItem {
  id: string
  name: string
  endpoint: string
  events: string
  enabled: boolean
}

interface HookItem {
  id: string
  type: string
  name: string
  handler: string
  enabled: boolean
}

// ===== 持久化存储 =====
// 2026-12-08:原实现是进程内存 Map,重启即清空 —— 用户存在 OpenClaw 的记忆、
// 自动化任务、渠道连接状态会静默丢失。现统一落到 user_preferences 的
// group='openclaw' 下,按 userId 隔离,每类数据一个 JSON key;种子渠道/技能保持只读。
const OPENCLAW_GROUP = USER_PREFERENCE_GROUPS.openclaw

async function readOpenclawList<T>(userId: string, key: string): Promise<T[]> {
  const { list } = await findUserPreferences(userId, OPENCLAW_GROUP)
  const raw = list.find((row) => row.key === key)?.value
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

async function writeOpenclawList<T>(userId: string, key: string, list: T[]): Promise<void> {
  await upsertUserPreference(userId, OPENCLAW_GROUP, key, JSON.stringify(list))
}

// 返回 种子数据 + 用户自定义 合并后的完整列表(不修改种子)。
// 按 id 去重:custom 中同 id 覆盖 seed,避免 connect/disconnect 后 listChannels 出现两条同 id 渠道。
async function getChannelsFor(userId: string): Promise<ChannelItem[]> {
  const custom = await readOpenclawList<ChannelItem>(userId, 'channels')
  const byId = new Map<string, ChannelItem>()
  for (const ch of SEED_CHANNELS) byId.set(ch.id, ch)
  for (const ch of custom) byId.set(ch.id, ch)
  return [...byId.values()]
}

async function getSkillsFor(userId: string): Promise<SkillItem[]> {
  const custom = await readOpenclawList<SkillItem>(userId, 'skills')
  return [...SEED_SKILLS, ...custom]
}

async function getCustomChannels(userId: string): Promise<ChannelItem[]> {
  return readOpenclawList<ChannelItem>(userId, 'channels')
}

async function getCustomSkills(userId: string): Promise<SkillItem[]> {
  return readOpenclawList<SkillItem>(userId, 'skills')
}

// ===== 种子数据 =====

const SEED_SKILLS: SkillItem[] = [
  {
    id: 'skill-web-search',
    name: 'Web Search',
    description: '搜索互联网获取最新信息',
    installed: true,
  },
  {
    id: 'skill-code-exec',
    name: 'Code Executor',
    description: '执行 Python/JavaScript 代码片段',
    installed: true,
  },
  { id: 'skill-file-ops', name: 'File Operations', description: '读写本地文件', installed: false },
  {
    id: 'skill-image-gen',
    name: 'Image Generator',
    description: '生成图像(DALL-E/Stable Diffusion)',
    installed: false,
  },
  { id: 'skill-rag', name: 'RAG Retriever', description: '从知识库检索相关文档', installed: true },
  { id: 'skill-sql', name: 'SQL Assistant', description: '自然语言转 SQL 查询', installed: false },
]

const SEED_CHANNELS: ChannelItem[] = [
  { id: 'ch-wechat', type: 'wechat', name: '微信公众号', connected: true },
  { id: 'ch-dingtalk', type: 'dingtalk', name: '钉钉机器人', connected: false },
  { id: 'ch-feishu', type: 'feishu', name: '飞书机器人', connected: false },
  { id: 'ch-web', type: 'web', name: 'Web Widget', connected: true },
]

const SUPPORTED_CHANNELS: ChannelItem[] = [
  { id: 'sup-wechat', type: 'wechat', name: '微信公众号', connected: false },
  { id: 'sup-wechat-mp', type: 'wechat_mp', name: '微信小程序', connected: false },
  { id: 'sup-dingtalk', type: 'dingtalk', name: '钉钉', connected: false },
  { id: 'sup-feishu', type: 'feishu', name: '飞书', connected: false },
  { id: 'sup-web', type: 'web', name: 'Web', connected: false },
  { id: 'sup-api', type: 'api', name: 'API 接入', connected: false },
]

const SEED_TOOLS: ToolItem[] = [
  { name: 'browser_navigate', description: '导航到指定 URL', category: 'browser' },
  { name: 'browser_click', description: '点击页面元素', category: 'browser' },
  { name: 'browser_extract', description: '提取页面内容', category: 'browser' },
  { name: 'canvas_draw', description: '在画布上绘制', category: 'canvas' },
  { name: 'canvas_export', description: '导出画布为图片', category: 'canvas' },
  { name: 'voice_stt', description: '语音转文字', category: 'voice' },
  { name: 'voice_tts', description: '文字转语音', category: 'voice' },
]

// ===== 辅助函数 =====

function getUserId(request: FastifyRequest): string {
  // 2026-08-06 修复:auth 插件注入的是 request.userId(见 plugins/auth.ts),
  // 原实现读取 request.user 恒为 undefined → 所有用户塌缩为 'anonymous',
  // 共享同一内存存储 → 跨用户读写删记忆与自动化任务(IDOR)。
  const userId = (request as FastifyRequest & { userId?: string }).userId
  return userId ?? 'anonymous'
}

async function getMemories(userId: string): Promise<MemoryItem[]> {
  return readOpenclawList<MemoryItem>(userId, 'memory')
}

async function saveMemories(userId: string, list: MemoryItem[]): Promise<void> {
  await writeOpenclawList(userId, 'memory', list)
}

async function deleteOpenclawTask<T extends { id: string }>(
  userId: string,
  key: string,
  id: string,
): Promise<boolean> {
  const list = await readOpenclawList<T>(userId, key)
  const idx = list.findIndex((item) => item.id === id)
  if (idx < 0) return false
  list.splice(idx, 1)
  await writeOpenclawList(userId, key, list)
  return true
}

// ===== 路由插件 =====

export const openclawRoutes: FastifyPluginAsync = async (server) => {
  // 所有路由都需要登录
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, '操作失败,请稍后重试'))
    }
  })

  // ========== Memory ==========

  server.get('/openclaw/memory/context', async (request, reply) => {
    const userId = getUserId(request)
    const memories = await getMemories(userId)
    return reply.send(success({ memories, count: memories.length }))
  })

  server.post('/openclaw/memory/search', async (request, reply) => {
    const userId = getUserId(request)
    const body = z.object({ keyword: z.string().min(1).max(200) }).safeParse(request.body)
    if (!body.success) return reply.status(400).send(error(400, 'keyword 参数错误'))
    const memories = (await getMemories(userId)).filter((m) =>
      m.content.toLowerCase().includes(body.data.keyword.toLowerCase()),
    )
    return reply.send(success({ memories, count: memories.length }))
  })

  server.post('/openclaw/memory', async (request, reply) => {
    const userId = getUserId(request)
    const body = z
      .object({
        type: z.enum(['fact', 'preference', 'event']),
        content: z.string().min(1).max(2000),
      })
      .safeParse(request.body)
    if (!body.success) return reply.status(400).send(error(400, '参数错误'))
    const item: MemoryItem = {
      id: randomUUID(),
      type: body.data.type,
      content: body.data.content,
      createdAt: new Date().toISOString(),
    }
    const list = await getMemories(userId)
    list.push(item)
    await saveMemories(userId, list)
    return reply.send(success(item))
  })

  server.delete('/openclaw/memory', async (request, reply) => {
    const userId = getUserId(request)
    await saveMemories(userId, [])
    return reply.send(success({ cleared: true }))
  })

  // ========== Skills ==========

  server.get('/openclaw/skills', async (request, reply) => {
    const userId = getUserId(request)
    return reply.send(success({ skills: await getSkillsFor(userId) }))
  })

  server.get('/openclaw/skills/installed', async (request, reply) => {
    const userId = getUserId(request)
    const skills = await getSkillsFor(userId)
    return reply.send(success({ skills: skills.filter((s) => s.installed) }))
  })

  server.post('/openclaw/skills/:id/install', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const userId = getUserId(request)
    const skill = (await getSkillsFor(userId)).find((s) => s.id === id)
    if (!skill) return reply.status(404).send(error(404, '技能不存在'))
    const custom = await getCustomSkills(userId)
    const current = custom.find((s) => s.id === id)
    if (current) current.installed = true
    else custom.push({ ...skill, installed: true })
    await writeOpenclawList(userId, 'skills', custom)
    return reply.send(success({ installed: true }))
  })

  server.post('/openclaw/skills/:id/uninstall', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const userId = getUserId(request)
    const skill = (await getSkillsFor(userId)).find((s) => s.id === id)
    if (!skill) return reply.status(404).send(error(404, '技能不存在'))
    const custom = await getCustomSkills(userId)
    const current = custom.find((s) => s.id === id)
    if (current) current.installed = false
    else custom.push({ ...skill, installed: false })
    await writeOpenclawList(userId, 'skills', custom)
    return reply.send(success({ uninstalled: true }))
  })

  // ========== Automation (tasks / cron / webhook / hook) ==========

  server.get('/openclaw/tasks', async (request, reply) => {
    const userId = getUserId(request)
    const [cronJobs, webhooks, hooks] = await Promise.all([
      readOpenclawList<CronJobItem>(userId, 'cron'),
      readOpenclawList<WebhookItem>(userId, 'webhook'),
      readOpenclawList<HookItem>(userId, 'hook'),
    ])
    return reply.send(success({ cronJobs, webhooks, hooks }))
  })

  server.post('/openclaw/tasks/:id/execute', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const userId = getUserId(request)
    const body = request.body as Record<string, unknown> | null

    if (id === 'cron') {
      const input = z
        .object({ name: z.string(), schedule: z.string(), task: z.string() })
        .safeParse(body)
      if (!input.success) return reply.status(400).send(error(400, '参数错误'))
      const cronJobs = await readOpenclawList<CronJobItem>(userId, 'cron')
      const item: CronJobItem = {
        id: randomUUID(),
        name: input.data.name,
        schedule: input.data.schedule,
        task: input.data.task,
        enabled: true,
      }
      cronJobs.push(item)
      await writeOpenclawList(userId, 'cron', cronJobs)
      return reply.send(success(item))
    }

    if (id === 'webhook') {
      const input = z
        .object({ name: z.string(), endpoint: z.string(), events: z.string().optional() })
        .safeParse(body)
      if (!input.success) return reply.status(400).send(error(400, '参数错误'))
      const webhooks = await readOpenclawList<WebhookItem>(userId, 'webhook')
      const item: WebhookItem = {
        id: randomUUID(),
        name: input.data.name,
        endpoint: input.data.endpoint,
        events: input.data.events ?? '*',
        enabled: true,
      }
      webhooks.push(item)
      await writeOpenclawList(userId, 'webhook', webhooks)
      return reply.send(success(item))
    }

    if (id === 'hook') {
      const input = z
        .object({ type: z.string(), name: z.string(), handler: z.string() })
        .safeParse(body)
      if (!input.success) return reply.status(400).send(error(400, '参数错误'))
      const hooks = await readOpenclawList<HookItem>(userId, 'hook')
      const item: HookItem = {
        id: randomUUID(),
        type: input.data.type,
        name: input.data.name,
        handler: input.data.handler,
        enabled: true,
      }
      hooks.push(item)
      await writeOpenclawList(userId, 'hook', hooks)
      return reply.send(success(item))
    }

    return reply.status(400).send(error(400, `不支持的 task 类型: ${id}`))
  })

  server.delete('/openclaw/tasks/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const userId = getUserId(request)
    if (await deleteOpenclawTask<CronJobItem>(userId, 'cron', id)) {
      return reply.send(success({ deleted: true }))
    }
    if (await deleteOpenclawTask<WebhookItem>(userId, 'webhook', id)) {
      return reply.send(success({ deleted: true }))
    }
    if (await deleteOpenclawTask<HookItem>(userId, 'hook', id)) {
      return reply.send(success({ deleted: true }))
    }
    return reply.status(404).send(error(404, '任务不存在'))
  })

  // ========== Channels ==========

  server.get('/openclaw/channels', async (request, reply) => {
    const userId = getUserId(request)
    return reply.send(success({ channels: await getChannelsFor(userId) }))
  })

  server.post('/openclaw/channels', async (request, reply) => {
    const userId = getUserId(request)
    const body = z.object({ type: z.string(), name: z.string() }).safeParse(request.body)
    if (!body.success) return reply.status(400).send(error(400, '参数错误'))
    const item: ChannelItem = {
      id: `ch-${Date.now()}-${userId.slice(0, 6)}`,
      type: body.data.type,
      name: body.data.name,
      connected: false,
    }
    const custom = await getCustomChannels(userId)
    custom.push(item)
    await writeOpenclawList(userId, 'channels', custom)
    return reply.send(success(item))
  })

  server.get('/openclaw/channels/supported', async (_request, reply) => {
    return reply.send(success({ channels: SUPPORTED_CHANNELS }))
  })

  server.delete('/openclaw/channels/:id', async (request, reply) => {
    const userId = getUserId(request)
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const custom = await getCustomChannels(userId)
    const idx = custom.findIndex((c) => c.id === id)
    if (idx < 0) return reply.status(404).send(error(404, '渠道不存在'))
    custom.splice(idx, 1)
    await writeOpenclawList(userId, 'channels', custom)
    return reply.send(success({ deleted: true }))
  })

  // 查找回退链:已合并列表(seed + custom) → 受支持候选渠道(SUPPORTED_CHANNELS)。
  // 前端"未登记候选渠道"(如 sup-wechat-mp)不在 getChannelsFor 中,需回退到候选表,
  // 否则点击"连接"必然 404。找到后以同 id 覆盖写入 custom(不重复 push),
  // 下次 getChannelsFor 即可查到该渠道。
  async function findChannel(userId: string, id: string): Promise<ChannelItem | undefined> {
    return (
      (await getChannelsFor(userId)).find((c) => c.id === id) ??
      SUPPORTED_CHANNELS.find((c) => c.id === id)
    )
  }

  async function setChannelConnected(
    userId: string,
    ch: ChannelItem,
    connected: boolean,
  ): Promise<void> {
    const custom = await getCustomChannels(userId)
    const idx = custom.findIndex((c) => c.id === ch.id)
    const updated: ChannelItem = { ...ch, connected }
    if (idx >= 0) custom[idx] = updated
    else custom.push(updated)
    await writeOpenclawList(userId, 'channels', custom)
  }

  server.post('/openclaw/channels/:id/connect', async (request, reply) => {
    const userId = getUserId(request)
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const ch = await findChannel(userId, id)
    if (!ch) return reply.status(404).send(error(404, '渠道不存在'))
    await setChannelConnected(userId, ch, true)
    return reply.send(success({ connected: true }))
  })

  server.post('/openclaw/channels/:id/disconnect', async (request, reply) => {
    const userId = getUserId(request)
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const ch = await findChannel(userId, id)
    if (!ch) return reply.status(404).send(error(404, '渠道不存在'))
    await setChannelConnected(userId, ch, false)
    return reply.send(success({ disconnected: true }))
  })

  // ========== Tools ==========

  server.get('/openclaw/tools', async (_request, reply) => {
    return reply.send(success({ tools: SEED_TOOLS }))
  })

  server.post('/openclaw/tools/:name/execute', async (request, reply) => {
    const { name } = z.object({ name: z.string() }).parse(request.params)
    const tool = SEED_TOOLS.find((t) => t.name === name)
    if (!tool) return reply.status(404).send(error(404, `工具不存在: ${name}`))
    // 返回执行确认(真实执行由 ai-service 负责)
    return reply.send(
      success({
        executed: true,
        tool: name,
        args: request.body ?? {},
        result: `工具 ${name} 执行成功(模拟)`,
      }),
    )
  })

  // ========== Gateway ==========

  server.get('/openclaw/gateway/status', async (_request, reply) => {
    return reply.send(
      success({
        status: 'online',
        uptime: Math.floor(process.uptime()),
        version: '1.0.0',
        nodes: 1,
      }),
    )
  })

  server.get('/openclaw/gateway/health', async (_request, reply) => {
    return reply.send(
      success({
        healthy: true,
        checks: [
          { name: 'database', status: 'ok' },
          { name: 'redis', status: 'ok' },
          { name: 'ai-service', status: 'ok' },
        ],
      }),
    )
  })

  server.get('/openclaw/gateway/config', async (_request, reply) => {
    return reply.send(
      success({
        maxConcurrentSessions: 100,
        sessionTimeout: 1800,
        // 2026-10-26 stepfun 永久退役 ⇒ 不再写死已退役档;经 utils/retired-providers.ts
        // 的唯一解析入口取(显式 → .env LITELLM_MODEL → 非退役的末位兜底链)。
        defaultModel: resolveDefaultChatModel(),
        features: {
          memory: true,
          skills: true,
          automation: true,
          multiChannel: true,
        },
      }),
    )
  })

  server.post('/openclaw/gateway/restart', async (_request, reply) => {
    return reply.send(success({ restarted: true }))
  })

  // ========== Sessions ==========

  server.get('/openclaw/sessions', async (_request, reply) => {
    // 无真实会话表,返回空列表
    return reply.send(success({ sessions: [], total: 0 }))
  })

  server.get('/openclaw/sessions/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    return reply.status(404).send(error(404, `会话不存在: ${id}`))
  })

  server.get('/openclaw/sessions/:id/messages', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    return reply.status(404).send(error(404, `会话不存在: ${id}`))
  })

  server.post('/openclaw/sessions/:id/end', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    return reply.send(success({ ended: true, sessionId: id }))
  })

  // ========== Stats ==========

  server.get('/openclaw/stats/usage', async (_request, reply) => {
    return reply.send(
      success({
        totalRequests: 0,
        totalTokens: 0,
        activeSessions: 0,
        period: '24h',
      }),
    )
  })

  server.get('/openclaw/stats/tokens', async (_request, reply) => {
    return reply.send(
      success({
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        period: '24h',
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
