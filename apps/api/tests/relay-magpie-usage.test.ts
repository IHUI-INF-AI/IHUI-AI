// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  USAGE_CURSOR_MAX_AGE_MS,
  buildUsageSummary,
  channelProviderKeyMeta,
  decodeUsageCursor,
  dedupeServedSessionRows,
  deriveGatewayUsageMetadata,
  encodeUsageCursor,
  filterUsageRows,
  mapCallLogToUsageRow,
  parseUsagePeriod,
  resolveUsageCursor,
  sanitizeUsageAttempts,
  summarizeUsageRows,
  usagePeriodSince,
  usageRowId,
  usageSseFrame,
} from '../src/services/relay-magpie-usage.js'
import { storedExtraRecordToUsageRow } from '../src/services/relay-magpie-usage-extras.js'
import {
  beginGatewayRequest,
  buildMagpieConcurrencySnapshot,
  endGatewayRequest,
  resetGatewayConcurrencyForTest,
  snapshotMagpieConcurrency,
  updateGatewayRequest,
} from '../src/services/relay-magpie-concurrency.js'

function log(id: string, time: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    model: 'claude-sonnet',
    providerCode: 'anthropic',
    apiKeyId: 'key-a',
    promptTokens: 10,
    completionTokens: 5,
    totalTokens: 15,
    cacheReadTokens: 2,
    cacheCreationTokens: 1,
    latencyMs: 120,
    ttftMs: 40,
    status: 'success',
    httpStatus: 200,
    costCents: 1.5,
    callType: 'chat',
    conversationId: 'conv-1',
    metadata: { agent: 'claude-code', purpose: 'chat', via: 'magpie', computer: 'pc-1' },
    createdAt: time,
    ...extra,
  }
}

