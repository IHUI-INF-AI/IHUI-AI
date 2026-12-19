// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 图像生成工具入口（第六十一轮）。
 *
 * 立因（真实对标）：Cursor 的内置工具清单里有图像生成入口，本仓一直只有通用 API 桥
 * （`api_read` / `api_write` 能直达 `/v1/images/generations`，但模型得先知道这个端点存在，
 * 等于"有能力、没入口"）。这一层补的是**入口**，不是底层能力——底层早就在。
 *
 * 三条纪律：
 *   ① **不假装成功**。端点没回 `data`、条目里既没 url 也没 b64，一律判失败并写清原因。
 *      把空数组说成"生成好了"是最坏的一种：用户以为图有了，实际什么都没有。
 *   ② **base64 才落盘，url 不落盘**。url 是服务端可取的地址，落盘等于复制一份可能过期的副本；
 *      b64 没有地址，只能落。落盘有上限（`MAX_INLINE_B64_BYTES`），超限拒绝而不是把磁盘写穿
 *      ——C 盘见底把命令打挂那次，代价是真实付过的。
 *   ③ **参数只透传，不在这一层重编**。端点自己的 zod 是唯一判据，工具层再编一遍就是第二份真相。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import * as fs from 'node:fs'
import * as path from 'node:path'

import type { Tool, ToolResult } from './index.js'
import { invokeApi } from './route-tools.js'

/** 单张 base64 落盘上限：8MB。超过就拒，不写穿磁盘。 */
export const MAX_INLINE_B64_BYTES = 8 * 1024 * 1024

/** 一次请求里最多接受多少张（防端点回一个超长数组把结果预算打爆） */
export const MAX_IMAGES_PER_CALL = 8

/**
 * Pollinations 免费直连的基址（第六十三轮）。
 *
 * 为什么加这条腿：本仓 `/v1/images/generations` 要走 API Key 与上游 appkey，而实测
 * 全仓 `.env` 与 85 行号池里都没有图像生成凭据（trae 的 35 个模型全是文本模型）。
 * 也就是说这个入口长期只有一个"必须已有服务"的路径。Pollinations 不需要任何 key，
 * 直接 GET 就回真图——它让"真出图"这件事在当前环境下真的能跑通，而不是只能打桩。
 *
 * 它的代价要写清：这是第三方免费服务，画质与稳定性都不如商用模型，且不可用于
 * 需要版权的正式物料。正式出图仍然应该走 `vendor` 缺省的那条（本仓 API）。
 */
export const POLLINATIONS_IMAGE_BASE = 'https://image.pollinations.ai/prompt'

/** `1024x1024` → 宽高；认不出来就回默认，不猜一个用户没要求的尺寸。 */
export function parseSize(size: unknown): { width: number; height: number } {
  if (typeof size === 'string') {
    const m = /^(\d+)\s*[xX×]\s*(\d+)$/.exec(size.trim())
    if (m) {
      const w = Number(m[1])
      const h = Number(m[2])
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        // Pollinations 单边上限 2048，超了会被上游截断而不是报错 —— 这里先夹住。
        return { width: Math.min(w, 2048), height: Math.min(h, 2048) }
      }
    }
  }
  return { width: 1024, height: 1024 }
}

interface ImageDatum {
  url?: string
  b64?: string
  revisedPrompt?: string
}

/**
 * 解析 OpenAI 兼容的 `{ created, data: [...] }` 响应。
 * 纯函数：不做 IO，便于单测。
 */
export function parseImageResponse(resp: unknown): { data: ImageDatum[]; error?: string } {
  if (typeof resp !== 'object' || resp === null) {
    return { data: [], error: '响应不是对象' }
  }
  const raw = (resp as Record<string, unknown>).data
  if (!Array.isArray(raw)) {
    return { data: [], error: '响应里没有 data 数组，端点没按 OpenAI 兼容形状返回' }
  }
  const data: ImageDatum[] = []
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue
    const rec = item as Record<string, unknown>
    const url = typeof rec.url === 'string' && rec.url.length > 0 ? rec.url : undefined
    const b64 = typeof rec.b64_json === 'string' && rec.b64_json.length > 0 ? rec.b64_json : undefined
    const revisedPrompt = typeof rec.revised_prompt === 'string' ? rec.revised_prompt : undefined
    if (!url && !b64) continue
    data.push({
      ...(url ? { url } : {}),
      ...(b64 ? { b64 } : {}),
      ...(revisedPrompt ? { revisedPrompt } : {}),
    })
  }
  return { data }
}

