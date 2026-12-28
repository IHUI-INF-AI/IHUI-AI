import { describe, expect, it } from 'vitest'
import {
  REMOTE_CONNECTION_INITIAL_STATE,
  REMOTE_CONNECTION_MAX_DELAY_MS,
  REMOTE_CONNECT_TIMEOUT_MS,
  REMOTE_INPUT_QUEUE_MAX,
  REMOTE_PAIR_INVALID_GRACE_MS,
  drainRemoteInput,
  enqueueRemoteInput,
  reduceRemoteConnection,
  remoteReconnectDelay,
} from '../remote-connection'

describe('remote-connection 共享稳定性契约', () => {
  it('重连退避按 1s→2s→4s→8s 递增并封顶 10s，带 ±20% 抖动', () => {
    expect(remoteReconnectDelay(0, () => 0.5)).toBe(1000)
    expect(remoteReconnectDelay(1, () => 0.5)).toBe(2000)
    expect(remoteReconnectDelay(2, () => 0.5)).toBe(4000)
    expect(remoteReconnectDelay(3, () => 0.5)).toBe(8000)
    expect(remoteReconnectDelay(99, () => 0.5)).toBe(8000)
    expect(remoteReconnectDelay(0, () => 0)).toBe(800)
    expect(remoteReconnectDelay(0, () => 1)).toBe(1200)
    expect(remoteReconnectDelay(-5, () => 0.5)).toBe(1000)
    expect(remoteReconnectDelay(Number.NaN, () => 0.5)).toBe(1000)
    for (const attempt of [0, 1, 2, 3, 10]) {
      for (const r of [0, 0.25, 0.5, 0.75, 1]) {
        const value = remoteReconnectDelay(attempt, () => r)
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(REMOTE_CONNECTION_MAX_DELAY_MS)
      }
    }
  })

  it('连接状态机覆盖连接、首帧、P2P 切换与断线重连计数', () => {
    let state = reduceRemoteConnection(REMOTE_CONNECTION_INITIAL_STATE, { type: 'connect' })
    expect(state.phase).toBe('connecting')
    expect(state.manualClosed).toBe(false)
    state = reduceRemoteConnection(state, { type: 'socket_open' })
    expect(state.phase).toBe('handshaking')
    state = reduceRemoteConnection(state, { type: 'first_frame' })
    expect(state.phase).toBe('streaming')
    state = reduceRemoteConnection(state, { type: 'p2p_connected' })
    expect(state.link).toBe('p2p')
    state = reduceRemoteConnection(state, { type: 'p2p_lost' })
    expect(state.link).toBe('relay')
    expect(state.phase).toBe('degraded')
    state = reduceRemoteConnection(state, { type: 'disconnected', reason: 'network' })
    expect(state.phase).toBe('reconnecting')
    expect(state.attempt).toBe(1)
    state = reduceRemoteConnection(state, { type: 'first_frame' })
    expect(state.phase).toBe('streaming')
    expect(state.attempt).toBe(0)
  })

  it('手动断开后迟到事件不能把状态改回在线，重新连接可解除', () => {
    let state = reduceRemoteConnection(REMOTE_CONNECTION_INITIAL_STATE, { type: 'first_frame' })
    state = reduceRemoteConnection(state, { type: 'disconnected', reason: 'manual' })
    expect(state.phase).toBe('idle')
    expect(state.manualClosed).toBe(true)
    const afterLate = reduceRemoteConnection(state, { type: 'first_frame' })
    expect(afterLate.phase).toBe('idle')
    const reconnected = reduceRemoteConnection(state, { type: 'connect' })
    expect(reconnected.phase).toBe('connecting')
    expect(reconnected.manualClosed).toBe(false)
  })

  it('握手超时与协助码临时 4003 宽限足以覆盖蓝绿切流窗口', () => {
    expect(REMOTE_CONNECT_TIMEOUT_MS).toBeGreaterThanOrEqual(8000)
    expect(REMOTE_CONNECT_TIMEOUT_MS).toBeLessThanOrEqual(15000)
    expect(REMOTE_PAIR_INVALID_GRACE_MS).toBeGreaterThanOrEqual(60000)
  })

  it('有界输入队列超限丢最旧项，drain 按序取出并清空', () => {
    const queue: number[] = []
    for (let i = 0; i < REMOTE_INPUT_QUEUE_MAX + 2; i += 1) enqueueRemoteInput(queue, i)
    expect(queue).toHaveLength(REMOTE_INPUT_QUEUE_MAX)
    expect(queue[0]).toBe(2)
    expect(queue[queue.length - 1]).toBe(REMOTE_INPUT_QUEUE_MAX + 1)
    expect(drainRemoteInput(queue)).toHaveLength(REMOTE_INPUT_QUEUE_MAX)
    expect(queue).toHaveLength(0)
    expect(drainRemoteInput(queue)).toEqual([])
    const custom: string[] = []
    expect(enqueueRemoteInput(custom, 'a', 1)).toBeUndefined()
    expect(enqueueRemoteInput(custom, 'b', 1)).toBe('a')
    expect(custom).toEqual(['b'])
  })
})
