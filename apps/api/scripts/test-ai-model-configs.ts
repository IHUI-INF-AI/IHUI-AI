// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 模型配置「连通测试」批量执行器。
 *
 * 口径:
 *  - 只测平台全局配置(owner_uuid IS NULL),用户私有配置不碰;
 *  - 只测 providerRuntimeMode=http 的配置;账号池/本机桥/Mock 不走单 Key 直连;
 *  - 无 API Key 的配置跳过;
 *  - 每个配置按「首选模型 → 配置内候选文本模型」依次探测,首个成功即停;
 *  - 结果只回写 ai_model_config.last_test_*,不写 health_status(避免影响路由)。
 *
 * 默认 dry-run;加 --apply 才落库。
 * 用法: pnpm --dir apps/api exec tsx scripts/test-ai-model-configs.ts --apply [--only=3,4,5]
 */
import 'dotenv/config'
import postgres from 'postgres'
import { testLlmConnectivity } from '../src/services/llm-connectivity-test.js'
import { providerRuntimeMode } from '../src/services/ai-provider-metadata.js'

interface ConfigRow {
  id: number
  name: string
  providerCode: string
  enabled: boolean
  ownerUuid: string | null
  baseUrl: string
  apiFormat: string
  modelIdForTest: string | null
  defaultModelId: string | null
  apiKeyEnc: string | null
}

interface ModelRow {
  configId: number
  modelId: string
}

interface Attempt {
  modelId: string
  ok: boolean
  status: string
  responseMs?: number
  error?: string
  code?: string
}

const PREFERRED: Record<number, string[]> = {
  3: ['agnes-2.5-flash', 'agnes-3.0-flash'],
  4: ['claude-fable-5', 'claude-opus-4-5-20251101'],
  5: ['gemini-3-flash-preview', 'gemini-2.5-pro'],
  6: ['grok-4.5', 'grok-4.3'],
  7: ['mistral-large-2512', 'mistral-nemo-12b'],
  8: ['command-r-plus'],
  9: ['sonar'],
  10: ['deepseek-flash', 'deepseek-v4-pro'],
  11: ['qwen3-max', 'qwen3-8b'],
  12: ['glm-4.5-air', 'glm-4-flash'],
  13: ['kimi-k2', 'moonshot-v1-8k'],
  14: ['ernie-5.0'],
  15: ['spark-v5'],
  16: ['person-qwen3-8-flash', 'person-glm-5-3-flash-261111'],
  17: ['hunyuan-2.0-pro'],
  18: ['MiniMax-M2'],
  19: ['yi-large'],
  20: ['baichuan3-turbo'],
  21: ['sensechat-5'],
  22: ['qwen/qwen3-8b', 'deepseek-ai/deepseek-v3.2'],
  23: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
  24: ['meta-llama/llama-3.3-70b-instruct-turbo'],
  25: ['accounts/fireworks/models/deepseek-v3.2'],
  26: ['mistralai/mistral-large-2512', 'openrouter/auto-beta'],
  27: ['nvidia/llama-3.1-nemotron-70b-instruct', 'meta/llama-3.1-405b-instruct'],
  28: ['phi-4-mini-instruct', 'phi-4'],
  29: ['mimo-v2.6-flash', 'mimo-v2.6-pro'],
  35: ['openai-fast', 'claude'],
  36: ['gpt-4.1', 'o1-mini'],
  37: ['qwen/qwen2.5-7b-instruct'],
  38: ['meta-llama/llama-3.3-70b-instruct', 'meta-llama/llama-3.1-8b-instruct'],
  39: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/qwen/qwq-32b'],
  40: ['gpt-4o-mini', 'gpt-4o'],
  41: ['meta/llama-3.3-70b-instruct'],
  42: ['llama3.1-8b'],
  43: ['meta-llama-3.3-70b-instruct', 'deepseek-v3.1'],
  45: ['claude-haiku-4-5'],
}

/** 明确不是文本 chat 的模型名,排除后再兜底选候选。 */
const NON_CHAT_RE =
  /(asr|tts|audio|speech|whisper|transcri|voice|music|image|vision|video|embedding|rerank|ocr|moderation|guard|safe|flux|diffusion|sora|veo|kling|seedance|midjourney|dall-e|imagine|lyria|orpheus|pipecat|smart-turn|melotts|aura|bge|distilbert|sst-2|fuyu|starcoder|codestral|codegemma|spec-prefill|prompt-guard|qwen-audio)/i

function parseOnly(): Set<number> | null {
  const arg = process.argv.find((a) => a.startsWith('--only='))
  if (!arg) return null
  const ids = arg
    .slice('--only='.length)
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
  return ids.length > 0 ? new Set(ids) : null
}

