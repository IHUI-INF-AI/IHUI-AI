// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

import { resolvePtyModule, settleExitCode, spawnPtyCompat, type PtyModule, type TuiPtySession } from './helpers/pty-fixture.js'
import { buildTreeFromHistory, forkAt, switchBranch } from '../src/sessions/session-tree.js'
import { saveSession as saveSessionState } from '../src/sessions/index.js'
import { createSession, saveSession as saveLegacySession } from '../src/commands/session.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const appsCliRoot = path.resolve(here, '..')

const stripAnsi = (s: string): string =>
  s
    .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g, '')
    .replace(/\r/g, '')

function spawnRepl(
  pty: PtyModule,
  env: Record<string, string>,
  workspace: string,
  cwd: string,
  extraArgs: string[] = [],
): TuiPtySession {
  const argv = [
    '--import',
    'tsx',
    'src/index.ts',
    '--no-setup',
    '--workspace',
    workspace,
    '--model',
    'auto',
    '--api-url',
    'http://127.0.0.1:9',
    '--api-key',
    'pty-probe-not-a-secret',
    ...extraArgs,
  ]
  const baseOpts = { name: 'xterm-256color', cols: 100, rows: 30, cwd, env }
  const child = spawnPtyCompat(pty, process.execPath, argv, baseOpts)
  let raw = ''
  child.onData((chunk) => {
    raw += chunk
  })
  const exited = new Promise<{ exitCode: number | undefined; signal?: number }>((resolve) => {
    child.onExit((info) => resolve({ exitCode: info.exitCode, signal: info.signal }))
  })
  return {
    child,
    get stream() {
      return stripAnsi(raw)
    },
    mark: () => stripAnsi(raw).length,
    write: (data) => child.write(data),
    resize: (cols, rows) => child.resize(cols, rows),
    exited,
    waitFor: (pattern, from, timeoutMs) =>
      new Promise<number>((resolve, reject) => {
        const t0 = Date.now()
        const tick = (): void => {
          const text = stripAnsi(raw)
          const m = pattern.exec(text.slice(from))
          if (m) {
            resolve(from + m.index + m[0].length)
            return
          }
          if (Date.now() - t0 > timeoutMs) {
            reject(new Error(`等待 ${String(pattern)} 超时(${timeoutMs}ms);最近输出:${text.slice(-800)}`))
            return
          }
          setTimeout(tick, 50)
        }
        tick()
      }),
    dispose: async (timeoutMs) => {
      try {
        child.kill()
      } catch {
        /* 已退出 */
      }
      await Promise.race([exited, new Promise<void>((r) => setTimeout(r, timeoutMs))])
    },
  }
}

const ptyModule = await resolvePtyModule()
if (!ptyModule) {
  console.warn('[repl-tree-pty] 未判定:node-pty 两条解析通道均不可达,真实 PTY 交互验收未运行')
}
const suite = ptyModule ? describe : describe.skip

