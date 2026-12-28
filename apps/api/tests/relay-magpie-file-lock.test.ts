import { afterEach, describe, expect, it } from 'vitest'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { acquireFileLock, FileLockError } from '../src/services/relay-magpie-file-lock.js'
import { postMailboxMessage } from '../src/services/relay-magpie-mailbox.js'
import { saveMemoryRecord } from '../src/services/relay-magpie-memory.js'

const dirs: string[] = []
async function tempDir(): Promise<string> {
  const dir = await fs.mkdtemp(join(tmpdir(), 'magpie-lock-'))
  dirs.push(dir)
  return dir
}
afterEach(async () => {
  for (const d of dirs.splice(0)) await fs.rm(d, { recursive: true, force: true })
})

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('Magpie 跨进程文件锁', () => {
  it('占用时报 busy、释放后可获取、陈旧锁自动回收且不误删他人锁', async () => {
    const dir = await tempDir()
    const lockPath = join(dir, 'x.lock')
    const h1 = await acquireFileLock(lockPath)
    await expect(acquireFileLock(lockPath, { timeoutMs: 60, retryMs: 10 })).rejects.toBeInstanceOf(
      FileLockError,
    )
    await expect(acquireFileLock(lockPath, { timeoutMs: 60, retryMs: 10 })).rejects.toMatchObject({
      code: 'busy',
    })
    await h1.release()

    const h2 = await acquireFileLock(lockPath)
    // 模拟锁被他人接管：释放旧句柄时不得删除新锁
    await fs.unlink(lockPath)
    await fs.writeFile(lockPath, '1 other-token 2026-01-01T00:00:00Z\n')
    await h2.release()
    expect(await fs.readFile(lockPath, 'utf8')).toContain('other-token')
    await fs.unlink(lockPath)

    await fs.writeFile(lockPath, '1 stale-token 2026-01-01T00:00:00Z\n')
    const past = new Date(Date.now() - 5_000)
    await fs.utimes(lockPath, past, past)
    const h3 = await acquireFileLock(lockPath, { staleMs: 1_000, retryMs: 10 })
    await h3.release()
    await expect(fs.stat(lockPath)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('信箱发帖等待他进程持锁，释放后成功追加；陈旧锁自动回收', async () => {
    const dir = await tempDir()
    const env: NodeJS.ProcessEnv = { RELAY_MAGPIE_MAILBOX_DIR: dir }
    await fs.writeFile(join(dir, '.lock'), '999999 other 2026-01-01T00:00:00Z\n')
    let settled = false
    const pending = postMailboxMessage({ channel: 'team', text: 'hello' }, env).then((m) => {
      settled = true
      return m
    })
    await sleep(80)
    expect(settled).toBe(false)
    await fs.unlink(join(dir, '.lock'))
    const msg = await pending
    expect(msg.id).toBe(1)

    const lockPath = join(dir, '.lock')
    await fs.writeFile(lockPath, '999999 dead 2026-01-01T00:00:00Z\n')
    const past = new Date(Date.now() - 60_000)
    await fs.utimes(lockPath, past, past)
    const second = await postMailboxMessage({ channel: 'team', text: 'again' }, env)
    expect(second.id).toBe(2)
  })

  it('共享记忆保存等待他进程持锁，释放后成功写入', async () => {
    const dir = await tempDir()
    const file = join(dir, 'memory.json')
    const env: NodeJS.ProcessEnv = { RELAY_MAGPIE_MEMORY_FILE: file }
    await fs.writeFile(`${file}.lock`, '999999 other 2026-01-01T00:00:00Z\n')
    let settled = false
    const pending = saveMemoryRecord({ text: '跨进程记忆', kind: 'fact' }, null, null, env).then(
      (r) => {
        settled = true
        return r
      },
    )
    await sleep(80)
    expect(settled).toBe(false)
    await fs.unlink(`${file}.lock`)
    const res = await pending
    expect(res.added).toBe(true)
    expect(res.memory.text).toBe('跨进程记忆')
    await expect(fs.stat(`${file}.lock`)).rejects.toMatchObject({ code: 'ENOENT' })
  })
})
