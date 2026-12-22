/**
 * Magpie 本机文件锁（2026-12-23 第 306 批）。
 *
 * 供 Artifacts、邮箱与共享记忆共用的跨进程互斥锁：
 * - `fs.open(path, 'wx', 0600)` 原子创建锁文件，写入 `pid token 时间`；
 * - 锁被占用时每 25ms 重试，超过 timeoutMs 抛 FileLockError（code=busy）；
 * - 锁文件 mtime 超过 staleMs 视为持有进程已死，删除后重试；
 * - 释放时核对自身 token，避免误删已被他人接管的锁。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { dirname } from 'node:path'

export interface FileLockHandle {
  release: () => Promise<void>
}

export interface FileLockOptions {
  timeoutMs?: number
  staleMs?: number
  retryMs?: number
}

export class FileLockError extends Error {
  readonly code = 'busy'
  constructor(
    message: string,
    public readonly lockPath: string,
  ) {
    super(message)
    this.name = 'FileLockError'
  }
}

export async function acquireFileLock(
  lockPath: string,
  opts: FileLockOptions = {},
): Promise<FileLockHandle> {
  const timeoutMs = opts.timeoutMs ?? 10_000
  const staleMs = opts.staleMs ?? 30_000
  const retryMs = opts.retryMs ?? 25
  await fs.mkdir(dirname(lockPath), { recursive: true, mode: 0o700 })
  const token = randomBytes(8).toString('hex')
  const identity = `${process.pid} ${token} `
  const start = Date.now()
  for (;;) {
    try {
      const fh = await fs.open(lockPath, 'wx', 0o600)
      try {
        await fh.writeFile(`${identity}${new Date().toISOString()}\n`)
      } finally {
        await fh.close()
      }
      return {
        release: async () => {
          try {
            const current = await fs.readFile(lockPath, 'utf8')
            if (current.startsWith(identity)) await fs.unlink(lockPath).catch(() => {})
          } catch {
            // 锁已不存在或被他人接管，不删除
          }
        },
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
      try {
        const st = await fs.stat(lockPath)
        if (Date.now() - st.mtimeMs > staleMs) {
          await fs.unlink(lockPath).catch(() => {})
          continue
        }
      } catch {
        continue
      }
      if (Date.now() - start > timeoutMs) {
        throw new FileLockError(`file lock is busy after ${timeoutMs}ms: ${lockPath}`, lockPath)
      }
      await new Promise((resolve) => setTimeout(resolve, retryMs))
    }
  }
}
