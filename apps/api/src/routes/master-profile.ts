// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管显示名(2026-11-28 立)。
 *
 * 只改“用户怎么称呼自己的总智能体”，不改 master.md 的固定人格、三工具和审批边界。
 * 落库复用 user_preferences(group='master_profile', key='display_name')，零新表。
 *
 * 端点:
 *   GET    /profile  当前用户的总管名(无则返回默认“总管”)
 *   PUT    /profile  设置/改名
 *   DELETE /profile  恢复默认
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireAuth } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import {
  deleteUserPreference,
  deleteUserPreferencesByGroup,
  findUserPreferences,
  upsertUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../db/user-preferences-queries.js'
import { listConversationRuns } from '../services/agent-registry-runs-service.js'
import type { AgentRegistryActor } from '../services/agent-registry-service.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { artifactsRootDir, collectOwnedArtifacts } from './artifacts.js'

const PROFILE_GROUP = USER_PREFERENCE_GROUPS.masterProfile
const DISPLAY_NAME_KEY = 'display_name'
const STYLE_KEY = 'style'
const PROACTIVITY_KEY = 'proactivity'
const PREFERRED_NAME_KEY = 'preferred_name'
// 2026-12-14:模型档位随 persona 一起落库,只决定「用哪个模型」,不进提示词。
const MODEL_TIER_KEY = 'model_tier'
// 2026-12-28:每个档位可单独指定模型；null/缺省跟随部署默认。
const MODEL_TIER_MODEL_KEYS = {
  auto: 'model_tier_auto',
  fast: 'model_tier_fast',
  strong: 'model_tier_strong',
} as const
const DEFAULT_DISPLAY_NAME = '总管'
const MAX_DISPLAY_NAME = 24
const MAX_PREFERRED_NAME = 12
const STYLE_VALUES = ['brief', 'detailed'] as const
const PROACTIVITY_VALUES = ['proactive', 'passive'] as const
const MODEL_TIER_VALUES = ['auto', 'fast', 'strong'] as const
const AI_PERSONA_INVALIDATE_PATH = '/api/v1/ai/master/persona/invalidate'

/**
 * 设置落库后让 ai-service 立刻丢掉该用户的偏好缓存（2026-12-09）。
 *
 * 不做成阻塞门槛：这是「让下一句就用上新设置」的加速腿，保存本身已经成功，
 * 调用失败只留日志、由 10 秒自愈兜底 —— 绝不把「缓存没刷掉」报成「保存失败」。
 */
async function invalidatePersonaCache(
  request: FastifyRequest,
  userId: string,
): Promise<void> {
  try {
    const res = await aiServiceFetch(request, AI_PERSONA_INVALIDATE_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userId }),
      timeoutMs: 1000,
    })
    if (!res.ok) {
      request.log.warn({ status: res.status }, 'master persona cache invalidate rejected')
    }
  } catch (err) {
    request.log.warn({ err }, 'master persona cache invalidate failed')
  }
}

/**
 * 名字允许中文、英文字母、数字、空格、下划线和中间点。
 * 不收标点/换行/引号，避免名字被拼进 system prompt 时形成指令分隔符。
 */
const displayNameSchema = z
  .string()
  .trim()
  .min(1, '名字不能为空')
  .max(MAX_DISPLAY_NAME, `名字最多 ${MAX_DISPLAY_NAME} 个字符`)
  .regex(/^[\u4e00-\u9fffA-Za-z0-9_·\- ]+$/, '名字只能包含中英文、数字、空格、下划线或中间点')

/** 称呼同理：只收可安全拼进提示词的字符，最多 12 字。 */
const preferredNameSchema = z
  .string()
  .trim()
  .min(1, '称呼不能为空')
  .max(MAX_PREFERRED_NAME, `称呼最多 ${MAX_PREFERRED_NAME} 个字符`)
  .regex(/^[\u4e00-\u9fffA-Za-z0-9·\- ]+$/, '称呼只能包含中英文、数字、空格、下划线或中间点')

/** 模型 id 会原样交给模型路由；只做长度与不可见控制字符防护，不猜厂商格式。 */
const tierModelIdSchema = z
  .string()
  .trim()
  .min(1, '模型 id 不能为空')
  .max(200, '模型 id 过长')
  .refine((value) => !/[\r\n\t\u0000-\u001f]/.test(value), '模型 id 含控制字符')

const tierModelsSchema = z.object({
  auto: tierModelIdSchema.nullable().optional(),
  fast: tierModelIdSchema.nullable().optional(),
  strong: tierModelIdSchema.nullable().optional(),
})