/** 把 base64 写到工作区的 `.ihui-images/` 下，返回绝对路径；超限返回 null 并给出原因。 */
function writeBase64Image(
  workspacePath: string,
  index: number,
  b64: string,
): { absPath: string } | { error: string } {
  const bytes = Buffer.from(b64, 'base64')
  if (bytes.length === 0) return { error: 'base64 解码后是空的' }
  if (bytes.length > MAX_INLINE_B64_BYTES) {
    return {
      error: `单张 ${(bytes.length / 1024 / 1024).toFixed(1)}MB 超过上限 ${MAX_INLINE_B64_BYTES / 1024 / 1024}MB，未落盘`,
    }
  }
  const dir = path.join(workspacePath, '.ihui-images')
  try {
    fs.mkdirSync(dir, { recursive: true })
  } catch {
    return { error: '创建 .ihui-images 目录失败' }
  }
  const absPath = path.join(dir, `generated-${Date.now()}-${index}.png`)
  try {
    fs.writeFileSync(absPath, bytes)
  } catch {
    return { error: '写入图片失败' }
  }
  return { absPath }
}

/**
 * Pollinations 直连出图（无 key）。
 *
 * 与走本仓 API 的那条路有三处不同，都必须如实处理：
 *  - 它回的是**二进制图片**，不是 url / b64_json，所以只能落盘，没有"给个地址"这个选项；
 *  - 尺寸由 query 决定，单边上限 2048（`parseSize` 已夹住）；
 *  - 同一 prompt 不加 seed 会拿到同一张图，所以每张都带一个随机 seed。
 *
 * 失败口径与主路径一致：**不假装成功**。HTTP 非 2xx、空响应、超限，都记进 failures，
 * 全失败时整体判失败。
 */
async function generateWithPollinations(
  prompt: string,
  size: unknown,
  n: number,
  workspacePath: string,
): Promise<ToolResult> {
  const { width, height } = parseSize(size)
  const dir = path.join(workspacePath, '.ihui-images')
  const lines: string[] = []
  const failures: string[] = []

  for (let i = 0; i < n; i += 1) {
    const seed = Math.floor(Math.random() * 1_000_000)
    const url =
      `${POLLINATIONS_IMAGE_BASE}/${encodeURIComponent(prompt)}` +
      `?width=${width}&height=${height}&nologo=true&seed=${seed}`
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(90_000) })
      if (!r.ok) {
        failures.push(`[${i + 1}] HTTP ${r.status}`)
        continue
      }
      const buf = Buffer.from(await r.arrayBuffer())
      if (buf.length === 0) {
        failures.push(`[${i + 1}] 响应体为空`)
        continue
      }
      if (buf.length > MAX_INLINE_B64_BYTES) {
        failures.push(`[${i + 1}] ${(buf.length / 1024 / 1024).toFixed(1)}MB 超过上限，未落盘`)
        continue
      }
      const contentType = r.headers.get('content-type') ?? ''
      if (!contentType.startsWith('image/')) {
        // 上游偶尔会在额度受限时回一段 HTML/JSON 而不是图；照实报，不把文本当图存。
        failures.push(`[${i + 1}] 返回的不是图片（content-type=${contentType || '缺失'}）`)
        continue
      }
      const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg'
      try {
        fs.mkdirSync(dir, { recursive: true })
      } catch {
        failures.push(`[${i + 1}] 创建 .ihui-images 目录失败`)
        continue
      }
      const absPath = path.join(dir, `pollinations-${Date.now()}-${i + 1}.${ext}`)
      try {
        fs.writeFileSync(absPath, buf)
      } catch {
        failures.push(`[${i + 1}] 写入图片失败`)
        continue
      }
      lines.push(`[${i + 1}] file: ${absPath} (${width}x${height}, ${(buf.length / 1024).toFixed(0)}KB)`)
    } catch (err) {
      const msg = errorMessage(err)
      failures.push(`[${i + 1}] 请求失败:${msg}`)
    }
  }

  if (lines.length === 0) {
    return { success: false, output: '', error: `Pollinations 一张都没出成:${failures.join('；')}` }
  }
  const out = [`通过 Pollinations 生成 ${lines.length}/${n} 张（免费通道，画质有限）`, ...lines]
  if (failures.length > 0) out.push(`未成功:${failures.join('；')}`)
  return { success: true, output: out.join('\n') }
}