function uniqueModels(list: Array<string | null | undefined>): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of list) {
    const id = String(raw ?? '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

function buildCandidates(config: ConfigRow, dbModels: string[]): string[] {
  const preferred = PREFERRED[config.id] ?? []
  const known = new Set(dbModels)
  // 8/9/19/40 的历史模型表为空或只有不可用的 AzureML 资源路径,允许使用模板/常识模型探测配置本身。
  const allowUnknown = [8, 9, 19, 40].includes(config.id)
  const preferredUsable = preferred.filter((m) => known.has(m) || allowUnknown)
  const direct = uniqueModels([config.modelIdForTest, config.defaultModelId])
  const fallback = dbModels
    .filter((m) => !NON_CHAT_RE.test(m) && !/^[0-9]+$/.test(m) && !m.startsWith('azureml://'))
    .slice(0, 3)
  return uniqueModels([...preferredUsable, ...direct, ...fallback]).slice(0, 4)
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    for (;;) {
      const i = next++
      if (i >= items.length) return
      results[i] = await fn(items[i]!)
    }
  })
  await Promise.all(workers)
  return results
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    console.error('DATABASE_URL 未配置,无法执行')
    process.exitCode = 1
    return
  }
  const apply = process.argv.includes('--apply')
  const only = parseOnly()
  const sql = postgres(databaseUrl, { max: 4, idle_timeout: 20 })

  try {
    const configs = await sql<ConfigRow[]>`
      select id::int as id, name,
             provider_code as "providerCode",
             enabled,
             owner_uuid as "ownerUuid",
             base_url as "baseUrl",
             api_format as "apiFormat",
             model_id_for_test as "modelIdForTest",
             default_model_id as "defaultModelId",
             api_key_enc as "apiKeyEnc"
      from ai_model_config
      where owner_uuid is null
      order by id
    `
    const models = await sql<ModelRow[]>`
      select config_id::int as "configId", model_id as "modelId"
      from ai_model_config_models
      where enabled
      order by config_id, is_default desc, sort_order, id
    `
    const modelsByConfig = new Map<number, string[]>()
    for (const row of models) {
      const list = modelsByConfig.get(row.configId) ?? []
      list.push(row.modelId)
      modelsByConfig.set(row.configId, list)
    }

    const targets = configs
      .filter((c) => !only || only.has(c.id))
      .filter(
        (c) => providerRuntimeMode(c.providerCode, { hasApiKey: Boolean(c.apiKeyEnc) }) === 'http',
      )
      .filter((c) => Boolean(c.apiKeyEnc))
      .filter((c) => buildCandidates(c, modelsByConfig.get(c.id) ?? []).length > 0)

    const skipped = configs
      .filter((c) => !only || only.has(c.id))
      .filter(
        (c) =>
          !c.apiKeyEnc ||
          providerRuntimeMode(c.providerCode, { hasApiKey: Boolean(c.apiKeyEnc) }) !== 'http' ||
          buildCandidates(c, modelsByConfig.get(c.id) ?? []).length === 0,
      )
      .map((c) => ({
        id: c.id,
        name: c.name,
        providerCode: c.providerCode,
        runtimeMode: providerRuntimeMode(c.providerCode, { hasApiKey: Boolean(c.apiKeyEnc) }),
        reason: !c.apiKeyEnc
          ? 'NO_API_KEY'
          : providerRuntimeMode(c.providerCode, { hasApiKey: Boolean(c.apiKeyEnc) }) !== 'http'
            ? `RUNTIME_${providerRuntimeMode(c.providerCode, { hasApiKey: Boolean(c.apiKeyEnc) }).toUpperCase()}`
            : 'NO_TEXT_MODEL',
      }))

    console.error(
      `[${apply ? 'APPLY' : 'DRY-RUN'}] targets=${targets.length} skipped=${skipped.length} only=${only ? [...only].join(',') : 'all'}`,
    )

    const outcomes = await mapWithConcurrency(targets, 3, async (config) => {
      const candidates = buildCandidates(config, modelsByConfig.get(config.id) ?? [])
      const attempts: Attempt[] = []
      let success: Attempt | null = null
      for (const modelId of candidates) {
        const result = await testLlmConnectivity({
          baseUrl: config.baseUrl,
          apiKeyEnc: config.apiKeyEnc,
          providerCode: config.providerCode,
          apiFormat: config.apiFormat,
          modelId,
        })
        const attempt: Attempt = {
          modelId,
          ok: result.ok,
          status: result.status,
          responseMs: result.responseMs,
          error: result.error,
          code: result.code,
        }
        attempts.push(attempt)
        if (result.ok) {
          success = attempt
          break
        }
      }
      const final = success ?? attempts[attempts.length - 1]!
      const testedAt = new Date().toISOString()
      if (apply) {
        await sql`
          update ai_model_config
             set last_test_status = ${final.status},
                 last_test_response_ms = ${final.responseMs ?? null},
                 last_tested_at = ${testedAt},
                 last_test_error = ${final.ok ? null : (final.error ?? '连通测试失败')},
                 updated_at = now()
           where id = ${config.id}
        `
      }
      return {
        id: config.id,
        name: config.name,
        providerCode: config.providerCode,
        enabled: config.enabled,
        status: final.status,
        ok: final.ok,
        modelId: final.modelId,
        responseMs: final.responseMs ?? null,
        error: final.ok ? null : (final.error ?? '连通测试失败'),
        code: final.code ?? null,
        attempts: attempts.map((a) => ({
          modelId: a.modelId,
          ok: a.ok,
          responseMs: a.responseMs ?? null,
          error: a.error ?? null,
        })),
        testedAt,
      }
    })

    for (const outcome of outcomes) console.log(JSON.stringify(outcome))
    for (const item of skipped) console.error(`SKIP ${JSON.stringify(item)}`)
  } finally {
    await sql.end({ timeout: 5 })
  }
}

await main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
