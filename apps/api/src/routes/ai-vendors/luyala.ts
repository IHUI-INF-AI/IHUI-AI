// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 路亚拉(luyala)视频/语音代理路由(迁移自 agent_zhs_py/api/luyala_proxy.py)。
 *
 * 代理 luyala 厂商的视频生成 / 语音合成 / 异步任务查询。
 * 凭据从环境变量读取:LUYALA_API_KEY / LUYALA_BASE_URL(默认 https://api.luyala.com)。
 *
 * 注册(server.ts):
 *   server.register(luyalaRoutes, { prefix: '/api/ai-vendors/luyala' })
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { buildSchema } from '../../utils/swagger.js'
import { requireAuth, fetchWithTimeout, genId, taskStore, type AsyncTask } from './_shared.js'
import {
  isPaidChannelRequestAllowed,
  paidChannelDeniedResponse,
} from '../../services/ai-paid-channel-policy.js'

const LUYALA_BASE_URL = process.env.LUYALA_BASE_URL ?? 'https://api.luyala.com'

function requireLuyalaKey(reply: FastifyReply): string | null {
  const key = process.env.LUYALA_API_KEY
  if (!key) {
    reply.status(503).send(error(503, 'Luyala 服务未配置(LUYALA_API_KEY)'))
    return null
  }
  return key
}

async function callLuyala(
  path: string,
  reply: FastifyReply,
  options: RequestInit = {},
  timeoutMs = 60_000,
): Promise<unknown | null> {
  const key = requireLuyalaKey(reply)
  if (!key) return null
  try {
    const resp = await fetchWithTimeout(
      `${LUYALA_BASE_URL}${path}`,
      {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          ...(options.headers ?? {}),
        },
      },
      timeoutMs,
    )
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) {
      reply
        .status(502)
        .send(error(502, `Luyala 调用失败: ${resp.status} ${JSON.stringify(data).slice(0, 500)}`))
      return null
    }
    return data
  } catch (e) {
    const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
    reply.status(502).send(error(502, `Luyala 调用异常: ${msg}`))
    return null
  }
}

const videoSchema = z.object({
  prompt: z.string().min(1),
  model: z.string().optional(),
  duration: z.number().optional(),
  resolution: z.string().optional(),
})

const voiceSchema = z.object({
  text: z.string().min(1),
  voice: z.string().optional(),
  model: z.string().optional(),
  speed: z.number().optional(),
})

const taskIdParam = z.object({ id: z.string().min(1) })

export const luyalaRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await requireAuth(request, reply))) return
    const method = request.method.toUpperCase()
    if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') return
    const body =
      request.body && typeof request.body === 'object'
        ? (request.body as Record<string, unknown>)
        : {}
    const explicitModel = typeof body.model === 'string' ? body.model.trim() : ''
    const pathOnly = request.url.split('?')[0] ?? ''
    const action = pathOnly.includes('/voice')
      ? 'luyala-voice'
      : pathOnly.includes('/video')
        ? 'luyala-video'
        : 'luyala-default'
    const modelId = explicitModel || action
    const allowed = await isPaidChannelRequestAllowed(request, 'luyala', modelId)
    if (!allowed) {
      return reply.status(403).send(paidChannelDeniedResponse('luyala', modelId))
    }
  })

  // POST /video — 视频生成(异步提交)
  server.post(
    '/video',
    {
      schema: buildSchema({
        summary: 'Luyala 视频生成',
        description: '代理调用 Luyala v1/video/generate 接口生成视频(异步任务)',
        tags: ['AI', 'Luyala'],
        body: videoSchema,
      }),
    },
    async (request, reply) => {
      const body = videoSchema.parse(request.body)
      const data = await callLuyala('/v1/video/generate', reply, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (data === null) return
      const taskId =
        ((data as Record<string, unknown>).task_id as string | undefined) ?? genId('luyala')
      const task: AsyncTask = {
        taskId,
        userId: request.userId!,
        vendor: 'luyala',
        type: 'video',
        status: 'pending',
        result: data,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      taskStore.set(taskId, task)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw: data }))
    },
  )

  // POST /voice — 语音合成(同步返回音频)
  server.post(
    '/voice',
    {
      schema: buildSchema({
        summary: 'Luyala 语音合成',
        description: '代理调用 Luyala v1/voice/synthesize 接口合成语音(同步返回)',
        tags: ['AI', 'Luyala'],
        body: voiceSchema,
      }),
    },
    async (request, reply) => {
      const body = voiceSchema.parse(request.body)
      const data = await callLuyala('/v1/voice/synthesize', reply, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (data === null) return
      return reply.send(success(data))
    },
  )

  // GET /tasks/:id — 任务状态查询(本地缓存 + 上游拉取最新状态)
  server.get(
    '/tasks/:id',
    {
      schema: buildSchema({
        summary: 'Luyala 任务状态查询',
        description: '按 id 查询 Luyala 任务状态(本地缓存 + 上游拉取最新状态)',
        tags: ['AI', 'Luyala'],
        params: taskIdParam,
      }),
    },
    async (request, reply) => {
      const { id } = taskIdParam.parse(request.params)
      const task = taskStore.get(id)
      if (!task || task.vendor !== 'luyala') {
        return reply.status(404).send(error(404, '任务不存在'))
      }
      if (task.userId !== request.userId) {
        return reply.status(403).send(error(403, '无权访问该任务'))
      }
      // 终态直接返回
      if (task.status === 'succeeded' || task.status === 'failed') {
        return reply.send(success(task))
      }
      // 拉取上游最新状态
      const upstream = await callLuyala(`/v1/tasks/${encodeURIComponent(id)}`, reply, {
        method: 'GET',
      })
      if (upstream === null) return
      const u = upstream as Record<string, unknown>
      const status = String(u.status ?? '').toLowerCase()
      if (status === 'succeeded' || status === 'success' || status === 'done') {
        task.status = 'succeeded'
      } else if (status === 'failed' || status === 'error') {
        task.status = 'failed'
      } else if (status) {
        task.status = 'running'
      }
      task.result = upstream
      task.updatedAt = Date.now()
      return reply.send(success(task))
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