suite('REPL /tree × 真 PTY 交互验收', () => {
  const cleanups: Array<() => void> = []
  const sessions: TuiPtySession[] = []

  afterEach(async () => {
    for (const s of sessions.splice(0)) await s.dispose(3000)
    for (const fn of cleanups.splice(0).reverse()) fn()
  })

  it(
    '真终端输入 /sessions resume → /tree list → switch → new → switch main → /exit 全链路可用',
    async () => {
      const pty = ptyModule!
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-repl-tree-pty-'))
      const workspace = path.join(temp, 'workspace')
      const home = path.join(temp, 'home')
      const stateDir = path.join(temp, 'state-sessions')
      const cliSessionsDir = path.join(temp, 'cli-sessions')
      for (const dir of [workspace, path.join(home, '.ihui'), stateDir, cliSessionsDir]) {
        fs.mkdirSync(dir, { recursive: true })
      }
      fs.writeFileSync(path.join(home, '.ihui', 'settings.json'), JSON.stringify({ offline: true }), 'utf-8')

      const prevStateDir = process.env.IHUI_SESSION_STATE_DIR
      process.env.IHUI_SESSION_STATE_DIR = stateDir
      try {
        const base = buildTreeFromHistory([
          { role: 'user', content: 'u1' },
          { role: 'assistant', content: 'a1' },
          { role: 'user', content: 'u2' },
          { role: 'assistant', content: 'a2' },
        ])
        const forked = forkAt(base, 'n2', 'side')
        if (!forked.ok) throw new Error(forked.error)
        const backMain = switchBranch(forked.tree, 'main')
        if (!backMain.ok) throw new Error(backMain.error)
        saveSessionState({
          id: 'sess-pty-tree',
          sessionId: 'sess-pty-tree',
          createdAt: '2026-12-26T00:00:00.000Z',
          updatedAt: '2026-12-26T00:00:00.000Z',
          model: 'auto',
          messages: [
            { role: 'user', content: 'u1' },
            { role: 'assistant', content: 'a1' },
            { role: 'user', content: 'u2' },
            { role: 'assistant', content: 'a2' },
          ],
          status: 'completed',
          cwd: workspace,
          ...({ tree: backMain.tree } as Record<string, unknown>),
        } as Parameters<typeof saveSessionState>[0])
      } finally {
        if (prevStateDir === undefined) delete process.env.IHUI_SESSION_STATE_DIR
        else process.env.IHUI_SESSION_STATE_DIR = prevStateDir
      }

      const env: Record<string, string> = {}
      for (const [k, v] of Object.entries(process.env)) {
        if (typeof v === 'string') env[k] = v
      }
      env.TERM = 'xterm-256color'
      env.HOME = home
      env.USERPROFILE = home
      env.IHUI_NO_UPDATE_CHECK = '1'
      env.IHUI_LOCALE = 'zh-CN'
      env.IHUI_SESSION_STATE_DIR = stateDir
      env.IHUI_CLI_SESSIONS_DIR = cliSessionsDir
      env.IHUI_SESSION_PRUNE_DISABLED = '1'

      cleanups.push(() => fs.rmSync(temp, { recursive: true, force: true }))
      const session = spawnRepl(pty, env, workspace, appsCliRoot)
      sessions.push(session)

      await session.waitFor(/快捷键:/, 0, 90_000)

      let from = session.mark()
      session.write('/sessions resume sess-pty-tree\r')
      await session.waitFor(/已恢复 session sess-pty-tree/, from, 15_000)

      from = session.mark()
      session.write('/tree list\r')
      await session.waitFor(/会话树分支:/, from, 15_000)
      await session.waitFor(/side/, from, 15_000)
      const listText = session.stream.slice(from)
      expect(listText).toContain('main')
      expect(listText).toContain('4 条消息')
      expect(listText).toContain('2 条消息')

      from = session.mark()
      session.write('/tree switch side\r')
      await session.waitFor(/已切换到支线「side」/, from, 15_000)

      from = session.mark()
      session.write('/tree new 1 新支线\r')
      await session.waitFor(/已创建支线「新支线」/, from, 15_000)

      from = session.mark()
      session.write('/tree list\r')
      await session.waitFor(/新支线/, from, 15_000)

      from = session.mark()
      session.write('/tree switch main\r')
      await session.waitFor(/已切换到支线「main」/, from, 15_000)

      from = session.mark()
      session.write('/exit\r')
      const exitInfo = await settleExitCode(session, 10_000)
      expect(exitInfo.exitCode).toBe(0)

      // 退出落盘:新会话状态里带回完整会话树(含刚创建的新支线),下次 resume 可继续切换。
      let persistedNames: string[] = []
      for (const file of fs.readdirSync(stateDir).filter((f) => f.endsWith('.json'))) {
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(stateDir, file), 'utf-8')) as {
            tree?: { branches?: Array<{ name?: string }> }
          }
          const names = (parsed.tree?.branches ?? []).map((b) => String(b.name ?? ''))
          if (names.includes('新支线')) persistedNames = names
        } catch {
          /* 损坏文件不是本次断言目标 */
        }
      }
      expect(persistedNames).toEqual(expect.arrayContaining(['main', 'side', '新支线']))
    },
    180_000,
  )

  it(
    '冷启动 --resume 仍保留会话树旁支:/tree list 可见 main 与 side 并可切换',
    async () => {
      const pty = ptyModule!
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-repl-tree-pty-resume-'))
      const workspace = path.join(temp, 'workspace')
      const home = path.join(temp, 'home')
      const stateDir = path.join(temp, 'state-sessions')
      const cliSessionsDir = path.join(temp, 'cli-sessions')
      for (const dir of [workspace, path.join(home, '.ihui'), stateDir, cliSessionsDir]) {
        fs.mkdirSync(dir, { recursive: true })
      }
      fs.writeFileSync(path.join(home, '.ihui', 'settings.json'), JSON.stringify({ offline: true }), 'utf-8')

      const prevCliDir = process.env.IHUI_CLI_SESSIONS_DIR
      process.env.IHUI_CLI_SESSIONS_DIR = cliSessionsDir
      try {
        const base = buildTreeFromHistory([
          { role: 'user', content: 'u1' },
          { role: 'assistant', content: 'a1' },
          { role: 'user', content: 'u2' },
          { role: 'assistant', content: 'a2' },
        ])
        const forked = forkAt(base, 'n2', 'side')
        if (!forked.ok) throw new Error(forked.error)
        const backMain = switchBranch(forked.tree, 'main')
        if (!backMain.ok) throw new Error(backMain.error)
        const legacy = createSession(workspace, 'auto', 'platform')
        legacy.id = 'sess-pty-resume'
        legacy.history = [
          { id: 'm1', role: 'user', content: 'u1' },
          { id: 'm2', role: 'assistant', content: 'a1' },
          { id: 'm3', role: 'user', content: 'u2' },
          { id: 'm4', role: 'assistant', content: 'a2' },
        ]
        legacy.tree = backMain.tree
        saveLegacySession(legacy)
      } finally {
        if (prevCliDir === undefined) delete process.env.IHUI_CLI_SESSIONS_DIR
        else process.env.IHUI_CLI_SESSIONS_DIR = prevCliDir
      }

      const env: Record<string, string> = {}
      for (const [k, v] of Object.entries(process.env)) {
        if (typeof v === 'string') env[k] = v
      }
      env.TERM = 'xterm-256color'
      env.HOME = home
      env.USERPROFILE = home
      env.IHUI_NO_UPDATE_CHECK = '1'
      env.IHUI_LOCALE = 'zh-CN'
      env.IHUI_SESSION_STATE_DIR = stateDir
      env.IHUI_CLI_SESSIONS_DIR = cliSessionsDir
      env.IHUI_SESSION_PRUNE_DISABLED = '1'

      cleanups.push(() => fs.rmSync(temp, { recursive: true, force: true }))
      const session = spawnRepl(pty, env, workspace, appsCliRoot, ['--resume', 'sess-pty-resume'])
      sessions.push(session)

      await session.waitFor(/快捷键:/, 0, 90_000)

      let from = session.mark()
      session.write('/tree list\r')
      await session.waitFor(/会话树分支:/, from, 15_000)
      await session.waitFor(/side/, from, 15_000)
      const listText = session.stream.slice(from)
      expect(listText).toContain('main')
      expect(listText).toContain('4 条消息')
      expect(listText).toContain('2 条消息')

      from = session.mark()
      session.write('/tree switch side\r')
      await session.waitFor(/已切换到支线「side」/, from, 15_000)

      from = session.mark()
      session.write('/exit\r')
      const exitInfo = await settleExitCode(session, 10_000)
      expect(exitInfo.exitCode).toBe(0)

      // 切支线后旧会话文件也要同步落盘：再次 --resume 才能恢复到最后所在支线。
      const savedLegacy = JSON.parse(
        fs.readFileSync(path.join(cliSessionsDir, 'sess-pty-resume.json'), 'utf-8'),
      ) as { tree?: { activeBranchId?: string; branches?: Array<{ name?: string }> } }
      expect(savedLegacy.tree?.branches?.map((b) => b.name)).toEqual(expect.arrayContaining(['main', 'side']))
      expect(savedLegacy.tree?.activeBranchId).not.toBe('main')
    },
    180_000,
  )
})





