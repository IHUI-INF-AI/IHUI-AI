import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('远程统一状态条接线锁', () => {
  it('非沉浸视图展示连接阶段、直连/中继、画质、延迟与传输状态', () => {
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('RemoteConnectionStatusBar')
    expect(page).toContain('{!immersive && (')
    expect(page).toContain('link={link}')
    const bar = read('apps/web/app/(main)/remote/components/remote-connection-status-bar.tsx')
    expect(bar).toContain("tr('streamingP2p')")
    expect(bar).toContain("tr('streamingRelay')")
    expect(bar).toContain("tr('latencyValue', { latency })")
    expect(bar).toContain("aria-label={tr('streamingStatus')}")
    expect(bar).toContain('role="status"')
  })
})
