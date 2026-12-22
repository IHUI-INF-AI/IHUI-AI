// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Magpie 原生透传调用流水：每次透传写一条 llm_call_logs（costCents=0，不扣费），
 * metadata 标记 purpose/operation=via=native，供 `/v1/magpie/usage/*` 的 Requests 与用量统计读取。
 * 原文不落库（rawRetained=false、rawRetentionDays=0），只记 token、状态、耗时与 Key 名字。
 */
import { db } from '../db/index.js'
import { llmCallLogs } from '@ihui/database'
import type { NativeUsage } from './relay-magpie-native.js'

export interface MagpieNativeCallRecord {
  userId: string
  apiKeyId: string
  providerId: string
  providerName: string
  model: string
  method: string
  path: string
  httpStatus: number
  ok: boolean
  errorMessage: string | null
  latencyMs: number
  usage: NativeUsage
  configId: number
  keyPoolId: string | null
  keyName: string
  clientIp: string | null
  stream: boolean
  usageUnknown: boolean
  /** 隐私掩码等附加审计字段（仅请求内摘要，不含原文） */
  extraMetadata?: Record<string, unknown>
}

export async function recordMagpieNativeCall(row: MagpieNativeCallRecord): Promise<void> {
  try {
    const totalTokens = row.usage.total > 0 ? row.usage.total : row.usage.input + row.usage.output
    const metadata: Record<string, unknown> = {
      purpose: 'native',
      operation: 'native',
      agent: 'native',
      via: 'native',
      request_method: row.method,
      request_path: `/${row.path}`.slice(0, 500),
      provider_key_name: row.keyName,
      ...(row.stream ? { request_type: 'stream' } : {}),
      ...(row.usageUnknown ? { usage_unknown: true } : {}),
      ...(row.usage.reasoning > 0 ? { reasoning_tokens: row.usage.reasoning } : {}),
      ...(row.extraMetadata ?? {}),
    }
    await db.insert(llmCallLogs).values({
      userId: row.userId,
      apiKeyId: row.apiKeyId,
      model: (row.model || `${row.providerId}/native`).slice(0, 100),
      prompt: '',
      response: null,
      rawRetained: false,
      rawRetentionDays: 0,
      promptTokens: row.usage.input,
      completionTokens: row.usage.output,
      totalTokens,
      cacheReadTokens: row.usage.cacheRead,
      cacheCreationTokens: row.usage.cacheWrite,
      latencyMs: Math.max(0, Math.floor(row.latencyMs)),
      status: row.ok ? 'success' : 'error',
      errorMessage: row.errorMessage ? row.errorMessage.slice(0, 1000) : null,
      metadata,
      providerCode: row.providerId.slice(0, 32),
      configId: row.configId,
      keyPoolId: row.keyPoolId,
      clientIp: row.clientIp ? row.clientIp.slice(0, 45) : null,
      costCents: 0,
      httpStatus: row.httpStatus,
      callType: 'chat',
    })
  } catch {
    // 审计落库失败不影响已完成的原生透传
  }
}