describe('Magpie 用量账本纯函数', () => {
  it('period 解析、窗口起点与稳定行 id', () => {
    expect(parseUsagePeriod('7D')).toBe('7d')
    expect(parseUsagePeriod('bogus')).toBe('today')
    const now = Date.UTC(2026, 11, 22, 10, 30, 0)
    expect(usagePeriodSince('today', now)?.toISOString()).toBe('2026-12-22T00:00:00.000Z')
    expect(usagePeriodSince('all', now)).toBeNull()
    expect(usagePeriodSince('7d', now)?.toISOString()).toBe('2026-12-15T10:30:00.000Z')
    expect(usageRowId('550e8400-e29b-41d4-a716-446655440000')).toBe(
      'u_550e8400e29b41d4a716446655440000',
    )
  })

  it('网关调用行输出 usage_unknown/asked_effort/upstream_status/request_type，缺省不输出', () => {
    const row = mapCallLogToUsageRow(
      log('extra-fields', '2026-12-22T01:30:00.000Z', {
        metadata: {
          agent: 'codex',
          usage_unknown: true,
          asked_effort: 'high',
          upstream_status: '503',
          stream: true,
        },
      }),
    )
    expect(row).toMatchObject({
      usage_unknown: true,
      asked_effort: 'high',
      upstream_status: 503,
      request_type: 'stream',
    })
    const nested = mapCallLogToUsageRow(
      log('nested-fields', '2026-12-22T01:31:00.000Z', {
        metadata: {
          agent: 'claude-code',
          output_config: { effort: 'low' },
          upstreamStatus: 200,
          stream: false,
        },
      }),
    )
    expect(nested).toMatchObject({
      asked_effort: 'low',
      upstream_status: 200,
      request_type: 'sync',
    })
    expect('usage_unknown' in nested).toBe(false)
    const budget = mapCallLogToUsageRow(
      log('budget-fields', '2026-12-22T01:32:00.000Z', {
        metadata: { agent: 'claude-code', thinkingBudget: 4096, stream: 'true' },
      }),
    )
    expect(budget).toMatchObject({ asked_effort: 'medium', request_type: 'stream' })
    const timing = mapCallLogToUsageRow(
      log('timing-fields', '2026-12-22T01:32:30.000Z', {
        metadata: {
          agent: 'codex',
          reasoning_tokens: 12,
          first_text_ms: 210,
          flow_ms: 90,
          effort: 'high',
        },
      }),
    )
    expect(timing).toMatchObject({
      reasoning: 12,
      first_text_ms: 210,
      flow_ms: 90,
      effort: 'high',
    })
    const retriedRow = mapCallLogToUsageRow(
      log('retried-from-attempts', '2026-12-22T01:32:40.000Z', {
        metadata: {
          otel_attempts: [
            { status: 'failed', latency_ms: 10 },
            { status: 'success', latency_ms: 20 },
          ],
        },
      }),
    )
    expect(retriedRow.retried).toBe(true)
    expect(retriedRow.attempts).toEqual([
      { provider_code: '', status: 'failed', latency_ms: 10 },
      { provider_code: '', status: 'success', latency_ms: 20 },
    ])
    expect(sanitizeUsageAttempts(null)).toEqual([])
    expect(sanitizeUsageAttempts('bad')).toEqual([])
    expect(
      sanitizeUsageAttempts([
        {
          provider_code: 'pool-a',
          account_ref: 'acct_anon',
          model: 'm-1',
          status: 'weird',
          http_status: 429,
          latency_ms: '12',
          wait_ms: 3,
          error: 'x'.repeat(700),
        },
        'not-object',
        { status: 'FAILED', http_status: 999, latency_ms: -5, error: 'boom' },
      ]),
    ).toEqual([
      {
        provider_code: 'pool-a',
        account_ref: 'acct_anon',
        model: 'm-1',
        status: 'unknown',
        http_status: 429,
        latency_ms: 12,
        wait_ms: 3,
        error: 'x'.repeat(500),
      },
      { provider_code: '', status: 'failed', latency_ms: 0, error: 'boom' },
    ])
    const singleAttemptRow = mapCallLogToUsageRow(
      log('single-attempt', '2026-12-22T01:32:45.000Z', {
        metadata: { otel_attempts: [{ status: 'success', latency_ms: 20 }] },
      }),
    )
    expect(singleAttemptRow.retried).toBe(false)
    const plain = mapCallLogToUsageRow(log('plain', '2026-12-22T01:33:00.000Z'))
    expect('asked_effort' in plain).toBe(false)
    expect('upstream_status' in plain).toBe(false)
    expect('request_type' in plain).toBe(false)
    const badStatus = mapCallLogToUsageRow(
      log('bad-status', '2026-12-22T01:34:00.000Z', {
        metadata: { upstream_status: 999, stream: '1' },
      }),
    )
    expect('upstream_status' in badStatus).toBe(false)
    expect('request_type' in badStatus).toBe(false)
  })

  it('调用日志映射为脱敏行，支持筛选、汇总与按会话归并', () => {
    const rows = [
      mapCallLogToUsageRow(log('a', '2026-12-22T01:00:00.000Z')),
      mapCallLogToUsageRow(
        log('b', '2026-12-22T02:00:00.000Z', {
          promptTokens: 20,
          completionTokens: 10,
          totalTokens: 30,
          status: 'error',
          httpStatus: 500,
          apiKeyId: null,
          metadata: { agent: 'codex', retried: true, via: 'team' },
        }),
      ),
      mapCallLogToUsageRow(
        log('c', '2026-12-22T03:00:00.000Z', {
          conversationId: 'conv-2',
          metadata: { agent: 'codex' },
        }),
      ),
    ]
    expect(rows[0]).toMatchObject({
      id: 'u_a',
      agent: 'claude-code',
      failed: false,
      retried: false,
      via: 'magpie',
      in: 10,
      out: 5,
      tokens: 15,
      cache_read: 2,
      cache_write: 1,
      origin: 'gateway',
      callerKey: 'key-a',
      original_ids: { request_id: 'a', session_id: 'conv-1' },
    })
    expect(rows[1]).toMatchObject({ failed: true, retried: true, callerKey: 'none' })
    expect(rows[2]!.callerKey).toBe('key-a')

    expect(filterUsageRows(rows, { agent: 'codex' }).map((r) => r.id)).toEqual(['u_b', 'u_c'])
    expect(filterUsageRows(rows, { failed: '1' }).map((r) => r.id)).toEqual(['u_b'])
    expect(filterUsageRows(rows, { retried: 'true' }).map((r) => r.id)).toEqual(['u_b'])
    expect(filterUsageRows(rows, { callerKey: 'none' }).map((r) => r.id)).toEqual(['u_b'])
    expect(filterUsageRows(rows, { via: 'team' }).map((r) => r.id)).toEqual(['u_b'])
    expect(filterUsageRows(rows, { computer: 'pc-1' }).map((r) => r.id)).toEqual(['u_a'])
    expect(filterUsageRows(rows, { q: 'codex' }).map((r) => r.id)).toEqual(['u_b', 'u_c'])
    expect(filterUsageRows(rows, { day: '2026-12-22' })).toHaveLength(3)

    const summary = summarizeUsageRows(rows)
    expect(summary.total).toMatchObject({ requests: 3, failed: 1, tokens: 60, in: 40, out: 20 })
    expect(summary.by.agent['claude-code']).toEqual({ requests: 1, tokens: 15 })
    expect(summary.by.agent.codex).toEqual({ requests: 2, tokens: 45 })
    expect(summary.by.callerKey['key-a']!.requests).toBe(2)
    expect(summary.by.callerKey.none!.requests).toBe(1)
    expect(summary.sessions.map((s) => s.id)).toEqual(['conv-1', 'conv-2'])
    expect(summary.sessionCount).toBe(2)

    const built = buildUsageSummary(rows, 'today')
    expect(built).toMatchObject({
      period: 'today',
      sessionCount: 2,
      through: { requests: 3, tokens: 60 },
      direct: { requests: 0, tokens: 0 },
    })
    expect(usageSseFrame('heartbeat', { at: 't' })).toBe('event: heartbeat\ndata: {"at":"t"}\n\n')
    expect(usageSseFrame('rows', { rows: [] }, 'c1')).toContain('id: c1')
  })

  it('handed_on 行保留计费与 token，但不计入 requests / failed / 会话请求数', () => {
    const normal = mapCallLogToUsageRow(
      log('normal', '2026-12-22T04:00:00.000Z', {
        metadata: { agent: 'claude-code', conversationId: 'conv-1' },
      }),
    )
    const handed = mapCallLogToUsageRow(
      log('handed', '2026-12-22T04:00:01.000Z', {
        status: 'failed',
        metadata: { agent: 'claude-code', handed_on: true, conversationId: 'conv-1' },
      }),
    )
    const handedOnly = mapCallLogToUsageRow(
      log('handed-only', '2026-12-22T04:00:02.000Z', {
        status: 'failed',
        conversationId: 'conv-only-handed',
        metadata: { agent: 'codex', handed_on: true },
      }),
    )
    expect(handed.handed_on).toBe(true)
    const rows = [normal, handed, handedOnly]
    const summary = summarizeUsageRows(rows)
    expect(summary.total).toMatchObject({
      requests: 1,
      failed: 0,
      tokens: 45,
      in: 30,
      out: 15,
    })
    expect(summary.by.agent['claude-code']).toEqual({ requests: 1, tokens: 30 })
    expect(summary.by.agent.codex).toEqual({ requests: 0, tokens: 15 })
    expect(summary.sessions.map((s) => s.id)).toEqual(['conv-1'])
    expect(summary.sessions[0]?.requests).toBe(1)
    expect(summary.sessions[0]?.tokens).toBe(30)
    expect(summary.sessionCount).toBe(1)
    expect(buildUsageSummary(rows, 'today')).toMatchObject({
      through: { requests: 1, tokens: 45 },
      direct: { requests: 0, tokens: 0 },
    })
  })

  it('游标编码解码与四类稳定错误码', () => {
    const now = Date.UTC(2026, 11, 22, 12, 0, 0)
    const start = resolveUsageCursor('start', { agent: 'claude-code' }, now)
    expect(start).toMatchObject({ mode: 'start', fingerprint: 'agent=claude-code' })
    expect(resolveUsageCursor('now', {}, now).mode).toBe('now')

    const payload = {
      v: 1,
      f: 'agent=claude-code',
      t: '2026-12-22T01:00:00.000Z',
      i: 'u_a',
      at: now,
      snap: new Date(now).toISOString(),
    }
    const encoded = encodeUsageCursor(payload)
    expect(decodeUsageCursor(encoded)).toEqual(payload)
    const after = resolveUsageCursor(encoded, { agent: 'claude-code' }, now + 1000)
    expect(after).toMatchObject({ mode: 'after', afterTime: payload.t, afterId: payload.i })

    const codeOf = (fn: () => unknown) => {
      try {
        fn()
        return ''
      } catch (e) {
        return (e as { code?: string; statusCode?: number }).code ?? ''
      }
    }
    expect(codeOf(() => decodeUsageCursor('not-a-cursor'))).toBe('cursor_invalid')
    expect(codeOf(() => resolveUsageCursor(encoded, { agent: 'codex' }, now))).toBe(
      'cursor_filter_changed',
    )
    expect(
      codeOf(() =>
        resolveUsageCursor(encoded, { agent: 'claude-code' }, now + USAGE_CURSOR_MAX_AGE_MS + 1),
      ),
    ).toBe('cursor_expired')
    const v2 = encodeUsageCursor({ ...payload, v: 2 })
    expect(codeOf(() => decodeUsageCursor(v2))).toBe('cursor_reset')
  })
})

