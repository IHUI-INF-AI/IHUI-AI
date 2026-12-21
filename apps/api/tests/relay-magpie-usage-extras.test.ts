// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  appendReportedUsageForCaller,
  loadExtraUsageRows,
  magpieDirectUsageFilePaths,
  magpieReportedUsageFilePath,
  normalizeReportedUsageInput,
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

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try {
      rmSync(dir, { recursive: true, force: true })
    } catch {}
  }
})

describe('Magpie 直连与上报用量补充账本（第 198 批）', () => {
  it('上报输入校验：缺模型/非法时间 400 具名错误，默认值与非负取整正确', () => {
    expect(() => normalizeReportedUsageInput({ id: 'k', userId: 'u' }, {})).toThrow(
      /必须提供 model/,
    )
    expect(() =>
      normalizeReportedUsageInput({ id: 'k', userId: 'u' }, { model: 'm', time: 'bad-time' }),
    ).toThrow(/时间无效/)
    const { record, row } = normalizeReportedUsageInput(
      { id: 'key-1', userId: 'user-1' },
      {
        model: ' deepseek-chat ',
        agent: 'claude-code',
        prompt_tokens: 10,
        completion_tokens: 5,
        cache_read: 2,
        cost: -9,
        ms: 120.9,
        ttft_ms: 40,
        failed: 'true',
        retried: 1,
        time: '2026-12-22T01:00:00.000Z',
      },
      0,
    )
    expect(record.ownerKeyId).toBe('key-1')
    expect(record.ownerUserId).toBe('user-1')
    expect(record.tokens).toBe(15)
    expect(record.cost).toBe(0)
    expect(record.ms).toBe(120)
    expect(record.failed).toBe(true)
    expect(record.retried).toBe(true)
    expect(row.origin).toBe('reported')
    expect(row.callerKey).toBe('key-1')
    expect(row.via).toBe('reported')
    expect(row.original_ids.request_id).toBeUndefined()
  })

  it('落盘记录映射：照常计算 tokens，非法行返回 null，会话行 origin=session 且无来源 id 不编造 request_id', () => {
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

  it('上报落盘幂等：同 Key 同 id 第二次返回 duplicate=true 且文件只追加一行', async () => {
    const { env, reported } = tempEnv()
    const first = await appendReportedUsageForCaller(
      { id: 'key-1', userId: 'user-1' },
      { id: 'req-1', model: 'deepseek-chat', tokens: 12 },
      { env, now: Date.parse('2026-12-22T03:00:00.000Z') },
    )
    expect(first.duplicate).toBe(false)
    expect(first.id).toBe('req-1')
    const second = await appendReportedUsageForCaller(
      { id: 'key-1', userId: 'user-1' },
      { id: 'req-1', model: 'deepseek-chat', tokens: 999 },
      { env, now: Date.parse('2026-12-22T03:05:00.000Z') },
    )
    expect(second.duplicate).toBe(true)
    expect(second.row.tokens).toBe(12)
    const lines = readFileSync(reported, 'utf8').trim().split('\n')
    expect(lines).toHaveLength(1)
  })

  it('补充账本合并读取：损坏行跳过、跨用户隔离、受限 Key 只看自己的记录', async () => {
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
      { id: 'key-1', userId: 'user-1' },
      { id: 'r1', model: 'reported-model', tokens: 11, time: '2026-12-22T01:20:00.000Z' },
      { env },
    )
    await appendReportedUsageForCaller(
      { id: 'key-2', userId: 'user-1' },
      { id: 'r2', model: 'other-key-model', tokens: 13, time: '2026-12-22T01:30:00.000Z' },
      { env },
    )

    const full = await loadExtraUsageRows({ id: 'key-1', userId: 'user-1' }, false, null, env)
    expect(full.map((r) => r.id).sort()).toEqual(['u_d1', 'u_r1', 'u_r2'])
    const held = await loadExtraUsageRows({ id: 'key-1', userId: 'user-1' }, true, null, env)
    expect(held.map((r) => r.id)).toEqual(['u_r1'])
    const since = new Date('2026-12-22T01:15:00.000Z')
    const recent = await loadExtraUsageRows({ id: 'key-1', userId: 'user-1' }, false, since, env)
    expect(recent.map((r) => r.id).sort()).toEqual(['u_r1', 'u_r2'])
    const otherUser = await loadExtraUsageRows({ id: 'key-1', userId: 'user-2' }, false, null, env)
    expect(otherUser.map((r) => r.id)).toEqual(['u_d2'])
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
