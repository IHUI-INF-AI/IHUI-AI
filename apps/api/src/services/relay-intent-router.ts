// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 意图路由分类器(2026-12-20 立,对标 Magpie intent routing「小模型读每轮,简单给便宜模型」)。
 *
 * 定位:路由组策略 `intent` 的判定核。纯函数、零额外调用、零延迟 —— 用确定性特征
 * (代码块/推理关键词/长度/公式/多问等)给本轮用户输入打分,分低走便宜成员、分高走主力成员。
 * 以后要接「真·小模型分类」,只需替换 classifyIntent 的实现,判据仍只此一处。
 */

export type IntentTier = 'simple' | 'complex'

export type IntentClassifySource = 'rules' | 'builtin_small_model' | 'small_model'

export interface IntentVerdict {
  tier: IntentTier
  score: number
  /** 命中的特征名(排障/审计用) */
  signals: string[]
  /** 判定来源：内置规则 / 内置小模型加权 / 外部小模型 */
  source?: IntentClassifySource
  /** 外部小模型名（source=small_model 才有） */
  model?: string
}

interface PatternRule {
  label: string
  weight: number
  re: RegExp
}

const COMPLEX_RULES: readonly PatternRule[] = [
  {
    label: '代码/编程',
    weight: 2,
    re: /```|`[^`\n]+`|\b(?:function|class|const|let|import|SELECT|def|async|await)\b|写(?:一?个|段)?(?:代码|函数|脚本|程序|正则|SQL)|代码|函数|脚本|编程|接口|数据库/i,
  },
  {
    label: '推理/设计类要求',
    weight: 2,
    re: /分析|设计|架构|重构|调试|排错|报错|异常|证明|推导|算法|优化|对比|比较|方案|迁移|部署|排查|根因|review|refactor|architect|debug|implement|analy[sz]e|design|prove|derive|optimi[sz]e/i,
  },
  {
    label: '数学公式',
    weight: 2,
    re: /[∫∑√≤≥≠∂∆]|\\frac|\\sum|方程|微积分|概率|统计/i,
  },
  {
    label: '长输入',
    weight: 1,
    re: /^[\s\S]{120,}$/,
  },
  {
    label: '多问/分步骤',
    weight: 1,
    re: /(?:(?:[?？][\s\S]*){2,})|(?:^|\n)\s*(?:1[.、)]|第一步|步骤\s*1)/,
  },
  {
    label: '执行/工具操作',
    weight: 1,
    re: /运行|执行|安装|构建|部署一下|terminal|bash|powershell|\bgit\s/i,
  },
]

const SIMPLE_RULES: readonly RegExp[] = [
  /^(?:你好|您好|hi|hello|嗨|在吗|谢谢|thanks|thank you|ok|okay|好的|嗯+|是的|对|收到|继续|明白|了解了?)[!！。,.，~～\s]*$/i,
  /^(?:翻译|改写|润色|总结|摘要|起个?标题|列个?提纲|简要说明|解释一下)/,
]

const COMPLEX_THRESHOLD = 2

/**
 * 从 OpenAI 风格 messages 里取最后一条 user 消息的纯文本。
 * 支持字符串 content 与 content 数组里的 text / input_text 片段;其它类型忽略。
 */
export function extractIntentText(messages: unknown, maxLen = 4000): string {
  if (!Array.isArray(messages)) return ''
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i]
    if (!msg || typeof msg !== 'object') continue
    const rec = msg as Record<string, unknown>
    if (rec.role !== 'user') continue
    const content = rec.content
    let text = ''
    if (typeof content === 'string') {
      text = content
    } else if (Array.isArray(content)) {
      const parts: string[] = []
      for (const part of content) {
        if (!part || typeof part !== 'object') continue
        const p = part as Record<string, unknown>
        if ((p.type === 'text' || p.type === 'input_text') && typeof p.text === 'string') {
          parts.push(p.text)
        }
      }
      text = parts.join('\n')
    }
    if (text.trim() === '') continue
    return text.length > maxLen ? text.slice(0, maxLen) : text
  }
  return ''
}

/** 给本轮用户输入打复杂度分并判 simple / complex。 */
export function classifyIntent(text: string): IntentVerdict {
  const input = String(text ?? '').trim()
  if (!input) return { tier: 'simple', score: 0, signals: ['空输入'] }
  let score = 0
  const signals: string[] = []
  for (const rule of COMPLEX_RULES) {
    if (rule.re.test(input)) {
      score += rule.weight
      signals.push(rule.label)
    }
  }
  for (const re of SIMPLE_RULES) {
    if (re.test(input)) {
      score = Math.max(0, score - 2)
      signals.push('简单指令')
      break
    }
  }
  return { tier: score >= COMPLEX_THRESHOLD ? 'complex' : 'simple', score, signals }
}

// =============================================================================
// 小模型分类（2026-12-20，接上意图路由「小模型读每轮」）
// 1) 内置小模型：轻量词权重线性模型（权重内嵌、零 I/O、零费用），与规则分合并；
// 2) 外部小模型：RELAY_INTENT_MODEL_URL 指向本机 OpenAI 兼容/Ollama 小模型时，
//    每轮真的让小模型输出 simple/complex；失败静默回落内置结果，不阻断请求。
// =============================================================================

