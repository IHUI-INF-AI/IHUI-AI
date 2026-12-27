// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  appendReportedUsageBatchForCaller,
  appendReportedUsageForCaller,
  loadExtraUsageRows,
  MagpieUsageRecordError,
  magpieDirectUsageFilePaths,
  magpieReportedUsageFilePath,
  normalizeReportedUsageInput,
  REPORTED_USAGE_MAX_BATCH,
  storedExtraRecordToUsageRow,
} from '../src/services/relay-magpie-usage-extras.js'
import { buildUsageSummary } from '../src/services/relay-magpie-usage.js'

const dirs: string[] = []
function tempEnv() {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-usage-extra-'))
  dirs.push(dir)
  const direct = join(dir, 'direct-usage.jsonl')
  const reported = join(dir, 'reported-usage.jsonl')
  return {
    dir,
    direct,
    reported,
    env: {
      RELAY_MAGPIE_DIRECT_USAGE_FILE: direct,
      RELAY_MAGPIE_REPORTED_USAGE_FILE: reported,
    } as NodeJS.ProcessEnv,
  }
}

const NOW = Date.parse('2026-12-22T03:00:00.000Z')
const caller = { id: 'key-1', userId: 'user-1' }
function record(overrides: Record<string, unknown> = {}) {
  return {
    t: '2026-12-22T02:00:00.000Z',
    agent: 'my-app',
    provider: 'anthropic',
    model: 'claude-sonnet-4-6',
    rid: 'req_01',
    in: 1200,
    out: 340,
    cache_read: 9000,
    cache_write: 0,
    ms: 2400,
    ttft_ms: 610,
    status: 200,
    ...overrides,
  }
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try {
      rmSync(dir, { recursive: true, force: true })
    } catch {}
  }
})

