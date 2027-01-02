// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * R4 AI audio 子模块路由:TTS / ASR / 实时语音 WebSocket。
 *
 * 基于 DashScope CosyVoice(语音合成)、Paraformer / qwen3-asr(语音识别)。
 *
 * 环境变量:
 * - DASHSCOPE_API_KEY(阿里通义 DashScope API Key)
 *
 * 注册(server.ts):
 *   server.register(aiAudioRoutes, { prefix: '/api/ai' })
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { readFile } from 'node:fs/promises'
import { findUploadedFile } from '../services/upload-file-registry.js'
import { wsUpgradeRequiresCredential } from '../plugins/ws-helpers.js'
import { z } from 'zod'
import { checkAuth } from '../plugins/auth.js'
import { verifyAccessToken } from '@ihui/auth'
import { fileExtOf } from '@ihui/shared/utils/file-ext'
import { UPLOAD_AUDIO_EXTS } from '@ihui/shared/utils/upload-policy'
import { success, error } from '../utils/response.js'
import { fetchWithinDeadline, isDeadlineAbort } from '../utils/fetch-deadline.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import {
  chargeMediaPoints,
  ensureMediaPointsBalance,
  releaseMediaPointsHold,
} from '../services/media-billing.js'
import {
  assertPaidChannelRequestAllowed,
  isPaidChannelRequestAllowed,
  PaidChannelNotAuthorizedError,
  paidChannelDeniedResponse,
} from '../services/ai-paid-channel-policy.js'

// ============================================================================
// 通用工具
// ============================================================================

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 30_000,
): Promise<Response> {
  // G-814420(2026-09-29):旧写法在 fetch() resolve(= 响应头到达)时就走 finally{clearTimeout},
  // 于是 DashScope 发完 headers 之后停滞时,这条请求既没有 deadline 也不会被 abort —— await resp.json()
  // / arrayBuffer() 永久挂住该请求处理链。deadline 现在罩到响应体消费结束(见 utils/fetch-deadline.ts)。
  // label 刻意不带 url:audioUrl 是供应商签发的带签名参数的 OSS 地址,不得进错误文案(守门 67 同型)。
  return fetchWithinDeadline(url, options, { timeoutMs, label: 'ai-audio→DashScope 出站请求' })
}

// G-815411(2026-09-29):出站 deadline 的 abort(reason 带 label)不得被 `.catch(() => ({}))`
// 折叠成空对象 —— 旧形态「headers 200 + body 停滞 ⇒ data={}」把网络故障伪装成空结果
// (§5e 失败必须响;守门 134 同族:改了 0 行与改成功不得同形)。只有非 abort 的解析失败
// 保持旧折叠(只降级错误文案,不改成败判定)。
function readOutboundJson(resp: Response): Promise<unknown> {
  return resp.json().catch((e: unknown) => {
    if (isDeadlineAbort(e)) throw e
    return {}
  })
}

// abort 在响应体阶段浮出时,日志必须点名 label(响应文案里已带,日志再记一份结构化的)。
function logOutboundFailure(request: FastifyRequest, e: unknown): void {
  const info = isDeadlineAbort(e)
    ? { label: e.deadlineLabel, kind: 'deadline-abort' }
    : { kind: 'outbound-failure' }
  request.log.error({ ...info, err: (e as Error)?.message ?? String(e) }, 'ai-audio 出站请求失败')
}

const DASHSCOPE_BASE = process.env.DASHSCOPE_BASE ?? 'https://dashscope.aliyuncs.com/api/v1'

function dsHeaders(asyncMode = false): Record<string, string> {
  const key = process.env.DASHSCOPE_API_KEY
  const h: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  }
  if (asyncMode) h['X-DashScope-Async'] = 'enable'
  return h
}

function requireDsKey(reply: FastifyReply): string | null {
  const key = process.env.DASHSCOPE_API_KEY
  if (!key) {
    reply.status(503).send(error(503, 'DashScope 服务未配置'))
    return null
  }
  return key
}

// ============================================================================
// CosyVoice 音色列表(DashScope 不提供动态 list-voices 接口,使用预定义音色)
// ============================================================================

const COSYVOICE_VOICES = [
  {
    voice_id: 'longxiaochun',
    name: '龙小春',
    language: 'zh-CN',
    gender: 'male',
    description: '年轻男声,自然亲切',
  },
  {
    voice_id: 'longxiaoxia',
    name: '龙小夏',
    language: 'zh-CN',
    gender: 'female',
    description: '年轻女声,温柔甜美',
  },
  {
    voice_id: 'longlaotie',
    name: '龙老铁',
    language: 'zh-CN',
    gender: 'male',
    description: '中年男声,沉稳有力',
  },
  {
    voice_id: 'longyuan',
    name: '龙媛',
    language: 'zh-CN',
    gender: 'female',
    description: '成熟女声,优雅知性',
  },
  {
    voice_id: 'longshu',
    name: '龙书',
    language: 'zh-CN',
    gender: 'male',
    description: '书生男声,温文尔雅',
  },
  {
    voice_id: 'longcheng',
    name: '龙诚',
    language: 'zh-CN',
    gender: 'male',
    description: '播音男声,专业标准',
  },
  {
    voice_id: 'longwan',
    name: '龙婉',
    language: 'zh-CN',
    gender: 'female',
    description: '播音女声,字正腔圆',
  },
  {
    voice_id: 'longhua',
    name: '龙华',
    language: 'zh-CN',
    gender: 'male',
    description: '东北男声,幽默风趣',
  },
  {
    voice_id: 'longxiaobei',
    name: '龙小贝',
    language: 'zh-CN',
    gender: 'female',
    description: '童声女声,活泼可爱',
  },
]

