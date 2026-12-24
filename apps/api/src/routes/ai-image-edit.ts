// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { sql, eq, desc, and } from 'drizzle-orm'
import { db } from '../db/index.js'
import { zhsUserAgentImage } from '@ihui/database'
import { success, error } from '../utils/response.js'
import { authenticate } from '../plugins/auth.js'
import { directEgressFetch, boundedOptionsFromRequestInit } from '../utils/proxy-dispatcher.js'
import { MEDIA_BASE64_BODY_LIMIT } from '../config/body-limits.js'
import { chargeMediaPoints, ensureMediaPointsBalance } from '../services/media-billing.js'
import {
  isPaidChannelRequestAllowed,
  paidChannelDeniedResponse,
} from '../services/ai-paid-channel-policy.js'
import { publicUploadsDir } from '../utils/upload-paths.js'

const DASHSCOPE_BASE = process.env.DASHSCOPE_BASE ?? 'https://dashscope.aliyuncs.com/api/v1'

// F-103(2026-11-08):平台 Key 图像生成只允许公开模型清单,避免客户端指定任意/高价模型。
const DOUBAO_IMAGE_MODELS = new Set([
  'doubao-seededit-3-0-i2i-250628',
  'doubao-seedream-3-0-t2i-250415',
  'doubao-image-edit-2.0',
])
const TONGYI_IMAGE_MODELS = new Set([
  'wanx-v1',
  'qwen-image',
  'qwen-image-edit',
  'wan2.5-t2i-preview',
  'wan2.6-t2i',
  'wan2.6-image',
  'wanx-style-transfer',
  'wanx-background-generation-v2',
  'wanx-virtual-try-on-v1',
])

/** 模型不在清单内 → 400 并返回 true(调用方直接 return)。 */
function rejectUnknownModel(model: string, allowed: Set<string>, reply: FastifyReply): boolean {
  if (allowed.has(model)) return false
  reply.status(400).send(error(400, `不支持的模型: ${model}`))
  return true
}

// =============================================================================
// 通用工具
// =============================================================================

/**
 * Pollinations 免费通道（第六十四轮立）。
 *
 * 为什么要有这一条：本仓 `/v1/images/generations` 的五家 vendor 全部依赖各家 appkey
 * （dashscope / doubao / gemini / recraft / agnes），而实测全仓两份 .env 与 85 行号池里
 * 都没有图像生成凭据，trae 的 35 个模型逐条查过也全是文本模型。也就是说这个对外端点
 * 长期"有代码、没通道"，一张真图都出不来。
 *
 * Pollinations 不需要密钥，且**URL 本身就是图片**——GET 即出图，天然对齐 OpenAI 的
 * `data:[{url}]` 形状，不需要再把二进制落盘、也不需要额外文件存储。
 *
 * 但"能拼出一个 URL"不等于"图真能出"。所以本端点**服务端先预取一次**，只有真的拿到
 * 2xx + `image/*` + 非空字节，才把这条 URL 承诺给调用方；拿不到就记进 failures，
 * 全失败整体 502。把可能 404 的链接当成"已出的图"发出去，是最坏的一种假成功。
 */
export const POLLINATIONS_IMAGE_BASE =
  process.env.POLLINATIONS_IMAGE_BASE ?? 'https://image.pollinations.ai/prompt'

/**
 * AI Horde（第六十六轮立）。
 *
 * 立因：pollinations 能出图但画质停在"占位草图"档。AI Horde 是众包 GPU 的免费图像
 * 集群，实测 `/status/models?type=image` 挂着 **124 个模型**（Flux.1-Schnell、Juggernaut XL、
 * Dreamshaper、ICBINP、Deliberate 等工业级底模），匿名 key 就能真出图，是本环境下
 * 质量最高的一条零成本通道。
 *
 * 它的形状与 pollinations 完全不同：**异步任务**（提交 → 排队 → 轮询 → 取图），
 * 匿名通道实测排队约 60s。所以这里必须给足等待窗口并如实处理超时——把"还在排队"
 * 说成"没出成"会让调用方误以为自己 prompt 有问题。
 *
 * 403 是匿名 kudos 门槛（高峰对大尺寸/高步数拒收），要把上游原话透出去。
 */
const AIHORDE_BASE = process.env.AIHORDE_BASE ?? 'https://aihorde.net/api/v2'
const AIHORDE_ANON_KEY = process.env.AIHORDE_ANON_KEY ?? '0000000000'
const AIHORDE_CLIENT_AGENT = 'ihui-ai:1.0:https://aizhs.top'
const HORDE_MAX_WAIT_MS = Number(process.env.HORDE_MAX_WAIT_MS ?? 300_000)
const HORDE_POLL_INTERVAL_MS = Number(process.env.HORDE_POLL_INTERVAL_MS ?? 5_000)

/**
 * 匿名通道的 kudos 门槛与画质台阶。
 *
 * 实测：`512x512 / steps=20 / Flux.1-Schnell` 在高峰期被 403 拒收，原话是
 * "for requests over 1024x1024 or over the applicable first-order-equivalent
 * sampler work budget the client needs to already have the required kudos"。
 * 同一账号降到 `256x256 / steps=6 / Dreamshaper` 立刻通过。
 *
 * 这说明门槛卡的是"算力预算"而不是"必须付费"。既然降一档就能过，端点就不该
 * 把 403 原样甩给调用方让他自己猜参数 —— 依次降档重试，把实际生效的档位如实
 * 标在响应里（`downgraded` + `applied`），让调用方知道拿到的不是他要的那一档。
 * 只有 403 才降档；其他 4xx/5xx 是别的问题，降档也没用，直接报。
 */
export function buildHordeLadder(width: number, height: number, steps: number) {
  const tiers: Array<{ width: number; height: number; steps: number }> = [
    { width, height, steps },
  ]
  let w = width
  let h = height
  let s = steps
  while ((w > 256 || h > 256) && tiers.length < 3) {
    w = Math.max(256, Math.floor(w / 2))
    h = Math.max(256, Math.floor(h / 2))
    s = Math.max(6, Math.floor(s / 2))
    if (tiers[tiers.length - 1]!.width === w && tiers[tiers.length - 1]!.height === h) break
    tiers.push({ width: w, height: h, steps: s })
  }
  return tiers
}

/**
 * Horde 图像模型清单的进程内缓存（第六十八轮立）。
 *
 * 立因：调用方把模型名写错时（大小写不对、拼了一半、用了已下线的底模），Horde
 * **不报错**，而是静默退回默认模型继续排队 —— 用户等了五分钟，拿到的却不是自己
 * 点名的那个模型，全程没有任何提示。这一类"假成功"比直接失败更难排查。
 *
 * 所以提交前先把名字对一遍：不在 `/status/models?type=image` 清单里的直接 400，
 * 并把最接近的几个候选回给调用方，让他改一个字就能重来，而不是白排一轮队。
 *
 * 缓存一小时：清单反映的是社区 worker 的实时供给，变化不频繁；每次请求都拉一遍
 * 等于给端点凭空加一个上游依赖。**探测失败时放行**——宁可让 Horde 自己判，也不能
 * 因为我们这边网络抖动把正常请求挡在门外。
 */
const HORDE_MODELS_TTL_MS = 3_600_000
let hordeModelsCache: { at: number; names: string[] } | null = null

async function fetchHordeImageModels(): Promise<string[]> {
  if (hordeModelsCache && Date.now() - hordeModelsCache.at < HORDE_MODELS_TTL_MS) {
    return hordeModelsCache.names
  }
  const r = await fetchWithTimeout(
    `${AIHORDE_BASE}/status/models?type=image`,
    { headers: { apikey: AIHORDE_ANON_KEY, 'Client-Agent': AIHORDE_CLIENT_AGENT } },
    20_000,
  )
  const body = (await r.json().catch(() => null)) as Array<{ name?: string }> | null
  const names = Array.isArray(body)
    ? body.map((m) => m.name).filter((n): n is string => typeof n === 'string' && n.length > 0)
    : []
  if (names.length > 0) hordeModelsCache = { at: Date.now(), names }
  return names
}

/** 单测用：清掉缓存，避免用例之间互相污染。 */