describe('Magpie 直连与上报用量补充账本（第 198/199/200 批）', () => {
  it('上报契约校验：必填 t/agent/provider/model/rid，越界时间与负数整条拒绝并带 index/param', () => {
    expect(() => normalizeReportedUsageInput(caller, {}, NOW)).toThrow(/record 0: t: is required/)
    expect(() => normalizeReportedUsageInput(caller, record({ t: 'bad' }), NOW)).toThrow(
      /record 0: t: must be an RFC 3339 time/,
    )
    expect(() =>
      normalizeReportedUsageInput(caller, record({ t: '1999-12-31T23:59:59Z' }), NOW),
    ).toThrow(/must not be before 2000-01-01/)
    expect(() =>
      normalizeReportedUsageInput(caller, record({ t: '2026-12-22T04:00:01Z' }), NOW),
    ).toThrow(/must not be more than one hour ahead/)
    expect(() => normalizeReportedUsageInput(caller, record({ agent: '' }), NOW)).toThrow(
      /record 0: agent: is required/,
    )
    expect(() => normalizeReportedUsageInput(caller, record({ provider: '' }), NOW)).toThrow(
      /record 0: provider: is required/,
    )
    expect(() => normalizeReportedUsageInput(caller, record({ model: '' }), NOW)).toThrow(
      /record 0: model: is required/,
    )
    expect(() => normalizeReportedUsageInput(caller, record({ rid: '' }), NOW)).toThrow(
      /record 0: rid: is required/,
    )
    try {
      normalizeReportedUsageInput(caller, record({ in: -1 }), NOW, 3)
      throw new Error('expected throw')
    } catch (err) {
      expect(err).toBeInstanceOf(MagpieUsageRecordError)
      const e = err as MagpieUsageRecordError
      expect(e.index).toBe(3)
      expect(e.param).toBe('in')
      expect(e.message).toBe('record 3: in: must not be negative')
    }
    try {
      normalizeReportedUsageInput(caller, record({ ttft_ms: 700, first_text_ms: 600 }), NOW)
      throw new Error('expected throw')
    } catch (err) {
      expect((err as MagpieUsageRecordError).param).toBe('first_text_ms')
    }
  })

  it('上报字段落账：req/served/labels/session/err 原样保留，original_ids.request_id 取 rid，source=reported', () => {
    const { record: rec, row } = normalizeReportedUsageInput(
      caller,
      record({
        cost: 0.125,
        effort: 'high',
        session: 'sess-1',
        err: 'upstream timeout',
        req: 'claude-sonnet-4-5',
        served: 'claude-sonnet-4-6',
        providerAccount: 'acc-a',
        providerKeyName: 'key-name-a',
        cache_write_1h: 7,
        reasoning: 33,
        first_text_ms: 620,
        flow_ms: 100,
      }),
      NOW,
    )
    expect(rec.ownerKeyId).toBe('key-1')
    expect(rec.ownerUserId).toBe('user-1')
    expect(rec.rid).toBe('req_01')
    expect(rec.tokens).toBe(1540)
    expect(rec.cost).toBe(0.125)
    expect(rec.account).toBe('acc-a')
    expect(rec.providerKeyName).toBe('key-name-a')
    expect(rec.failed).toBe(true)
    expect(rec.conversationId).toBe('sess-1')
    expect(row.origin).toBe('reported')
    expect(row.source).toBe('reported')
    expect(row.callerKey).toBe('key-1')
    expect(row.via).toBe('reported')
    expect(row.providerKeyName).toBe('key-name-a')
    expect(row.req).toBe('claude-sonnet-4-5')
    expect(row.served).toBe('claude-sonnet-4-6')
    expect(row.effort).toBe('high')
    expect(row.err).toBe('upstream timeout')
    expect(row.cache_write_1h).toBe(7)
    expect(row.reasoning).toBe(33)
    expect(row.first_text_ms).toBe(620)
    expect(row.flow_ms).toBe(100)
    expect(row.original_ids.request_id).toBe('req_01')
    expect(row.original_ids.session_id).toBe('sess-1')
  })

  it('落盘记录映射：会话行 origin=session，不编造 request_id；非法行返回 null', () => {
    const row = storedExtraRecordToUsageRow(
      {
        id: 'local-1',
        time: '2026-12-22T02:00:00.000Z',
        model: 'gpt-5',
        ownerKeyId: 'key-9',
        agent: 'codex',
        input_tokens: 8,
        output_tokens: 4,
        tokens: 99,
      },
      'session',
      'file-1',
    )
    expect(row?.id).toBe('u_local1')
    expect(row?.origin).toBe('session')
    expect(row?.tokens).toBe(99)
    expect(row?.callerKey).toBe('key-9')
    expect(row?.original_ids).toEqual({})
    const withSource = storedExtraRecordToUsageRow(
      {
        id: 'local-2',
        request_id: 'vendor-req-2',
        session_id: 'sess-2',
        native_session_id: 'native-2',
        time: '2026-12-22T02:00:00.000Z',
        model: 'gpt-5',
      },
      'session',
    )
    expect(withSource?.original_ids).toEqual({
      request_id: 'vendor-req-2',
      session_id: 'sess-2',
      native_session_id: 'native-2',
    })
    expect(storedExtraRecordToUsageRow({ time: '2026-12-22T02:00:00.000Z' }, 'session')).toBeNull()
    expect(storedExtraRecordToUsageRow({ model: 'm', time: 'bad' }, 'reported')).toBeNull()
  })

  it('路径约定：环境变量覆盖优先，直连支持多文件，默认与库配置同目录', () => {
    const env = tempEnv()
    expect(magpieReportedUsageFilePath(env.env)).toBe(env.reported)
    expect(magpieDirectUsageFilePaths(env.env)).toEqual([env.direct])
    expect(
      magpieDirectUsageFilePaths({
        RELAY_MAGPIE_DIRECT_USAGE_FILE: ' /a.jsonl ; /b.jsonl ; ',
      } as NodeJS.ProcessEnv),
    ).toEqual(['/a.jsonl', '/b.jsonl'])
    expect(magpieReportedUsageFilePath({} as NodeJS.ProcessEnv)).toMatch(/reported-usage\.jsonl$/)
  })

  it('批量上报：新 rid 接收、同批重复与重启后重复跳过，响应 {accepted,skipped,records}', async () => {
    const { env, reported } = tempEnv()
    const first = await appendReportedUsageBatchForCaller(
      caller,
      [
        record({ rid: 'req_01' }),
        record({ rid: 'req_02', in: 10, out: 5 }),
        record({ rid: 'req_01' }),
      ],
      { env, now: NOW },
    )
    expect(first).toEqual({
      accepted: 2,
      skipped: 1,
      records: [
        { index: 0, rid: 'req_01', status: 'accepted' },
        { index: 1, rid: 'req_02', status: 'accepted' },
        { index: 2, rid: 'req_01', status: 'skipped' },
      ],
    })
    expect(readFileSync(reported, 'utf8').trim().split('\n')).toHaveLength(2)
    const second = await appendReportedUsageBatchForCaller(
      { id: 'key-2', userId: 'user-2' },
      record({ rid: 'req_01', in: 999 }),
      { env, now: NOW },
    )
    expect(second).toEqual({
      accepted: 0,
      skipped: 1,
      records: [{ index: 0, rid: 'req_01', status: 'skipped' }],
    })
    expect(readFileSync(reported, 'utf8').trim().split('\n')).toHaveLength(2)
    const single = await appendReportedUsageBatchForCaller(caller, record({ rid: 'req_03' }), {
      env,
      now: NOW,
    })
    expect(single.accepted).toBe(1)
    expect(single.records[0]).toEqual({ index: 0, rid: 'req_03', status: 'accepted' })
  })

  it('批量原子性：任一记录非法整批拒绝且不写盘；超过 5000 条拒绝', async () => {
    const { env, reported } = tempEnv()
    await expect(
      appendReportedUsageBatchForCaller(
        caller,
        [record({ rid: 'ok-1' }), record({ rid: 'bad-1', in: -5 })],
        { env, now: NOW },
      ),
    ).rejects.toMatchObject({
      index: 1,
      param: 'in',
      message: 'record 1: in: must not be negative',
    })
    expect(existsSync(reported)).toBe(false)
    const tooMany = Array.from({ length: REPORTED_USAGE_MAX_BATCH + 1 }, (_, i) =>
      record({ rid: `r-${i}` }),
    )
    await expect(
      appendReportedUsageBatchForCaller(caller, tooMany, { env, now: NOW }),
    ).rejects.toMatchObject({ param: 'records' })
    expect(existsSync(reported)).toBe(false)
  })

  it('兼容单条入口：重复 rid 返回 duplicate=true 与已有行', async () => {
    const { env, reported } = tempEnv()
    const first = await appendReportedUsageForCaller(caller, record({ rid: 'req-1' }), {
      env,
      now: NOW,
    })
    expect(first.duplicate).toBe(false)
    expect(first.id).toBe('req-1')
    const second = await appendReportedUsageForCaller(caller, record({ rid: 'req-1', in: 999 }), {
      env,
      now: NOW,
    })
    expect(second.duplicate).toBe(true)
    expect(second.row.tokens).toBe(1540)
    expect(readFileSync(reported, 'utf8').trim().split('\n')).toHaveLength(1)
  })

  it('补充账本合并读取：损坏行跳过、跨用户隔离、受限 Key 只看自己的记录，上报行带 reported origin', async () => {
    const { env, direct } = tempEnv()
    writeFileSync(
      direct,
      [
        JSON.stringify({
          id: 'd1',
          time: '2026-12-22T01:00:00.000Z',
          model: 'local-model',
          tokens: 7,
          agent: 'cursor',
          ownerUserId: 'user-1',
        }),
        '{broken-json',
        JSON.stringify({
          id: 'd2',
          time: '2026-12-22T01:10:00.000Z',
          model: 'other-user-model',
          ownerUserId: 'user-2',
          tokens: 5,
        }),
      ].join('\n') + '\n',
    )
    await appendReportedUsageForCaller(
      caller,
      record({ rid: 'r1', model: 'reported-model', in: 10, out: 1, t: '2026-12-22T01:20:00.000Z' }),
      { env, now: NOW },
    )
    await appendReportedUsageForCaller(
      { id: 'key-2', userId: 'user-1' },
      record({
        rid: 'r2',
        model: 'other-key-model',
        in: 12,
        out: 1,
        t: '2026-12-22T01:30:00.000Z',
      }),
      { env, now: NOW },
    )

    const full = await loadExtraUsageRows(caller, false, null, env)
    expect(full.map((r) => r.id).sort()).toEqual(['u_d1', 'u_r1', 'u_r2'])
    expect(full.find((r) => r.id === 'u_r1')?.source).toBe('reported')
    const held = await loadExtraUsageRows(caller, true, null, env)
    expect(held.map((r) => r.id)).toEqual(['u_r1'])
    const since = new Date('2026-12-22T01:15:00.000Z')
    const recent = await loadExtraUsageRows(caller, false, since, env)
    expect(recent.map((r) => r.id).sort()).toEqual(['u_r1', 'u_r2'])
    const otherUser = await loadExtraUsageRows({ id: 'key-1', userId: 'user-2' }, false, null, env)
    expect(otherUser.map((r) => r.id)).toEqual(['u_d2'])
  })

  it('用户自助账本严格归属：缺失 ownerUserId 的历史行不给普通用户，默认口径仍兼容', async () => {
    const { env, direct } = tempEnv()
    writeFileSync(
      direct,
      [
        JSON.stringify({
          id: 'd0',
          time: '2026-12-22T01:00:00.000Z',
          model: 'legacy-unowned',
          tokens: 1,
        }),
        JSON.stringify({
          id: 'd1',
          time: '2026-12-22T01:05:00.000Z',
          model: 'mine',
          tokens: 2,
          ownerUserId: 'user-1',
        }),
        JSON.stringify({
          id: 'd2',
          time: '2026-12-22T01:10:00.000Z',
          model: 'other',
          tokens: 3,
          ownerUserId: 'user-2',
        }),
      ].join('\n') + '\n',
    )
    const compat = await loadExtraUsageRows(caller, false, null, env)
    expect(compat.map((r) => r.id).sort()).toEqual(['u_d0', 'u_d1'])
    const strict = await loadExtraUsageRows(caller, false, null, env, { requireOwner: true })
    expect(strict.map((r) => r.id)).toEqual(['u_d1'])
    const otherStrict = await loadExtraUsageRows(
      { id: 'key-2', userId: 'user-2' },
      false,
      null,
      env,
      {
        requireOwner: true,
      },
    )
    expect(otherStrict.map((r) => r.id)).toEqual(['u_d2'])
  })

  it('账本拆分区分 through 与 direct：网关行计入 through，会话/上报行计入 direct', () => {
    const base = {
      time: '2026-12-22T01:00:00.000Z',
      agent: 'a',
      provider: 'p',
      model: 'm',
      account: 'acc',
      callerKey: 'key-1',
      purpose: 'chat',
      failed: false,
      retried: false,
      via: 'magpie',
      computer: 'pc',
      in: 10,
      out: 5,
      tokens: 15,
      cache_read: 0,
      cache_write: 0,
      cost: 0,
      ms: 1,
      ttft_ms: null,
      status: 200,
      seq: 1,
      conversationId: '',
      original_ids: {},
    }
    const summary = buildUsageSummary(
      [
        { ...base, id: 'u_1', origin: 'gateway' },
        { ...base, id: 'd_1', origin: 'session', tokens: 20, via: 'session' },
        { ...base, id: 'r_1', origin: 'reported', tokens: 30, via: 'reported' },
      ],
      'today',
    )
    expect(summary.through).toEqual({ requests: 1, tokens: 15 })
    expect(summary.direct).toEqual({ requests: 2, tokens: 50 })
    expect((summary.total as { requests: number }).requests).toBe(3)
    expect((summary.total as { tokens: number }).tokens).toBe(65)
  })

  it('扩展账本行保留 usage_unknown/asked_effort/upstream_status/request_type', () => {
    const row = storedExtraRecordToUsageRow(
      {
        t: '2026-12-22T02:00:00.000Z',
        agent: 'codex',
        provider: 'openai',
        model: 'gpt-5',
        rid: 'extra-field-1',
        usage_unknown: true,
        asked_effort: 'high',
        upstream_status: 502,
        request_type: 'stream',
      },
      'session',
    )
    expect(row).toMatchObject({
      usage_unknown: true,
      asked_effort: 'high',
      upstream_status: 502,
      request_type: 'stream',
    })
    const bad = storedExtraRecordToUsageRow(
      {
        t: '2026-12-22T02:00:00.000Z',
        agent: 'codex',
        provider: 'openai',
        model: 'gpt-5',
        rid: 'extra-field-2',
        upstream_status: 42,
        request_type: 'bogus',
      },
      'session',
    )
    expect('upstream_status' in bad!).toBe(false)
    expect('request_type' in bad!).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