describe('网关调用日志 Magpie 四附加字段写入来源', () => {
  it('从请求体提取 asked_effort 与 request_type，并校验响应侧结果字段', () => {
    expect(deriveGatewayUsageMetadata({ reasoning_effort: 'high' }, { stream: true })).toEqual({
      asked_effort: 'high',
      request_type: 'stream',
    })
    expect(deriveGatewayUsageMetadata({ reasoning: { effort: 'low' } }, { stream: false })).toEqual(
      { asked_effort: 'low', request_type: 'sync' },
    )
    expect(
      deriveGatewayUsageMetadata({ thinking: { type: 'enabled', budget_tokens: 4096 } }, {}),
    ).toEqual({ asked_effort: 'medium' })
    expect(
      deriveGatewayUsageMetadata({ output_config: { effort: 'xhigh' }, stream: true }, {}),
    ).toEqual({ asked_effort: 'xhigh', request_type: 'stream' })
    expect(
      deriveGatewayUsageMetadata(
        { thinking_budget: 20000 },
        { upstreamStatus: 502, usageUnknown: true },
      ),
    ).toEqual({ asked_effort: 'high', upstream_status: 502, usage_unknown: true })
    // 非 100–599 的非法上游状态不写入
    expect(deriveGatewayUsageMetadata({}, { upstreamStatus: 999 })).toEqual({})
    expect(deriveGatewayUsageMetadata(null)).toEqual({})
  })
})