interface MasterProfile {
  displayName: string
  style: (typeof STYLE_VALUES)[number] | null
  proactivity: (typeof PROACTIVITY_VALUES)[number] | null
  preferredName: string | null
  modelTier: (typeof MODEL_TIER_VALUES)[number] | null
  modelTierModels: Record<keyof typeof MODEL_TIER_MODEL_KEYS, string | null>
}

function profileBody(profile: MasterProfile) {
  return {
    ...profile,
    isCustom: profile.displayName !== DEFAULT_DISPLAY_NAME,
    defaultDisplayName: DEFAULT_DISPLAY_NAME,
    maxLength: MAX_DISPLAY_NAME,
    preferredNameMax: MAX_PREFERRED_NAME,
    styleOptions: [...STYLE_VALUES],
    proactivityOptions: [...PROACTIVITY_VALUES],
    modelTierOptions: [...MODEL_TIER_VALUES],
  }
}

async function readProfile(userId: string): Promise<MasterProfile> {
  const { list } = await findUserPreferences(userId, PROFILE_GROUP)
  const values = new Map(list.map((item) => [item.key, (item.value ?? '').trim()]))

  const rawName = values.get(DISPLAY_NAME_KEY)
  const displayName =
    rawName && displayNameSchema.safeParse(rawName).success ? rawName : DEFAULT_DISPLAY_NAME
  const rawStyle = values.get(STYLE_KEY)
  const style = (STYLE_VALUES as readonly string[]).includes(rawStyle ?? '')
    ? (rawStyle as MasterProfile['style'])
    : null
  const rawProactivity = values.get(PROACTIVITY_KEY)
  const proactivity = (PROACTIVITY_VALUES as readonly string[]).includes(rawProactivity ?? '')
    ? (rawProactivity as MasterProfile['proactivity'])
    : null
  const rawPreferred = values.get(PREFERRED_NAME_KEY)
  const preferredName =
    rawPreferred && preferredNameSchema.safeParse(rawPreferred).success ? rawPreferred : null
  const rawTier = values.get(MODEL_TIER_KEY)
  const modelTier = (MODEL_TIER_VALUES as readonly string[]).includes(rawTier ?? '')
    ? (rawTier as MasterProfile['modelTier'])
    : null
  const readTierModel = (tier: keyof typeof MODEL_TIER_MODEL_KEYS): string | null => {
    const raw = values.get(MODEL_TIER_MODEL_KEYS[tier])
    if (!raw) return null
    const parsed = tierModelIdSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  }
  const modelTierModels = {
    auto: readTierModel('auto'),
    fast: readTierModel('fast'),
    strong: readTierModel('strong'),
  }

  return { displayName, style, proactivity, preferredName, modelTier, modelTierModels }
}

/** 运行只读面与产物枚举共用同一套 owner 主体来源(不信任前端传 owner)。 */
function actorOf(request: FastifyRequest): AgentRegistryActor {
  const userId = request.userId
  if (!userId) {
    throw Object.assign(new Error('Authentication required'), { statusCode: 401 })
  }
  return {
    userId,
    roleId: request.jwtPayload?.roleId ?? request.internalUserRoleId ?? 0,
    requestId: request.id,
    traceId: (request.headers['x-trace-id'] as string | undefined) ?? undefined,
    ip: request.ip,
    userAgent: request.headers['user-agent'],
  }
}

const conversationArtifactsQuerySchema = z.object({
  sessionId: z.string().trim().min(1).max(200),
})

/**
 * 当前总管对话产物(2026-11-29):
 * 不按全局产物中心枚举后再让前端猜归属，而是先用 masterSessionId 取本次对话
 * 的父 run + 子 run，拿它们的 sessionId 做白名单，再只读磁盘上真正属于这些
 * 会话的 artifact。这样前端不需要知道任何子会话 id，也不会混入其它对话产物。
 */