export const image_generate: Tool = {
  name: 'image_generate',
  description:
    '文生图。参数:prompt(必填,画面描述)、size(如 1024x1024)、n(张数,1-8)、model(不传用服务端默认)、style/quality(可选)。' +
    '返回图片地址;服务端只给 base64 时落到工作区 .ihui-images/ 下的文件路径。',
  parameters: {
    prompt: { type: 'string', description: '画面描述,越具体越好' },
    size: { type: 'string', description: '尺寸,如 1024x1024;不传由服务端默认' },
    n: { type: 'number', description: '生成张数,1-8,默认 1' },
    model: { type: 'string', description: '模型名;不传由服务端按 vendor 选默认' },
    style: { type: 'string', description: '风格提示(可选,是否生效取决于上游模型)' },
    quality: { type: 'string', description: '质量档(可选,取决于上游模型)' },
    vendor: {
      type: 'string',
      description:
        '出图通道。不传 = 走本仓 /v1/images/generations(需要 API Key 与上游 appkey)。' +
        '传 "pollinations" = 走免费直连通道,无需任何密钥,真图直接落盘;画质有限,仅适合草图与占位。',
    },
  },
  required: ['prompt'],
  dangerLevel: 'write',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'ai.imageGenerate',
      reason: '调用图像生成端点,可能产生上游费用并写入工作区文件,按 write 级走既有审批',
      riskLevel: 'write',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  async execute(args, ctx): Promise<ToolResult> {
    const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : ''
    if (!prompt) {
      return { success: false, output: '', error: 'prompt 不能为空:没有画面描述就不该发出图请求' }
    }
    const nRaw = typeof args.n === 'number' ? args.n : Number(args.n)
    const n = Number.isFinite(nRaw) && nRaw > 0 ? Math.min(Math.floor(nRaw), MAX_IMAGES_PER_CALL) : 1

    // 第六十三轮：免费直连通道。只在显式指定 vendor 时启用，默认行为逐字不变 ——
    // 默默把请求改道第三方，等于让调用方以为自己在用本仓端点。
    if (typeof args.vendor === 'string' && args.vendor.trim().toLowerCase() === 'pollinations') {
      return generateWithPollinations(prompt, args.size, n, ctx.workspacePath)
    }

    const body: Record<string, unknown> = { prompt, n }
    for (const key of ['model', 'size', 'style', 'quality'] as const) {
      const v = args[key]
      if (typeof v === 'string' && v.trim()) body[key] = v.trim()
    }

    let resp: unknown
    try {
      resp = await invokeApi('POST', '/v1/images/generations', { body })
    } catch (err) {
      const msg = errorMessage(err)
      return { success: false, output: '', error: `出图请求失败:${msg}` }
    }

    const { data, error } = parseImageResponse(resp)
    if (error) return { success: false, output: '', error }
    if (data.length === 0) {
      return { success: false, output: '', error: '端点返回的 data 里没有任何可用的图(既无 url 也无 b64_json),不当作成功' }
    }

    const lines: string[] = []
    const failures: string[] = []
    data.forEach((item, i) => {
      if (item.url) {
        lines.push(`[${i + 1}] url: ${item.url}`)
      } else if (item.b64) {
        const w = writeBase64Image(ctx.workspacePath, i + 1, item.b64)
        if ('absPath' in w) lines.push(`[${i + 1}] file: ${w.absPath}`)
        else failures.push(`[${i + 1}] ${w.error}`)
      }
      if (item.revisedPrompt) lines.push(`[${i + 1}] revised_prompt: ${item.revisedPrompt}`)
    })

    const missed = data.length - lines.filter((l) => l.includes(' url:') || l.includes(' file:')).length
    if (missed > 0) failures.push(`有 ${missed} 张没能落地(既没给 url 也没写成文件)`)
    if (lines.length === 0) {
      return { success: false, output: '', error: failures.join('；') || '没有任何一张图可用' }
    }

    const out = [`生成 ${data.length} 张，可用于 ${data.length - missed} 张`, ...lines]
    if (failures.length > 0) out.push(`未落地:${failures.join('；')}`)
    return { success: true, output: out.join('\n') }
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
