import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 上传 WebSocket 背压接线锁', () => {
  it('上传分片遇到发送缓冲积压时等待排空，断线/超时立即失败并通知被控端取消', () => {
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('ws.bufferedAmount > 512 * 1024')
    expect(actions).toContain('Date.now() < deadline')
    expect(actions).toContain("throw new Error('connection closed')")
    expect(actions).toContain("throw new Error('send buffer timeout')")
    expect(actions).toContain("sendJson({ type: 'file_cancel', id })")
    expect(actions).toContain("setMessage(tr('fileTransferFailed'))")
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('def sweep_stale_uploads()')
    expect(host).toContain('elif kind == "file_cancel":')
    expect(host).toContain('upload_idle_seconds = 120')
  })

  it('页面把真实 WebSocket 引用传给上传动作', () => {
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('useRemoteActions({')
    expect(page).toContain('wsRef,')
  })
})