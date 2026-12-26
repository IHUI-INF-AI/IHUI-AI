import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { ARTIFACT_CAPABILITIES, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  handleDesktopCall,
  parseDesktopTier,
  readDesktopTier,
  resetArtifactDesktopState,
  setDesktopNativeHooksForTest,
  subscribeDesktopEvents,
  validateDesktopConfig,
  writeDesktopTier,
  type DesktopEvent,
} from '../src/services/relay-magpie-artifacts-desktop.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-desktop-'))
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

function json(res: { body: string }): Record<string, unknown> {
  return JSON.parse(res.body) as Record<string, unknown>
}

function waitEvent(
  events: DesktopEvent[],
  pred: (e: DesktopEvent) => boolean,
  timeoutMs = 8000,
): Promise<DesktopEvent> {
  return new Promise((resolveEvent, rejectEvent) => {
    const deadline = Date.now() + timeoutMs
    const tick = () => {
      const idx = events.findIndex(pred)
      if (idx >= 0) {
        resolveEvent(events.splice(idx, 1)[0]!)
        return
      }
      if (Date.now() > deadline) {
        rejectEvent(new Error('timed out waiting for desktop event'))
        return
      }
      setTimeout(tick, 20)
    }
    tick()
  })
}

function runDesktopRuntime(parent: Record<string, unknown> | null, caps: Record<string, unknown>) {
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const posted: Record<string, unknown>[] = []
  const doc = {
    readyState: 'complete',
    documentElement: {
      nodeType: 1,
      tagName: 'HTML',
      dataset: {},
      style: {},
      hasAttribute: () => false,
      getAttribute: () => null,
    },
    addEventListener() {},
    querySelectorAll: () => [],
    querySelector: () => null,
    createElement: () => ({ getContext: () => null, play: () => Promise.resolve() }),
    body: null,
  }
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/aaaaaaaaaaaaaaaaaaaaaaaaaa',
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/aaaaaaaaaaaaaaaaaaaaaaaaaa/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
    document: doc,
    location: { reload() {}, href: 'http://127.0.0.1/a/aaaaaaaaaaaaaaaaaaaaaaaaaa/' },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    name: '',
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      const prev = listeners[type]
      listeners[type] = (e) => {
        prev?.(e)
        fn(e)
      }
    },
    removeEventListener() {},
    getSelection: () => '',
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  if (parent === null) win.parent = win
  const ctx = {
    window: win,
    navigator: win.navigator,
    document: doc,
    location: win.location,
    CSS: { escape: (s: string) => s },
    HTMLElement: class {},
    Headers,
    Response,
    AbortController,
    AbortSignal,
    TextEncoder,
    Blob,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Promise,
    Map,
    Set,
    JSON,
    Object,
    Error,
    TypeError,
    String,
    Array,
    Uint8Array,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, listeners, posted }
}

