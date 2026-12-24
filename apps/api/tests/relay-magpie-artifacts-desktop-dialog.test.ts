import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  handleDesktopCall,
  requiredDesktopTier,
  resetArtifactDesktopState,
  setDesktopNativeHooksForTest,
  type DesktopResponse,
} from '../src/services/relay-magpie-artifacts-desktop.js'

interface RunOpts {
  input?: string | Buffer
  env?: NodeJS.ProcessEnv
  timeoutMs?: number
  maxStdout?: number
}

interface RunResult {
  ok: boolean
  stdout: Buffer
  stderr: string
  code: number | null
  enoent: boolean
  timedOut: boolean
  overflow: boolean
}

interface RunCall {
  bin: string
  args: string[]
  opts?: RunOpts
}

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-desktop-native-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  resetArtifactDesktopState()
})

afterEach(() => {
  resetArtifactDesktopState()
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function okRun(stdout: string | Buffer = '', extra: Partial<RunResult> = {}): RunResult {
  return {
    ok: true,
    stdout: Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout),
    stderr: '',
    code: 0,
    enoent: false,
    timedOut: false,
    overflow: false,
    ...extra,
  }
}

function call(
  module: string,
  method: string,
  args: unknown[] = [],
  tier: 'default' | 'app' | 'full' = 'default',
): Promise<DesktopResponse> {
  return handleDesktopCall({
    id: 'art-dialog',
    filesDir: root,
    tier,
    config: { title: '', width: 0, height: 0, permissions: [] },
    module,
    method,
    args,
  })
}

function okValue(res: DesktopResponse): unknown {
  expect(res.ok).toBe(true)
  if (!res.ok) throw new Error(res.error.message)
  return res.value
}

function errOf(res: DesktopResponse): { code: string; message: string } {
  expect(res.ok).toBe(false)
  if (res.ok) throw new Error('expected desktop error')
  return res.error
}

describe('Magpie Artifacts desktop dialog and clipboard', () => {
  it('opens and saves through linux pickers, defaults to the default tier and fails closed', async () => {
    expect(requiredDesktopTier('dialog', 'showOpenDialog')).toBe('default')
    expect(requiredDesktopTier('clipboard', 'readImage')).toBe('default')
    const calls: RunCall[] = []
    let next = okRun('/tmp/one\n/tmp/two\n')
    setDesktopNativeHooksForTest({
      platform: 'linux',
      find: (bin) => '/usr/bin/' + bin,
      run: async (bin, args, opts) => {
        calls.push({ bin, args, opts })
        return next
      },
    })

    const picked = await call('dialog', 'showOpenDialog', [
      {
        title: '  Pick\n\0 ',
        defaultPath: '/start',
        properties: ['multiSelections', 'openDirectory'],
      },
    ])
    expect(okValue(picked)).toEqual({ canceled: false, filePaths: ['/tmp/one', '/tmp/two'] })
    expect(calls[0]!.bin).toBe('/usr/bin/zenity')
    expect(calls[0]!.args).toEqual([
      '--file-selection',
      '--separator=\n',
      '--title=Pick',
      '--directory',
      '--filename=/start',
    ])
    expect(calls[0]!.opts?.timeoutMs).toBe(5 * 60_000)

    next = okRun('/tmp/saved.txt\r\n')
    const saved = await call('dialog', 'showSaveDialog', [
      { title: 'Save It', defaultPath: '/start/out.txt' },
    ])
    expect(okValue(saved)).toEqual({ canceled: false, filePath: '/tmp/saved.txt' })
    expect(calls[1]!.args).toEqual([
      '--file-selection',
      '--save',
      '--confirm-overwrite',
      '--title=Save It',
      '--filename=/start/out.txt',
    ])

    // 非零退出视为用户取消，不当作错误
    next = okRun('', { ok: false, code: 1 })
    expect(okValue(await call('dialog', 'showOpenDialog', [{}]))).toEqual({
      canceled: true,
      filePaths: [],
    })
    expect(okValue(await call('dialog', 'showSaveDialog', [{}]))).toEqual({
      canceled: true,
      filePath: '',
    })

    // 命令缺失是 ENOSYS；工具缺失也是 ENOSYS
    next = okRun('', { ok: false, enoent: true })
    expect(errOf(await call('dialog', 'showOpenDialog', [{}])).code).toBe('ENOSYS')
    setDesktopNativeHooksForTest({ platform: 'linux', find: () => null })
    expect(errOf(await call('dialog', 'showSaveDialog', [{}]))).toMatchObject({
      code: 'ENOSYS',
      message: 'neither zenity nor kdialog is installed',
    })
    expect(errOf(await call('dialog', 'pickColor', [{}]))).toMatchObject({
      code: 'EINVAL',
      message: 'unknown dialog method pickColor',
    })
  })

  it('keeps one dialog at a time and builds windows/darwin commands without interpolation', async () => {
    let release: ((r: RunResult) => void) | null = null
    setDesktopNativeHooksForTest({
      platform: 'linux',
      find: (bin) => '/usr/bin/' + bin,
      run: () =>
        new Promise<RunResult>((resolve) => {
          release = resolve
        }),
    })
    const first = call('dialog', 'showOpenDialog', [{ title: 'One' }])
    const busy = await call('dialog', 'showSaveDialog', [{ title: 'Two' }])
    expect(errOf(busy)).toEqual({ code: 'EBUSY', message: 'a dialog or a menu is open already' })
    release!(okRun('/tmp/ok\n'))
    expect(okValue(await first)).toEqual({ canceled: false, filePaths: ['/tmp/ok'] })

    const winCalls: RunCall[] = []
    setDesktopNativeHooksForTest({
      platform: 'win32',
      run: async (bin, args, opts) => {
        winCalls.push({ bin, args, opts })
        return okRun('C:\\one.txt\r\nC:\\two.txt\r\n')
      },
    })
    const winPicked = await call('dialog', 'showOpenDialog', [
      { title: 'My $Title; $(calc)', defaultPath: 'C:\\tmp', multiple: true },
    ])
    expect(okValue(winPicked)).toEqual({
      canceled: false,
      filePaths: ['C:\\one.txt', 'C:\\two.txt'],
    })
    expect(winCalls[0]!.bin).toBe('powershell.exe')
    expect(winCalls[0]!.args).toEqual(
      expect.arrayContaining(['-NoProfile', '-NonInteractive', '-STA', '-WindowStyle', 'Hidden']),
    )
    expect(winCalls[0]!.args.join(' ')).not.toContain('My $Title')
    expect(winCalls[0]!.args.join(' ')).toContain('$d.Multiselect = $true')
    expect(winCalls[0]!.opts?.env?.MAGPIE_DLG_TITLE).toBe('My $Title; $(calc)')
    expect(winCalls[0]!.opts?.env?.MAGPIE_DLG_DEFAULT).toBe('C:\\tmp')

    const macCalls: RunCall[] = []
    setDesktopNativeHooksForTest({
      platform: 'darwin',
      run: async (bin, args, opts) => {
        macCalls.push({ bin, args, opts })
        return okRun('/Users/me/a.txt\n/Users/me/b.txt\n')
      },
    })
    const macPicked = await call('dialog', 'showOpenDialog', [{ title: 'Pick', multiple: true }])
    expect(okValue(macPicked)).toEqual({
      canceled: false,
      filePaths: ['/Users/me/a.txt', '/Users/me/b.txt'],
    })
    expect(macCalls[0]!.bin).toBe('/usr/bin/osascript')
    expect(macCalls[0]!.args[1]).toContain('choose file')
    expect(macCalls[0]!.args.slice(-2)).toEqual(['--', 'Pick'])
    const macSaved = await call('dialog', 'showSaveDialog', [
      { title: 'Save', defaultPath: '/Users/me/out.txt' },
    ])
    expect(okValue(macSaved)).toEqual({
      canceled: false,
      filePath: '/Users/me/a.txt\n/Users/me/b.txt',
    })
    expect(macCalls[1]!.args.slice(-3)).toEqual(['--', 'Save', '/Users/me/out.txt'])
  })

  it('reads, writes and clears clipboard text with the 4 MiB cap', async () => {
    const calls: RunCall[] = []
    let stdout = Buffer.from('clip text')
    setDesktopNativeHooksForTest({
      platform: 'linux',
      find: (bin) => '/usr/bin/' + bin,
      run: async (bin, args, opts) => {
        calls.push({ bin, args, opts })
        return okRun(stdout)
      },
    })
    expect(await okValue(await call('clipboard', 'readText'))).toBe('clip text')
    expect(calls[0]!.bin).toBe('/usr/bin/wl-paste')
    expect(calls[0]!.args).toEqual(['--no-newline'])

    expect(await okValue(await call('clipboard', 'writeText', ['hello']))).toBe(true)
    expect(calls[1]!.bin).toBe('/usr/bin/wl-copy')
    expect(calls[1]!.opts?.input).toBe('hello')

    expect(await okValue(await call('clipboard', 'clear'))).toBe(true)
    expect(calls[2]!.opts?.input).toBe('')

    const before = calls.length
    expect(errOf(await call('clipboard', 'writeText', ['x'.repeat((4 << 20) + 1)]))).toEqual({
      code: 'EINVAL',
      message: 'clipboard text exceeds 4 MiB limit',
    })
    expect(calls.length).toBe(before)
    expect(errOf(await call('clipboard', 'bogus'))).toMatchObject({
      code: 'EINVAL',
      message: 'unknown clipboard method bogus',
    })

    stdout = Buffer.concat([Buffer.from('abc'), Buffer.alloc(4 << 20, 0x61)])
    const cut = (await okValue(await call('clipboard', 'readText'))) as string
    expect(cut.length).toBe(4 << 20)

    setDesktopNativeHooksForTest({
      platform: 'linux',
      find: (bin) => (bin === 'xclip' ? '/usr/bin/xclip' : null),
      run: async () => okRun('from xclip'),
    })
    expect(await okValue(await call('clipboard', 'readText'))).toBe('from xclip')

    setDesktopNativeHooksForTest({ platform: 'linux', find: () => null })
    expect(errOf(await call('clipboard', 'readText'))).toEqual({
      code: 'EIO',
      message: 'clipboard is not available: install wl-clipboard or xclip',
    })
  })

  it('returns clipboard images as PNG data URLs and swallows empty/failed reads', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const calls: RunCall[] = []
    let result = okRun(png)
    setDesktopNativeHooksForTest({
      platform: 'linux',
      find: (bin) => '/usr/bin/' + bin,
      run: async (bin, args, opts) => {
        calls.push({ bin, args, opts })
        return result
      },
    })
    expect(await okValue(await call('clipboard', 'readImage'))).toBe(
      'data:image/png;base64,' + png.toString('base64'),
    )
    expect(calls[0]!.bin).toBe('/usr/bin/wl-paste')
    expect(calls[0]!.args).toEqual(['--type', 'image/png'])
    expect(calls[0]!.opts?.maxStdout).toBe(4 << 20)
    result = okRun('', { ok: false, code: 1 })
    expect(await okValue(await call('clipboard', 'readImage'))).toBe('')

    setDesktopNativeHooksForTest({
      platform: 'win32',
      run: async (bin, args) => {
        expect(bin).toBe('powershell.exe')
        expect(args.join(' ')).toContain('Clipboard]::GetImage()')
        return okRun('QUJD')
      },
    })
    expect(await okValue(await call('clipboard', 'readImage'))).toBe('data:image/png;base64,QUJD')

    const tempPng = join(root, 'from-clipboard.png')
    writeFileSync(tempPng, png)
    setDesktopNativeHooksForTest({
      platform: 'darwin',
      run: async (bin, args) => {
        expect(bin).toBe('/usr/bin/osascript')
        expect(args.join(' ')).toContain('PNGf')
        return okRun(tempPng + '\n')
      },
    })
    expect(await okValue(await call('clipboard', 'readImage'))).toBe(
      'data:image/png;base64,' + png.toString('base64'),
    )
    expect(existsSync(tempPng)).toBe(false)
  })
})
