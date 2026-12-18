// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MiniMax Code(mcode)agent 通道媒体生成适配器(2026-12-03 立,全部本机实弹)。
 *
 * 与 minimax-adapter.ts 的分工(两条**互不相通**的账本,混用必 402):
 * - minimax-adapter.ts:开放平台 `api.minimaxi.com` + API Secret Key(sk-api-/sk-cp-)。
 *   走现金余额 / Token Plan,生图生视频余额为 0 时一律 402。
 * - 本文件:mcode agent 通道 `agent.minimax.cn/mavis/api/v1/mcp/*` + OAuth 票(mmoat_)。
 *   走 agent 产品积分(op_credit_summary.free_remaining_amount),即客户端里看到的"积分"。
 *
 * 实证记录(2026-12-03 本机,真扣积分):
 * ① 生图 image_synthesize:入参 `{requests:[{prompt, output_file}]}`;115 积分/张;15.7s;
 *    `success_items[0].output_url` 为 CDN 图片地址,需调用方下载落盘(output_file 仅回显)。
 * ② 视频三条路优劣:
 *    - submit_video_generation + MiniMax-Hailuo-2.3:可走账户积分(实弹 submitted→succeeded);
 *      但 query 交付层 503「video is ready but could not be prepared for delivery」拿不到 URL。
 *    - submit_video_generation + MiniMax-H3 / H3-Max:402,只有 M Plan 周额度能覆盖。
 *    - batch_text_to_video(legacy H2.3):**唯一实测可拿到成片**的通路 —— 顶层判 failed,
 *      但 `failed_items[0].source_url` 是可直连下载的 OSS mp4(实弹 591KB/5.88s/1366x768)。
 *      其 error_msg 是"本地读不到视频"的提示,不是生成失败。
 * ③ 积分对账:5345.091 → 5230.091(生图一张 115),证明扣的是真积分。
 *
 * 纪律:本文件只做协议翻译,不做计费/鉴权决策;票从号池来,由调用方解密后传入。
 */
import { ProxyAgent, fetch as undiciFetch } from 'undici'

// =============================================================================
// 端点与常量(改端点只改这里)
// =============================================================================

/** mcode agent 网关(国内);国际站为 agent.minimax.io */
export const MCODE_AGENT_CN = 'https://agent.minimax.cn'
export const MCODE_AGENT_GLOBAL = 'https://agent.minimax.io'
/** MCP 工具面路径前缀(注意:不是 /matrix/api/v1/mcp,那条在网关上是 404) */
export const MCODE_MCP_PREFIX = '/mavis/api/v1/mcp'
/** 积分/会员/用户信息面(matrix 前缀,与 mcp 面共存于同一网关) */
export const MCODE_MATRIX_PREFIX = '/matrix/api/v1'

/** 生图模型(common_config defaults 实读) */
export const MCODE_IMAGE_MODEL = 'MiniMax-H3-Image'
/** 视频模型:仅 H2.3 走账户积分;H3/H3-Max 需 M Plan 周额度 */
export const MCODE_VIDEO_MODEL_LEGACY = 'MiniMax-Hailuo-2.3'
export const MCODE_VIDEO_MODEL_H3 = 'MiniMax-H3'
export const MCODE_VIDEO_MODEL_H3_MAX = 'MiniMax-H3-Max'

/** 生图 aspect_ratio 合法值(common_config 实读) */
export const MCODE_ASPECT_RATIOS = [
  'auto', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16', '3:1', '1:3',
] as const
/** 生图 resolution 合法值 */
export const MCODE_IMAGE_RESOLUTIONS = ['1K', '2K', '4K'] as const

const UA =
  'MiniMaxAgent Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) MiniMax/3.1.19 Chrome/148.0.7778.280 Safari/537.36'

// =============================================================================
// 类型
// =============================================================================

export interface McodeCallAuth {
  /** OAuth access token(mmoat_ 前缀) */
  token: string
  /** 企业组 id;缺省用本机默认组(仍可调通,但积分可能记到个人账) */
  groupId?: string
  /** 区域,默认 cn */
  region?: 'cn' | 'global'
}

export interface McodeCallOptions {
  fetchImpl?: typeof fetch
  /** 账号级出口代理(号池 proxy_url) */
  proxyUrl?: string | null
  /** 单次请求超时(毫秒) */
  timeoutMs?: number
}

export interface McodeImageRequest {
  prompt: string
  /** 云端只回显,不参与落盘;调用方用返回的 outputUrl 自行下载 */
  outputFile?: string
  model?: string
  aspectRatio?: string
  resolution?: string
}

export interface McodeImageItem {
  isSuccess: boolean
  outputUrl: string
  outputFile?: string
  textResponse?: string
  cleanOssKey?: string
}