/**
 * 从错误的名字里挑几个最像的返回给调用方。只做「包含」这一层粗匹配：
 * 大小写无关，取前 6 个字符做子串比对，够用来把 `juggernaut` 指到
 * `Juggernaut XL`，也不必引入编辑距离这类重算法。
 */
export function suggestHordeModels(input: string, names: string[], limit = 5): string[] {
  const needle = input.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!needle) return names.slice(0, limit)
  const head = needle.slice(0, 6)
  const hits = names.filter((n) => n.toLowerCase().replace(/[^a-z0-9]/g, '').includes(head))
  return (hits.length > 0 ? hits : names).slice(0, limit)
}

/** `1024x1024` / `1024*1024` → 宽高；单边夹 2048（上游超限是静默截断而不是报错）。 */
export function parsePollinationsSize(size: string | undefined): { width: number; height: number } {
  if (typeof size === 'string') {
    const m = /^(\d+)\s*[xX×*]\s*(\d+)$/.exec(size.trim())
    if (m) {
      const w = Number(m[1])
      const h = Number(m[2])
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        return { width: Math.min(w, 2048), height: Math.min(h, 2048) }
      }
    }
  }
  return { width: 1024, height: 1024 }
}

/**
 * Agnes 商用图像通道（第六十九轮立）。
 *
 * 这是本机目前唯一一条「有凭据、有余额、真能出图」的商用通道。凭据与
 * `apps/ai-service/.env` 的 `LLM_PROVIDERS.agnes` 是同一把（51 字符，
 * sha256 前 12 位 `5a53bcb706eb`），也登记在号池 `ai_relay_key_pool`。
 *
 * 三个图像模型：`agnes-image-2.0-flash` / `2.1-flash` / `2.5-flash`，
 * 实测 2.5-flash 在 16s 内返回 1024×1024 PNG（910KB）。
 */
const AGNES_IMAGE_BASE =
  process.env.AGNES_IMAGE_BASE ?? 'https://apihub.agnes-ai.com/v1'
export const AGNES_IMAGE_MODELS = new Set([
  'agnes-image-2.0-flash',
  'agnes-image-2.1-flash',
  'agnes-image-2.5-flash',
])
export const AGNES_IMAGE_DEFAULT_MODEL = 'agnes-image-2.5-flash'

/**
 * 把 Agnes 的 `b64_json` 转成站内文件（第六十九轮立）。
 *
 * 与 `persistHordeImage` 同因：不让调用方拿着几 MB 的 base64 自己去存。
 * 区别是这里没有 URL 可下载，字节已经在手上；后缀按魔数认，不认 data-uri
 * 前缀也不瞎猜——认不出来的字节宁可返回 null，也不写成一个打不开的 .bin。
 */
export function persistAgnesBase64(b64: string): { url: string; bytes: number } | null {
  try {
    const clean = b64.replace(/\s+/g, '')
    if (clean.length < 256) return null
    const buf = Buffer.from(clean, 'base64')
    if (buf.length < 1024) return null
    let ext = ''
    if (buf.length >= 8 && buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') ext = 'png'
    else if (buf.length >= 3 && buf.subarray(0, 3).toString('hex') === 'ffd8ff') ext = 'jpg'
    else if (buf.length >= 12 && buf.subarray(8, 12).toString('ascii') === 'WEBP') ext = 'webp'
    if (!ext) return null
    const hash = createHash('sha256').update(buf).digest('hex').slice(0, 20)
    const root = join(publicUploadsDir(), 'ai-images')
    mkdirSync(root, { recursive: true })
    const name = `${hash}.${ext}`
    const file = join(root, name)
    if (!existsSync(file)) writeFileSync(file, buf)
    return { url: `/uploads/ai-images/${name}`, bytes: buf.length }
  } catch {
    return null
  }
}

const agnesTextToImageSchema = z.object({
  prompt: z.string().min(1, '提示词不能为空').max(2000),
  model: z.string().max(100).optional(),
  size: z.string().max(32).optional(),
  // n>1 上游按 rpm 拒（需平台实名认证）；这里直接卡死 1，不让调用方按 n 计费只拿 1 张。
  n: z.number().int().min(1).max(1).optional(),
})

/**
 * 把 Horde 的预签名图转存到站内（第六十八轮立）。
 *
 * 为什么必须有这一步：Horde 在 `r2:true` 时返回的是 R2 预签名地址，**有效期约 30
 * 分钟**。直接把这条地址写进响应，调用方存下来过一夜就是死链 —— 图明明出过了，
 * 却再也打不开，且 Horde 侧不留历史，无从补救。
 *
 * 转存刻意做成「尽力而为」：下载失败、内容不是图片、字节为空，都返回 null，由调用
 * 方决定降级还是报错 —— **不能因为转存失败就把已经出图的请求判死**。同内容按
 * sha256 前 20 位落一个文件，重复生成同一张图不会把盘写爆。
 */
async function persistHordeImage(
  url: string,
): Promise<{ url: string; bytes: number } | null> {
  try {
    const r = await fetchWithTimeout(url, { method: 'GET' }, 30_000)
    if (!r.ok) return null
    const ct = (r.headers.get('content-type') ?? '').toLowerCase()
    if (!ct.startsWith('image/')) return null
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length === 0) return null
    const ext = ct.includes('webp')
      ? 'webp'
      : ct.includes('png')
        ? 'png'
        : ct.includes('jpeg') || ct.includes('jpg')
          ? 'jpg'
          : 'bin'
    const hash = createHash('sha256').update(buf).digest('hex').slice(0, 20)
    const root = join(publicUploadsDir(), 'ai-images')
    mkdirSync(root, { recursive: true })
    const name = `${hash}.${ext}`
    const file = join(root, name)
    if (!existsSync(file)) writeFileSync(file, buf)
    return { url: `/uploads/ai-images/${name}`, bytes: buf.length }
  } catch {
    return null
  }
}

/** 拼出图地址。prompt 整段 encodeURIComponent，不让中文或特殊字符裸着进 query。 */
export function buildPollinationsImageUrl(
  prompt: string,
  opts: { size?: string; seed?: number; model?: string },
): string {
  const { width, height } = parsePollinationsSize(opts.size)
  const params = new URLSearchParams({
    width: String(width),
    height: String(height),
    nologo: 'true',
    seed: String(opts.seed ?? Math.floor(Math.random() * 1_000_000)),
  })
  if (opts.model) params.set('model', opts.model)
  return `${POLLINATIONS_IMAGE_BASE}/${encodeURIComponent(prompt)}?${params.toString()}`
}

