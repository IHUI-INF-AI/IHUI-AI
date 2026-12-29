import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 上传服务端窗口 ACK 接线锁', () => {
  it('被控端每约 256KB 回传已收字节数', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('"last_ack": 0')
    expect(host).toContain('>= 256 * 1024')
    expect(host).toContain('"type": "file_progress", "id": file_id, "bytes": item["bytes"]')
  })

  it('Web 等待服务端确认后再继续切下一窗口，超时失败并通知取消', () => {
    const handler = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(handler).toContain("kind === 'file_progress'")
    expect(handler).toContain('ack.bytes = Math.max(ack.bytes, Number(msg.bytes ?? 0))')
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('uploadAckRef.current = { id, bytes: 0 }')
    expect(actions).toContain('sentBytes - lastAckWait >= chunk * 4')
    expect(actions).toContain("throw new Error('ack timeout')")
    expect(actions).toContain('ack.bytes >= sentBytes')
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('uploadAckRef = React.useRef<RemoteUploadAckState | null>(null)')
    expect(page).toContain('uploadAckRef,')
  })
})
