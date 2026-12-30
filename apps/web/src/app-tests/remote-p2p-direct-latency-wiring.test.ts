import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('远程控制 P2P 直连真实延迟接线锁', () => {
  it('P2P 数据通道用往返探针测量真实直连延迟', () => {
    const src = read('use-remote-p2p-signaling.ts')
    expect(src).toContain("type: '__rtt_ping'")
    expect(src).toContain("msg.type === '__rtt_pong'")
    expect(src).toContain('setInterval(probeRtt, 1000)')
    expect(src).toContain('rttSamples')
    expect(src).toContain('setLatency')
  })

  it('直连接管后中继心跳的 pong 不覆盖真实直连延迟', () => {
    const handler = read('use-remote-control-handler.ts')
    expect(handler).toContain("if (linkRef.current === 'p2p') return")
    const page = read('page.tsx')
    expect(page).toContain('linkRef,')
    expect(page).toContain('setLatency,')
  })
})