async function readConversationArtifacts(
  actor: AgentRegistryActor,
  masterSessionId: string,
): Promise<{
  items: Array<{
    id: string
    kind: string
    name: string
    version: number
    created_at: string
    updated_at: string
    status: string
    session_id: string
    payload_ref: string
    agent_name: string
    run_id: string | null
    run_status: string | null
    parent_run_id: string | null
  }>
  total: number
  run_count: number
}> {
  const { runs } = await listConversationRuns(actor, masterSessionId)
  const sessionIds = new Set<string>([masterSessionId])
  const runBySession = new Map<string, (typeof runs)[number]>()
  for (const run of runs) {
    if (!run.sessionId) continue
    sessionIds.add(run.sessionId)
    runBySession.set(run.sessionId, run)
  }

  const items = await collectOwnedArtifacts(artifactsRootDir(), actor.userId, sessionIds, {
    includeAudit: true,
  })
  // 同一产物 v2 更新后时间会变；按 updated_at 倒序才能把刚改过的排在最前。
  items.sort((a, b) => {
    const aTime = a.updated_at ?? a.created_at
    const bTime = b.updated_at ?? b.created_at
    return aTime !== bTime ? (aTime < bTime ? 1 : -1) : a.id < b.id ? 1 : -1
  })
  return {
    items: items.map((item) => {
      const run = runBySession.get(item.session_id)
      return {
        id: item.id,
        kind: item.kind,
        name: item.name,
        version: item.version,
        created_at: item.created_at,
        updated_at: item.updated_at ?? item.created_at,
        status: item.status ?? 'draft',
        session_id: item.session_id,
        payload_ref: item.payload_ref,
        agent_name: run?.definitionName ?? '总管',
        run_id: run?.id ?? null,
        run_status: run?.status ?? null,
        parent_run_id: run?.parentRunId ?? null,
      }
    }),
    total: items.length,
    run_count: runs.length,
  }
}

export const masterProfileRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request, reply) => {
    await requireAuth(request, reply)
    // 鉴权失败时 requireAuth 已发 401；这里显式止住，避免无 userId 继续进 handler。
    if (reply.sent) return
  })

  server.get('/profile', async (request, reply) => {
    const profile = await readProfile(request.userId!)
    return reply.send(success(profileBody(profile)))
  })

  server.get('/artifacts', async (request, reply) => {
    const parsed = conversationArtifactsQuerySchema.safeParse(request.query ?? {})
    if (!parsed.success) {
      return reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '缺少 sessionId'))
    }
    const data = await readConversationArtifacts(actorOf(request), parsed.data.sessionId)
    return reply.send(
      success({
        sessionId: parsed.data.sessionId,
        ...data,
      }),
    )
  })

  server.put('/profile', async (request, reply) => {
    const parsed = z
      .object({
        displayName: displayNameSchema.optional(),
        style: z.enum(STYLE_VALUES).nullable().optional(),
        proactivity: z.enum(PROACTIVITY_VALUES).nullable().optional(),
        preferredName: preferredNameSchema.nullable().optional(),
        modelTier: z.enum(MODEL_TIER_VALUES).nullable().optional(),
        modelTierModels: tierModelsSchema.optional(),
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '设置不合法'))
    }
    const patch = parsed.data
    const userId = request.userId!

    if ('displayName' in patch) {
      if (patch.displayName === DEFAULT_DISPLAY_NAME) {
        await deleteUserPreference(userId, PROFILE_GROUP, DISPLAY_NAME_KEY)
      } else {
        await upsertUserPreference(userId, PROFILE_GROUP, DISPLAY_NAME_KEY, patch.displayName!)
      }
    }
    // null 与“恢复默认”同义：删掉这一行，人格回到出厂口径。
    // 注意这里按**属性名**判存在（preferredName ≠ preferred_name），别拿库键去测。
    const personaFields = [
      ['style', STYLE_KEY, patch.style],
      ['proactivity', PROACTIVITY_KEY, patch.proactivity],
      ['preferredName', PREFERRED_NAME_KEY, patch.preferredName],
      ['modelTier', MODEL_TIER_KEY, patch.modelTier],
    ] as const
    for (const [prop, key, value] of personaFields) {
      if (!(prop in patch)) continue
      if (value) await upsertUserPreference(userId, PROFILE_GROUP, key, value)
      else await deleteUserPreference(userId, PROFILE_GROUP, key)
    }

    if (patch.modelTierModels) {
      for (const tier of ['auto', 'fast', 'strong'] as const) {
        if (!(tier in patch.modelTierModels)) continue
        const value = patch.modelTierModels[tier]
        const key = MODEL_TIER_MODEL_KEYS[tier]
        if (value) await upsertUserPreference(userId, PROFILE_GROUP, key, value)
        else await deleteUserPreference(userId, PROFILE_GROUP, key)
      }
    }

    const profile = await readProfile(userId)
    // 保存成功后立刻让 ai-service 丢缓存：下一句就叫对、按对长短回答。
    await invalidatePersonaCache(request, userId)
    return reply.send(success(profileBody(profile)))
  })

  server.delete('/profile', async (request, reply) => {
    const userId = request.userId!
    await deleteUserPreferencesByGroup(userId, PROFILE_GROUP)
    await invalidatePersonaCache(request, userId)
    return reply.send(success(profileBody(await readProfile(userId))))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