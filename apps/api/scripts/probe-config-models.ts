// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 只读诊断:用配置自己的 Key 调上游 /models,区分「Key 无效」与「模型/端点不匹配」。
 * 不打印 Key;不写库。
 *
 * 用法:
 *   pnpm --dir apps/api exec tsx scripts/probe-config-models.ts
 *   TEST_PROXY_URL=http://127.0.0.1:7897 pnpm --dir apps/api exec tsx scripts/probe-config-models.ts --ids=5,38
 */
import 'dotenv/config'
import postgres from 'postgres'
import { ProxyAgent, fetch as undiciFetch } from 'undici'
import { getDecryptedApiKey } from '../src/services/llm-connectivity-test.js'

interface Row {
  id: number
  name: string
  providerCode: string
  baseUrl: string
  apiFormat: string
  apiKeyEnc: string | null
}

interface ModelList {
  data?: Array<{ id?: string }>
  models?: Array<{ id?: string; name?: string }>
  result?: Array<{ name?: string }>
}

const proxyUrl = process.env.TEST_PROXY_URL
const agent = proxyUrl ? new ProxyAgent(proxyUrl) : undefined
const fullOutput = process.argv.includes('--full')

function idsFromArgs(): number[] | null {
  const arg = process.argv.find((a) => a.startsWith('--ids='))
  if (!arg) return null
  const ids = arg
    .slice('--ids='.length)
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
  return ids.length > 0 ? ids : null
}

function modelsUrl(row: Row): string {
  const base = row.baseUrl.replace(/\/+$/, '')
  if (row.providerCode === 'cloudflare_workers_ai') {
    return 'https://api.cloudflare.com/client/v4/accounts'
  }
  if (row.providerCode === 'anthropic') return `${base}/models`
  return `${base}/models`
}

function extractModels(json: ModelList): string[] {
  const raw: Array<{ id?: string; name?: string }> =
    json.data ?? json.models ?? json.result ?? []
  const ids = raw
    .map((m) => {
      const item = m as { id?: string; name?: string }
      return item.id ?? item.name ?? ''
    })
    .map((s) => String(s).trim())
    .filter(Boolean)
  return [...new Set(ids)]
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL 未配置')
  const ids = idsFromArgs()
  const sql = postgres(databaseUrl, { max: 2, idle_timeout: 20 })
  try {
    const rows = ids
      ? await sql<Row[]>`
          select id::int as id, name,
                 provider_code as "providerCode",
                 base_url as "baseUrl",
                 api_format as "apiFormat",
                 api_key_enc as "apiKeyEnc"
          from ai_model_config
          where id = any(${ids})
          order by id
        `
      : await sql<Row[]>`
          select id::int as id, name,
                 provider_code as "providerCode",
                 base_url as "baseUrl",
                 api_format as "apiFormat",
                 api_key_enc as "apiKeyEnc"
          from ai_model_config
          where last_test_status = 'failed'
          order by id
        `
    for (const row of rows) {
      const apiKey = getDecryptedApiKey({ apiKeyEnc: row.apiKeyEnc })
      if (!apiKey) {
        console.log(JSON.stringify({ id: row.id, name: row.name, error: 'NO_API_KEY' }))
        continue
      }
      const url = modelsUrl(row)
      const headers: Record<string, string> =
        row.providerCode === 'anthropic'
          ? { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
          : { authorization: `Bearer ${apiKey}` }
      const t0 = Date.now()
      try {
        const resp = await undiciFetch(url, {
          method: 'GET',
          headers,
          dispatcher: agent,
          signal: AbortSignal.timeout(20_000),
        })
        const text = await resp.text()
        let json: ModelList = {}
        try {
          json = JSON.parse(text) as ModelList
        } catch {
          // 非 JSON 时只保留状态码,不回显响应体
        }
        const models = extractModels(json)
        console.log(
          JSON.stringify({
            id: row.id,
            name: row.name,
            providerCode: row.providerCode,
            url,
            status: resp.status,
            ok: resp.ok,
            responseMs: Date.now() - t0,
            count: models.length,
            models: fullOutput ? models : models.slice(0, 12),
            error: resp.ok ? null : `HTTP ${resp.status}`,
          }),
        )
      } catch (e) {
        console.log(
          JSON.stringify({
            id: row.id,
            name: row.name,
            providerCode: row.providerCode,
            url,
            ok: false,
            responseMs: Date.now() - t0,
            error: (e as Error).message,
          }),
        )
      }
    }
  } finally {
    await sql.end({ timeout: 5 })
    if (agent) await agent.close()
  }
}

await main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