// ============================================================================
// 支持的音频模型列表(TTS / ASR)
// ============================================================================

const AUDIO_MODELS = [
  {
    id: 'cosyvoice-v2',
    name: 'CosyVoice v2',
    type: 'tts',
    manufacturer: 'dashscope',
    sample_rate: 24000,
    description: 'DashScope CosyVoice v2 语音合成,支持多语言与多音色',
  },
  {
    id: 'cosyvoice-v1',
    name: 'CosyVoice v1',
    type: 'tts',
    manufacturer: 'dashscope',
    sample_rate: 24000,
    description: 'DashScope CosyVoice v1 语音合成',
  },
  {
    id: 'paraformer-v2',
    name: 'Paraformer v2',
    type: 'asr',
    manufacturer: 'dashscope',
    sample_rate: 16000,
    description: 'DashScope Paraformer v2 语音识别(异步任务模式)',
  },
  {
    id: 'paraformer-v1',
    name: 'Paraformer v1',
    type: 'asr',
    manufacturer: 'dashscope',
    sample_rate: 16000,
    description: 'DashScope Paraformer v1 语音识别',
  },
  {
    id: 'qwen3-asr',
    name: 'Qwen3-ASR',
    type: 'asr',
    manufacturer: 'dashscope',
    sample_rate: 16000,
    description: 'DashScope Qwen3-ASR 多模态语音识别(走多模态对话端点)',
  },
] as const

// ============================================================================
// 路由
// ============================================================================

