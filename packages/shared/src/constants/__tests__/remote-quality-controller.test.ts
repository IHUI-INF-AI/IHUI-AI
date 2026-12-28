import { describe, expect, it } from 'vitest'
import {
  REMOTE_QUALITY_COOLDOWN_MS,
  createRemoteQualityState,
  evaluateRemoteQuality,
  lockRemoteQuality,
} from '../remote-quality-controller'

describe('remote-quality-controller 自适应画质策略', () => {
  it('连续两个低帧窗口才降档，并进入 8 秒冷却', () => {
    let state = createRemoteQualityState('hd', 'hd')
    const low = { fps: 8, rttMs: 100 }
    let out = evaluateRemoteQuality(state, low, 1000)
    expect(out.action).toBe('none')
    state = out.state
    out = evaluateRemoteQuality(state, low, 2000)
    expect(out.action).toBe('down')
    expect(out.key).toBe('smooth')
    expect(out.state.lastSwitchAtMs).toBe(2000)
    state = out.state
    // 冷却期内即使继续低帧也不会再切（已经最低档）
    out = evaluateRemoteQuality(state, low, 3000)
    expect(out.action).toBe('none')
  })

  it('高 RTT 也判定为低质量，两个窗口后降档', () => {
    let state = createRemoteQualityState('uhd', 'uhd')
    state = evaluateRemoteQuality(state, { fps: 30, rttMs: 300 }, 1000).state
    const out = evaluateRemoteQuality(state, { fps: 30, rttMs: 280 }, 2000)
    expect(out.action).toBe('down')
    expect(out.key).toBe('hd')
  })

  it('连续三个健康窗口才升档，默认上限为 hd，冷却期内不升', () => {
    let state = createRemoteQualityState('smooth', 'hd')
    const good = { fps: 30, rttMs: 60 }
    state = evaluateRemoteQuality(state, good, 1000).state
    state = evaluateRemoteQuality(state, good, 2000).state
    const out = evaluateRemoteQuality(state, good, 3000)
    expect(out.action).toBe('up')
    expect(out.key).toBe('hd')
    // 已到 ceiling，继续健康也不再升档
    let next = out.state
    for (let t = 11000; t <= 15000; t += 1000) {
      const r = evaluateRemoteQuality(next, good, t)
      expect(r.action).toBe('none')
      next = r.state
    }
    expect(next.current).toBe('hd')
  })

  it('冷却期内不立即反向切换，手动锁定后所有自动评估失效', () => {
    let state = createRemoteQualityState('smooth', 'hd')
    for (const t of [1000, 2000, 3000])
      state = evaluateRemoteQuality(state, { fps: 30, rttMs: 50 }, t).state
    expect(state.current).toBe('hd')
    expect(state.lastSwitchAtMs).toBe(3000)
    // 刚升档后马上连续低帧：两个窗口内降档条件成立，但冷却未过 => 先不切
    state = evaluateRemoteQuality(state, { fps: 5, rttMs: 500 }, 4000).state
    const blocked = evaluateRemoteQuality(state, { fps: 5, rttMs: 500 }, 5000)
    expect(blocked.action).toBe('none')
    expect(blocked.state.current).toBe('hd')
    // 冷却结束后下一次仍满足条件就降档
    const allowed = evaluateRemoteQuality(
      blocked.state,
      { fps: 5, rttMs: 500 },
      3000 + REMOTE_QUALITY_COOLDOWN_MS,
    )
    expect(allowed.action).toBe('down')
    expect(allowed.key).toBe('smooth')
    const locked = lockRemoteQuality(createRemoteQualityState('smooth', 'hd'), 'hd')
    const lockedOut = evaluateRemoteQuality(locked, { fps: 1, rttMs: 900 }, 99999)
    expect(lockedOut.action).toBe('none')
    expect(lockedOut.key).toBe('hd')
  })

  it('非法采样不改变状态，中间态清空连续计数', () => {
    const state = createRemoteQualityState('smooth', 'hd')
    expect(evaluateRemoteQuality(state, { fps: Number.NaN }, 1000).action).toBe('none')
    let next = evaluateRemoteQuality(state, { fps: 8, rttMs: 50 }, 1000).state
    expect(next.lowStreak).toBe(1)
    next = evaluateRemoteQuality(next, { fps: 18, rttMs: 180 }, 2000).state
    expect(next.lowStreak).toBe(0)
    expect(next.highStreak).toBe(0)
  })
})