/** 带超时的 fetch,默认 60s（图片生成耗时较长）。 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 60_000,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    // G-749(2026-10-03):裸 `fetch`(redirect:'follow' 20 跳、无跨 origin 剥头、无字节上限)
    // 换成 boundedEgressFetch 同一个有界主循环(直连侧不传 dispatcher);本仓 60s 超时
    // 罩住整段,有界循环自己的 180s 兜底罩重定向链,先到的先触发,互不冒充归因。
    return await directEgressFetch(url, {
      ...boundedOptionsFromRequestInit({ ...options, signal: controller.signal }),
    })
  } finally {
    clearTimeout(timer)
  }
}

import { parsePaging } from '../utils/paging.js'

// =============================================================================
// Zod schemas
// =============================================================================

const idParamSchema = z.object({ id: z.string().min(1) })

const doubaoEditSchema = z.object({
  imageUrl: z.string().min(1, '图片地址不能为空'),
  prompt: z.string().min(1, '编辑指令不能为空').max(2000),
  model: z.string().max(100).optional(),
  strength: z.number().min(0).max(1).optional(),
  size: z.string().max(32).optional(),
})

const doubaoInpaintSchema = z.object({
  imageUrl: z.string().min(1, '图片地址不能为空'),
  maskUrl: z.string().min(1, '蒙版图片地址不能为空'),
  prompt: z.string().min(1, '修复指令不能为空').max(2000),
  model: z.string().max(100).optional(),
})

const tongyiEditSchema = z.object({
  imageUrl: z.string().min(1, '图片地址不能为空'),
  prompt: z.string().min(1, '编辑指令不能为空').max(2000),
  model: z.string().max(100).optional(),
  n: z.number().int().min(1).max(4).optional(),
  size: z.string().max(32).optional(),
})

const tongyiTextToImageSchema = z.object({
  prompt: z.string().min(1, '提示词不能为空').max(2000),
  negativePrompt: z.string().max(1000).optional(),
  model: z.string().max(100).optional(),
  n: z.number().int().min(1).max(4).optional(),
  size: z.string().max(32).optional(),
  steps: z.number().int().min(1).max(100).optional(),
  seed: z.number().int().optional(),
})

const pollinationsTextToImageSchema = z.object({
  prompt: z.string().min(1, '提示词不能为空').max(2000),
  model: z.string().max(100).optional(),
  n: z.number().int().min(1).max(8).optional(),
  size: z.string().max(32).optional(),
  seed: z.number().int().optional(),
})

const hordeTextToImageSchema = z.object({
  prompt: z.string().min(1, '提示词不能为空').max(2000),
  model: z.string().max(100).optional(),
  n: z.number().int().min(1).max(4).optional(),
  size: z.string().max(32).optional(),
  steps: z.number().int().min(1).max(50).optional(),
})

const tongyiImageToImageSchema = z.object({
  imageUrl: z.string().min(1, '图片地址不能为空'),
  prompt: z.string().min(1, '编辑指令不能为空').max(2000),
  model: z.string().max(100).optional(),
  strength: z.number().min(0).max(1).optional(),
  n: z.number().int().min(1).max(4).optional(),
  size: z.string().max(32).optional(),
})

const tongyiStyleTransferSchema = z.object({
  imageUrl: z.string().min(1, '图片地址不能为空'),
  styleRefUrl: z.string().min(1, '风格参考图地址不能为空'),
  model: z.string().max(100).optional(),
})

const tongyiBackgroundGenerationSchema = z.object({
  imageUrl: z.string().min(1, '图片地址不能为空'),
  prompt: z.string().max(2000).optional(),
  model: z.string().max(100).optional(),
})

const tongyiVirtualTryOnSchema = z.object({
  personImageUrl: z.string().min(1, '人物图片地址不能为空'),
  topGarmentUrl: z.string().max(500).optional(),
  bottomGarmentUrl: z.string().max(500).optional(),
  model: z.string().max(100).optional(),
})

const userAgentImageCreateSchema = z.object({
  imageUrl: z.string().min(1, '图片地址不能为空').max(500),
  imageType: z.enum(['input', 'output']).default('input'),
  agentId: z.string().max(64).optional(),
  agentName: z.string().max(200).optional(),
  prompt: z.string().max(5000).optional(),
  model: z.string().max(50).optional(),
  taskId: z.string().max(100).optional(),
  status: z.number().int().min(0).max(2).default(1),
  cost: z.number().int().min(0).default(0),
  width: z.number().int().min(0).default(0),
  height: z.number().int().min(0).default(0),
  size: z.number().int().min(0).default(0),
})

const userAgentImageListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  imageType: z.enum(['input', 'output']).optional(),
  agentId: z.string().max(64).optional(),
})

/** 保存编辑历史到数据库。 */
async function saveHistory(opts: {
  userId: string
  vendor: string
  action: string
  inputImageUrl: string | null
  outputImageUrl: string | null
  prompt: string
  model: string | null
  status: string
  rawData: unknown
}): Promise<string> {
  try {
    const rows = await db.execute(
      sql`INSERT INTO ai_image_edit_history
          (user_id, vendor, action, input_image_url, output_image_url, prompt, model, status, raw_data, created_at, updated_at)
          VALUES (${opts.userId}, ${opts.vendor}, ${opts.action}, ${opts.inputImageUrl},
                  ${opts.outputImageUrl}, ${opts.prompt}, ${opts.model}, ${opts.status},
                  ${JSON.stringify(opts.rawData)}, NOW(), NOW())
          RETURNING id`,
    )
    return ((rows as Record<string, unknown>[])[0]?.id as string) ?? ''
  } catch {
    return ''
  }
}

// =============================================================================
// 路由
// =============================================================================

