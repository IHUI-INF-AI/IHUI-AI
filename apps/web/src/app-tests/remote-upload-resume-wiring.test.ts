import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 上传跨连接断点续传接线锁', () => {
  it('被控端按 resume_key 保留未完成上传并回传续传偏移', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('RESUMABLE_UPLOADS: dict[str, dict] = {}')
    expect(host).toContain('RESUMABLE_TTL_SECONDS = 600')
    expect(host).toContain('"type": "file_begin_ack", "id": file_id, "offset": offset')
    expect(host).toContain('open(part, "ab")')
    expect(host).toContain('RESUMABLE_UPLOADS[resume_key] = item')
    expect(host).toContain('RESUMABLE_UPLOADS.pop(rk, None)')
  })

  it('Web 断线等待重连、按服务端偏移重建哈希并继续发送', () => {
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('const resumeKey =')
    expect(actions).toContain('resume_key: resumeKey')
    expect(actions).toContain('const rebuildHasher = async (upto: number)')
    expect(actions).toContain('const resyncAfterReconnect = async ()')
    expect(actions).toContain('const resync = async ()')
    expect(actions).toContain('hasher = await rebuildHasher(resumed)')
    expect(actions).toContain('off = resumed')
    const handler = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(handler).toContain("kind === 'file_begin_ack'")
    expect(handler).toContain('ack.offset = Math.max(0, Number(msg.offset ?? 0))')
    const shared = read('apps/web/app/(main)/remote/remote-shared.ts')
    expect(shared).toContain('offset?: number')
  })
})
