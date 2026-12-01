// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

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

import * as fs from 'node:fs'
import * as path from 'node:path'

import type { Tool, ToolResult } from './index.js'
import { invokeApi } from './route-tools.js'

/** 单张 base64 落盘上限：8MB。超过就拒，不写穿磁盘。 */
export const MAX_INLINE_B64_BYTES = 8 * 1024 * 1024

/** 一次请求里最多接受多少张（防端点回一个超长数组把结果预算打爆） */
export const MAX_IMAGES_PER_CALL = 8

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

    const body: Record<string, unknown> = { prompt, n }
    for (const key of ['model', 'size', 'style', 'quality'] as const) {
      const v = args[key]
      if (typeof v === 'string' && v.trim()) body[key] = v.trim()
    }

    let resp: unknown
    try {
      resp = await invokeApi('POST', '/v1/images/generations', { body })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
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