describe('Magpie 在途并发快照', () => {
  it('登记、更新、移除并输出脱敏快照', () => {
    resetGatewayConcurrencyForTest()
    const a = beginGatewayRequest({
      id: 'req_a',
      agent: 'claude-code',
      model: 'm1',
      provider: 'anthropic',
      session: 's1',
      phase: 'upstream',
    })
    const b = beginGatewayRequest({ agent: 'codex', model: 'm2' })
    updateGatewayRequest(b, { provider: 'openai', phase: 'slot' })
    const snap = snapshotMagpieConcurrency(Date.now() + 50)
    expect(snap.requests).toBe(2)
    expect(snap.waiting).toBe(0)
    expect(snap.tools).toBe(0)
    expect(snap.active.map((r) => r.id)).toEqual([a, b])
    expect(snap.active[0]).toMatchObject({
      phase: 'upstream',
      provider: 'anthropic',
      session: 's1',
    })
    expect(snap.active[1]).toMatchObject({ agent: 'codex', provider: 'openai', phase: 'slot' })
    expect(JSON.stringify(snap)).not.toContain('Key')
    endGatewayRequest(a)
    expect(snapshotMagpieConcurrency().requests).toBe(1)
    endGatewayRequest(b)
    expect(snapshotMagpieConcurrency().requests).toBe(0)
  })

  it('已被网关服务的会话行从账本移除并产出删除指令，不误删同会话其它调用', () => {
    const gateway = mapCallLogToUsageRow(
      log('gw-1', '2026-12-22T03:00:00.000Z', {
        metadata: { agent: 'claude-code', message_id: 'msg-1', response_id: 'resp-1' },
      }),
    )
    const servedSession = storedExtraRecordToUsageRow(
      { model: 'claude-sonnet', t: '2026-12-22T03:00:01.000Z', message_id: 'msg-1' },
      'session',
      'f1',
    )!
    const siblingSession = storedExtraRecordToUsageRow(
      {
        model: 'claude-sonnet',
        t: '2026-12-22T03:05:00.000Z',
        message_id: 'msg-2',
        native_session_id: 'native-1',
      },
      'session',
      'f1',
    )!
    const gatewaySameNative = mapCallLogToUsageRow(
      log('gw-2', '2026-12-22T03:04:00.000Z', {
        metadata: { native_session_id: 'native-1', message_id: 'msg-3' },
      }),
    )
    const { rows, deleted, shadowRows } = dedupeServedSessionRows([
      gateway,
      gatewaySameNative,
      servedSession,
      siblingSession,
    ])
    expect(rows.map((r) => r.id)).toEqual([gateway.id, gatewaySameNative.id, siblingSession.id])
    expect(deleted).toEqual([{ id: servedSession.id, seq: servedSession.seq }])
    expect(shadowRows.map((r) => r.id)).toEqual([servedSession.id])
    expect(gateway.original_ids).toMatchObject({ response_id: 'resp-1', message_id: 'msg-1' })
  })

  it('纯构造按开始时间排序且 ms 不为负', () => {
    const snap = buildMagpieConcurrencySnapshot(
      [
        { id: 'b', agent: 'x', model: 'm', provider: '', session: '', started: 2000 },
        { id: 'a', agent: 'x', model: 'm', provider: 'p', session: 's', started: 1000 },
      ],
      3000,
      2,
      1,
      { key: 2 },
    )
    expect(snap.active.map((r) => r.id)).toEqual(['a', 'b'])
    expect(snap.active[0]!.ms).toBe(2000)
    expect(snap).toMatchObject({ requests: 2, waiting: 2, tools: 1, data: { key: 2 } })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('用量行扩展归因与重试信息（第 237 批）', () => {
  it('映射 tries/handed_on/tier_*/upstream_stop/sent_model/providerKey*', () => {
    const row = mapCallLogToUsageRow(
      log('attrib-1', '2026-12-22T02:00:00.000Z', {
        model: 'claude-sonnet-4.6',
        metadata: {
          agent: 'codex',
          tries: 3,
          handed_on: true,
          tier_asked: 'fast',
          tier_sent: 'priority',
          tier_served: 'priority',
          upstream_stop: 'end_turn',
          sent_model: 'claude-sonnet-4-6-20260101',
          provider_key_id: 'kp-1',
          provider_key_name: 'Claude 主账号 #1',
          otel_attempts: [
            {
              provider_code: 'anthropic',
              model: 'claude-sonnet-4.6',
              status: 'failed',
              latency_ms: 10,
            },
            {
              provider_code: 'anthropic',
              model: 'claude-sonnet-4.6',
              status: 'success',
              latency_ms: 20,
            },
          ],
        },
      }),
    )
    expect(row.tries).toBe(3)
    expect(row.handed_on).toBe(true)
    expect(row.tier_asked).toBe('fast')
    expect(row.tier_sent).toBe('priority')
    expect(row.tier_served).toBe('priority')
    expect(row.upstream_stop).toBe('end_turn')
    expect(row.sent_model).toBe('claude-sonnet-4-6-20260101')
    expect(row.providerKeyId).toBe('kp-1')
    expect(row.providerKeyName).toBe('Claude 主账号 #1')
  })

  it('单次尝试/同名模型/缺省字段不输出多余键', () => {
    const row = mapCallLogToUsageRow(log('single-1', '2026-12-22T02:01:00.000Z'))
    expect(row.tries).toBeUndefined()
    expect(row.handed_on).toBeUndefined()
    expect(row.tier_asked).toBeUndefined()
    expect(row.sent_model).toBeUndefined()
    expect(row.providerKeyId).toBeUndefined()
    expect(row.providerKeyName).toBeUndefined()
    const sameModel = mapCallLogToUsageRow(
      log('same-1', '2026-12-22T02:02:00.000Z', { metadata: { sent_model: 'claude-sonnet' } }),
    )
    expect(sameModel.sent_model).toBeUndefined()
  })

  it('请求侧服务档位写入 tier_asked：service_tier 优先，fast speed 记 fast', () => {
    expect(deriveGatewayUsageMetadata({ service_tier: 'flex' })).toMatchObject({
      tier_asked: 'flex',
    })
    expect(deriveGatewayUsageMetadata({ speed: 'fast' })).toMatchObject({ tier_asked: 'fast' })
    expect(deriveGatewayUsageMetadata({ speed: 'ultrafast' })).toMatchObject({
      tier_asked: 'ultrafast',
    })
    expect(deriveGatewayUsageMetadata({ speed: 'normal' }).tier_asked).toBeUndefined()
  })

  it('channelProviderKeyMeta 只带 id 与名称、空值不输出', () => {
    expect(channelProviderKeyMeta({ keyPoolId: 'kp-9', keyName: 'Key A' })).toEqual({
      provider_key_id: 'kp-9',
      provider_key_name: 'Key A',
    })
    expect(channelProviderKeyMeta(null)).toEqual({})
    expect(channelProviderKeyMeta({ keyPoolId: '  ', keyName: '' })).toEqual({})
  })
})