/** 内置小模型词权重（正=偏复杂/强模型，负=偏简单/便宜模型）。 */
export const BUILTIN_INTENT_SMALL_MODEL_WEIGHTS: Readonly<Record<string, number>> = {
  分析: 0.8, 设计: 0.8, 架构: 1.0, 重构: 1.0, 调试: 1.0, 排错: 1.0, 报错: 0.8, 异常: 0.5,
  证明: 1.2, 推导: 1.0, 算法: 1.0, 优化: 0.6, 对比: 0.6, 比较: 0.6, 方案: 0.6, 迁移: 0.8,
  部署: 0.8, 排查: 0.8, 根因: 1.0, 实现: 0.8, 函数: 0.4, 脚本: 0.6, 代码: 0.8, 程序: 0.6,
  接口: 0.6, 数据库: 0.8, 性能: 0.8, 并发: 0.8, 多步: 0.8, 步骤: 0.4, 排序: 0.6, 定理: 1.0,
  code: 0.8, bug: 1.0, error: 0.8, implement: 0.8, refactor: 1.0, debug: 1.0, design: 0.8,
  analyze: 0.8, optimise: 0.8, optimize: 0.8, architecture: 1.0, compare: 0.6, migrate: 0.8,
  deploy: 0.8, algorithm: 1.0, prove: 1.0, derive: 0.8, function: 0.4,
  翻译: -0.8, 总结: -0.6, 摘要: -0.6, 改写: -0.8, 润色: -0.8, 提纲: -0.4, 标题: -0.4,
  你好: -1.0, 谢谢: -1.0, 好的: -0.8, 收到: -0.8, hello: -1.0, thanks: -1.0, translate: -0.8,
  summarize: -0.6, rewrite: -0.8, polish: -0.6,
}

/** 内置小模型打分：词权重求和（英文按词边界，中文按子串）。 */
export function scoreBuiltinIntentSmallModel(text: string): { score: number; hits: string[] } {
  const input = String(text ?? '')
  let score = 0
  const hits: string[] = []
  for (const [token, weight] of Object.entries(BUILTIN_INTENT_SMALL_MODEL_WEIGHTS)) {
    const isAscii = /^[A-Za-z0-9_ ]+$/.test(token)
    const matched = isAscii
      ? new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(input)
      : input.includes(token)
    if (!matched) continue
    score += weight
    hits.push(token)
  }
  return { score: Math.round(score * 1000) / 1000, hits }
}

/** 内置小模型分类：规则分 + 线性词权重合并，仍走同一阈值与输出契约。 */
export function classifyIntentWithBuiltinModel(text: string): IntentVerdict {
  const base = classifyIntent(text)
  const input = String(text ?? '').trim()
  if (!input) return { ...base, source: 'builtin_small_model' }
  const small = scoreBuiltinIntentSmallModel(input)
  const combined = Math.round((base.score + small.score) * 1000) / 1000
  return {
    tier: combined >= COMPLEX_THRESHOLD ? 'complex' : 'simple',
    score: combined,
    signals: [...base.signals, ...small.hits.slice(0, 6).map((h) => `小模型词:${h}`)],
    source: 'builtin_small_model',
  }
}

export interface IntentModelConfig {
  url: string
  model: string
  apiKey?: string
  timeoutMs: number
}

/** 读取意图路由外部小模型配置；未配置 URL 或 RELAY_INTENT_SMALL_MODEL=0 返回 null。 */
export function loadIntentModelConfig(
  env: Record<string, string | undefined> = process.env,
): IntentModelConfig | null {
  const off = String(env.RELAY_INTENT_SMALL_MODEL ?? '').trim().toLowerCase()
  if (off === '0' || off === 'false' || off === 'off' || off === 'no') return null
  const rawUrl = String(env.RELAY_INTENT_MODEL_URL ?? '').trim()
  if (!rawUrl) return null
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error('RELAY_INTENT_MODEL_URL 不是合法 URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('RELAY_INTENT_MODEL_URL 只支持 http/https')
  }
  const timeoutRaw = Number(String(env.RELAY_INTENT_MODEL_TIMEOUT_MS ?? '').trim() || '2000')
  const timeoutMs = Number.isFinite(timeoutRaw) ? Math.min(15000, Math.max(300, Math.trunc(timeoutRaw))) : 2000
  const apiKey = String(env.RELAY_INTENT_MODEL_API_KEY ?? '').trim()
  return {
    url: rawUrl,
    model: String(env.RELAY_INTENT_MODEL_NAME ?? '').trim() || 'intent-classifier',
    ...(apiKey ? { apiKey } : {}),
    timeoutMs,
  }
}

