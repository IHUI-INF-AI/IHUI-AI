// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 仅用于诊断:对「直连超时/DNS 失败」的配置走本机代理复测一次。
 * 不写库;输出仅模型/状态/耗时,不打印 Key。
 */
import 'dotenv/config'
import postgres from 'postgres'
import { ProxyAgent, fetch as undiciFetch } from 'undici'
import {
  buildConnectivityProbe,
  getDecryptedApiKey,
} from '../src/services/llm-connectivity-test.js'

interface Row {
  id: number
  name: string
  providerCode: string
  baseUrl: string
  apiFormat: string
  apiKeyEnc: string | null
}

const CANDIDATES: Record<number, string[]> = {
  5: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'],
  6: ['grok-4.5', 'grok-4.3'],
  7: ['mistral-large-2512', 'mistral-nemo-12b'],
  9: ['sonar'],
  28: ['phi-4-mini-instruct', 'phi-4'],
  36: ['gpt-4.1', 'o1-mini'],
  38: ['meta-llama/llama-3.3-70b-instruct', 'meta-llama/llama-3.1-8b-instruct'],
  40: ['gpt-4o-mini', 'gpt-4o'],
}

const idsArg = process.argv.find((a) => a.startsWith('--ids='))
const ids = idsArg
  ? idsArg
      .slice('--ids='.length)
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n))
  : Object.keys(CANDIDATES).map(Number)

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL 未配置')
  const proxyUrl = process.env.TEST_PROXY_URL || 'http://127.0.0.1:7897'
  const agent = new ProxyAgent(proxyUrl)
  const sql = postgres(databaseUrl, { max: 2, idle_timeout: 20 })
  try {
    const rows = await sql<Row[]>`
      select id::int as id, name,
             provider_code as "providerCode",
             base_url as "baseUrl",
             api_format as "apiFormat",
             api_key_enc as "apiKeyEnc"
      from ai_model_config
      where id = any(${ids})
      order by id
    `
    for (const row of rows) {
      const apiKey = getDecryptedApiKey({ apiKeyEnc: row.apiKeyEnc })
      if (!apiKey) {
        console.log(JSON.stringify({ id: row.id, model: null, ok: false, error: 'NO_API_KEY' }))
        continue
      }
      for (const modelId of CANDIDATES[row.id] ?? []) {
        const probe = buildConnectivityProbe({
          baseUrl: row.baseUrl,
          apiKey,
          apiFormat: row.apiFormat,
          modelId,
        })
        const t0 = Date.now()
        try {
          const resp = await undiciFetch(probe.url, {
            method: 'POST',
            headers: probe.headers,
            body: JSON.stringify(probe.body),
            dispatcher: agent,
            signal: AbortSignal.timeout(20_000),
          })
          const elapsed = Date.now() - t0
          console.log(
            JSON.stringify({
              id: row.id,
              name: row.name,
              model: modelId,
              ok: resp.ok,
              status: resp.status,
              responseMs: elapsed,
              error: resp.ok ? null : `HTTP ${resp.status}`,
            }),
          )
          if (resp.ok) break
        } catch (e) {
          console.log(
            JSON.stringify({
              id: row.id,
              name: row.name,
              model: modelId,
              ok: false,
              status: null,
              responseMs: Date.now() - t0,
              error: (e as Error).message,
            }),
          )
        }
      }
    }
  } finally {
    await sql.end({ timeout: 5 })
    await agent.close()
  }
}

await main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
