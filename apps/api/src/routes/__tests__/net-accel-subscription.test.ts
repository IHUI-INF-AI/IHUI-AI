import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  NET_ACCEL_SUB_UPDATE_HOURS,
  buildNetAccelSubUrl,
  deriveNetAccelSubToken,
  ensureNetAccelSubLink,
  resolveNetAccelSubConfig,
} from '../../lib/net-accel-subscription.js'

const dirs: string[] = []
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-net-accel-sub-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop()!, { recursive: true, force: true })
})

describe('net-accel-subscription', () => {
  it('同一账号永远得到同一地址，不同账号地址不同', () => {
    const cfg = resolveNetAccelSubConfig({
      NET_ACCEL_SUB_SECRET: 'fixed-secret',
      IHUI_NET_ACCEL_SUB_BASE_URL: 'https://fast.aizhs.top:8444/',
    } as NodeJS.ProcessEnv)
    const a1 = buildNetAccelSubUrl('user-a', cfg)
    const a2 = buildNetAccelSubUrl('user-a', cfg)
    const b = buildNetAccelSubUrl('user-b', cfg)
    expect(a1).toBe(a2)
    expect(a1).not.toBe(b)
    expect(a1).toMatch(/^https:\/\/fast\.aizhs\.top:8444\/8k-[0-9a-f]{32}\.yaml$/)
    expect(NET_ACCEL_SUB_UPDATE_HOURS).toBe(4)
  })

  it('token 随密钥变化，修改 NET_ACCEL_SUB_SECRET 会整体轮换地址', () => {
    expect(deriveNetAccelSubToken('u1', 's1')).not.toBe(deriveNetAccelSubToken('u1', 's2'))
    expect(deriveNetAccelSubToken('u1', 's1')).toHaveLength(32)
  })

  it('ensureNetAccelSubLink 幂等，已存在的个人文件不会被重复创建', () => {
    const dir = tempDir()
    const token = 'a'.repeat(32)
    const calls: Array<[string, string]> = []
    const createLink = (target: string, linkPath: string) => {
      calls.push([target, linkPath])
      fs.writeFileSync(linkPath, 'linked')
    }
    const first = ensureNetAccelSubLink(dir, token, createLink)
    const second = ensureNetAccelSubLink(dir, token, createLink)
    expect(second).toBe(first)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.[0]).toBe(path.join(dir, 'current.yaml'))
    expect(path.basename(first)).toBe(`8k-${token}.yaml`)
    expect(fs.readFileSync(first, 'utf8')).toBe('linked')
  })

  it('ensureNetAccelSubLink 并发创建撞 EEXIST 时收敛为成功', () => {
    const dir = tempDir()
    const token = 'b'.repeat(32)
    const linkPath = ensureNetAccelSubLink(dir, token, () => {
      const err = new Error('exists') as NodeJS.ErrnoException
      err.code = 'EEXIST'
      throw err
    })
    expect(linkPath).toContain(token)
  })
})
