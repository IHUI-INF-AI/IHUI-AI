// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单配置单模型连通探测(只读诊断,不写库)。用于验证「换一个当前可用模型/路径」能否恢复。
 *
 * 用法:
 *   pnpm --dir apps/api exec tsx scripts/probe-config-chat-one.ts --id=5 --model=gemini-2.5-flash
 *   TEST_PROXY_URL=... pnpm ... --id=43 --model=gpt-oss-120b
 *   pnpm ... --id=45 --model=... --no-auth
 *   pnpm ... --id=18 --model=MiniMax-M2 --path=/text/chatcompletion_v2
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

function arg(name: string): string | null {
  const prefix = `--${name}=`
  const hit = process.argv.find((a) => a.startsWith(prefix))
  return hit ? hit.slice(prefix.length) : null
}

async function main() {
  const id = Number(arg('id'))
  const model = arg('model')
  if (!Number.isInteger(id) || !model) throw new Error('需要 --id 与 --model')
  const customPath = arg('path')
  const baseOverride = arg('base')
  const noAuth = process.argv.includes('--no-auth')
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL 未配置')
  const sql = postgres(databaseUrl, { max: 1, idle_timeout: 20 })
  try {
    const [row] = await sql<Row[]>`
      select id::int as id, name,
             provider_code as "providerCode",
             base_url as "baseUrl",
             api_format as "apiFormat",
             api_key_enc as "apiKeyEnc"
      from ai_model_config
      where id = ${id}
      limit 1
    `
    if (!row) throw new Error(`配置 ${id} 不存在`)
    const apiKey = getDecryptedApiKey({ apiKeyEnc: row.apiKeyEnc })
    if (!apiKey && !noAuth) throw new Error(`配置 ${id} 无 API Key`)
    const base = (baseOverride || row.baseUrl).replace(/\/+$/, '')
    let url: string
    let headers: Record<string, string>
    let body: Record<string, unknown>
    if (customPath) {
      url = `${base}${customPath.startsWith('/') ? customPath : `/${customPath}`}`
      headers = { 'content-type': 'application/json' }
      if (!noAuth && apiKey) headers.authorization = `Bearer ${apiKey}`
      body = { model, max_tokens: 1, messages: [{ role: 'user', content: 'ping' }] }
    } else {
      const probe = buildConnectivityProbe({
        baseUrl: base,
        apiKey: apiKey ?? '',
        apiFormat: row.apiFormat,
        modelId: model,
      })
      url = probe.url
      headers = { ...probe.headers }
      body = probe.body
      if (noAuth) delete headers.authorization
    }
    const proxyUrl = process.env.TEST_PROXY_URL
    const agent = proxyUrl ? new ProxyAgent(proxyUrl) : undefined
    const t0 = Date.now()
    try {
      const resp = await undiciFetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        dispatcher: agent,
        signal: AbortSignal.timeout(20_000),
      })
      const text = await resp.text()
      console.log(
        JSON.stringify({
          id,
          name: row.name,
          model,
          url,
          status: resp.status,
          ok: resp.ok,
          responseMs: Date.now() - t0,
          bodyPreview: text.replace(/\s+/g, ' ').slice(0, 220),
        }),
      )
    } finally {
      if (agent) await agent.close()
    }
  } finally {
    await sql.end({ timeout: 5 })
  }
}

await main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
