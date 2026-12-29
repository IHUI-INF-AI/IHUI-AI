// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

  it('连接码模式建立成功后断线也自动重连，页面巡检统一走按模式分发的 connectRef', () => {
    const hook = read('use-remote-connection.ts')
    const page = read('page.tsx')
    expect(hook).toContain("parsed.type === 'paired'")
    expect(hook).toContain('pairEstablishedRef.current = true')
    expect(hook).toContain('connectWithCodeRef.current(lastPairCodeRef.current)')
    expect(hook).not.toContain("connectModeRef.current === 'ticket' && !reconnectTimerRef.current")
    expect(hook).not.toContain("connectModeRef.current !== 'ticket'")
    expect(page).not.toContain("setMessage(tr('frozenPair'))")
    expect(page).toContain('void connectRef.current(targetDeviceIdRef.current || undefined)')
  })

  it('连接握手超时、首次 4003 宽限与可见冻屏自愈都有接线锁', () => {
    const hook = read('use-remote-connection.ts')
    const page = read('page.tsx')
    expect(hook).toContain('REMOTE_CONNECT_TIMEOUT_MS')
    expect(hook).toContain('REMOTE_PAIR_INVALID_GRACE_MS')
    expect(hook).toContain('pairInvalidSinceRef.current')
    // 超过 4003 宽限也必须保持 waiting 无限重试，不能把连接码页面停在 error 死胡同。
    expect(hook).toContain('pairRetryHint')
    expect(hook).toContain("setPhase('waiting')")
    expect(hook).toContain('Math.max(lastPongAtRef.current, lastFrameAtRef.current)')
    expect(page).toContain("document.visibilityState !== 'hidden'")
    expect(page).not.toContain('pongSilent > 8000')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
