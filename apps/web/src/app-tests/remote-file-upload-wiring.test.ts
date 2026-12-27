import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 远程文件上传内存与防覆盖接线锁', () => {
  it('上传按共享 64KB 分片读取，不再一次性 arrayBuffer 读入整文件', () => {
    const src = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(src).toContain('file.slice(off, off + chunk).arrayBuffer()')
    expect(src).not.toContain('await file.arrayBuffer()')
    expect(src).toContain('REMOTE_FILE_CHUNK_BYTES')
    expect(src).toContain('sanitizeRemoteFileName')
    expect(src).toContain('createSha256')
    expect(src).toContain("sendJson({ type: 'file_end', id, sha256: hasher.digestHex() })")
  })

  it('被控端上传落盘使用唯一安全路径，.part 临时文件校验完整后原子改名且不覆盖已有文件', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('def unique_remote_upload_path')
    expect(host).toContain('unique_remote_upload_path(REMOTE_FILE_DIR, name)')
    expect(host).toContain('part = target + ".part"')
    expect(host).toContain('os.replace(item["part"], item["path"])')
    expect(host).toContain('文件接收不完整')
    expect(host).toContain('hashlib.sha256()')
    expect(host).toContain('文件校验失败')
  })

  it('Web 文件回执失败时不误报已保存', () => {
    const handler = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(handler).toContain("if (!msg.ok)")
    expect(handler).toContain("tr('fileTransferFailed')")
  })
})