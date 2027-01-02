// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 微信总管推送通道旁路巡检回归（2026-12-28 立）。
 *
 * 钉住三件事：判定口径（掉线 / 推送过期）、阈值内不误报、同一故障只提醒一次且恢复清零。
 */

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  checkMasterChannelHealth,
  evaluateMasterChannelHealth,
  type MasterChannelAccountRow,
} from '../wechat-hub/master-channel-watch'

function row(overrides: Partial<MasterChannelAccountRow> = {}): MasterChannelAccountRow {
  return {
    id: 'acc-1',
    status: 'online',
    backend: 'ilink',
    lastError: null,
    metadata: {
      master: { enabled: true, notifyChatId: 'chat-1' },
      pushHealth: { ready: true, reason: null },
    },
    ...overrides,
  }
}

const tempDirs: string[] = []
function tempStateFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-wechat-watch-'))
  tempDirs.push(dir)
  return join(dir, 'state.json')
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('evaluateMasterChannelHealth', () => {
  it('没开启总管通知的账号不纳入巡检（即使掉线也不告警）', () => {
    const result = evaluateMasterChannelHealth(
      row({ status: 'error', metadata: { master: { enabled: false } } }),
    )
    expect(result.master).toBe(false)
    expect(result.healthy).toBe(true)
  })

  it('在线且推送健康 → 健康', () => {
    const result = evaluateMasterChannelHealth(row())
    expect(result).toMatchObject({ master: true, healthy: true, kind: null })
  })

  it('账号掉线（error）→ down', () => {
    const result = evaluateMasterChannelHealth(
      row({ status: 'error', lastError: 'fetch failed' }),
    )
    expect(result.kind).toBe('down')
    expect(result.healthy).toBe(false)
    expect(result.reason).toContain('fetch failed')
  })

  it('在线但主动推送上下文过期 → push-blocked', () => {
    const result = evaluateMasterChannelHealth(
      row({
        metadata: {
          master: { enabled: true, notifyChatId: 'chat-1' },
          pushHealth: { ready: false, reason: '上下文过期' },
        },
      }),
    )
    expect(result.kind).toBe('push-blocked')
    expect(result.reason).toContain('上下文过期')
  })
})

describe('checkMasterChannelHealth', () => {
  const down = [row({ status: 'error', lastError: 'fetch failed' })]

  it('掉线 15 分钟内不误报，到阈值只通知一次，恢复后清零重新计', async () => {
    const stateFile = tempStateFile()
    const calls: Array<{ reason: string; since: number }> = []
    const notify = (input: { reason: string; since: number }) => {
      calls.push(input)
    }
    const t0 = 1_000_000

    let result = await checkMasterChannelHealth(down, { now: t0, stateFile, notify })
    expect(result.unhealthy).toBe(true)
    expect(calls).toHaveLength(0)

    await checkMasterChannelHealth(down, { now: t0 + 14 * 60_000, stateFile, notify })
    expect(calls).toHaveLength(0)

    result = await checkMasterChannelHealth(down, { now: t0 + 15 * 60_000, stateFile, notify })
    expect(result.alerted).toBe(true)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.since).toBe(t0)

    // 同一故障下一轮不再重复提醒
    await checkMasterChannelHealth(down, { now: t0 + 16 * 60_000, stateFile, notify })
    expect(calls).toHaveLength(1)

    // 恢复健康 → 状态清零
    result = await checkMasterChannelHealth([row()], { now: t0 + 17 * 60_000, stateFile, notify })
    expect(result.unhealthy).toBe(false)

    // 之后再次故障，重新从 0 计，满阈值再提醒一次
    await checkMasterChannelHealth(down, { now: t0 + 20 * 60_000, stateFile, notify })
    expect(calls).toHaveLength(1)
    await checkMasterChannelHealth(down, { now: t0 + 35 * 60_000, stateFile, notify })
    expect(calls).toHaveLength(2)
  })

  it('推送上下文过期/额度用尽只留痕，不发告警邮件（平台固定上限，不是生产故障）', async () => {
    const stateFile = tempStateFile()
    const calls: number[] = []
    const blocked = [
      row({
        metadata: {
          master: { enabled: true, notifyChatId: 'chat-1' },
          pushHealth: { ready: false, reason: 'prepare failed' },
        },
      }),
    ]
    const notify = () => {
      calls.push(1)
    }
    const t0 = 5_000_000
    let result = await checkMasterChannelHealth(blocked, { now: t0, stateFile, notify })
    expect(result.unhealthy).toBe(true)
    expect(result.alerted).toBe(false)
    await checkMasterChannelHealth(blocked, { now: t0 + 45 * 60_000, stateFile, notify })
    await checkMasterChannelHealth(blocked, { now: t0 + 24 * 60 * 60_000, stateFile, notify })
    expect(calls).toHaveLength(0)
    // 掉线计时不被推送暂停污染：随后真掉线仍需从头计 15 分钟
    const down = [row({ status: 'error', lastError: 'fetch failed' })]
    await checkMasterChannelHealth(down, { now: t0 + 25 * 60 * 60_000, stateFile, notify })
    expect(calls).toHaveLength(0)
    result = await checkMasterChannelHealth(down, {
      now: t0 + 25 * 60 * 60_000 + 15 * 60_000,
      stateFile,
      notify,
    })
    expect(result.alertedNow).toBe(true)
    expect(calls).toHaveLength(1)
  })

  it('发信失败不标记已告警，冷却 10 分钟后重试', async () => {
    const stateFile = tempStateFile()
    let fail = true
    const calls: number[] = []
    const notify = () => {
      calls.push(1)
      if (fail) throw new Error('smtp down')
    }
    const t0 = 1_000_000
    await checkMasterChannelHealth(down, { now: t0, stateFile, notify })
    await checkMasterChannelHealth(down, { now: t0 + 15 * 60_000, stateFile, notify })
    expect(calls).toHaveLength(1)

    // 冷却期内不重复拉起发信子进程
    await checkMasterChannelHealth(down, { now: t0 + 15 * 60_000 + 30_000, stateFile, notify })
    expect(calls).toHaveLength(1)

    // 冷却结束且这次发成功 → 记已告警，不再重试
    fail = false
    const result = await checkMasterChannelHealth(down, {
      now: t0 + 15 * 60_000 + 11 * 60_000,
      stateFile,
      notify,
    })
    expect(calls).toHaveLength(2)
    expect(result.alerted).toBe(true)
    await checkMasterChannelHealth(down, {
      now: t0 + 15 * 60_000 + 12 * 60_000,
      stateFile,
      notify,
    })
    expect(calls).toHaveLength(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
