// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  WorkbuddyPoolSnapshotIsolationError,
  poolSnapshotName,
  syncMain,
  syncPoolSnapshots,
} from '../scripts/relay-pool-snapshot-sync.js'

describe('relay:pool-snapshot-sync 已退役（号池与客户端彻底隔离）', () => {
  it('固定命名纯函数保留，仅用于识别残留快照，不执行任何写盘', () => {
    expect(poolSnapshotName('abc-def')).toBe('workbuddy-desktop.pool-abc-def.info')
    expect(poolSnapshotName('a/b\\c:d')).toBe('workbuddy-desktop.pool-a_b_c_d.info')
  })

  it('syncPoolSnapshots 一律抛隔离错误，不创建目录、不写快照文件', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pool-snapshot-retired-'))
    const backupsDir = join(dir, 'backups')
    await expect(
      syncPoolSnapshots({
        accounts: [
          {
            uid: 'aaaaaaaa-bbbb-cccc-dddd-eeeeffff0069',
            name: '19269350269',
            token: 'token-should-never-be-written',
            refreshToken: 'refresh-should-never-be-written',
            tokenExpiresAt: new Date(),
            refreshExpiresAt: new Date(),
            domain: null,
          },
        ],
        backupsDir,
        apply: true,
      }),
    ).rejects.toBeInstanceOf(WorkbuddyPoolSnapshotIsolationError)
    expect(existsSync(backupsDir)).toBe(false)
    expect(readdirSync(dir)).toEqual([])
  })

  it('syncMain 无论 dry-run 还是 --apply 都硬拒绝（退出码 2），不落任何文件', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pool-snapshot-main-'))
    const backupsDir = join(dir, 'backups')
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
    try {
      expect(await syncMain([], { backupsDir, accounts: [] })).toBe(2)
      expect(await syncMain(['--apply'], { backupsDir, accounts: [] })).toBe(2)
      const text = err.mock.calls.map((c) => String(c[0])).join('')
      expect(text).toContain('workbuddy-client-isolated')
      expect(existsSync(backupsDir)).toBe(false)
      expect(readdirSync(dir)).toEqual([])
    } finally {
      err.mockRestore()
    }
  })
})