function resolveIntentEndpoint(rawUrl: string): { endpoint: string; format: 'openai' | 'ollama' } {
  const u = new URL(rawUrl)
  const p = u.pathname.replace(/\/+$/, '')
  if (/\/api\/chat$/.test(p)) return { endpoint: u.toString(), format: 'ollama' }
  if (/\/chat\/completions$/.test(p)) return { endpoint: u.toString(), format: 'openai' }
  if (/\/v1$/.test(p)) {
    u.pathname = `${p}/chat/completions`
    return { endpoint: u.toString(), format: 'openai' }
  }
  u.pathname = `${p}/v1/chat/completions`
  return { endpoint: u.toString(), format: 'openai' }
}

const INTENT_MODEL_SYSTEM_PROMPT = [
  '你是意图路由器。判断这条用户请求应该交给便宜的小模型（simple）还是强模型（complex）。',
  '涉及代码、调试、推理、数学证明、架构设计、多步骤任务判 complex；寒暄、翻译、总结、简单问答判 simple。',
  '只输出严格 JSON，不要解释：{"tier":"simple|complex","score":0,"signals":["短语"]}。',
  'score 为 0 到 10 的整数（越高越复杂）。',
].join('')

function parseIntentModelContent(raw: string): { tier: IntentTier; score: number; signals: string[] } {
  const trimmed = raw.trim()
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)
  const cleaned = fence ? fence[1].trim() : trimmed
  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    const s = cleaned.indexOf('{')
    const e = cleaned.lastIndexOf('}')
    if (s < 0 || e <= s) throw new Error('意图小模型返回不是合法 JSON')
    try {
      parsed = JSON.parse(cleaned.slice(s, e + 1))
    } catch {
      throw new Error('意图小模型返回不是合法 JSON')
    }
  }
  const rec = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  const tierRaw = typeof rec.tier === 'string' ? rec.tier.trim().toLowerCase() : ''
  const tier: IntentTier | null =
    tierRaw === 'simple' || tierRaw === 'easy' || tierRaw === 'cheap'
      ? 'simple'
      : tierRaw === 'complex' || tierRaw === 'hard' || tierRaw === 'strong'
        ? 'complex'
        : null
  if (!tier) throw new Error('意图小模型返回缺少合法 tier')
  const scoreNum = typeof rec.score === 'number' ? rec.score : Number(rec.score)
  const score = Number.isFinite(scoreNum) ? Math.min(10, Math.max(0, Math.round(scoreNum))) : tier === 'complex' ? 6 : 1
  const signalsRaw = Array.isArray(rec.signals) ? rec.signals : []
  const signals = signalsRaw
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    .slice(0, 6)
    .map((s) => s.trim())
  return { tier, score, signals }
}

/**
 * 每轮意图分类入口：配置了本机小模型就调用它；未配置/调用失败/输出非法回落内置小模型，
 * 永不因小模型故障阻断路由（失效方向 = 多留内置兜底，不跳过路由）。
 */
export async function classifyIntentAsync(
  text: string,
  options: { env?: Record<string, string | undefined>; fetchImpl?: typeof fetch } = {},
): Promise<IntentVerdict> {
  const env = options.env ?? process.env
  let cfg: IntentModelConfig | null = null
  try {
    cfg = loadIntentModelConfig(env)
  } catch (e) {
    return {
      ...classifyIntentWithBuiltinModel(text),
      signals: [
        ...classifyIntentWithBuiltinModel(text).signals,
        `小模型配置无效:${e instanceof Error ? e.message : String(e)}`,
      ],
    }
  }
  if (!cfg) return classifyIntentWithBuiltinModel(text)
  const input = String(text ?? '').trim()
  if (!input) return classifyIntentWithBuiltinModel(text)
  const { endpoint, format } = resolveIntentEndpoint(cfg.url)
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (cfg.apiKey) headers.authorization = `Bearer ${cfg.apiKey}`
  const body = {
    model: cfg.model,
    messages: [
      { role: 'system', content: INTENT_MODEL_SYSTEM_PROMPT },
      { role: 'user', content: input.slice(0, 4000) },
    ],
    stream: false,
  }
  try {
    const doFetch = options.fetchImpl ?? fetch
    const res = await doFetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    })
    if (!res.ok) throw new Error(`状态 ${res.status}`)
    const data: unknown = await res.json()
    const rec = data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
    let content: unknown
    if (format === 'ollama') {
      content = (rec.message as Record<string, unknown> | undefined)?.content
    } else {
      const choices = rec.choices
      const first = Array.isArray(choices) ? (choices[0] as Record<string, unknown> | undefined) : undefined
      content =
        (first?.message as Record<string, unknown> | undefined)?.content ??
        (rec.message as Record<string, unknown> | undefined)?.content
    }
    if (typeof content !== 'string') throw new Error('响应缺少 message.content')
    const parsed = parseIntentModelContent(content)
    return {
      tier: parsed.tier,
      score: parsed.score,
      signals: [`小模型:${cfg.model}`, ...parsed.signals],
      source: 'small_model',
      model: cfg.model,
    }
  } catch (e) {
    const fallback = classifyIntentWithBuiltinModel(text)
    return {
      ...fallback,
      signals: [...fallback.signals, `小模型降级:${e instanceof Error ? e.message : String(e)}`],
    }
  }
}
