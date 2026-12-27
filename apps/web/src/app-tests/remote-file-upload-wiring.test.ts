import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 远程文件上传内存与防覆盖接线锁', () => {
  it('上传按 64KB 分片读取，不再一次性 arrayBuffer 读入整文件', () => {
    const src = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(src).toContain('file.slice(off, off + chunk).arrayBuffer()')
    expect(src).not.toContain('await file.arrayBuffer()')
    expect(src).toContain('const chunk = 64 * 1024')
  })

  it('被控端上传落盘使用唯一安全路径，不覆盖已有文件', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('def unique_remote_upload_path')
    expect(host).toContain('unique_remote_upload_path(REMOTE_FILE_DIR, name)')
  })
})