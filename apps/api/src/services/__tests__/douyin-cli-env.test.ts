// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { EventEmitter } from 'node:events'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('node:child_process', () => ({ spawn: vi.fn() }))

import { spawn } from 'node:child_process'

import { beginLogin, getAuthStatus, readLastQrImage } from '../douyin-cli.js'

const spawnMock = vi.mocked(spawn)
const tempDirs: string[] = []

function setupRoot(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'douyin-cli-env-'))
  tempDirs.push(dir)
  vi.stubEnv('IHUI_STORE_ROOT', dir)
  vi.stubEnv('DOUYIN_OPEN_CLI_SHARED_USER_ID', '')
  vi.stubEnv('DOUYIN_OPEN_CLI_BIN', process.execPath)
  return dir
}

function fakeChild(stdout: string) {
  const child = new EventEmitter() as EventEmitter & {
    stdout: PassThrough
    stderr: PassThrough
    kill: ReturnType<typeof vi.fn>
  }
  child.stdout = new PassThrough()
  child.stderr = new PassThrough()
  child.kill = vi.fn()
  queueMicrotask(() => {
    child.stdout.write(stdout)
    child.stdout.end()
    child.stderr.end()
    child.emit('close')
  })
  return child
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  spawnMock.mockReset()
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('runCli 登录态目录注入', () => {
  it('普通用户把独立 auth dir 传给 CLI', async () => {
    const root = setupRoot()
    const child = fakeChild(
      '{"ok":true,"data":{"logged_in":true,"credential_status":"valid","expires_at":null,"open_id":"open-1"}}',
    )
    spawnMock.mockReturnValue(child as never)

    const status = await getAuthStatus('user-a')

    expect(status.loggedIn).toBe(true)
    const options = spawnMock.mock.calls[0]?.[2] as { env: NodeJS.ProcessEnv }
    expect(options.env.DOUYIN_OPEN_CLI_AUTH_DIR).toBe(path.join(root, 'douyin-cli-auth', 'user-a'))
  })

  it('迁移用户不覆盖 CLI 默认存储', async () => {
    setupRoot()
    vi.stubEnv('DOUYIN_OPEN_CLI_SHARED_USER_ID', 'owner')
    spawnMock.mockReturnValue(
      fakeChild('{"ok":true,"data":{"logged_in":true,"credential_status":"valid"}}') as never,
    )

    await getAuthStatus('owner')

    const options = spawnMock.mock.calls[0]?.[2] as { env: NodeJS.ProcessEnv }
    expect(options.env.DOUYIN_OPEN_CLI_AUTH_DIR).toBeUndefined()
  })
})

describe('beginLogin 二维码生命周期', () => {
  it('4 分钟后同时清掉内存引用和 PNG 文件', async () => {
    const root = setupRoot()
    const qrImagePath = path.join(root, 'login-qr.png')
    writeFileSync(qrImagePath, Buffer.from('png'))
    spawnMock.mockReturnValue(
      fakeChild(
        JSON.stringify({
          ok: true,
          data: { status: 'pending', qr_image_path: qrImagePath },
        }),
      ) as never,
    )
    vi.useFakeTimers()

    const ticket = await beginLogin('qr-user')
    expect(ticket.status).toBe('pending')
    expect(readLastQrImage('qr-user')?.toString()).toBe('png')

    vi.advanceTimersByTime(4 * 60 * 1000)

    expect(readLastQrImage('qr-user')).toBeNull()
    expect(existsSync(qrImagePath)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