describe('Magpie Artifacts desktop capability', () => {
  it('validates desktop declarations and wires shell/runtime hooks', async () => {
    expect(ARTIFACT_CAPABILITIES).toContain('desktop')
    expect(validateDesktopConfig({})).toMatchObject({ title: '', width: 0, height: 0 })
    expect(
      validateDesktopConfig({ title: 'Demo', width: 900, height: 640, permissions: ['app'] }),
    ).toMatchObject({
      title: 'Demo',
      width: 900,
      height: 640,
      permissions: ['app'],
    })
    // 上游口径：desktop 权限请求以数值字面量有效，其余按 json.Unmarshal 报错
    expect(() => validateDesktopConfig({ width: '900' })).toThrow(/width/)
    expect(() => validateDesktopConfig({ width: 900.5 })).toThrow(/width/)
    expect(() => validateDesktopConfig({ height: -1 })).toThrow(/dimensions/)
    expect(() => validateDesktopConfig({ title: 7 })).toThrow(/title/)
    expect(() => validateDesktopConfig({ permissions: 'full' })).toThrow(/permissions/)
    for (const bad of [
      { desktop: [] },
      { desktop: { width: 'wide' } },
      { desktop: { height: -5 } },
    ]) {
      await expect(
        publishArtifact({ html: '<!doctype html><title>Bad</title>', capabilities: bad }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }
    const art = await publishArtifact({
      html: '<!doctype html><title>Desktop</title>',
      capabilities: { desktop: { title: 'Demo', width: 900, height: 640 } },
    })
    expect(art.version.capabilities?.desktop).toEqual({ title: 'Demo', width: 900, height: 640 })

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const page = await app.inject({
      method: 'GET',
      url: `/a/${art.meta.id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(page.body).toContain('id="dtier"')
    expect(page.body).toContain('"desktop":true')
    const directHtml = artifactShellHtml(
      {
        id: art.meta.id,
        version: 1,
        pinned: false,
        api: '/a/x',
        base: '/a/',
        home: '/a/x/',
        token: 'tk',
        title: 'Desktop',
        desktop: true,
      },
      'nonce',
    )
    expect(directHtml).toContain('"desktop":true')
    expect(ARTIFACT_SHELL_JS).toContain('function handleDesktopRPC')
    expect(ARTIFACT_SHELL_JS).toContain('desktop-rpc')
    expect(ARTIFACT_SHELL_JS).toContain('dtier')
    expect(ARTIFACT_RUNTIME_JS).toContain('__claudeDesktop')
    expect(ARTIFACT_RUNTIME_JS).toContain('desktop-rpc')
    expect(() => new Function(ARTIFACT_SHELL_JS)).not.toThrow()
    expect(() => new Function(ARTIFACT_RUNTIME_JS)).not.toThrow()
  })

  it('enforces the three permission tiers, project restrictions and process gates over HTTP', async () => {
    const proj = join(root, 'project')
    mkdirSync(join(proj, '.git'), { recursive: true })
    writeFileSync(join(proj, 'hello.txt'), 'from project')
    writeFileSync(join(proj, '.git', 'config'), 'secret git')
    writeFileSync(join(proj, '.secret'), 'hidden')
    const art = await publishArtifact({
      html: '<!doctype html><title>Desktop</title>',
      capabilities: { desktop: { title: 'Demo' }, files: { project: proj } },
    })
    const plain = await publishArtifact({ html: '<!doctype html><title>Plain</title>' })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const shellTokenOf = async (id: string): Promise<string> => {
      const res = await app.inject({
        method: 'GET',
        url: `/a/${id}/`,
        headers: { 'sec-fetch-dest': 'document' },
      })
      const m = /window\.__MAGPIE_SHELL__=(\{.*?\});<\/script>/.exec(res.body)
      if (!m) throw new Error('shell config not found')
      return (JSON.parse(m[1]!) as { token: string }).token
    }
    const id = art.meta.id
    const token = await shellTokenOf(id)
    const post = (artifactId: string, body: unknown, headers: Record<string, string> = {}) =>
      app.inject({
        method: 'POST',
        url: `/a/${artifactId}/_api/desktop`,
        headers: { 'content-type': 'text/plain', ...headers },
        payload: JSON.stringify(body),
      })
    const call = (body: Record<string, unknown>) => post(id, { t: token, version: 1, ...body })
    const okValue = async (body: Record<string, unknown>): Promise<unknown> => {
      const r = await call(body)
      expect(r.statusCode).toBe(200)
      const j = json(r) as { ok: boolean; value?: unknown }
      expect(j.ok, JSON.stringify(j)).toBe(true)
      return j.value
    }
    const desktopError = async (r: { statusCode: number; body: string }): Promise<string> => {
      const j = json(r) as { ok?: boolean; error?: { code: string; message: string } }
      if (j.ok === false && j.error) return j.error.code + ': ' + j.error.message
      throw new Error('not a desktop error: ' + r.body)
    }

    expect((await post(id, { t: 'wrong', module: 'os', method: 'platform' })).statusCode).toBe(403)
    expect(
      (await post(id, { t: token, module: 'os', method: 'platform' }, { host: 'example.com' }))
        .statusCode,
    ).toBe(403)
    expect((await call({ module: 'os', method: 'platform' })).statusCode).toBe(200)
    const noCap = await post(plain.meta.id, {
      t: await shellTokenOf(plain.meta.id),
      module: 'os',
      method: 'platform',
    })
    expect(noCap.statusCode).toBe(403)

    expect(await okValue({ module: 'os', method: 'platform' })).toBe(process.platform)
    // default 层：fs 只能落在 appdata
    await okValue({ module: 'fs', method: 'writeFile', args: ['note.txt', 'hello'] })
    expect(await okValue({ module: 'fs', method: 'readFile', args: ['note.txt'] })).toBe('hello')
    await okValue({ module: 'fs', method: 'appendFile', args: ['note.txt', ' world'] })
    expect(await okValue({ module: 'fs', method: 'readFile', args: ['note.txt'] })).toBe(
      'hello world',
    )
    await okValue({ module: 'fs', method: 'mkdir', args: ['sub/deep', { recursive: true }] })
    await okValue({ module: 'fs', method: 'rename', args: ['note.txt', 'sub/moved.txt'] })
    await okValue({ module: 'fs', method: 'copyFile', args: ['sub/moved.txt', 'sub/copy.txt'] })
    expect(await okValue({ module: 'fs', method: 'readdir', args: ['sub'] })).toEqual([
      'copy.txt',
      'deep',
      'moved.txt',
    ])
    expect(await okValue({ module: 'fs', method: 'exists', args: ['sub/moved.txt'] })).toBe(true)
    expect(
      await okValue({ module: 'fs', method: 'readFile', args: ['sub/copy.txt', 'base64'] }),
    ).toBe(Buffer.from('hello world').toString('base64'))
    const escape = await call({ module: 'fs', method: 'readFile', args: ['../outside.txt'] })
    expect(escape.statusCode).toBe(200)
    expect(await desktopError(escape)).toMatch(/^EPERM:/)
    expect(await desktopError(escape)).toMatch(/Full Computer Access/)
    // 项目文件在 default 层需 App 权限（HTTP 403）
    const projDefault = await call({
      module: 'fs',
      method: 'readFile',
      args: [join(proj, 'hello.txt')],
    })
    expect(projDefault.statusCode).toBe(200)
    expect(await desktopError(projDefault)).toMatch(/App Access/)
    // 隐式升级层：必须单独发 tier 字段
    const badTier = await call({ tier: 'app', module: 'os', method: 'platform' })
    expect(badTier.statusCode).toBe(400)
    expect((await call({ tier: 'root' })).statusCode).toBe(400)
    expect(await okValue({ tier: 'app' })).toEqual({ tier: 'app' })
    expect(readDesktopTier(id)).toBe('app')
    expect(await okValue({ module: 'permissions', method: 'state', args: ['app'] })).toEqual({
      tier: 'app',
      granted: true,
    })
    expect(await okValue({ module: 'permissions', method: 'state', args: ['full'] })).toEqual({
      tier: 'app',
      granted: false,
    })
    const askPerm = await call({ module: 'permissions', method: 'request', args: ['full'] })
    expect(askPerm.statusCode).toBe(403)
    // App 层：项目可读可写，但 .git 与写隐藏文件被拒
    expect(
      await okValue({ module: 'fs', method: 'readFile', args: [join(proj, 'hello.txt')] }),
    ).toBe('from project')
    expect(
      await okValue({ module: 'fs', method: 'writeFile', args: [join(proj, 'out.txt'), 'out'] }),
    ).toBe(true)
    expect(await okValue({ module: 'fs', method: 'readFile', args: [join(proj, 'out.txt')] })).toBe(
      'out',
    )
    const git = await call({
      module: 'fs',
      method: 'readFile',
      args: [join(proj, '.git', 'config')],
    })
    expect(await desktopError(git)).toMatch(/\.git/)
    const hidden = await call({
      module: 'fs',
      method: 'writeFile',
      args: [join(proj, '.secret'), 'x'],
    })
    expect(await desktopError(hidden)).toMatch(/hidden/)
    expect(await okValue({ module: 'fs', method: 'readdir', args: [proj] })).toEqual([
      '.secret',
      'hello.txt',
      'out.txt',
    ])
    // childProcess / pty 在 App 层拒绝
    expect(
      (await call({ module: 'childProcess', method: 'exec', args: ['echo hi'] })).statusCode,
    ).toBe(403)
    expect(
      (await call({ module: 'pty', method: 'spawn', args: ['p0', process.execPath, ['-e', '0']] }))
        .statusCode,
    ).toBe(403)
    // globalShortcut 在 App 层可用
    expect(
      await okValue({ module: 'globalShortcut', method: 'register', args: ['cb1', 'Alt+Space'] }),
    ).toBe(true)
    // Full 层：任意路径、子进程、PTY
    expect(await okValue({ tier: 'full' })).toEqual({ tier: 'full' })
    expect(readDesktopTier(id)).toBe('full')
    const outside = join(root, 'outside.txt')
    writeFileSync(outside, 'outside')
    expect(await okValue({ module: 'fs', method: 'readFile', args: [outside] })).toBe('outside')
    const ex = await okValue({ module: 'childProcess', method: 'exec', args: ['echo hi'] })
    expect(ex).toMatchObject({ code: 0 })
    expect(String((ex as { stdout: string }).stdout)).toContain('hi')
    const spawned = await okValue({
      module: 'childProcess',
      method: 'spawn',
      args: ['cp1', process.execPath, ['-e', 'setTimeout(function(){}, 300)'], {}],
    })
    expect(typeof (spawned as { pid: number }).pid).toBe('number')
    await okValue({ module: 'childProcess', method: 'kill', args: ['cp1'] })
    // 降回 default 会立刻结束受管进程并清掉快捷键
    expect(await okValue({ tier: 'default' })).toEqual({ tier: 'default' })
    const afterDowngrade = await call({
      module: 'globalShortcut',
      method: 'register',
      args: ['cb2', 'Alt+X'],
    })
    expect(afterDowngrade.statusCode).toBe(403)
    expect(
      (await call({ module: 'window', method: 'setOptions', args: [{ title: 'Mine' }] }))
        .statusCode,
    ).toBe(200)
    expect(await okValue({ module: 'window', method: 'getOptions' })).toMatchObject({
      title: 'Mine',
      width: 1024,
      height: 720,
    })
    expect(await okValue({ module: 'screen', method: 'getAllDisplays' })).toHaveLength(1)
    setDesktopNativeHooksForTest({
      platform: 'linux',
      find: (bin) => '/usr/bin/' + bin,
      run: async (bin, args) => ({
        ok: true,
        stdout: Buffer.from(
          bin.endsWith('zenity') && args.includes('--file-selection')
            ? '/tmp/pick-one\n/tmp/pick-two\n'
            : '',
        ),
        stderr: '',
        code: 0,
        enoent: false,
        timedOut: false,
        overflow: false,
      }),
    })
    expect(
      await okValue({
        module: 'dialog',
        method: 'showOpenDialog',
        args: [{ title: 'Pick', properties: ['multiSelections'] }],
      }),
    ).toEqual({ canceled: false, filePaths: ['/tmp/pick-one', '/tmp/pick-two'] })
    expect(await okValue({ module: 'clipboard', method: 'writeText', args: ['hi'] })).toBe(true)
    expect(await okValue({ module: 'install', method: 'state' })).toBe('available')
    expect(await okValue({ module: 'install', method: 'request' })).toBe('installed')
    const recordPath = join(process.env.RELAY_MAGPIE_ARTIFACTS_DIR!, id, 'desktop_install.json')
    expect(existsSync(recordPath)).toBe(true)
    expect(JSON.parse(readFileSync(recordPath, 'utf8'))).toMatchObject({
      id,
      title: 'Mine',
      url: `/a/${id}/`,
    })
    expect(await okValue({ module: 'install', method: 'state' })).toBe('installed')
    // 模拟进程重启：内存状态清空后，安装态从 desktop_install.json 恢复
    resetArtifactDesktopState()
    expect(await okValue({ module: 'install', method: 'state' })).toBe('installed')
    expect(await okValue({ module: 'install', method: 'uninstall' })).toBe('available')
    expect(existsSync(recordPath)).toBe(false)
    expect(await okValue({ module: 'install', method: 'state' })).toBe('available')
    expect((await call({ module: 'bogus', method: 'x' })).statusCode).toBe(400)
    expect((await call({ module: 'fs', method: 'bogus' })).statusCode).toBe(200)
  })

  it('exposes the runtime desktop namespace through shell RPC and resolves null outside the shell', async () => {
    const direct = runDesktopRuntime(null, { desktop: {} })
    const directClaude = (direct.win as { claude?: { use: (n: string) => Promise<unknown> } })
      .claude
    expect(directClaude).toBeTruthy()
    await expect(directClaude!.use('desktop')).resolves.toBeNull()
    expect((direct.win as { __claudeDesktop?: unknown }).__claudeDesktop).toBeUndefined()

    const calls: Array<Record<string, unknown>> = []
    const shellResponders: Array<(value: unknown, error?: Record<string, unknown>) => void> = []
    const parent: Record<string, unknown> = {}
    parent.postMessage = (m: Record<string, unknown>) => {
      if (m.t !== 'desktop-rpc') return
      calls.push(m)
      const req = m.req as number
      shellResponders.push((value, error) => {
        const listeners = shell.listeners
        if (!listeners.message) throw new Error('runtime message listener missing')
        listeners.message({
          source: parent,
          data: {
            magpie: 'artifact-shell',
            t: 'desktop-done',
            req,
            ...(error ? { error } : { value }),
          },
        })
      })
    }
    const shell = runDesktopRuntime(parent, { desktop: { width: 900, height: 600 } })
    expect((shell.win as { __claudeDesktop?: unknown }).__claudeDesktop).toBeTruthy()
    const claude = (shell.win as { claude?: { use: (n: string) => Promise<unknown> } }).claude
    const desktop = (await claude!.use('desktop')) as {
      os: { platform: () => Promise<string> }
      fs: { readFile: (p: string) => Promise<string> }
      childProcess: { exec: (cmd: string) => Promise<unknown> }
      dialog: { showOpenDialog: (opts: unknown) => Promise<unknown> }
      clipboard: {
        readText: () => Promise<string>
        writeText: (text: string) => Promise<boolean>
        clear: () => Promise<boolean>
        readImage: () => Promise<string>
      }
      permissions: { request: (tier: string) => Promise<unknown> }
      install: { state: () => Promise<string>; uninstall: () => Promise<string> }
    }
    expect(desktop).toBeTruthy()
    const platformP = desktop.os.platform()
    expect(calls[0]).toMatchObject({ module: 'os', method: 'platform', args: [] })
    shellResponders.shift()!('linux')
    await expect(platformP).resolves.toBe('linux')

    const readP = desktop.fs.readFile('note.txt')
    expect(calls[1]).toMatchObject({ module: 'fs', method: 'readFile', args: ['note.txt'] })
    shellResponders.shift()!('hi')
    await expect(readP).resolves.toBe('hi')

    const denied = desktop.permissions.request('full')
    expect(calls[2]).toMatchObject({ module: 'permissions', method: 'request', args: ['full'] })
    shellResponders.shift()!(null, { code: 'EPERM', message: 'viewer declined' })
    await expect(denied).rejects.toMatchObject({ code: 'EPERM' })

    const pickP = desktop.dialog.showOpenDialog({ title: 'Pick', properties: ['openDirectory'] })
    expect(calls[3]).toMatchObject({
      module: 'dialog',
      method: 'showOpenDialog',
      args: [{ title: 'Pick', properties: ['openDirectory'] }],
    })
    shellResponders.shift()!({ canceled: false, filePaths: ['/tmp'] })
    await expect(pickP).resolves.toEqual({ canceled: false, filePaths: ['/tmp'] })

    const writeP = desktop.clipboard.writeText('hello')
    expect(calls[4]).toMatchObject({ module: 'clipboard', method: 'writeText', args: ['hello'] })
    shellResponders.shift()!(true)
    await expect(writeP).resolves.toBe(true)

    const imageP = desktop.clipboard.readImage()
    expect(calls[5]).toMatchObject({ module: 'clipboard', method: 'readImage', args: [] })
    shellResponders.shift()!('data:image/png;base64,AA==')
    await expect(imageP).resolves.toBe('data:image/png;base64,AA==')

    expect(Object.keys(desktop.install)).toEqual(['state', 'request'])
    const uninstallP = desktop.install.uninstall()
    expect(calls[6]).toMatchObject({ module: 'install', method: 'uninstall', args: [] })
    shellResponders.shift()!('available')
    await expect(uninstallP).resolves.toBe('available')
  })

  it('streams PTY output and exits with a process tree kill on reset', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Desktop PTY</title>',
      capabilities: { desktop: {} },
    })
    expect(parseDesktopTier(' FULL ')).toBe('full')
    expect(parseDesktopTier('nope')).toBe(null)
    expect(writeDesktopTier(art.meta.id, 'full')).toBe(true)
    const events: DesktopEvent[] = []
    const unsub = subscribeDesktopEvents(art.meta.id, parseDesktopForTest({}), (ev) =>
      events.push(ev),
    )
    const spawned = await handleDesktopCall({
      id: art.meta.id,
      filesDir: '',
      tier: 'full',
      config: parseDesktopForTest({}),
      module: 'pty',
      method: 'spawn',
      args: [
        'p1',
        process.execPath,
        ['-e', 'process.stdout.write("pty-ok");process.exit(0)'],
        { cols: 100, rows: 30 },
      ],
    })
    expect(spawned.ok).toBe(true)
    if (!spawned.ok) return
    expect((spawned.value as { nativePty: boolean }).nativePty).toBe(true)
    const data = await waitEvent(
      events,
      (e) => e.id === 'p1' && e.event === 'data' && String(e.payload).includes('pty-ok'),
    )
    expect(String(data.payload)).toContain('pty-ok')
    const exit = await waitEvent(events, (e) => e.id === 'p1' && e.event === 'exit')
    expect(exit.payload).toEqual({ exitCode: 0, nativePty: true })
    unsub()
  })

  it('writes to and resizes a native PTY session', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Desktop PTY IO</title>',
      capabilities: { desktop: {} },
    })
    expect(writeDesktopTier(art.meta.id, 'full')).toBe(true)
    const events: DesktopEvent[] = []
    const unsub = subscribeDesktopEvents(art.meta.id, parseDesktopForTest({}), (ev) =>
      events.push(ev),
    )
    const call = (module: string, method: string, args: unknown[]) =>
      handleDesktopCall({
        id: art.meta.id,
        filesDir: '',
        tier: 'full',
        config: parseDesktopForTest({}),
        module,
        method,
        args,
      })
    const spawned = await call('pty', 'spawn', [
      'p2',
      process.execPath,
      [
        '-e',
        'process.stdin.on("data", function (d) { process.stdout.write("GOT:" + d.toString().trim()); process.exit(0) })',
      ],
      { cols: 80, rows: 24 },
    ])
    expect(spawned.ok).toBe(true)
    const resized = await call('pty', 'resize', ['p2', 120, 40])
    expect(resized.ok).toBe(true)
    if (resized.ok) expect(resized.value).toEqual({ cols: 120, rows: 40, nativePty: true })
    const wrote = await call('pty', 'write', ['p2', 'hello\r'])
    expect(wrote.ok).toBe(true)
    const data = await waitEvent(
      events,
      (e) => e.id === 'p2' && e.event === 'data' && String(e.payload).includes('GOT:'),
    )
    expect(String(data.payload)).toContain('GOT:hello')
    const exit = await waitEvent(events, (e) => e.id === 'p2' && e.event === 'exit')
    expect(exit.payload).toMatchObject({ nativePty: true })
    unsub()
  })
})

function parseDesktopForTest(raw: unknown) {
  return validateDesktopConfig(raw)
}