export interface McodeVideoTask {
  taskId: string
  status: string
  model: string
  durationSeconds?: number
  resolution?: string
}

export interface McodeVideoQuery {
  taskId: string
  status: string
  model: string
  /** 交付层 503 时为 null(视频已生成但拿不到地址) */
  outputUrl: string | null
  message?: string
}

/** 统一返回:ok=false 时保留上游 code/message,绝不把失败读成成功 */
export type McodeResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: number | string; message: string; raw?: unknown }

// =============================================================================
// 基础请求
// =============================================================================

function baseUrl(auth: McodeCallAuth): string {
  return auth.region === 'global' ? MCODE_AGENT_GLOBAL : MCODE_AGENT_CN
}

function buildHeaders(auth: McodeCallAuth): Record<string, string> {
  const h: Record<string, string> = {
    'User-Agent': UA,
    Accept: 'application/json, */*',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${auth.token}`,
    Origin: 'https://agent.minimax.cn',
    Referer: 'https://agent.minimax.cn/',
  }
  if (auth.groupId) h['X-Group-Id'] = auth.groupId
  return h
}

function resolveFetch(opts: McodeCallOptions): typeof fetch {
  if (opts.fetchImpl) return opts.fetchImpl
  if (opts.proxyUrl) {
    const agent = new ProxyAgent(opts.proxyUrl)
    return ((input: string | URL | Request, init?: RequestInit) =>
      undiciFetch(input as string, { ...(init as Record<string, unknown>), dispatcher: agent } as never)) as typeof fetch
  }
  return fetch
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function asNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

/**
 * 打一个 mcp 工具端点。
 * 业务判定:HTTP 2xx + `code === 0` 才算成功;`code !== 0` 保留上游 message
 * (402 = 积分/额度不可覆盖,400 = 参数,503 = 交付层不可用,三者语义不同,不合并)。
 */
async function callMcp(
  auth: McodeCallAuth,
  tool: string,
  body: Record<string, unknown>,
  opts: McodeCallOptions,
): Promise<McodeResult<Record<string, unknown>>> {
  const doFetch = resolveFetch(opts)
  const url = `${baseUrl(auth)}${MCODE_MCP_PREFIX}/${tool}`
  let res: Response
  try {
    res = await doFetch(url, {
      method: 'POST',
      headers: buildHeaders(auth),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 300_000),
    })
  } catch (err) {
    return { ok: false, code: 'network', message: `请求 ${tool} 失败:${(err as Error).message}` }
  }
  const text = await res.text()
  let json: unknown = null
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, code: res.status, message: `${tool} 返回非 JSON:${text.slice(0, 200)}` }
  }
  const rec = asRecord(json)
  if (!rec) return { ok: false, code: res.status, message: `${tool} 返回形状非对象`, raw: json }

  const code = rec['code']
  // HTTP 200 也可能是业务错误帧(实弹:query_video_generation 200 + code 400)
  if (code !== undefined && code !== 0 && code !== '0') {
    return {
      ok: false,
      code: typeof code === 'number' || typeof code === 'string' ? code : 'unknown',
      message: asString(rec['message']) || `上游返回 code=${String(code)}`,
      raw: json,
    }
  }
  if (!res.ok) {
    return { ok: false, code: res.status, message: asString(rec['message']) || `HTTP ${res.status}`, raw: json }
  }
  return { ok: true, data: rec }
}

// =============================================================================
// 生图
// =============================================================================

/**
 * 文生图。入参形状按实弹:顶层 `requests` 数组,拒绝扁平 prompt。
 * 返回每项的 outputUrl(CDN);`output_file` 传占位名即可,云端只回显。
 */
export async function mcodeSynthesizeImage(
  auth: McodeCallAuth,
  req: McodeImageRequest,
  opts: McodeCallOptions = {},
): Promise<McodeResult<McodeImageItem[]>> {
  const item: Record<string, unknown> = {
    prompt: req.prompt,
    output_file: req.outputFile || `image_${Date.now()}.png`,
  }
  if (req.model) item['model'] = req.model
  if (req.aspectRatio) item['aspect_ratio'] = req.aspectRatio
  if (req.resolution) item['resolution'] = req.resolution

  const r = await callMcp(auth, 'image_synthesize', { requests: [item] }, opts)
  if (!r.ok) return r

  const success = Array.isArray(r.data['success_items']) ? (r.data['success_items'] as unknown[]) : []
  const items: McodeImageItem[] = []
  for (const s of success) {
    const rec = asRecord(s)
    if (!rec) continue
    const url = asString(rec['output_url'])
    if (!url) continue
    items.push({
      isSuccess: rec['is_success'] === true,
      outputUrl: url,
      outputFile: asString(rec['output_file']) || undefined,
      textResponse: asString(rec['text_response']) || undefined,
      cleanOssKey: asString(rec['clean_oss_key']) || undefined,
    })
  }
  if (items.length === 0) {
    const failed = Array.isArray(r.data['failed_items']) ? (r.data['failed_items'] as unknown[]) : []
    const first = failed.length > 0 ? asRecord(failed[0]) : null
    return {
      ok: false,
      code: 'no_image',
      message: asString(first?.['error_msg']) || asString(r.data['message']) || '上游未返回图片',
      raw: r.data,
    }
  }
  return { ok: true, data: items }
}

// =============================================================================
// 视频
// =============================================================================

export interface McodeVideoRequest {
  prompt: string
  /** 仅 MiniMax-Hailuo-2.3 走账户积分;H3/H3-Max 需 M Plan */
  model?: string
  /** 秒;H2.3 合法值 6/10,H3 系 5..15 */
  durationSeconds?: number
  /** H2.3:768P/1080P;H3:768P/2K;H3-Max:480P/768P */
  resolution?: string
  /** 21:9/16:9/4:3/1:1/3:4/9:16 */
  ratio?: string
  outputFile?: string
}

/** 提交异步视频任务(推荐 H2.3,走账户积分) */
export async function mcodeSubmitVideo(
  auth: McodeCallAuth,
  req: McodeVideoRequest,
  opts: McodeCallOptions = {},
): Promise<McodeResult<McodeVideoTask>> {
  const body: Record<string, unknown> = {
    model: req.model || MCODE_VIDEO_MODEL_LEGACY,
    prompt: req.prompt,
    output_file: req.outputFile || `video_${Date.now()}.mp4`,
  }
  if (req.durationSeconds) body['duration'] = req.durationSeconds
  if (req.resolution) body['resolution'] = req.resolution
  if (req.ratio) body['ratio'] = req.ratio

  const r = await callMcp(auth, 'submit_video_generation', body, opts)
  if (!r.ok) return r
  const taskId = asString(r.data['task_id'])
  if (!taskId) return { ok: false, code: 'no_task_id', message: '上游未返回 task_id', raw: r.data }
  return {
    ok: true,
    data: {
      taskId,
      status: asString(r.data['status']) || 'submitted',
      model: asString(r.data['model']) || (body['model'] as string),
      durationSeconds: asNumber(r.data['duration']),
      resolution: asString(r.data['resolution']) || undefined,
    },
  }
}

/**
 * 查询视频任务。
 * ⚠ 实弹已知:status=succeeded 时仍可能 code=503「could not be prepared for delivery」,
 * 此时 outputUrl 为 null —— 视频在生成侧已完成,但交付层取不到地址。
 */
export async function mcodeQueryVideo(
  auth: McodeCallAuth,
  taskId: string,
  model: string = MCODE_VIDEO_MODEL_LEGACY,
  opts: McodeCallOptions = {},
): Promise<McodeResult<McodeVideoQuery>> {
  const r = await callMcp(auth, 'query_video_generation', { task_id: taskId, model }, opts)
  if (!r.ok) {
    // 503 交付层不可用:保留 task_id/status,不判成"生成失败"
    const raw = asRecord(r.raw)
    const status = asString(raw?.['status'])
    if (status === 'succeeded') {
      return {
        ok: true,
        data: { taskId, status, model, outputUrl: null, message: r.message },
      }
    }
    return { ok: false, code: r.code, message: r.message, raw: r.raw }
  }
  const url =
    asString(r.data['output_url']) ||
    asString(r.data['video_url']) ||
    asString(r.data['url']) ||
    null
  return {
    ok: true,
    data: {
      taskId,
      status: asString(r.data['status']) || 'unknown',
      model: asString(r.data['model']) || model,
      outputUrl: url,
      message: asString(r.data['message']) || undefined,
    },
  }
}

/** batch_text_to_video 的成片(实测唯一稳拿 URL 的通路) */
export interface McodeBatchVideoItem {
  outputUrl: string | null
  sourceUrl: string | null
  errorMsg: string
}

/**
 * legacy 批量文生视频(H2.3)。
 * 实弹要点:顶层 `code` 可能是 0 但 `message` 写 "all 1 failed";真正可用的是
 * `failed_items[].source_url`(可直连下载的 OSS mp4)。`success_items` 为空不代表没出片,
 * 因此本函数**不按 code 判死**,有 source_url 即视作拿到成片。
 */
export async function mcodeBatchTextToVideo(
  auth: McodeCallAuth,
  req: McodeVideoRequest,
  opts: McodeCallOptions = {},
): Promise<McodeResult<McodeBatchVideoItem[]>> {
  const body: Record<string, unknown> = {
    prompt_list: [req.prompt],
    model: req.model || MCODE_VIDEO_MODEL_LEGACY,
  }
  if (req.durationSeconds) body['duration'] = req.durationSeconds
  if (req.resolution) body['resolution'] = req.resolution
  if (req.ratio) body['ratio'] = req.ratio

  const r = await callMcp(auth, 'batch_text_to_video', body, opts)
  if (!r.ok) return r

  const items: McodeBatchVideoItem[] = []
  const push = (arr: unknown, success: boolean) => {
    if (!Array.isArray(arr)) return
    for (const it of arr) {
      const rec = asRecord(it)
      if (!rec) continue
      const src = asString(rec['source_url'])
      const out = asString(rec['output_url'])
      if (!src && !out && success) continue
      if (!src && !out) {
        // 失败项但无地址:仍记录原因,供调用方判断
        items.push({ outputUrl: null, sourceUrl: null, errorMsg: asString(rec['error_msg']) })
        continue
      }
      items.push({
        outputUrl: out || null,
        sourceUrl: src || null,
        errorMsg: asString(rec['error_msg']),
      })
    }
  }
  push(r.data['success_items'], true)
  push(r.data['failed_items'], false)

  const usable = items.filter(i => i.sourceUrl || i.outputUrl)
  if (usable.length === 0) {
    const msg = items.map(i => i.errorMsg).filter(Boolean).join(' | ') || asString(r.data['message']) || '未产出视频'
    return { ok: false, code: 'no_video', message: msg, raw: r.data }
  }
  return { ok: true, data: items }
}

// =============================================================================
// 积分与身份
// =============================================================================

export interface McodeCredits {
  totalRemaining: string
  purchasedRemaining: string
  freeRemaining: string
  groupId?: string
}

/** 读 agent 积分(op_credit_summary);这是"客户端里看到的积分"的唯一真相源 */
export async function mcodeGetCredits(
  auth: McodeCallAuth,
  opts: McodeCallOptions = {},
): Promise<McodeResult<McodeCredits>> {
  const doFetch = resolveFetch(opts)
  const url = `${baseUrl(auth)}${MCODE_MATRIX_PREFIX}/commerce/get_membership_info`
  try {
    const res = await doFetch(url, {
      method: 'POST',
      headers: buildHeaders(auth),
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
    })
    const json = (await res.json()) as unknown
    const rec = asRecord(json)
    const summary = asRecord(rec?.['op_credit_summary'])
    if (!summary) {
      return { ok: false, code: res.status, message: '上游未返回 op_credit_summary', raw: json }
    }
    return {
      ok: true,
      data: {
        totalRemaining: asString(summary['total_remaining_amount']) || '0',
        purchasedRemaining: asString(summary['purchased_remaining_amount']) || '0',
        freeRemaining: asString(summary['free_remaining_amount']) || '0',
        groupId: asString(rec?.['op_group_id']) || undefined,
      },
    }
  } catch (err) {
    return { ok: false, code: 'network', message: `读取积分失败:${(err as Error).message}` }
  }
}

/**
 * 解析企业组 id(op_group_id)。
 * 号池 secrets 里常没有这一列,而生成要用它做 X-Group-Id;动态取一次后进程内缓存,
 * 避免每次生成都多打一次身份端点。
 */
const groupIdCache = new Map<string, { groupId: string; at: number }>()
const GROUP_CACHE_TTL_MS = 10 * 60 * 1000

export async function mcodeResolveGroupId(
  auth: McodeCallAuth,
  opts: McodeCallOptions = {},
): Promise<string | null> {
  if (auth.groupId) return auth.groupId
  const cacheKey = `${auth.region ?? 'cn'}:${auth.token.slice(-8)}`
  const hit = groupIdCache.get(cacheKey)
  if (hit && Date.now() - hit.at < GROUP_CACHE_TTL_MS) return hit.groupId

  const doFetch = resolveFetch(opts)
  try {
    const res = await doFetch(`${baseUrl(auth)}${MCODE_MATRIX_PREFIX}/user/get_user_extra_info`, {
      method: 'POST',
      headers: buildHeaders(auth),
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
    })
    const json = (await res.json()) as unknown
    const rec = asRecord(json)
    let groupId = asString(rec?.['op_group_id'])
    if (!groupId) {
      const list = rec?.['workspaces']
      if (Array.isArray(list)) {
        for (const w of list) {
          const wr = asRecord(w)
          if (!wr) continue
          // 优先 selected 的 workspace
          if (wr['selected'] === true) {
            groupId = asString(wr['op_group_id'])
            if (groupId) break
          }
          if (!groupId) groupId = asString(wr['op_group_id'])
        }
      }
    }
    if (!groupId) return null
    groupIdCache.set(cacheKey, { groupId, at: Date.now() })
    return groupId
  } catch {
    return null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
