import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('Web 远程连接稳定性接线锁', () => {
  it('连接 hook 统一使用共享退避策略与心跳超时常量', () => {
    const src = read('use-remote-connection.ts')
    expect(src).toContain('remoteReconnectDelay')
    expect(src).toContain('REMOTE_PING_TIMEOUT_MS')
    expect(src).toContain('drainRemoteInput')
    expect(src).toContain('lastPongAtRef')
    expect(src).not.toContain('}, 1500)')
  })

  it('P2P 断开使用共享宽限常量而不是立即回落', () => {
    const src = read('use-remote-p2p-signaling.ts')
    expect(src).toContain('REMOTE_P2P_DISCONNECT_GRACE_MS')
    expect(src).toContain("st === 'disconnected'")
  })

  it('远程页断线期间输入走共享有界队列，连接恢复后冲刷', () => {
    const page = read('page.tsx')
    expect(page).toContain('enqueueRemoteInput')
    expect(page).toContain('inputQueueRef')
    const hook = read('use-remote-connection.ts')
    expect(hook).toContain('drainRemoteInput(inputQueueRef.current)')
  })
})