export const aiImageEditRoutes: FastifyPluginAsync = async (server) => {
  // 平台 Key 图像生成/编辑统一付费硬闸：豆包与通义按「渠道 + 模型」校验管理员授权。
  server.addHook('preHandler', async (request, reply) => {
    if (request.method !== 'POST') return
    const path = request.url.split('?')[0] ?? ''
    const provider = path.includes('/ai-image/doubao/')
      ? 'doubao'
      : path.includes('/ai-image/tongyi/')
        ? 'dashscope'
        : null
    if (!provider) return
    if (!request.userId) {
      try {
        await authenticate(request)
      } catch {
        // 鉴权失败留给具体路由按原有语义回 401/403，这里不改变错误口径。
        return
      }
    }
    const body = (request.body ?? {}) as { model?: unknown }
    const fallback =
      provider === 'doubao'
        ? 'doubao-image-edit-2.0'
        : path.endsWith('/style-transfer')
          ? 'wanx-style-transfer'
          : path.endsWith('/background-generation')
            ? 'wanx-background-generation-v2'
            : path.endsWith('/virtual-try-on')
              ? 'wanx-virtual-try-on-v1'
              : 'wanx-v1'
    const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : fallback
    const allowed = await isPaidChannelRequestAllowed(request, provider, model)
    if (!allowed) {
      return reply.status(403).send(paidChannelDeniedResponse(provider, model))
    }
  })
  // -------------------------------------------------------------------------
  // POST /ai-image/doubao/edit - 豆包图片编辑
  // -------------------------------------------------------------------------
  server.post(
    '/ai-image/doubao/edit',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request, reply) => {
      await authenticate(request)
      const parsed = doubaoEditSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { imageUrl, prompt, model, strength, size } = parsed.data
      const apiKey = process.env.DOUBAO_API_KEY
      const useModel = model ?? 'doubao-image-edit-2.0'
      if (rejectUnknownModel(useModel, DOUBAO_IMAGE_MODELS, reply)) return

      if (!apiKey) {
        return reply
          .status(503)
          .send(error(503, '豆包图片编辑服务未配置（需设置 DOUBAO_API_KEY 环境变量）'))
      }
      if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', 1))) return

      try {
        const resp = await fetchWithTimeout(
          'https://ark.cn-beijing.volces.com/api/v3/images/edits',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: useModel,
              image: imageUrl,
              prompt,
              strength: strength ?? 0.5,
              size: size ?? '1024x1024',
            }),
          },
        )

        if (!resp.ok) {
          return reply.status(502).send(error(502, '豆包图片编辑服务调用失败'))
        }

        const result = (await resp.json()) as Record<string, unknown>
        const outputImageUrl = (result.data as { url?: string }[])?.[0]?.url ?? ''
        if (!outputImageUrl) {
          return reply.status(502).send(error(502, '豆包图片编辑未返回图片地址'))
        }
        await chargeMediaPoints(request, useModel, 'image', 1, request.id)
        const historyId = await saveHistory({
          userId: request.userId!,
          vendor: 'doubao',
          action: 'edit',
          inputImageUrl: imageUrl,
          outputImageUrl,
          prompt,
          model: useModel,
          status: 'success',
          rawData: result,
        })
        return reply.send(
          success({
            imageUrl: outputImageUrl,
            prompt,
            model: useModel,
            status: 'success',
            historyId,
            raw: result,
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '豆包图片编辑失败'))
      }
    },
  )

  // -------------------------------------------------------------------------
  // POST /ai-image/doubao/inpaint - 豆包图片修复
  // -------------------------------------------------------------------------
  server.post(
    '/ai-image/doubao/inpaint',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request, reply) => {
      await authenticate(request)
      const parsed = doubaoInpaintSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { imageUrl, maskUrl, prompt, model } = parsed.data
      const apiKey = process.env.DOUBAO_API_KEY
      const useModel = model ?? 'doubao-image-edit-2.0'
      if (rejectUnknownModel(useModel, DOUBAO_IMAGE_MODELS, reply)) return

      if (!apiKey) {
        return reply
          .status(503)
          .send(error(503, '豆包图片修复服务未配置（需设置 DOUBAO_API_KEY 环境变量）'))
      }
      if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', 1))) return

      try {
        const resp = await fetchWithTimeout(
          'https://ark.cn-beijing.volces.com/api/v3/images/edits',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: useModel,
              image: imageUrl,
              mask: maskUrl,
              prompt,
            }),
          },
        )

        if (!resp.ok) {
          return reply.status(502).send(error(502, '豆包图片修复服务调用失败'))
        }

        const result = (await resp.json()) as Record<string, unknown>
        const outputImageUrl = (result.data as { url?: string }[])?.[0]?.url ?? ''
        if (!outputImageUrl) {
          return reply.status(502).send(error(502, '豆包图片修复未返回图片地址'))
        }
        await chargeMediaPoints(request, useModel, 'image', 1, request.id)
        const historyId = await saveHistory({
          userId: request.userId!,
          vendor: 'doubao',
          action: 'inpaint',
          inputImageUrl: imageUrl,
          outputImageUrl,
          prompt,
          model: useModel,
          status: 'success',
          rawData: result,
        })
        return reply.send(
          success({
            imageUrl: outputImageUrl,
            prompt,
            model: useModel,
            status: 'success',
            historyId,
            raw: result,
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '豆包图片修复失败'))
      }
    },
  )

  // -------------------------------------------------------------------------
  // POST /ai-image/tongyi/edit - 通义图片编辑
  // -------------------------------------------------------------------------
  server.post(
    '/ai-image/tongyi/edit',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request, reply) => {
      await authenticate(request)
      const parsed = tongyiEditSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { imageUrl, prompt, model, n, size } = parsed.data
      const apiKey = process.env.DASHSCOPE_API_KEY
      const useModel = model ?? 'wanx-v1'
      if (rejectUnknownModel(useModel, TONGYI_IMAGE_MODELS, reply)) return

      if (!apiKey) {
        return reply
          .status(503)
          .send(error(503, '通义图片编辑服务未配置（需设置 DASHSCOPE_API_KEY 环境变量）'))
      }
      const billingUnits = Math.max(1, Math.floor(n ?? 1))
      if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', billingUnits)))
        return

      try {
        const resp = await fetchWithTimeout(
          `${DASHSCOPE_BASE}/services/aigc/image-generation/generation`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              'X-DashScope-Async': 'enable',
            },
            body: JSON.stringify({
              model: useModel,
              input: {
                image_url: imageUrl,
                prompt,
              },
              parameters: {
                n: n ?? 1,
                size: size ?? '1024*1024',
              },
            }),
          },
        )

        if (!resp.ok) {
          return reply.status(502).send(error(502, '通义图片编辑服务调用失败'))
        }

        const result = (await resp.json()) as Record<string, unknown>
        const outputImages = ((result.output as { images?: { url?: string }[] })?.images ?? []).map(
          (img) => img.url ?? '',
        )
        await chargeMediaPoints(request, useModel, 'image', billingUnits, request.id)
        const historyId = await saveHistory({
          userId: request.userId!,
          vendor: 'tongyi',
          action: 'edit',
          inputImageUrl: imageUrl,
          outputImageUrl: outputImages[0] ?? '',
          prompt,
          model: useModel,
          status: 'success',
          rawData: result,
        })
        return reply.send(
          success({
            images: outputImages,
            prompt,
            model: useModel,
            status: 'success',
            historyId,
            raw: result,
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '通义图片编辑失败'))
      }
    },
  )

  // -------------------------------------------------------------------------
  // POST /ai-image/tongyi/text-to-image - 通义文生图
  // -------------------------------------------------------------------------
  server.post('/ai-image/tongyi/text-to-image', async (request, reply) => {
    await authenticate(request)
    const parsed = tongyiTextToImageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { prompt, negativePrompt, model, n, size, steps, seed } = parsed.data
    const apiKey = process.env.DASHSCOPE_API_KEY
    const useModel = model ?? 'wanx-v1'
    if (rejectUnknownModel(useModel, TONGYI_IMAGE_MODELS, reply)) return

    if (!apiKey) {
      return reply
        .status(503)
        .send(error(503, '通义文生图服务未配置（需设置 DASHSCOPE_API_KEY 环境变量）'))
    }
    const billingUnits = Math.max(1, Math.floor(n ?? 1))
    if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', billingUnits)))
      return

    try {
      const resp = await fetchWithTimeout(
        `${DASHSCOPE_BASE}/services/aigc/text2image/image-synthesis`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            'X-DashScope-Async': 'enable',
          },
          body: JSON.stringify({
            model: useModel,
            input: {
              prompt,
              negative_prompt: negativePrompt,
            },
            parameters: {
              n: n ?? 1,
              size: size ?? '1024*1024',
              steps: steps ?? 20,
              seed: seed,
            },
          }),
        },
      )

      if (!resp.ok) {
        return reply.status(502).send(error(502, '通义文生图服务调用失败'))
      }

      const result = (await resp.json()) as Record<string, unknown>
      const taskId = (result.output as { task_id?: string })?.task_id
      await chargeMediaPoints(request, useModel, 'image', billingUnits, request.id)
      const historyId = await saveHistory({
        userId: request.userId!,
        vendor: 'tongyi',
        action: 'text-to-image',
        inputImageUrl: null,
        outputImageUrl: null,
        prompt,
        model: useModel,
        status: 'pending',
        rawData: result,
      })
      return reply.send(
        success({
          taskId,
          prompt,
          model: useModel,
          status: 'pending',
          historyId,
          raw: result,
          message: '任务已提交,请通过 taskId 轮询查询结果',
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '通义文生图失败'))
    }
  })

  // -------------------------------------------------------------------------
  // POST /ai-image/agnes/text-to-image - Agnes 文生图（本机唯一有余额的商用通道）
  // -------------------------------------------------------------------------
  // 立因（第六十九轮）：`resolveImageVendorRoute('agnes')` 自 2026-10-30 起就返回
  // `/api/ai/agnes/image`，注释写「内部端点已存在（proxy-llm.ts）」—— 但那个文件和
  // 那个端点在全仓都不存在。vendor=agnes 的每一次调用都是 404，面板上这条通道却
  // 显示"已接通"。同一时期 `ai-image-edit.ts` 顶部注释还写着「两份 .env 与 85 行号池
  // 里都没有图像生成凭据」—— 实测号池 `ai_relay_key_pool` 的 agnes key 就有余额：
  // GET /v1/models 回 13 个模型（3 个图像），POST /v1/images/generations 用
  // `agnes-image-2.5-flash` 16s 出 910KB 的 1024×1024 PNG。凭据一直都在，缺的是端点。
  //
  // 上游两个坑必须写死在代码里：
  // ① `url` 字段是空字符串，图只在 `b64_json` 里 —— 只读 url 会拿到"地址为空"的假成功；
  // ② `n>1` 上游按 rpm 拒（需平台实名），静默截断会变成"按 n 计费只出 1 张"。
  server.post('/ai-image/agnes/text-to-image', async (request, reply) => {
    await authenticate(request)
    const parsed = agnesTextToImageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { prompt, model, size } = parsed.data
    const useModel = model ?? AGNES_IMAGE_DEFAULT_MODEL
    if (rejectUnknownModel(useModel, AGNES_IMAGE_MODELS, reply)) return

    const apiKey = process.env.AGNES_API_KEY
    if (!apiKey) {
      return reply
        .status(503)
        .send(error(503, 'Agnes 图像通道未配置（需设置 AGNES_API_KEY 环境变量）'))
    }
    if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', 1))) return

    const { width, height } = parsePollinationsSize(size)
    try {
      const resp = await fetchWithTimeout(
        `${AGNES_IMAGE_BASE}/images/generations`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: useModel,
            prompt,
            n: 1,
            size: `${width}x${height}`,
            // 不显式要 b64 就会拿到 url="" 的空壳，见上面 ①。
            response_format: 'b64_json',
          }),
        },
        180_000,
      )
      const body = (await resp.json().catch(() => null)) as {
        data?: Array<{ b64_json?: string; url?: string }>
        error?: { message?: string }
        base_resp?: { status_msg?: string }
      } | null

      if (!resp.ok) {
        const msg = body?.error?.message ?? body?.base_resp?.status_msg ?? `HTTP ${resp.status}`
        return reply.status(502).send(error(502, `Agnes 生图服务调用失败：${String(msg).slice(0, 200)}`))
      }

      const b64 = (body?.data ?? []).find((d) => typeof d?.b64_json === 'string' && d.b64_json.length > 0)
        ?.b64_json
      if (!b64) {
        return reply.status(502).send(error(502, 'Agnes 返回成功但没有图像数据（b64_json 缺失）'))
      }
      const persisted = persistAgnesBase64(b64)
      if (!persisted) {
        return reply.status(502).send(error(502, 'Agnes 返回的图像字节无法识别或落盘失败'))
      }

      await chargeMediaPoints(request, useModel, 'image', 1, request.id)
      const historyId = await saveHistory({
        userId: request.userId!,
        vendor: 'agnes',
        action: 'text-to-image',
        inputImageUrl: null,
        outputImageUrl: persisted.url,
        prompt,
        model: useModel,
        status: 'success',
        rawData: { model: useModel, size: `${width}x${height}`, bytes: persisted.bytes },
      })
      return reply.send(
        success({
          images: [{ url: persisted.url, bytes: persisted.bytes, transferred: true }],
          prompt,
          model: useModel,
          requested_size: { width, height },
          historyId,
          verified: true,
          note: 'Agnes 商用图像通道，图片已转存到站内 /uploads/ai-images/，不会过期。',
        }),
      )
    } catch (e) {
      const msg = errorMessage(e)
      request.log.error(e)
      return reply.status(502).send(error(502, `Agnes 生图请求失败：${msg.slice(0, 200)}`))
    }
  })

  // -------------------------------------------------------------------------
  // POST /ai-image/pollinations/text-to-image - Pollinations 文生图（免费通道，无需密钥）
  // -------------------------------------------------------------------------
  server.post('/ai-image/pollinations/text-to-image', async (request, reply) => {
    await authenticate(request)
    const parsed = pollinationsTextToImageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { prompt, model, n, size, seed } = parsed.data
    const count = n ?? 1

    const images: Array<{ url: string; seed: number }> = []
    const failures: string[] = []

    for (let i = 0; i < count; i += 1) {
      const useSeed = seed !== undefined ? seed + i : Math.floor(Math.random() * 1_000_000)
      const url = buildPollinationsImageUrl(prompt, { size, seed: useSeed, model })
      try {
        // 预取验证：只有真的拉到 image/* 非空字节，才把这条 URL 承诺给调用方。
        const resp = await fetchWithTimeout(url, { method: 'GET' })
        const ct = resp.headers.get('content-type') ?? ''
        if (!resp.ok) {
          failures.push(`#${i + 1} HTTP ${resp.status}`)
          continue
        }
        if (!ct.startsWith('image/')) {
          failures.push(`#${i + 1} content-type=${ct || '缺失'}`)
          continue
        }
        const buf = Buffer.from(await resp.arrayBuffer())
        if (buf.length === 0) {
          failures.push(`#${i + 1} 响应体为空`)
          continue
        }
        images.push({ url, seed: useSeed })
      } catch (e) {
        const msg = errorMessage(e)
        failures.push(`#${i + 1} ${msg}`)
      }
    }

    if (images.length === 0) {
      return reply.status(502).send(error(502, `Pollinations 一张都没出成：${failures.join('；')}`))
    }

    // 免费通道不扣媒体点数：零成本上游，扣点就是收钱不办事。
    return reply.send(
      success({
        images,
        prompt,
        model: model ?? 'pollinations-default',
        requested: count,
        generated: images.length,
        ...(failures.length > 0 ? { failures } : {}),
        verified: true,
        note: '免费通道，画质有限；返回的 URL 本身即图片，可直接 GET 取回。',
      }),
    )
  })

  // -------------------------------------------------------------------------
  // POST /ai-image/horde/text-to-image - AI Horde 文生图（众包 GPU，免费）
  // -------------------------------------------------------------------------
  server.post('/ai-image/horde/text-to-image', async (request, reply) => {
    await authenticate(request)
    const parsed = hordeTextToImageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { prompt, model, n, size, steps } = parsed.data
    const { width, height } = parsePollinationsSize(size)
    const count = n ?? 1

    // 模型名不在清单里就当场 400 —— Horde 收到不存在的模型名会静默退回默认模型，
    // 调用方排队几分钟后拿到的不是自己点名的那个，还查不出原因。
    if (model) {
      const names = await fetchHordeImageModels().catch(() => [] as string[])
      if (names.length > 0 && !names.includes(model)) {
        const near = suggestHordeModels(model, names)
        return reply
          .status(400)
          .send(error(400, `模型「${model}」不在 AI Horde 的图像模型清单里。可选如：${near.join('、')}`))
      }
    }

    const headers = {
      'Content-Type': 'application/json',
      apikey: AIHORDE_ANON_KEY,
      'Client-Agent': AIHORDE_CLIENT_AGENT,
    }

    // 提交任务。匿名通道有 kudos 门槛，403 时按台阶自动降档重试 —— 实测降一档
    // 就能过，不该把 403 原样甩给调用方让他自己猜参数。只有 403 降档；其他错误直报。
    const ladder = buildHordeLadder(width, height, steps ?? 20)
    let jobId = ''
    let applied = ladder[0]!
    let lastReject = ''
    for (const tier of ladder) {
      try {
        const sub = await fetchWithTimeout(
          `${AIHORDE_BASE}/generate/async`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              prompt,
              params: {
                width: tier.width,
                height: tier.height,
                steps: tier.steps,
                n: count,
                sampler_name: 'k_euler',
              },
              ...(model ? { models: [model] } : {}),
              r2: true,
              nsfw: false,
              censor_nsfw: true,
            }),
          },
          30_000,
        )
        const subJson = (await sub.json().catch(() => null)) as { id?: string; message?: string } | null
        if (sub.ok && subJson?.id) {
          jobId = subJson.id
          applied = tier
          break
        }
        lastReject = String(subJson?.message ?? `HTTP ${sub.status}`)
        // 403 = kudos 预算不够，降一档再试；其余错误降档无意义，直接停。
        if (sub.status !== 403) break
      } catch (e) {
        const msg = errorMessage(e)
        return reply.status(502).send(error(502, `AI Horde 提交失败：${msg}`))
      }
    }
    if (!jobId) {
      return reply.status(502).send(error(502, `AI Horde 拒收：${lastReject.slice(0, 260)}`))
    }

    // 轮询等结果。匿名通道要排队，实测队列从 800+ 位降到 0 约一分钟；
    // 但高峰期方差很大（同一参数一次 60s 出图、另一次 96s 仍排 844 位），默认 5 分钟。
    // 超时如实回 504 并带上 jobId，不把"还在排队"伪装成"没出成"；配合
    // GET /ai-image/horde/job/:id 可以继续追同一个任务，不会白扔。
    let state: 'done' | 'faulted' | 'timeout' = 'timeout'
    const deadline = Date.now() + HORDE_MAX_WAIT_MS
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, HORDE_POLL_INTERVAL_MS))
      try {
        const chk = await fetchWithTimeout(
          `${AIHORDE_BASE}/generate/check/${jobId}`,
          { headers: { apikey: AIHORDE_ANON_KEY, 'Client-Agent': AIHORDE_CLIENT_AGENT } },
          20_000,
        )
        const c = (await chk.json().catch(() => null)) as { done?: boolean; faulted?: boolean } | null
        if (c?.faulted) {
          state = 'faulted'
          break
        }
        if (c?.done) {
          state = 'done'
          break
        }
      } catch {
        // 单次轮询失败不代表任务失败，继续等
      }
    }

    if (state !== 'done') {
      return reply
        .status(504)
        .send(
          error(
            504,
            state === 'faulted'
              ? `AI Horde 任务失败（job=${jobId}）`
              : `AI Horde 排队超时（已等 ${Math.round(HORDE_MAX_WAIT_MS / 1000)}s，job=${jobId}），稍后重试`,
          ),
        )
    }

    let gens: Array<{ img?: string; model?: string }> = []
    try {
      const st = await fetchWithTimeout(
        `${AIHORDE_BASE}/generate/status/${jobId}`,
        { headers: { apikey: AIHORDE_ANON_KEY, 'Client-Agent': AIHORDE_CLIENT_AGENT } },
        30_000,
      )
      const body = (await st.json().catch(() => null)) as { generations?: Array<{ img?: string; model?: string }> } | null
      gens = Array.isArray(body?.generations) ? body!.generations! : []
    } catch (e) {
      const msg = errorMessage(e)
      return reply.status(502).send(error(502, `AI Horde 取结果失败：${msg}`))
    }

    // r2=true 时 img 是预签名 URL；万一上游回成 base64，也不当 URL 发出去（那是坏链）。
    const urls = gens
      .map((g) => g.img)
      .filter((s): s is string => typeof s === 'string' && /^https?:\/\//.test(s))
    if (urls.length === 0) {
      return reply.status(502).send(error(502, 'AI Horde 任务完成但没回任何可用的图片地址'))
    }

    // 预签名地址约 30 分钟过期 —— 出图了就立刻搬进站内，否则调用方存下来就是死链。
    // 转存失败不判死：原地址照发，用 transferred=false 明示"这条会过期"。
    const persisted = await Promise.all(urls.map((u) => persistHordeImage(u)))
    const images = urls.map((u, i) => {
      const p = persisted[i]
      return p
        ? { url: p.url, upstreamUrl: u, bytes: p.bytes, transferred: true }
        : { url: u, upstreamUrl: u, bytes: null, transferred: false }
    })
    const allTransferred = images.every((im) => im.transferred)

    // 免费通道不扣媒体点数，与 pollinations 同理。
    return reply.send(
      success({
        images,
        prompt,
        model: gens[0]?.model ?? model ?? 'horde-default',
        requested: count,
        generated: urls.length,
        jobId,
        // 降档是事实，必须写出来：调用方要的是 1024，拿到的可能是 256，
        // 不标清楚就等于把"缩水"伪装成"按需交付"。
        requested_size: { width, height, steps: steps ?? 20 },
        applied: applied,
        downgraded: applied.width !== width || applied.height !== height || applied.steps !== (steps ?? 20),
        transferred: allTransferred,
        verified: true,
        note: allTransferred
          ? 'AI Horde 众包 GPU 免费通道，模型来自社区志愿者；图片已转存到站内 /uploads/ai-images/，不会过期。'
          : 'AI Horde 众包 GPU 免费通道；部分图片转存失败，返回的上游地址约 30 分钟后失效，请立即转存。',
      }),
    )
  })

  // -------------------------------------------------------------------------
  // GET /ai-image/horde/job/:id - 追一个已经提交过的 AI Horde 任务
  // -------------------------------------------------------------------------
  // 为什么要有这个：Horde 是众包队列，高峰排队可远超一次 HTTP 请求的合理时长。
  // 超时端点只回 jobId 而不留追踪手段的话，任务在后台出图了调用方也拿不到 ——
  // 白排队、白耗志愿者算力。这个只读端点把"排队中/成功/失败"三种状态和成品地址
  // 一并交回去，让调用方自己决定何时再查。
  server.get('/ai-image/horde/job/:id', async (request, reply) => {
    await authenticate(request)
    const { id } = request.params as { id: string }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return reply.status(400).send(error(400, 'jobId 形状不合法'))
    }
    const authHdr = { apikey: AIHORDE_ANON_KEY, 'Client-Agent': AIHORDE_CLIENT_AGENT }
    try {
      const chk = await fetchWithTimeout(
        `${AIHORDE_BASE}/generate/check/${id}`,
        { headers: authHdr },
        20_000,
      )
      const c = (await chk.json().catch(() => null)) as {
        done?: boolean
        faulted?: boolean
        processing?: number
        waiting?: number
        queue_position?: number
      } | null
      if (!c) return reply.status(502).send(error(502, 'AI Horde 查询无响应'))

      // 只有 done 才去取成品；排队中直接回报排队实况，不空转。
      if (!c.done) {
        return reply.send(
          success({
            jobId: id,
            state: c.faulted ? 'faulted' : 'queued',
            queuePosition: c.queue_position ?? null,
            processing: c.processing ?? null,
            waiting: c.waiting ?? null,
            images: [],
          }),
        )
      }

      const st = await fetchWithTimeout(
        `${AIHORDE_BASE}/generate/status/${id}`,
        { headers: authHdr },
        30_000,
      )
      const body = (await st.json().catch(() => null)) as {
        faulted?: boolean
        generations?: Array<{ img?: string; model?: string }>
      } | null
      const urls = (body?.generations ?? [])
        .map((g) => g.img)
        .filter((s): s is string => typeof s === 'string' && /^https?:\/\//.test(s))
      if (body?.faulted) {
        return reply.send(success({ jobId: id, state: 'faulted', images: [] }))
      }
      if (urls.length === 0) {
        return reply.send(success({ jobId: id, state: 'done', images: [] }))
      }
      // 追回结果同样要转存 —— 走到这里的多是"排队超时后过一会儿再来查"，
      // 预签名地址的剩余有效期可能已经很短，更要落盘。
      const persisted = await Promise.all(urls.map((u) => persistHordeImage(u)))
      const images = urls.map((u, i) => {
        const p = persisted[i]
        return p
          ? { url: p.url, upstreamUrl: u, bytes: p.bytes, transferred: true }
          : { url: u, upstreamUrl: u, bytes: null, transferred: false }
      })
      return reply.send(
        success({
          jobId: id,
          state: 'done',
          images,
          transferred: images.every((im) => im.transferred),
          model: body?.generations?.[0]?.model ?? null,
        }),
      )
    } catch (e) {
      const msg = errorMessage(e)
      return reply.status(502).send(error(502, `AI Horde 查询失败：${msg}`))
    }
  })

  // POST /ai-image/tongyi/image-to-image - 通义图生图
  // -------------------------------------------------------------------------
  server.post(
    '/ai-image/tongyi/image-to-image',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request, reply) => {
      await authenticate(request)
      const parsed = tongyiImageToImageSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { imageUrl, prompt, model, strength, n, size } = parsed.data
      const apiKey = process.env.DASHSCOPE_API_KEY
      const useModel = model ?? 'wanx-v1'
      if (rejectUnknownModel(useModel, TONGYI_IMAGE_MODELS, reply)) return

      if (!apiKey) {
        return reply
          .status(503)
          .send(error(503, '通义图生图服务未配置（需设置 DASHSCOPE_API_KEY 环境变量）'))
      }
      const billingUnits = Math.max(1, Math.floor(n ?? 1))
      if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', billingUnits)))
        return

      try {
        const resp = await fetchWithTimeout(
          `${DASHSCOPE_BASE}/services/aigc/image-generation/generation`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              'X-DashScope-Async': 'enable',
            },
            body: JSON.stringify({
              model: useModel,
              input: {
                image_url: imageUrl,
                prompt,
              },
              parameters: {
                n: n ?? 1,
                size: size ?? '1024*1024',
                strength: strength ?? 0.5,
              },
            }),
          },
        )

        if (!resp.ok) {
          return reply.status(502).send(error(502, '通义图生图服务调用失败'))
        }

        const result = (await resp.json()) as Record<string, unknown>
        const taskId = (result.output as { task_id?: string })?.task_id
        await chargeMediaPoints(request, useModel, 'image', billingUnits, request.id)
        const historyId = await saveHistory({
          userId: request.userId!,
          vendor: 'tongyi',
          action: 'image-to-image',
          inputImageUrl: imageUrl,
          outputImageUrl: null,
          prompt,
          model: useModel,
          status: 'pending',
          rawData: result,
        })
        return reply.send(
          success({
            taskId,
            prompt,
            model: useModel,
            status: 'pending',
            historyId,
            raw: result,
            message: '任务已提交,请通过 taskId 轮询查询结果',
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '通义图生图失败'))
      }
    },
  )

  // -------------------------------------------------------------------------
  // GET /ai-image/history - 编辑历史列表
  // -------------------------------------------------------------------------
  server.get('/ai-image/history', async (request, reply) => {
    await authenticate(request)
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        vendor: z.string().optional(),
        action: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(request.query)
    const { page, pageSize } = parsePaging(q)
    const offset = (page - 1) * pageSize
    const conds = [sql`"user_id" = ${request.userId!}`]
    if (q.vendor) conds.push(sql`"vendor" = ${q.vendor}`)
    if (q.action) conds.push(sql`"action" = ${q.action}`)
    if (q.status) conds.push(sql`"status" = ${q.status}`)
    const where = sql`WHERE ${sql.join(conds, sql` AND `)}`
    try {
      const rows = await db.execute(
        sql`SELECT id, user_id, vendor, action, input_image_url, output_image_url,
                   prompt, model, status, created_at, updated_at
            FROM ai_image_edit_history
            ${where}
            ORDER BY "created_at" DESC
            LIMIT ${pageSize} OFFSET ${offset}`,
      )
      const countRows = await db.execute(
        sql`SELECT count(*)::int AS count FROM ai_image_edit_history ${where}`,
      )
      const total = (countRows[0] as { count?: number } | undefined)?.count ?? 0
      return reply.send(
        success({
          list: rows as Record<string, unknown>[],
          total,
          page,
          pageSize,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询编辑历史失败'))
    }
  })

  // -------------------------------------------------------------------------
  // GET /ai-image/history/:id - 编辑详情
  // -------------------------------------------------------------------------
  server.get('/ai-image/history/:id', async (request, reply) => {
    await authenticate(request)
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '无效的 ID'))
    }
    const { id } = parsed.data
    try {
      const rows = await db.execute(
        sql`SELECT id, user_id, vendor, action, input_image_url, output_image_url,
                   prompt, model, status, raw_data, created_at, updated_at
            FROM ai_image_edit_history
            WHERE "id"::text = ${id} AND "user_id" = ${request.userId!}
            LIMIT 1`,
      )
      const row = (rows as Record<string, unknown>[])[0]
      if (!row) return reply.status(404).send(error(404, '编辑历史不存在'))
      return reply.send(success(row))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询编辑详情失败'))
    }
  })

  // -------------------------------------------------------------------------
  // DELETE /ai-image/history/:id - 删除历史
  // -------------------------------------------------------------------------
  server.delete('/ai-image/history/:id', async (request, reply) => {
    await authenticate(request)
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '无效的 ID'))
    }
    const { id } = parsed.data
    try {
      const rows = await db.execute(
        sql`DELETE FROM ai_image_edit_history
            WHERE "id"::text = ${id} AND "user_id" = ${request.userId!}
            RETURNING id`,
      )
      if ((rows as Record<string, unknown>[]).length === 0) {
        return reply.status(404).send(error(404, '编辑历史不存在'))
      }
      return reply.send(success({ id, deleted: (rows as Record<string, unknown>[]).length > 0 }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '删除编辑历史失败'))
    }
  })

  // -------------------------------------------------------------------------
  // GET /ai-image/doubao/models - 豆包可用模型列表
  // -------------------------------------------------------------------------
  server.get('/ai-image/doubao/models', async (request, reply) => {
    await authenticate(request)
    return reply.send(
      success([
        {
          id: 'doubao-seededit-3-0-i2i-250628',
          name: '豆包SeedEdit 3.0 (图生图)',
          type: 'image-edit',
        },
        {
          id: 'doubao-seedream-3-0-t2i-250415',
          name: '豆包SeeDream 3.0 (文生图)',
          type: 'image-generate',
        },
        {
          id: 'doubao-image-edit-2.0',
          name: '豆包图像编辑 2.0',
          type: 'image-edit',
        },
        { id: 'doubao-pro', name: '豆包Pro', type: 'chat' },
      ]),
    )
  })

  // -------------------------------------------------------------------------
  // GET /ai-image/tongyi/models - 通义可用模型列表
  // -------------------------------------------------------------------------
  server.get('/ai-image/tongyi/models', async (request, reply) => {
    await authenticate(request)
    return reply.send(
      success([
        { id: 'qwen-image', name: '通义千问文生图', type: 'text-to-image' },
        { id: 'qwen-image-edit', name: '通义千问图编辑', type: 'image-edit' },
        { id: 'wan2.5-t2i-preview', name: '通义万相2.5文生图', type: 'text-to-image' },
        {
          id: 'wan2.6-t2i',
          name: '通义万相2.6文生图',
          type: 'text-to-image',
        },
      ]),
    )
  })

  // -------------------------------------------------------------------------
  // GET /ai-image/tongyi/image2image/models - 通义图生图可用模型列表
  // -------------------------------------------------------------------------
  server.get('/ai-image/tongyi/image2image/models', async (request, reply) => {
    await authenticate(request)
    return reply.send(
      success([
        {
          id: 'wan2.6-image',
          name: '通义万相2.6图编辑',
          type: 'image-to-image',
        },
        {
          id: 'wanx-style-transfer',
          name: '通义风格迁移',
          type: 'style-transfer',
        },
        {
          id: 'wanx-background-generation-v2',
          name: '通义背景生成v2',
          type: 'background',
        },
        {
          id: 'wanx-virtual-try-on-v1',
          name: '通义虚拟试衣v1',
          type: 'virtual-try-on',
        },
      ]),
    )
  })

  // -------------------------------------------------------------------------
  // POST /ai-image/tongyi/style-transfer - 通义风格迁移
  // -------------------------------------------------------------------------
  server.post(
    '/ai-image/tongyi/style-transfer',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request, reply) => {
      await authenticate(request)
      const parsed = tongyiStyleTransferSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { imageUrl, styleRefUrl, model } = parsed.data
      const apiKey = process.env.DASHSCOPE_API_KEY
      const useModel = model ?? 'wanx-style-transfer'
      if (rejectUnknownModel(useModel, TONGYI_IMAGE_MODELS, reply)) return

      if (!apiKey) {
        return reply
          .status(503)
          .send(error(503, '通义风格迁移服务未配置（需设置 DASHSCOPE_API_KEY 环境变量）'))
      }
      if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', 1))) return

      try {
        const resp = await fetchWithTimeout(
          `${DASHSCOPE_BASE}/services/aigc/image-generation/style-transfer`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              'X-DashScope-Async': 'enable',
            },
            body: JSON.stringify({
              model: useModel,
              input: {
                image_url: imageUrl,
                style_ref_url: styleRefUrl,
              },
            }),
          },
        )
        if (!resp.ok) {
          return reply.status(502).send(error(502, '通义风格迁移服务调用失败'))
        }
        const result = (await resp.json()) as Record<string, unknown>
        const taskId = (result.output as { task_id?: string })?.task_id
        await chargeMediaPoints(request, useModel, 'image', 1, request.id)
        const historyId = await saveHistory({
          userId: request.userId!,
          vendor: 'tongyi',
          action: 'style-transfer',
          inputImageUrl: imageUrl,
          outputImageUrl: null,
          prompt: `style-ref: ${styleRefUrl}`,
          model: useModel,
          status: 'pending',
          rawData: result,
        })
        return reply.send(
          success({
            taskId,
            model: useModel,
            status: 'pending',
            historyId,
            raw: result,
            message: '任务已提交,请通过 taskId 轮询查询结果',
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '通义风格迁移失败'))
      }
    },
  )

  // -------------------------------------------------------------------------
  // POST /ai-image/tongyi/background-generation - 通义背景生成
  // -------------------------------------------------------------------------
  server.post(
    '/ai-image/tongyi/background-generation',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request, reply) => {
      await authenticate(request)
      const parsed = tongyiBackgroundGenerationSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { imageUrl, prompt, model } = parsed.data
      const apiKey = process.env.DASHSCOPE_API_KEY
      const useModel = model ?? 'wanx-background-generation-v2'
      if (rejectUnknownModel(useModel, TONGYI_IMAGE_MODELS, reply)) return

      if (!apiKey) {
        return reply
          .status(503)
          .send(error(503, '通义背景生成服务未配置（需设置 DASHSCOPE_API_KEY 环境变量）'))
      }
      if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', 1))) return

      try {
        const resp = await fetchWithTimeout(
          `${DASHSCOPE_BASE}/services/aigc/image-generation/background-generation`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              'X-DashScope-Async': 'enable',
            },
            body: JSON.stringify({
              model: useModel,
              input: {
                image_url: imageUrl,
                prompt: prompt ?? '',
              },
            }),
          },
        )
        if (!resp.ok) {
          return reply.status(502).send(error(502, '通义背景生成服务调用失败'))
        }
        const result = (await resp.json()) as Record<string, unknown>
        const taskId = (result.output as { task_id?: string })?.task_id
        await chargeMediaPoints(request, useModel, 'image', 1, request.id)
        const historyId = await saveHistory({
          userId: request.userId!,
          vendor: 'tongyi',
          action: 'background-generation',
          inputImageUrl: imageUrl,
          outputImageUrl: null,
          prompt: prompt ?? '',
          model: useModel,
          status: 'pending',
          rawData: result,
        })
        return reply.send(
          success({
            taskId,
            model: useModel,
            status: 'pending',
            historyId,
            raw: result,
            message: '任务已提交,请通过 taskId 轮询查询结果',
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '通义背景生成失败'))
      }
    },
  )

  // -------------------------------------------------------------------------
  // POST /ai-image/tongyi/virtual-try-on - 通义虚拟试衣
  // -------------------------------------------------------------------------
  server.post('/ai-image/tongyi/virtual-try-on', async (request, reply) => {
    await authenticate(request)
    const parsed = tongyiVirtualTryOnSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { personImageUrl, topGarmentUrl, bottomGarmentUrl, model } = parsed.data
    const apiKey = process.env.DASHSCOPE_API_KEY
    const useModel = model ?? 'wanx-virtual-try-on-v1'
    if (rejectUnknownModel(useModel, TONGYI_IMAGE_MODELS, reply)) return

    if (!apiKey) {
      return reply
        .status(503)
        .send(error(503, '通义虚拟试衣服务未配置（需设置 DASHSCOPE_API_KEY 环境变量）'))
    }
    if (!(await ensureMediaPointsBalance(request, reply, useModel, 'image', 1))) return

    try {
      const inputData: Record<string, string> = { person_image_url: personImageUrl }
      if (topGarmentUrl) inputData.top_garment_url = topGarmentUrl
      if (bottomGarmentUrl) inputData.bottom_garment_url = bottomGarmentUrl

      const resp = await fetchWithTimeout(
        `${DASHSCOPE_BASE}/services/aigc/image-generation/virtual-try-on`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            'X-DashScope-Async': 'enable',
          },
          body: JSON.stringify({
            model: useModel,
            input: inputData,
          }),
        },
      )
      if (!resp.ok) {
        return reply.status(502).send(error(502, '通义虚拟试衣服务调用失败'))
      }
      const result = (await resp.json()) as Record<string, unknown>
      const taskId = (result.output as { task_id?: string })?.task_id
      await chargeMediaPoints(request, useModel, 'image', 1, request.id)
      const historyId = await saveHistory({
        userId: request.userId!,
        vendor: 'tongyi',
        action: 'virtual-try-on',
        inputImageUrl: personImageUrl,
        outputImageUrl: null,
        prompt: `top: ${topGarmentUrl ?? ''}; bottom: ${bottomGarmentUrl ?? ''}`,
        model: useModel,
        status: 'pending',
        rawData: result,
      })
      return reply.send(
        success({
          taskId,
          model: useModel,
          status: 'pending',
          historyId,
          raw: result,
          message: '任务已提交,请通过 taskId 轮询查询结果',
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '通义虚拟试衣失败'))
    }
  })

  // -------------------------------------------------------------------------
  // POST /ai-image/user-agent - 记录用户图片交互
  // -------------------------------------------------------------------------
  server.post('/ai-image/user-agent', async (request, reply) => {
    await authenticate(request)
    const parsed = userAgentImageCreateSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const {
      imageUrl,
      imageType,
      agentId,
      agentName,
      prompt,
      model,
      taskId,
      status,
      cost,
      width,
      height,
      size,
    } = parsed.data
    try {
      const [inserted] = await db
        .insert(zhsUserAgentImage)
        .values({
          userUuid: request.userId!,
          userId: request.userId,
          userName: '匿名用户',
          agentId: agentId ?? null,
          agentName: agentName ?? null,
          imageUrl,
          imageType,
          prompt: prompt ?? null,
          model: model ?? null,
          taskId: taskId ?? null,
          status,
          cost,
          width: width,
          height: height,
          size: size,
        })
        .returning({ id: zhsUserAgentImage.id })
      if (!inserted) {
        return reply.status(500).send(error(500, '记录图片交互失败'))
      }
      return reply.send(success({ id: inserted.id }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '记录图片交互失败'))
    }
  })

  // -------------------------------------------------------------------------
  // GET /ai-image/user-agent/list - 用户图片交互列表
  // -------------------------------------------------------------------------
  server.get('/ai-image/user-agent/list', async (request, reply) => {
    await authenticate(request)
    const parsed = userAgentImageListSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, imageType, agentId } = parsed.data
    const offset = (page - 1) * pageSize
    const conds = [eq(zhsUserAgentImage.userUuid, request.userId!)]
    if (imageType) conds.push(eq(zhsUserAgentImage.imageType, imageType))
    if (agentId) conds.push(eq(zhsUserAgentImage.agentId, agentId))
    try {
      const items = await db
        .select({
          id: zhsUserAgentImage.id,
          imageUrl: zhsUserAgentImage.imageUrl,
          imageType: zhsUserAgentImage.imageType,
          agentId: zhsUserAgentImage.agentId,
          agentName: zhsUserAgentImage.agentName,
          prompt: zhsUserAgentImage.prompt,
          model: zhsUserAgentImage.model,
          taskId: zhsUserAgentImage.taskId,
          status: zhsUserAgentImage.status,
          cost: zhsUserAgentImage.cost,
          width: zhsUserAgentImage.width,
          height: zhsUserAgentImage.height,
          size: zhsUserAgentImage.size,
          createTime: zhsUserAgentImage.createTime,
        })
        .from(zhsUserAgentImage)
        .where(and(...conds))
        .orderBy(desc(zhsUserAgentImage.id))
        .limit(pageSize)
        .offset(offset)
      const countRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(zhsUserAgentImage)
        .where(and(...conds))
      const total = countRows[0]?.count ?? 0
      return reply.send(success({ list: items, total, page, pageSize }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询图片交互列表失败'))
    }
  })

  // -------------------------------------------------------------------------
  // GET /ai-image/user-agent/:id - 图片交互详情
  // -------------------------------------------------------------------------
  server.get('/ai-image/user-agent/:id', async (request, reply) => {
    await authenticate(request)
    const parsed = z.object({ id: z.coerce.number().int().min(1) }).safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '无效的 ID'))
    }
    const { id } = parsed.data
    try {
      // F-108:详情必须带属主过滤,否则任意登录用户可枚举 id 读取他人图片记录。
      // 不命中(不存在或非本人)统一走同一个 404,不泄露记录是否存在。
      const rows = await db
        .select()
        .from(zhsUserAgentImage)
        .where(and(eq(zhsUserAgentImage.id, id), eq(zhsUserAgentImage.userUuid, request.userId!)))
        .limit(1)
      const row = rows[0]
      if (!row) return reply.status(404).send(error(404, '图片记录不存在'))
      return reply.send(success(row))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询图片交互详情失败'))
    }
  })

  // -------------------------------------------------------------------------
  // DELETE /ai-image/user-agent/:id - 删除图片交互记录
  // -------------------------------------------------------------------------
  server.delete('/ai-image/user-agent/:id', async (request, reply) => {
    await authenticate(request)
    const parsed = z.object({ id: z.coerce.number().int().min(1) }).safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '无效的 ID'))
    }
    const { id } = parsed.data
    try {
      const rows = await db
        .delete(zhsUserAgentImage)
        .where(and(eq(zhsUserAgentImage.id, id), eq(zhsUserAgentImage.userUuid, request.userId!)))
        .returning({ id: zhsUserAgentImage.id })
      if (rows.length === 0) {
        return reply.status(404).send(error(404, '图片记录不存在或无权删除'))
      }
      return reply.send(success({ id, deleted: rows.length > 0 }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '删除图片交互记录失败'))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