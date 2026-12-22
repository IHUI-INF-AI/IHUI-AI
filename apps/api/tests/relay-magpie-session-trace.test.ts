// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  collectLocalSessionUsage,
  resetLocalSessionFileCacheForTest,
  type LocalSessionUsageEntry,
} from '../src/services/relay-magpie-local-sessions.js'
import {
  localSessionSpanId,
  localSessionToOtelCapture,
  localSessionTraceId,
  offerLocalSessionOtel,
} from '../src/services/relay-magpie-session-trace.js'
import {
  buildOtlpTracePayload,
  type RelayOtelSettings,
} from '../src/services/relay-otel-export-service.js'

const dirs: string[] = []
afterEach(() => {
  resetLocalSessionFileCacheForTest()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const ENTRY: LocalSessionUsageEntry = {
  rid: 'claude:msg_trace_1',
  t: '2026-12-22T02:00:00.000Z',
  agent: 'claude-code',
  provider: 'anthropic',
  model: 'claude-sonnet-4-6',
  in: 11,
  out: 7,
  cache_read: 2,
  cache_write: 3,
  reasoning: 4,
  session: 'sess-trace-1',
  status: 200,
}

function settings(overrides: Partial<RelayOtelSettings> = {}): RelayOtelSettings {
  return {
    enabled: true,
    endpoint: 'http://localhost:4318',
    headers: '',
    metrics: false,
    sessions: true,
    bodies: false,
    bodiesWhole: false,
    ...overrides,
  }
}

function attrMap(attrs: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const item of (attrs as Array<{ key: string; value: Record<string, unknown> }>) ?? []) {
    const v = item.value
    out[item.key] = v['stringValue'] ?? v['intValue'] ?? v['doubleValue'] ?? v['boolValue']
  }
  return out
}

describe('Magpie 本地 Agent 会话 trace → OTLP（第 235 批）', () => {
  it('确定性 TraceID/SpanID、token 含缓存、错误状态与无正文边界', () => {
    const capture = localSessionToOtelCapture(ENTRY)
    expect(capture.traceId).toBe(localSessionTraceId(ENTRY))
    expect(capture.traceId).toMatch(/^[a-f0-9]{32}$/)
    expect(capture.traceId).not.toBe('00000000000000000000000000000000')
    expect(capture.spanId).toBe(localSessionSpanId(ENTRY))
    expect(capture.spanId).toMatch(/^[a-f0-9]{16}$/)
    expect(localSessionTraceId({ ...ENTRY, rid: 'claude:msg_trace_2' })).not.toBe(capture.traceId)
    expect(localSessionTraceId(ENTRY)).toBe(capture.traceId)
    expect(capture).toMatchObject({
      agent: 'claude-code',
      providerCode: 'anthropic',
      model: 'claude-sonnet-4-6',
      promptTokens: 11,
      completionTokens: 7,
      totalTokens: 23,
      cacheReadTokens: 2,
      cacheCreationTokens: 3,
      reasoningTokens: 4,
      mode: 'session',
      conversationId: 'sess-trace-1',
      traceName: 'claude-code interaction',
      sessionTrace: true,
      timingSource: 'inferred',
      latencyMs: 0,
      status: 'success',
      prompt: '',
      response: '',
    })
    expect(localSessionToOtelCapture({ ...ENTRY, status: 500 }).status).toBe('error')
  })

  it('OTLP span 使用显式 ID 并写入 Langfuse 会话属性，不伪造正文', () => {
    const capture = { ...localSessionToOtelCapture(ENTRY), parentSpanId: '0123456789abcdef' }
    const payload = buildOtlpTracePayload(
      [capture],
      settings({ bodies: true }),
      [1_700_000_000_000],
    ) as {
      resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<Record<string, unknown>> }> }>
    }
    const span = payload.resourceSpans[0]!.scopeSpans[0]!.spans[0]!
    expect(span['traceId']).toBe(capture.traceId)
    expect(span['spanId']).toBe(capture.spanId)
    expect(span['parentSpanId']).toBe('0123456789abcdef')
    expect(span['kind']).toBe(3)
    const attrs = attrMap(span['attributes'])
    expect(attrs['langfuse.session.id']).toBe('sess-trace-1')
    expect(attrs['gen_ai.conversation.id']).toBe('sess-trace-1')
    expect(attrs['langfuse.trace.name']).toBe('claude-code interaction')
    expect(attrs['langfuse.observation.type']).toBe('generation')
    expect(attrs['magpie.timing.source']).toBe('inferred')
    expect(attrs['magpie.agent']).toBe('claude-code')
    expect(attrs['gen_ai.usage.input_tokens']).toBe('16')
    expect(attrs['gen_ai.usage.output_tokens']).toBe('7')
    expect(attrs['gen_ai.usage.total_tokens']).toBe('23')
    expect(attrs['gen_ai.usage.cache_read.input_tokens']).toBe('2')
    expect(attrs['gen_ai.usage.cache_creation.input_tokens']).toBe('3')
    expect(attrs['gen_ai.usage.reasoning.output_tokens']).toBe('4')
    expect(attrs['langfuse.observation.input']).toBeUndefined()
    expect(attrs['langfuse.observation.output']).toBeUndefined()
  })

  it('同 spanId 的 parentSpanId 被忽略，非法显式 spanId 回落随机 16 位十六进制', () => {
    const capture = localSessionToOtelCapture(ENTRY)
    const sameParent = buildOtlpTracePayload(
      [{ ...capture, parentSpanId: capture.spanId }],
      settings(),
      [1_700_000_000_000],
    ) as { resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<Record<string, unknown>> }> }> }
    expect(
      sameParent.resourceSpans[0]!.scopeSpans[0]!.spans[0]!['parentSpanId'],
    ).toBeUndefined()
    const badSpan = buildOtlpTracePayload(
      [{ ...capture, spanId: 'not-a-span-id' }],
      settings(),
      [1_700_000_000_000],
    ) as { resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<Record<string, unknown>> }> }> }
    const span = badSpan.resourceSpans[0]!.scopeSpans[0]!.spans[0]!
    expect(span['spanId']).toMatch(/^[a-f0-9]{16}$/)
  })

  it('仅 OTLP 开启且 exports sessions 时投递，否则直接忽略', () => {
    expect(offerLocalSessionOtel(ENTRY, settings({ enabled: false }))).toBe(false)
    expect(offerLocalSessionOtel(ENTRY, settings({ sessions: false }))).toBe(false)
    expect(offerLocalSessionOtel(ENTRY, settings({ endpoint: '' }))).toBe(false)
  })

  it('collectLocalSessionUsage 只对本轮新增条目触发 onNewEntry 回调', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-session-trace-'))
    dirs.push(dir)
    const claudeRoot = join(dir, 'claude')
    mkdirSync(join(claudeRoot, 'proj'), { recursive: true })
    writeFileSync(
      join(claudeRoot, 'proj', 'session.jsonl'),
      `${JSON.stringify({
        type: 'assistant',
        uuid: 'assistant-trace-1',
        timestamp: '2026-12-22T02:00:00.000Z',
        sessionId: 'sess-trace-1',
        message: {
          id: 'msg_trace_1',
          model: 'claude-sonnet-4-6',
          usage: { input_tokens: 11, output_tokens: 7 },
        },
      })}\n`,
    )
    const directFile = join(dir, 'direct-usage.jsonl')
    const env = { RELAY_MAGPIE_DIRECT_USAGE_FILE: directFile } as NodeJS.ProcessEnv
    const base = {
      env,
      roots: { 'claude-code': [claudeRoot], codex: [], pi: [], 'oh-my-pi': [], 'gemini-cli': [] },
      opencodeDbPaths: [],
      opencodeLegacyDirs: [],
      write: true,
    }
    const seen: LocalSessionUsageEntry[] = []
    collectLocalSessionUsage({ ...base, onNewEntry: (entry) => seen.push(entry) })
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({ agent: 'claude-code', model: 'claude-sonnet-4-6' })
    collectLocalSessionUsage({ ...base, onNewEntry: (entry) => seen.push(entry) })
    expect(seen).toHaveLength(1)
  })
})