export const aiAudioRoutes: FastifyPluginAsync = async (server) => {
  // P1 修复(2026-08-06):audio_base64 无上限 → 恶意请求可提交超大 JSON base64
  // 体撑爆内存(内存 DoS)。上限对齐上传接口的 25MB 音频(≈33.6MB base64)。
  const MAX_AUDIO_BASE64_LENGTH = Math.ceil((25 * 1024 * 1024) / 3) * 4
  const ttsBody = z.object({
    text: z.string(),
    voice_id: z.string().optional(),
    response_format: z
      .string()
      .regex(/^[a-z0-9]+$/, 'response_format 仅允许字母数字')
      .optional(),
    rate: z.string().optional(),
    volume: z.string().optional(),
    pitch: z.string().optional(),
    /** 聊天选中的具体语音模型；piper/edge 本地免费引擎按模型分流，其余付费外部语音零付费下拒绝。 */
    model: z.string().optional(),
    engine: z.enum(['auto', 'piper', 'edge']).optional(),
  })
  const mediaRecognizeBody = z.object({
    file_id: z.string().min(8).max(80),
    kind: z.enum(['asr', 'ocr']).optional(),
    model: z.string().optional(),
    language: z.string().max(16).optional(),
  })
  const asrBody = z.object({
    audio_url: z.string().optional(),
    audio_base64: z.string().max(MAX_AUDIO_BASE64_LENGTH).optional(),
    model: z.string().optional(),
    language: z.string().optional(),
    sample_rate: z.number().optional(),
  })
  const chatBody = z.object({
    text: z.string().optional(),
    audio_base64: z.string().max(MAX_AUDIO_BASE64_LENGTH).optional(),
    audio_url: z.string().optional(),
    voice_id: z.string().optional(),
    model: z.string().optional(),
    language: z.string().optional(),
    system_prompt: z.string().optional(),
  })
  const taskIdQuery = z.object({ task_id: z.string().optional() })
  const modelLanguageQuery = z.object({
    model: z.string().optional(),
    language: z.string().optional(),
  })
  const tokenQuery = z.object({ token: z.string().optional() })

  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    // WebSocket 路由在 handler 内部通过 query token 鉴权
    if (request.headers.upgrade === 'websocket') return
    if (!(await checkAuth(request, reply))) return
  })

  // ==========================================================================
  // 1. GET /audio/voices — CosyVoice 音色列表
  // ==========================================================================
  server.get('/audio/voices', async (_request, reply) => {
    reply.send(success({ voices: COSYVOICE_VOICES, count: COSYVOICE_VOICES.length }))
  })

  // ==========================================================================
  // 2. POST /audio/speech — TTS(免费 edge-tts 优先,无凭据也可用;DashScope 兜底)
  // ==========================================================================
  // 2026-12-21:语音合成分类重新在模型选择器开放,这里把 ai-service 已有的免费
  // edge-tts 通道(/api/voice/tts,零 key 零成本)接成第一优先;失败且配置了
  // DASHSCOPE_API_KEY 才回落原 CosyVoice 计费链路。语音模型档不再因缺 key 整类不可用。
  // 2026-10-28 DDoS P2:音频 base64 上限 ~33.3MB(zod MAX_AUDIO_BASE64_LENGTH),显式放开脱离全局 2MiB,
  // 使 zod 校验先于 Fastify 413 生效。
  server.post('/audio/speech', { bodyLimit: 34 * 1024 * 1024 }, async (request, reply) => {
    const parsed = ttsBody.safeParse(request.body)
    if (!parsed.success || !parsed.data.text?.trim()) {
      reply.status(400).send(error(400, '请提供 text'))
      return
    }
    const body = parsed.data
    const fmt = (body.response_format ?? 'mp3').toLowerCase()
    const requestedModel = (body.model ?? '').trim().toLowerCase()
    const isLocalFreeModel =
      !requestedModel ||
      requestedModel.includes('piper') ||
      requestedModel.includes('edge') ||
      requestedModel.includes('xiaoxiao')
    if (!isLocalFreeModel) {
      reply
        .status(400)
        .send(
          error(
            400,
            `语音模型「${body.model}」未接入零付费通道，请选用本地 Piper 或 Edge 免费语音模型`,
          ),
        )
      return
    }

    // 1) 免费本地语音：piper（完全离线，零 key 零成本）或 edge-tts（免费在线），
    //    不再把所有语音模型都固定成 edge 晓晓；engine 由所选模型或显式参数决定。
    const edgeVoiceMap: Record<string, string> = {
      longxiaochun: 'zh-CN-YunxiNeural',
      longxiaoxia: 'zh-CN-XiaoxiaoNeural',
      longlaotie: 'zh-CN-YunyangNeural',
      longyuan: 'zh-CN-XiaoxiaoNeural',
      longshu: 'zh-CN-YunxiNeural',
    }
    const edgeVoice = edgeVoiceMap[body.voice_id ?? ''] ?? 'zh-CN-XiaoxiaoNeural'
    const freeEngine = body.engine ?? (requestedModel.includes('piper') ? 'piper' : 'edge')
    let freeError = ''
    try {
      // 2027-01-02:免费 TTS 不需要用户身份,统一走系统内部票调用 ai-service。
      // 之前透传用户 Bearer 时,非 ai-service aud 的令牌会被 /api/voice/tts 判 401,
      // 用户侧看到"免费语音通道 status=401";传 null 由 aiServiceFetch 注入系统票。
      const freeResp = await aiServiceFetch(null, '/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: body.text,
          voice: edgeVoice,
          rate: '+0%',
          engine: freeEngine === 'auto' ? 'auto' : freeEngine,
        }),
      })
      const freeCt = freeResp.headers.get('content-type') ?? ''
      if (freeResp.ok && freeCt.includes('audio')) {
        const buf = Buffer.from(await freeResp.arrayBuffer())
        const isWav = freeCt.includes('wav')
        reply.header('Content-Type', isWav ? 'audio/wav' : 'audio/mpeg')
        reply.header(
          'Content-Disposition',
          `attachment; filename="speech.${isWav ? 'wav' : 'mp3'}"`,
        )
        reply.header(
          'X-TTS-Engine',
          freeResp.headers.get('x-tts-engine') || (isWav ? 'piper-local' : 'edge-tts'),
        )
        reply.send(buf)
        return
      }
      freeError = `status=${freeResp.status}`
    } catch (e) {
      freeError = (e as Error)?.message ?? String(e)
    }

    // 2) DashScope CosyVoice 兜底(仅在配置了 key 时)
    if (!process.env.DASHSCOPE_API_KEY) {
      reply
        .status(502)
        .send(error(502, `语音合成暂不可用（免费语音通道 ${freeError || '无响应'}）`))
      return
    }
    if (!requireDsKey(reply)) return
    try {
      await assertPaidChannelRequestAllowed(request, 'dashscope', 'cosyvoice-v2')
    } catch (e) {
      if (e instanceof PaidChannelNotAuthorizedError) {
        return reply
          .status(403)
          .send(
            paidChannelDeniedResponse(
              e.providerCode ?? 'dashscope',
              e.modelId ?? 'cosyvoice-v2',
              e.message,
            ),
          )
      }
      throw e
    }
    // 官方 CosyVoice-v2 按字符计费 2 元/万字符（汉字计 2 字符）：500 字上限成本约 20 分，
    // 对应 60 分/次定价仍保留 3 倍毛利；免费 edge-tts 通道不受此限制。
    if (body.text.length > 500) {
      reply.status(400).send(error(400, '付费语音合成文本最多 500 字，请缩短后重试'))
      return
    }
    if (!(await ensureMediaPointsBalance(request, reply, 'cosyvoice-v2', 'audio', 1))) return
    const parameters: Record<string, unknown> = { text_type: 'PlainText' }
    if (body.rate) parameters.rate = body.rate
    if (body.volume) parameters.volume = body.volume
    if (body.pitch) parameters.pitch = body.pitch

    const payload = {
      model: 'cosyvoice-v2',
      input: { text: body.text, voice: body.voice_id ?? 'longxiaochun' },
      parameters,
    }

    try {
      const resp = await fetchWithTimeout(
        `${DASHSCOPE_BASE}/services/aigc/text2audio/audio-synthesis`,
        { method: 'POST', headers: dsHeaders(), body: JSON.stringify(payload) },
        120_000,
      )
      const contentType = resp.headers.get('content-type') ?? ''

      // 音频二进制直返
      if (contentType.includes('audio') || contentType.includes('octet-stream')) {
        const buf = Buffer.from(await resp.arrayBuffer())
        await chargeMediaPoints(request, 'cosyvoice-v2', 'audio', 1, request.id)
        reply.header('Content-Type', `audio/${fmt}`)
        reply.header('Content-Disposition', `attachment; filename="speech.${fmt}"`)
        reply.send(buf)
        return
      }

      // JSON 响应(可能为异步任务或错误)。G-815411:!resp.ok 在读 body 之前判;
      // 成功分支的 abort 不再被折叠成空结果(读失败必须响,不得伪装成空数据)。
      if (!resp.ok) {
        await releaseMediaPointsHold(request)
        const data = await resp.json().catch(() => ({}))
        const msg = (data as { message?: string }).message ?? `TTS 请求失败 ${resp.status}`
        reply.status(502).send(error(502, `语音合成失败: ${msg}`))
        return
      }
      const data = await readOutboundJson(resp)
      const output = (data as { output?: { task_id?: string; task_status?: string } }).output ?? {}
      if (output.task_id) {
        await chargeMediaPoints(request, 'cosyvoice-v2', 'audio', 1, request.id)
        reply.send(success({ task_id: output.task_id, status: output.task_status ?? 'PENDING' }))
        return
      }
      await releaseMediaPointsHold(request)
      reply.status(502).send(error(502, '语音合成未返回音频数据'))
    } catch (e) {
      await releaseMediaPointsHold(request)
      logOutboundFailure(request, e)
      const msg =
        (e as Error).name === 'AbortError' ? '语音合成超时,请缩短文本后重试' : (e as Error).message
      reply.status(502).send(error(502, `语音合成异常: ${msg}`))
    }
  })

  // ==========================================================================
  // 3. POST /audio/recognize — ASR(DashScope Paraformer / qwen3-asr)
  // ==========================================================================
  // 2026-10-28 DDoS P2:音频 base64 上限 ~33.3MB(zod MAX_AUDIO_BASE64_LENGTH),显式放开脱离全局 2MiB,
  // 使 zod 校验先于 Fastify 413 生效。
  server.post('/audio/recognize', { bodyLimit: 34 * 1024 * 1024 }, async (request, reply) => {
    const parsed = asrBody.safeParse(request.body)
    if (!parsed.success || (!parsed.data.audio_url && !parsed.data.audio_base64)) {
      reply.status(400).send(error(400, '请提供 audio_url 或 audio_base64'))
      return
    }
    const body = parsed.data
    const model = (body.model ?? 'paraformer-v2').trim()
    const paidProvider = model.toLowerCase() === 'gemini-transcribe-1' ? 'gemini' : 'dashscope'
    try {
      await assertPaidChannelRequestAllowed(request, paidProvider, model)
    } catch (e) {
      if (e instanceof PaidChannelNotAuthorizedError) {
        return reply
          .status(403)
          .send(
            paidChannelDeniedResponse(
              e.providerCode ?? paidProvider,
              e.modelId ?? model,
              e.message,
            ),
          )
      }
      throw e
    }

    // Gemini Transcribe（2026-12-18）：谷歌原生 generateContent + 账号池 key + 出站代理；
    // 免费额度 300 次/天，429/上游故障自动回落本机 faster-whisper（见 services/gemini-transcribe.ts）。
    // 不依赖 DASHSCOPE_API_KEY，也不在 requireDsKey 前置拦截之内。
    if (model.toLowerCase() === 'gemini-transcribe-1') {
      if (!(await ensureMediaPointsBalance(request, reply, 'gemini-transcribe-1', 'audio', 1))) {
        return
      }
      const gemini = await import('../services/gemini-transcribe.js')
      try {
        const result = await gemini.transcribeWithGemini({
          model: 'gemini-transcribe-1',
          audioBase64: body.audio_base64,
          audioUrl: body.audio_url,
          language: body.language,
          timeoutMs: 120_000,
        })
        await chargeMediaPoints(request, 'gemini-transcribe-1', 'audio', 1, request.id)
        reply.send(
          success({
            transcription: result.text,
            model: 'gemini-transcribe-1',
            language: result.language ?? body.language ?? '',
            engine: result.engine,
            audio_url: body.audio_url ?? '',
          }),
        )
      } catch (e) {
        logOutboundFailure(request, e)
        const status =
          e instanceof gemini.TranscribeError && e.status >= 400 && e.status < 600 ? e.status : 502
        const msg = (e as Error).message || '语音识别失败'
        reply.status(status).send(error(status, `语音识别失败: ${msg}`))
      }
      return
    }

    if (!requireDsKey(reply)) return
    if (!(await ensureMediaPointsBalance(request, reply, 'paraformer-v2', 'audio', 1))) return
    const audioRef = body.audio_url ?? `data:audio/wav;base64,${body.audio_base64}`

    // qwen3-asr 走多模态对话端点
    if (model.startsWith('qwen3-asr')) {
      const asrOptions: Record<string, unknown> = { enable_lid: true, enable_itn: false }
      if (body.language) asrOptions.language = body.language
      const payload = {
        model,
        input: {
          messages: [
            { role: 'system', content: [{ text: '' }] },
            { role: 'user', content: [{ audio: audioRef }] },
          ],
        },
        parameters: { asr_options: asrOptions },
      }
      try {
        const resp = await fetchWithTimeout(
          `${DASHSCOPE_BASE}/services/aigc/multimodal-generation/generation`,
          { method: 'POST', headers: dsHeaders(), body: JSON.stringify(payload) },
          120_000,
        )
        // G-815411:!resp.ok 先判;成功分支 abort 不折叠成空结果
        if (!resp.ok) {
          const data = await resp.json().catch(() => ({}))
          const msg = (data as { message?: string }).message ?? '语音识别请求失败'
          reply.status(502).send(error(502, `语音识别失败: ${msg}`))
          return
        }
        const data = await readOutboundJson(resp)
        const output =
          (
            data as {
              output?: { choices?: Array<{ message?: { content?: Array<{ text?: string }> } }> }
              request_id?: string
            }
          ).output ?? {}
        let transcription = ''
        const choices = output.choices ?? []
        if (choices.length > 0) {
          const contentList = choices[0]?.message?.content ?? []
          for (const item of contentList) {
            if (item.text) transcription += item.text
          }
        }
        await chargeMediaPoints(request, model, 'audio', 1, request.id)
        reply.send(
          success({
            transcription,
            model,
            audio_url: body.audio_url ?? '',
            request_id: (data as { request_id?: string }).request_id ?? '',
          }),
        )
      } catch (e) {
        logOutboundFailure(request, e)
        const msg = (e as Error).name === 'AbortError' ? '语音识别超时' : (e as Error).message
        reply.status(502).send(error(502, `语音识别异常: ${msg}`))
      }
      return
    }

    // Paraformer-v2 走专用 ASR 端点(异步任务模式)
    const parameters: Record<string, unknown> = { sample_rate: body.sample_rate ?? 16000 }
    if (body.language) parameters.language_hints = [body.language]
    const payload = {
      model,
      input: { file_urls: [audioRef] },
      parameters,
    }
    try {
      const resp = await fetchWithTimeout(
        `${DASHSCOPE_BASE}/services/audio/asr/transcription`,
        { method: 'POST', headers: dsHeaders(true), body: JSON.stringify(payload) },
        120_000,
      )
      // G-815411:!resp.ok 先判;成功分支 abort 不折叠成空结果
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}))
        const msg = (data as { message?: string }).message ?? 'ASR 请求失败'
        reply.status(502).send(error(502, `语音识别失败: ${msg}`))
        return
      }
      const data = await readOutboundJson(resp)
      const output =
        (
          data as {
            output?: {
              task_id?: string
              task_status?: string
              results?: Array<{ transcription_text?: string }>
            }
            request_id?: string
          }
        ).output ?? {}
      const results = output.results ?? []
      if (results.length > 0) {
        const transcripts = results.map((r) => ({ transcription: r.transcription_text ?? '' }))
        await chargeMediaPoints(request, model, 'audio', 1, request.id)
        reply.send(
          success({
            results: transcripts,
            request_id: (data as { request_id?: string }).request_id ?? '',
          }),
        )
        return
      }
      const taskId = output.task_id
      if (taskId) {
        // 轮询一次(快速任务)
        try {
          const pollResp = await fetchWithTimeout(
            `${DASHSCOPE_BASE}/tasks/${taskId}`,
            { method: 'GET', headers: dsHeaders() },
            60_000,
          )
          // G-815411:poll 完全无守卫的这一格补上 —— !ok 先判,成功分支 abort 不折叠
          if (!pollResp.ok) {
            const pollErr = await pollResp.json().catch(() => ({}))
            const msg =
              (pollErr as { message?: string }).message ?? `任务查询失败 ${pollResp.status}`
            reply.status(502).send(error(502, `语音识别失败: ${msg}`))
            return
          }
          const pollData = await readOutboundJson(pollResp)
          const pollOutput =
            (
              pollData as {
                output?: {
                  task_status?: string
                  results?: Array<{ transcription_text?: string }>
                  message?: string
                }
                request_id?: string
              }
            ).output ?? {}
          const status = pollOutput.task_status ?? ''
          if (status === 'SUCCEEDED') {
            const transcripts = (pollOutput.results ?? []).map((r) => ({
              transcription: r.transcription_text ?? '',
            }))
            await chargeMediaPoints(request, model, 'audio', 1, request.id)
            reply.send(
              success({
                task_id: taskId,
                status: 'SUCCEEDED',
                results: transcripts,
                request_id: (pollData as { request_id?: string }).request_id ?? '',
              }),
            )
            return
          }
          if (status === 'FAILED') {
            reply.status(502).send(error(502, `语音识别失败: ${pollOutput.message ?? '未知错误'}`))
            return
          }
          await chargeMediaPoints(request, model, 'audio', 1, request.id)
          reply.send(
            success({ task_id: taskId, status, msg: '任务处理中,请稍后使用 task_id 查询结果' }),
          )
        } catch (e) {
          if (isDeadlineAbort(e)) {
            // G-815411:poll 的 deadline abort 不得被读成「任务处理中」(把网络故障伪装成空结果)
            logOutboundFailure(request, e)
            reply.status(502).send(error(502, `语音识别失败: ${(e as Error).message}`))
            return
          }
          reply.send(
            success({
              task_id: taskId,
              status: output.task_status ?? '',
              msg: '任务处理中,请稍后使用 task_id 查询结果',
            }),
          )
        }
        return
      }
      reply.status(502).send(error(502, '语音识别未返回结果'))
    } catch (e) {
      logOutboundFailure(request, e)
      const msg = (e as Error).name === 'AbortError' ? '语音识别超时' : (e as Error).message
      reply.status(502).send(error(502, `语音识别异常: ${msg}`))
    }
  })

  // ==========================================================================
  // 4. POST /audio/chat — 语音对话(语音/文本输入 → AI 回复)
  // ==========================================================================
  // 2026-10-28 DDoS P2:音频 base64 上限 ~33.3MB(zod MAX_AUDIO_BASE64_LENGTH),显式放开脱离全局 2MiB,
  // 使 zod 校验先于 Fastify 413 生效。
  server.post('/audio/chat', { bodyLimit: 34 * 1024 * 1024 }, async (request, reply) => {
    if (!requireDsKey(reply)) return
    if (!(await ensureMediaPointsBalance(request, reply, 'paraformer-v2', 'audio', 1))) return
    const parsed = chatBody.safeParse(request.body)
    const body = parsed.success ? parsed.data : {}
    let userText = body?.text
    const chatModel = body?.model ?? 'qwen-turbo'

    // 1) 音频输入先做 ASR（平台 DashScope Key 属付费通道，先过管理员授权门）
    if (!userText && (body?.audio_base64 || body?.audio_url)) {
      if (!(await isPaidChannelRequestAllowed(request, 'dashscope', 'paraformer-v2'))) {
        return reply.status(403).send(paidChannelDeniedResponse('dashscope', 'paraformer-v2'))
      }
      const audioRef = body.audio_url ?? `data:audio/wav;base64,${body.audio_base64}`
      const lang = body?.language?.split('-')[0]
      const asrPayload = {
        model: 'paraformer-v2',
        input: { file_urls: [audioRef] },
        parameters: { sample_rate: 16000, ...(lang ? { language_hints: [lang] } : {}) },
      }
      try {
        const asrResp = await fetchWithTimeout(
          `${DASHSCOPE_BASE}/services/audio/asr/transcription`,
          { method: 'POST', headers: dsHeaders(true), body: JSON.stringify(asrPayload) },
          120_000,
        )
        // G-815411:ASR 前置完全无守卫的这一格补上 —— !ok 先判,成功分支 abort 不折叠
        if (!asrResp.ok) {
          const asrErr = await asrResp.json().catch(() => ({}))
          const msg = (asrErr as { message?: string }).message ?? `ASR 请求失败 ${asrResp.status}`
          logOutboundFailure(request, new Error(`ASR ${asrResp.status}: ${msg}`))
          reply.status(502).send(error(502, `语音识别失败: ${msg}`))
          return
        }
        const asrData = await readOutboundJson(asrResp)
        const asrOutput =
          (asrData as { output?: { results?: Array<{ transcription_text?: string }> } }).output ??
          {}
        const results = asrOutput.results ?? []
        if (results.length > 0) userText = results[0]?.transcription_text ?? ''
      } catch (e) {
        if (isDeadlineAbort(e)) {
          // G-815411:abort 不得被读成「语音识别未获取到有效文本」(网络故障伪装成用户输入问题)
          logOutboundFailure(request, e)
          reply.status(502).send(error(502, `语音识别异常: ${(e as Error).message}`))
          return
        }
        /* 其余失败保持旧忽略行为,后续校验 userText */
      }
      if (!userText) {
        reply.status(400).send(error(400, '语音识别未获取到有效文本'))
        return
      }
    }

    if (!userText) {
      reply.status(400).send(error(400, '请提供 text 或 audio 输入'))
      return
    }

    // 2) AI 对话（DashScope 文本模型同样受付费通道授权门约束）
    if (!(await isPaidChannelRequestAllowed(request, 'dashscope', chatModel))) {
      return reply.status(403).send(paidChannelDeniedResponse('dashscope', chatModel))
    }
    const systemMsg = body?.system_prompt ?? '你是一个智能助手,请简洁明了地回答用户的问题.'
    const chatPayload = {
      model: chatModel,
      input: {
        messages: [
          { role: 'system', content: systemMsg },
          { role: 'user', content: userText },
        ],
      },
    }
    let aiReply = ''
    try {
      const resp = await fetchWithTimeout(
        `${DASHSCOPE_BASE}/services/aigc/text-generation/generation`,
        { method: 'POST', headers: dsHeaders(), body: JSON.stringify(chatPayload) },
        60_000,
      )
      // G-815411:!resp.ok 先判;成功分支 abort 不折叠成空结果
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}))
        const msg = (data as { message?: string }).message ?? '对话请求失败'
        reply.status(502).send(error(502, `AI对话失败: ${msg}`))
        return
      }
      const data = await readOutboundJson(resp)
      const output =
        (
          data as {
            output?: { choices?: Array<{ message?: { content?: string } }>; text?: string }
          }
        ).output ?? {}
      const choices = output.choices ?? []
      aiReply = choices.length > 0 ? (choices[0]?.message?.content ?? '') : (output.text ?? '')
    } catch (e) {
      logOutboundFailure(request, e)
      const msg = (e as Error).name === 'AbortError' ? 'AI 对话超时' : (e as Error).message
      reply.status(502).send(error(502, `AI对话异常: ${msg}`))
      return
    }
    if (!aiReply) {
      reply.status(502).send(error(502, 'AI未返回有效回复'))
      return
    }

    // 3) 返回文本回复(客户端可再调用 /audio/speech 合成语音)
    await chargeMediaPoints(request, 'paraformer-v2', 'audio', 1, request.id)
    reply.send(
      success({
        user_text: userText,
        ai_text: aiReply,
        voice_id: body?.voice_id ?? 'longxiaochun',
        model: body?.model ?? 'qwen-turbo',
        msg: 'AI回复已生成,音频文件通过 /audio/speech 接口获取',
      }),
    )
  })

  // ==========================================================================
  // 5. GET /audio/download — 按 task_id 下载异步 TTS 音频
  // ==========================================================================
  server.get('/audio/download', async (request, reply) => {
    if (!requireDsKey(reply)) return
    if (!(await isPaidChannelRequestAllowed(request, 'dashscope', 'cosyvoice-v2'))) {
      return reply.status(403).send(paidChannelDeniedResponse('dashscope', 'cosyvoice-v2'))
    }
    const { task_id } = taskIdQuery.parse(request.query)
    if (!task_id) {
      reply.status(400).send(error(400, '请提供 task_id'))
      return
    }
    try {
      const resp = await fetchWithTimeout(
        `${DASHSCOPE_BASE}/tasks/${task_id}`,
        { method: 'GET', headers: dsHeaders() },
        30_000,
      )
      // G-815411:完全无守卫的这一格补上 —— !ok 先判,成功分支 abort 不折叠成空结果
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}))
        const msg = (errData as { message?: string }).message ?? `任务查询失败 ${resp.status}`
        reply.status(502).send(error(502, `下载音频异常: ${msg}`))
        return
      }
      const data = await readOutboundJson(resp)
      const output =
        (
          data as {
            output?: {
              task_status?: string
              results?: Array<{ url?: string }>
              audio?: { url?: string }
              message?: string
            }
          }
        ).output ?? {}
      const status = output.task_status ?? 'UNKNOWN'
      if (status === 'SUCCEEDED') {
        const results = output.results ?? []
        let audioUrl = ''
        for (const r of results) {
          if (r.url) {
            audioUrl = r.url
            break
          }
        }
        if (!audioUrl) audioUrl = output.audio?.url ?? ''
        if (audioUrl) {
          const audioResp = await fetchWithTimeout(audioUrl, {}, 120_000)
          const buf = Buffer.from(await audioResp.arrayBuffer())
          reply.header('Content-Type', 'audio/mp3')
          reply.header('Content-Disposition', 'attachment; filename="speech.mp3"')
          reply.send(buf)
          return
        }
        reply.status(404).send(error(404, '音频文件URL未找到'))
        return
      }
      if (status === 'FAILED') {
        reply.status(502).send(error(502, `任务失败: ${output.message ?? '未知错误'}`))
        return
      }
      reply.send(success({ task_id, status, msg: '任务处理中' }))
    } catch (e) {
      logOutboundFailure(request, e)
      const msg = (e as Error).name === 'AbortError' ? '下载音频超时' : (e as Error).message
      reply.status(502).send(error(502, `下载音频异常: ${msg}`))
    }
  })

  // ==========================================================================
  // 6. POST /audio/upload — 上传音频文件做 ASR
  // ==========================================================================
  // 2026-10-28 DDoS P2:音频文件上传上限 25MB(multipart,handler 内 AUDIO_MAX_SIZE 精确闸),
  // 显式放开脱离全局 2MiB。
  server.post('/audio/upload', { bodyLimit: 26 * 1024 * 1024 }, async (request, reply) => {
    if (!requireDsKey(reply)) return
    const file = await request.file()
    if (!file) {
      reply.status(400).send(error(400, '请上传音频文件'))
      return
    }
    // 2026-07-24 安全加固:音频文件类型校验 + 大小限制(防 CWE-434)
    const AUDIO_MAX_SIZE = 25 * 1024 * 1024 // 25MB(DashScope ASR 限制)
    const AUDIO_ALLOWED_EXTS = [...UPLOAD_AUDIO_EXTS].map((ext) => '.' + ext)
    const filename = file.filename ?? 'audio.wav'
    const ext = `.${fileExtOf(filename)}`
    if (!AUDIO_ALLOWED_EXTS.includes(ext)) {
      reply.status(400).send(error(400, `仅支持音频格式: ${AUDIO_ALLOWED_EXTS.join(', ')}`))
      return
    }
    // P1 修复(2026-08-06):原实现先 file.toBuffer() 全量读入内存再校验大小,
    // 超大文件已被完整缓冲后才被拒绝 → 内存 DoS。改为流式读取并限制总量。
    const chunks: Buffer[] = []
    let totalBytes = 0
    for await (const chunk of file.file) {
      totalBytes += chunk.length
      if (totalBytes > AUDIO_MAX_SIZE) {
        file.file.resume() // 排空剩余流,避免连接悬挂
        reply.status(400).send(error(400, '音频文件不能超过 25MB'))
        return
      }
      chunks.push(chunk)
    }
    const buf = Buffer.concat(chunks)
    const audioBase64 = buf.toString('base64')
    const { model: qsModel, language } = modelLanguageQuery.parse(request.query)
    const model = qsModel ?? 'paraformer-v2'
    if (!(await isPaidChannelRequestAllowed(request, 'dashscope', model))) {
      return reply.status(403).send(paidChannelDeniedResponse('dashscope', model))
    }

    const audioRef = `data:audio/wav;base64,${audioBase64}`
    const parameters: Record<string, unknown> = { sample_rate: 16000 }
    if (language) parameters.language_hints = [language]
    const payload = {
      model,
      input: { file_urls: [audioRef] },
      parameters,
    }
    try {
      const resp = await fetchWithTimeout(
        `${DASHSCOPE_BASE}/services/audio/asr/transcription`,
        { method: 'POST', headers: dsHeaders(true), body: JSON.stringify(payload) },
        120_000,
      )
      // G-815411:!resp.ok 先判;成功分支 abort 不折叠成空结果
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}))
        const msg = (data as { message?: string }).message ?? 'ASR 请求失败'
        reply.status(502).send(error(502, `语音识别失败: ${msg}`))
        return
      }
      const data = await readOutboundJson(resp)
      const output =
        (
          data as {
            output?: { task_id?: string; results?: Array<{ transcription_text?: string }> }
          }
        ).output ?? {}
      const results = output.results ?? []
      if (results.length > 0) {
        const transcripts = results.map((r) => ({ transcription: r.transcription_text ?? '' }))
        reply.send(success({ results: transcripts }))
        return
      }
      if (output.task_id) {
        reply.send(success({ task_id: output.task_id, status: 'PENDING', msg: '任务处理中' }))
        return
      }
      reply.status(502).send(error(502, '语音识别未返回结果'))
    } catch (e) {
      logOutboundFailure(request, e)
      const msg = (e as Error).name === 'AbortError' ? '语音识别超时' : (e as Error).message
      reply.status(502).send(error(502, `语音识别异常: ${msg}`))
    }
  })

  // ==========================================================================
  // 6.1 POST /media/recognize — 聊天附件本地 ASR / OCR（按 fileId 取回，零付费）
  // ==========================================================================
  // Web/RN/小程序上传附件后已拿到 fileId；这里按登记归属读取原始字节，再转给
  // ai-service 的本地 SenseVoice（/api/voice/stt）或 RapidOCR（/api/voice/ocr）。
  // 不经公网下载用户给的 URL（防 SSRF），也不要求客户端直接持有 ai-service 鉴权。
  server.post('/media/recognize', { bodyLimit: 64 * 1024 }, async (request, reply) => {
    const parsed = mediaRecognizeBody.safeParse(request.body)
    if (!parsed.success) {
      reply.status(400).send(error(400, '请提供有效的 file_id'))
      return
    }
    const userId = request.userId
    if (!userId) {
      reply.status(401).send(error(401, '请先登录'))
      return
    }
    const record = findUploadedFile(parsed.data.file_id)
    if (!record || record.ownerId !== userId) {
      reply.status(404).send(error(404, '附件不存在或无权读取'))
      return
    }
    const nameLower = record.name.toLowerCase()
    const mimeLower = record.mimeType.toLowerCase()
    const kind =
      parsed.data.kind ??
      (mimeLower.startsWith('image/') || /\.(png|jpe?g|webp|bmp|tiff?|gif)$/.test(nameLower)
        ? 'ocr'
        : 'asr')
    const maxBytes = kind === 'ocr' ? 32 * 1024 * 1024 : 25 * 1024 * 1024
    if (record.size > maxBytes) {
      reply
        .status(413)
        .send(
          error(
            413,
            `${kind === 'ocr' ? '图片' : '音频'}超过 ${Math.floor(maxBytes / (1024 * 1024))}MB 上限`,
          ),
        )
      return
    }
    const bytes = await readFile(record.storedPath)
    if (bytes.length === 0) {
      reply.status(422).send(error(422, '附件内容为空'))
      return
    }
    const fd = new FormData()
    const blobType = record.mimeType || (kind === 'ocr' ? 'image/png' : 'application/octet-stream')
    fd.append(
      'file',
      new Blob([new Uint8Array(bytes)], { type: blobType }),
      record.name || (kind === 'ocr' ? 'image.png' : 'audio.wav'),
    )
    if (kind === 'asr' && parsed.data.language) fd.append('language', parsed.data.language)
    const aiPath = kind === 'ocr' ? '/api/voice/ocr' : '/api/voice/stt'
    try {
      const resp = await aiServiceFetch(null, aiPath, {
        method: 'POST',
        body: fd,
        timeoutMs: 120_000,
      })
      const data = (await resp.json().catch(() => ({}))) as {
        text?: string
        model?: string
        engine?: string
        stub?: boolean
        layout?: string
        detail?: string
        message?: string
      }
      if (!resp.ok) {
        const detail = data.detail || data.message || `本地识别失败（${resp.status}）`
        const status = resp.status === 400 || resp.status === 422 ? resp.status : 502
        reply.status(status).send(error(status, detail))
        return
      }
      const text = (data.text ?? '').trim()
      if (!text) {
        reply.status(422).send(error(422, kind === 'ocr' ? '未识别到文字' : '未识别到语音内容'))
        return
      }
      reply.send(
        success({
          kind,
          text,
          model: data.model ?? parsed.data.model ?? '',
          engine: data.engine ?? (kind === 'ocr' ? 'rapidocr' : 'sensevoice'),
          ...(data.stub === true ? { stub: true } : {}),
          ...(data.layout ? { layout: data.layout } : {}),
        }),
      )
    } catch (e) {
      logOutboundFailure(request, e)
      const msg = (e as Error).name === 'AbortError' ? '本地识别超时' : (e as Error).message
      reply.status(502).send(error(502, `本地识别异常: ${msg}`))
    }
  })

  // ==========================================================================
  // 7. GET /audio/models — 支持的音频模型列表(TTS / ASR)
  // ==========================================================================
  server.get('/audio/models', async (_request, reply) => {
    reply.send(success({ models: AUDIO_MODELS, count: AUDIO_MODELS.length }))
  })

  // ==========================================================================
  // 8. GET /audio/health — 音频服务健康检查
  // ==========================================================================
  server.get('/audio/health', async (_request, reply) => {
    const dashscopeConfigured = Boolean(process.env.DASHSCOPE_API_KEY)
    reply.send(
      success({
        status: dashscopeConfigured ? 'ok' : 'degraded',
        service: 'ai-audio',
        dashscope_configured: dashscopeConfigured,
        models_count: AUDIO_MODELS.length,
      }),
    )
  })

  // ==========================================================================
  // 9. WS /audio/realtime — 实时语音识别 WebSocket（引导至 /ws/realtime/pcm）
  // ==========================================================================
  server.get(
    '/audio/realtime',
    { websocket: true, preValidation: wsUpgradeRequiresCredential() },
    (socket, request) => {
      const { token } = tokenQuery.parse(request.query)
      if (!token) {
        socket.close(4001, '缺少 token')
        return
      }
      ;(async () => {
        try {
          await verifyAccessToken(token)
        } catch {
          socket.close(4003, 'token 无效')
          return
        }
        socket.send(
          JSON.stringify({
            type: 'websocket_connected',
            content:
              'WebSocket 连接已建立。实时语音识别请使用 /ws/realtime/pcm 端点（支持二进制 PCM 流式 ASR + TTS 输出）。',
            redirect: '/ws/realtime/pcm',
            alternatives: {
              http_asr: 'POST /api/ai/audio/recognize （非流式 ASR）',
              http_tts: 'POST /api/ai/audio/speech （非流式 TTS）',
            },
          }),
        )
        socket.on('message', (data: Buffer) => {
          const text = data.toString()
          if (text === 'ping') {
            socket.send('pong')
            return
          }
          try {
            const msg = JSON.parse(text)
            if (msg.command === 'end' || msg.command === 'close') {
              socket.send(JSON.stringify({ type: 'system', content: '连接已主动关闭' }))
              socket.close()
              return
            }
          } catch {
            /* 非 JSON 文本,忽略 */
          }
          // 引导用户到 /ws/realtime/pcm
          socket.send(
            JSON.stringify({
              type: 'redirect',
              content: '请使用 /ws/realtime/pcm 端点进行实时语音识别',
              endpoint: '/ws/realtime/pcm',
              protocol: '二进制 PCM 帧 + JSON 控制消息',
            }),
          )
        })
      })()
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
