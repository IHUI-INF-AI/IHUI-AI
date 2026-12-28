// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CLI_AGENT_IDS,
  CliUpdateError,
  checkAgentCli,
  classifyCliInstall,
  clearCliCaches,
  fetchAnteLatest,
  fetchGrokLatest,
  fetchNpmLatest,
  getRunningCliUpdates,
  isNewerCliVersion,
  listAgentClis,
  parseCliVersion,
  resolveCliExecutable,
  runStreamingCommand,
  updateAgentCli,
  __test__,
} from '../lib/relay-agent-config/cli-update.mjs'

const isWin = process.platform === 'win32'

function tempDir(prefix = 'ihui-cli-update-') {
  return mkdtempSync(join(tmpdir(), prefix))
}

test('parseCliVersion 提取语义化版本并能忽略无关输出', () => {
  assert.equal(parseCliVersion('claude 2.1.37 (Claude Code)'), '2.1.37')
  assert.equal(parseCliVersion('codex-cli v0.179.0\n'), '0.179.0')
  assert.equal(parseCliVersion('dsh 0.3.0-rc.4 build 7'), '0.3.0-rc.4')
  assert.equal(parseCliVersion('no version here'), '')
  assert.equal(parseCliVersion(''), '')
})

test('isNewerCliVersion 正确比较正式版与预发布版本', () => {
  assert.equal(isNewerCliVersion('2.1.38', '2.1.37'), true)
  assert.equal(isNewerCliVersion('2.1.37', '2.1.37'), false)
  assert.equal(isNewerCliVersion('2.1.36', '2.1.37'), false)
  assert.equal(isNewerCliVersion('2.1.37', '2.1.37-rc.1'), true)
  assert.equal(isNewerCliVersion('2.1.37-rc.1', '2.1.37'), false)
  assert.equal(isNewerCliVersion('2.1.37-rc.2', '2.1.37-rc.1'), true)
  assert.equal(isNewerCliVersion('2.1.37-rc.10', '2.1.37-rc.2'), true)
  assert.equal(isNewerCliVersion('1.0.0+build2', '1.0.0+build1'), false)
  assert.equal(isNewerCliVersion('not-a-version', '1.0.0'), false)
})

test('resolveCliExecutable 先找 PATH 再回落常见目录并标记 offPath', () => {
  const dir = tempDir()
  const home = join(dir, 'home')
  mkdirSync(join(home, '.local', 'bin'), { recursive: true })
  const localBin = join(home, '.local', 'bin', 'claude')
  writeFileSync(localBin, '#!/bin/sh\n')
  const info = resolveCliExecutable('claude', {
    platform: 'linux',
    home,
    env: { PATH: '' },
  })
  assert.ok(info)
  assert.equal(info.onPath, false)
  assert.equal(info.path, localBin)
  const down = resolveCliExecutable('missing-cli-xyz', {
    platform: 'linux',
    home,
    env: { PATH: '' },
  })
  assert.equal(down, null)
  rmSync(dir, { recursive: true, force: true })
})

test('classifyCliInstall 识别厂商自更新、npm、bun、pnpm 与 Homebrew', () => {
  assert.equal(
    classifyCliInstall('claude-code', {
      bin: '/home/u/.local/bin/claude',
      realPath: '/home/u/.local/share/claude/versions/2.1.37',
      platform: 'linux',
    }).via,
    'self',
  )
  const claudeSelf = classifyCliInstall('claude-code', {
    bin: '/home/u/.local/bin/claude',
    realPath: '/home/u/.local/share/claude/versions/2.1.37',
    platform: 'linux',
  })
  assert.equal(claudeSelf.command, 'claude update')

  const npmInfo = classifyCliInstall('claude-code', {
    bin: '/usr/local/lib/node_modules/@anthropic-ai/claude-code/cli.js',
    realPath: '/usr/local/lib/node_modules/@anthropic-ai/claude-code/cli.js',
    platform: 'linux',
  })
  assert.equal(npmInfo.via, 'npm')
  assert.equal(npmInfo.pkg, '@anthropic-ai/claude-code')
  assert.match(npmInfo.command, /^npm install -g @anthropic-ai\/claude-code@latest$/)

  const winShim = classifyCliInstall('claude-code', {
    bin: 'C:\\Users\\u\\AppData\\Roaming\\npm\\claude.cmd',
    realPath: 'C:\\Users\\u\\AppData\\Roaming\\npm\\claude.cmd',
    shimText: '@ECHO off\r\n"%~dp0\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n',
    platform: 'win32',
  })
  assert.equal(winShim.via, 'npm')
  assert.equal(winShim.pkg, '@anthropic-ai/claude-code')

  const bunInfo = classifyCliInstall('claude-code', {
    bin: 'C:\\Users\\u\\.bun\\bin\\claude.exe',
    realPath:
      'C:\\Users\\u\\.bun\\install\\global\\node_modules\\@anthropic-ai\\claude-code\\cli.js',
    platform: 'win32',
  })
  assert.equal(bunInfo.via, 'bun')
  assert.match(bunInfo.command, /^bun add -g @anthropic-ai\/claude-code@latest/)

  const pnpmInfo = classifyCliInstall('claude-code', {
    bin: 'C:\\Users\\u\\AppData\\Local\\pnpm\\claude.cmd',
    realPath:
      'C:\\Users\\u\\AppData\\Local\\pnpm\\global\\5\\node_modules\\@anthropic-ai\\claude-code\\cli.js',
    shimText: 'pnpm exec claude',
    platform: 'win32',
  })
  assert.equal(pnpmInfo.via, 'pnpm')
  assert.match(pnpmInfo.command, /^pnpm add -g @anthropic-ai\/claude-code@latest/)

  const brewInfo = classifyCliInstall('claude-code', {
    bin: '/opt/homebrew/bin/claude',
    realPath: '/opt/homebrew/Cellar/claude-code/2.1.37/bin/claude',
    platform: 'darwin',
  })
  assert.equal(brewInfo.via, 'brew')
  assert.equal(brewInfo.cask, false)
  assert.equal(brewInfo.command, 'brew upgrade claude-code')

  assert.equal(
    classifyCliInstall('claude-code', {
      bin: '/tmp/random/claude',
      realPath: '/tmp/random/claude',
      platform: 'linux',
    }),
    null,
  )
  assert.equal(classifyCliInstall('not-an-agent', { bin: '/x', realPath: '/x' }), null)
})

test('CLI 规格表覆盖 Magpie 的 27 个核心 Agent', () => {
  assert.equal(CLI_AGENT_IDS.length, 27)
  assert.deepEqual(
    CLI_AGENT_IDS.slice().sort(),
    [
      'antigravity-cli',
      'ante',
      'atomcode',
      'claude-code',
      'cline-cli',
      'codebuddy',
      'codex',
      'copilot-cli',
      'crush',
      'cursor-cli',
      'deepseek-harness',
      'deveco',
      'feynman',
      'gemini-cli',
      'goose',
      'grok-build',
      'kimi-cli',
      'mothx',
      'mu',
      'omo',
      'omp',
      'open-code-review',
      'opencode',
      'penguin-harness',
      'pi',
      'qwen-code',
      'snow',
    ].sort(),
  )
})

test('fetchNpmLatest 请求 registry latest 并容错', async () => {
  let seenUrl = ''
  const version = await fetchNpmLatest('@anthropic-ai/claude-code', {
    registry: 'https://registry.npmjs.org/',
    fetchImpl: async (url) => {
      seenUrl = url
      return { ok: true, text: async () => JSON.stringify({ version: '2.1.355' }) }
    },
  })
  assert.equal(version, '2.1.355')
  assert.equal(seenUrl, 'https://registry.npmjs.org/@anthropic-ai%2Fclaude-code/latest')
  const failed = await fetchNpmLatest('x', {
    fetchImpl: async () => {
      throw new Error('network down')
    },
  })
  assert.equal(failed, '')
  const notFound = await fetchNpmLatest('x', {
    fetchImpl: async () => ({
      ok: false,
      async text() {
        return ''
      },
    }),
  })
  assert.equal(notFound, '')
})

test('checkAgentCli 结合安装来源给出最新版本与可更新标记', async () => {
  const dir = tempDir()
  const pkgDir = join(dir, 'node_modules', '@anthropic-ai', 'claude-code')
  mkdirSync(pkgDir, { recursive: true })
  const bin = join(pkgDir, 'claude')
  writeFileSync(bin, '#!/bin/sh\n')
  const info = await checkAgentCli('claude-code', {
    platform: 'linux',
    env: { PATH: join(dir, 'node_modules', '@anthropic-ai', 'claude-code') },
    home: dir,
    binOverride: bin,
    readVersion: () => '2.1.37',
    latestNpm: async (pkg) => {
      assert.equal(pkg, '@anthropic-ai/claude-code')
      return '2.1.38'
    },
  })
  assert.equal(info.id, 'claude-code')
  assert.equal(info.version, '2.1.37')
  assert.equal(info.latest, '2.1.38')
  assert.equal(info.update, true)
  assert.equal(info.via, 'npm')
  assert.equal(info.path, bin)
  const none = await checkAgentCli('claude-code', {
    platform: 'linux',
    env: { PATH: '' },
    home: join(dir, 'empty-home'),
  })
  assert.equal(none, null)
  rmSync(dir, { recursive: true, force: true })
})

test('listAgentClis 返回已安装的 Agent 列表', async () => {
  const dir = tempDir()
  const home = join(dir, 'home')
  mkdirSync(join(home, '.local', 'bin'), { recursive: true })
  const bin = join(home, '.local', 'bin', isWin ? 'claude.cmd' : 'claude')
  writeFileSync(bin, isWin ? '@echo 2.1.37\r\n' : '#!/bin/sh\n')
  const result = await listAgentClis({
    platform: process.platform,
    home,
    env: { PATH: '' },
    readVersion: () => '2.1.37',
    network: false,
  })
  assert.equal(result.agents.length, 1)
  assert.equal(result.agents[0].id, 'claude-code')
  assert.equal(result.agents[0].offPath, true)
  rmSync(dir, { recursive: true, force: true })
})

test('updateAgentCli 执行 npm 更新、写运行状态并复核新版本', async () => {
  clearCliCaches()
  const dir = tempDir()
  const home = join(dir, 'home')
  const pkgDir = join(home, 'node_modules', '@anthropic-ai', 'claude-code')
  mkdirSync(pkgDir, { recursive: true })
  writeFileSync(
    join(pkgDir, isWin ? 'claude.cmd' : 'claude'),
    isWin ? '@echo 2.1.37\r\n' : '#!/bin/sh\n',
  )
  const state = { version: '2.1.37', sawRunning: null }
  const options = {
    platform: process.platform,
    home,
    env: { PATH: pkgDir },
    updatingSet: new Set(),
    readVersion: () => state.version,
    latestNpm: async () => '2.1.38',
    runUpdate: async (argv, hooks) => {
      assert.deepEqual(argv, ['npm', 'install', '-g', '@anthropic-ai/claude-code@latest'])
      hooks.onStart(process.pid)
      hooks.onLine('added 1 package')
      state.sawRunning = getRunningCliUpdates({ home })
      state.version = '2.1.38'
      return { code: 0, output: 'updated', timedOut: false }
    },
  }
  const res = await updateAgentCli('claude-code', options)
  assert.equal(res.before, '2.1.37')
  assert.equal(res.after.version, '2.1.38')
  assert.equal(res.command, 'npm install -g @anthropic-ai/claude-code@latest')
  assert.ok(state.sawRunning.runs['claude-code'])
  assert.equal(state.sawRunning.runs['claude-code'].line, 'added 1 package')
  assert.ok(state.sawRunning.runs['claude-code'].elapsedMs >= 0)
  assert.deepEqual(getRunningCliUpdates({ home }).runs, {})
  rmSync(dir, { recursive: true, force: true })
})

test('updateAgentCli 更新后版本未变化时报 still_old', async () => {
  clearCliCaches()
  const dir = tempDir()
  const home = join(dir, 'home')
  const pkgDir = join(home, 'node_modules', '@anthropic-ai', 'claude-code')
  mkdirSync(pkgDir, { recursive: true })
  writeFileSync(
    join(pkgDir, isWin ? 'claude.cmd' : 'claude'),
    isWin ? '@echo 2.1.37\r\n' : '#!/bin/sh\n',
  )
  await assert.rejects(
    () =>
      updateAgentCli('claude-code', {
        platform: process.platform,
        home,
        env: { PATH: pkgDir },
        updatingSet: new Set(),
        readVersion: () => '2.1.37',
        latestNpm: async () => '2.1.38',
        runUpdate: async () => ({ code: 0, output: 'nothing changed', timedOut: false }),
      }),
    (err) => err instanceof CliUpdateError && err.code === 'cli_update_still_old',
  )
  rmSync(dir, { recursive: true, force: true })
})

test('updateAgentCli 具名报错: 未安装、来源未知、需管理员、正在更新', async () => {
  clearCliCaches()
  const dir = tempDir()
  const home = join(dir, 'home')
  mkdirSync(join(home, 'bin'), { recursive: true })
  const bin = join(home, 'bin', isWin ? 'claude.cmd' : 'claude')
  writeFileSync(bin, isWin ? '@echo 2.1.37\r\n' : '#!/bin/sh\n')
  const base = {
    platform: process.platform,
    home,
    env: { PATH: join(home, 'bin') },
    updatingSet: new Set(),
    readVersion: () => '2.1.37',
    latestNpm: async () => '2.1.38',
  }
  await assert.rejects(
    () => updateAgentCli('claude-code', { ...base, env: { PATH: '' }, home: join(dir, 'none') }),
    (err) => err instanceof CliUpdateError && err.code === 'cli_not_found',
  )
  await assert.rejects(
    () => updateAgentCli('claude-code', base),
    (err) => err instanceof CliUpdateError && err.code === 'cli_install_unknown',
  )
  await assert.rejects(
    () => updateAgentCli('claude-code', { ...base, updatingSet: new Set(['claude-code']) }),
    (err) => err instanceof CliUpdateError && err.code === 'cli_update_in_progress',
  )
  await assert.rejects(
    () => updateAgentCli('not-an-agent', base),
    (err) => err instanceof CliUpdateError && err.code === 'cli_unknown_agent',
  )
  if (isWin) {
    const winHome = join(dir, 'winhome')
    const winPkg = join(winHome, 'Program Files', 'node_modules', '@anthropic-ai', 'claude-code')
    mkdirSync(winPkg, { recursive: true })
    const winBin = join(winPkg, 'claude.cmd')
    writeFileSync(winBin, '@echo 2.1.37\r\n')
    await assert.rejects(
      () =>
        updateAgentCli('claude-code', {
          ...base,
          platform: 'win32',
          home: winHome,
          env: { PATH: winPkg },
          binOverride: winBin,
        }),
      (err) => err instanceof CliUpdateError && err.code === 'cli_admin_required',
    )
  }
  rmSync(dir, { recursive: true, force: true })
})

test('getRunningCliUpdates 清理已退出进程的陈旧记录', () => {
  const dir = tempDir()
  const file = join(dir, 'runs.json')
  __test__.writeRunsMap(file, {
    stale: { pid: 999999, command: 'x', line: 'x', startedAt: 1, updatedAt: 1 },
    live: {
      pid: process.pid,
      command: 'y',
      line: 'working',
      startedAt: Date.now() - 50,
      updatedAt: Date.now(),
    },
  })
  const running = getRunningCliUpdates({ env: { IHUI_AGENT_CLI_RUNS_FILE: file }, home: dir })
  assert.deepEqual(Object.keys(running.runs), ['live'])
  assert.equal(running.runs.live.line, 'working')
  assert.ok(!running.runs.stale)
  rmSync(dir, { recursive: true, force: true })
})

test('runStreamingCommand 流式输出并能执行 Windows cmd 垫片', async () => {
  const dir = tempDir()
  const script = join(dir, 'emit.mjs')
  writeFileSync(script, "console.log('first line')\nconsole.error('second line')\n")
  const lines = []
  const res = await runStreamingCommand([process.execPath, script], {
    timeoutMs: 10000,
    onLine: (line) => lines.push(line),
  })
  assert.equal(res.code, 0)
  assert.match(res.output, /first line/)
  assert.match(res.output, /second line/)
  assert.ok(lines.includes('first line'))
  assert.ok(lines.includes('second line'))

  if (isWin) {
    const cmd = join(dir, 'fake.cmd')
    writeFileSync(cmd, '@echo off\r\necho hello from cmd\r\n')
    const cmdLines = []
    const cmdRes = await runStreamingCommand([cmd, 'arg with space'], {
      timeoutMs: 10000,
      onLine: (line) => cmdLines.push(line),
    })
    assert.equal(cmdRes.code, 0)
    assert.match(cmdRes.output, /hello from cmd/)
    assert.ok(cmdLines.includes('hello from cmd'))
  }
  rmSync(dir, { recursive: true, force: true })
})

test('runStreamingCommand 非零退出返回输出供报错', async () => {
  const dir = tempDir()
  const script = join(dir, 'fail.mjs')
  writeFileSync(script, "console.error('npm ERR! 404 not found')\nprocess.exit(2)\n")
  const res = await runStreamingCommand([process.execPath, script], { timeoutMs: 10000 })
  assert.equal(res.code, 2)
  assert.match(res.output, /404 not found/)
  rmSync(dir, { recursive: true, force: true })
})

test('Grok Build 自更新通道读取 [cli].channel 并依次尝试公开版本指针', async () => {
  const dir = tempDir()
  writeFileSync(join(dir, 'config.toml'), '[other]\nchannel = "alpha"\n[cli]\nchannel = "alpha"\n')
  const urls = []
  const version = await fetchGrokLatest({
    home: dir,
    env: { GROK_HOME: dir },
    fetchImpl: async (url) => {
      urls.push(url)
      if (url.startsWith('https://x.ai/')) throw new Error('blocked')
      return { ok: true, text: async () => '1.0.116\n' }
    },
  })
  assert.equal(version, '1.0.116')
  assert.equal(urls[0], 'https://x.ai/cli/alpha')
  assert.equal(urls[1], 'https://storage.googleapis.com/grok-build-public-artifacts/cli/alpha')
  const stable = await fetchGrokLatest({
    home: join(dir, 'empty'),
    env: { GROK_HOME: join(dir, 'empty') },
    fetchImpl: async (url) => ({
      ok: true,
      text: async () => (url.endsWith('/stable') ? 'v1.0.120' : ''),
    }),
  })
  assert.equal(stable, '1.0.120')
  const bad = await fetchGrokLatest({
    home: dir,
    env: { GROK_HOME: dir },
    fetchImpl: async () => ({ ok: true, text: async () => 'not-a-version' }),
  })
  assert.equal(bad, '')
  rmSync(dir, { recursive: true, force: true })
})

test('Ante 自更新通道读取 channel 与 manifest.json 版本，nightly 保持未知', async () => {
  const dir = tempDir()
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({ channel: 'latest' }))
  const seen = []
  const version = await fetchAnteLatest({
    home: dir,
    env: { ANTE_HOME: dir },
    anteReleaseBase: 'https://mirror.example/channels',
    fetchImpl: async (url) => {
      seen.push(url)
      return { ok: true, text: async () => JSON.stringify({ version: 'v0.4.11' }) }
    },
  })
  assert.equal(version, '0.4.11')
  assert.equal(seen[0], 'https://mirror.example/channels/stable/manifest.json')
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({ channel: 'nightly' }))
  const nightly = await fetchAnteLatest({
    home: dir,
    env: { ANTE_HOME: dir },
    fetchImpl: async () => {
      throw new Error('should not fetch')
    },
  })
  assert.equal(nightly, '')
  rmSync(dir, { recursive: true, force: true })
})

test('checkAgentCli 为 Grok/Ante 自更新给出最新版本与可更新标记', async () => {
  clearCliCaches()
  const dir = tempDir()
  const grok = join(dir, '.grok', 'bin', 'grok')
  const grokInfo = await checkAgentCli('grok-build', {
    platform: 'linux',
    home: dir,
    env: { GROK_HOME: dir },
    binOverride: grok,
    readVersion: () => '1.0.100',
    fetchImpl: async () => ({ ok: true, text: async () => '1.0.116\n' }),
  })
  assert.equal(grokInfo.via, 'self')
  assert.equal(grokInfo.latest, '1.0.116')
  assert.equal(grokInfo.update, true)
  assert.equal(grokInfo.command, 'grok update')

  const ante = join(dir, '.ante', 'bin', 'ante')
  const anteInfo = await checkAgentCli('ante', {
    platform: 'linux',
    home: dir,
    env: { ANTE_HOME: dir },
    binOverride: ante,
    readVersion: () => '0.4.9',
    fetchImpl: async () => ({ ok: true, text: async () => JSON.stringify({ version: 'v0.4.11' }) }),
  })
  assert.equal(anteInfo.via, 'self')
  assert.equal(anteInfo.latest, '0.4.11')
  assert.equal(anteInfo.update, true)
  assert.equal(anteInfo.command, 'ante update')
  rmSync(dir, { recursive: true, force: true })
})

test('版本读取缓存会复用 --version 结果，clearCliCaches 后可重读', async () => {
  clearCliCaches()
  const dir = tempDir()
  const file = join(dir, 'run-version.mjs')
  const counter = join(dir, 'count.txt')
  writeFileSync(counter, '0')
  writeFileSync(
    file,
    "import {readFileSync,writeFileSync} from 'node:fs'\nconst p=process.argv[2]\nconst n=Number(readFileSync(p,'utf8'))\nwriteFileSync(p,String(n+1))\nconsole.log('1.0.'+n)\n",
  )
  const winOf = join(dir, 'fake-cli.cmd')
  if (isWin) {
    writeFileSync(winOf, `@echo off\r\n"${process.execPath}" "${file}" "${counter}"\r\n`)
  }
  if (!isWin) {
    writeFileSync(winOf, `#!/bin/sh\n"${process.execPath}" "${file}" "${counter}"\n`, {
      mode: 0o755,
    })
  }
  const a = await checkAgentCli('claude-code', {
    platform: process.platform,
    home: dir,
    env: { PATH: dir },
    binOverride: winOf,
    network: false,
  })
  const b = await checkAgentCli('claude-code', {
    platform: process.platform,
    home: dir,
    env: { PATH: dir },
    binOverride: winOf,
    network: false,
  })
  assert.equal(a.version, '1.0.0')
  assert.equal(b.version, '1.0.0')
  assert.equal(readFileSync(counter, 'utf8'), '1')
  clearCliCaches()
  const c = await checkAgentCli('claude-code', {
    platform: process.platform,
    home: dir,
    env: { PATH: dir },
    binOverride: winOf,
    network: false,
  })
  assert.equal(c.version, '1.0.1')
  rmSync(dir, { recursive: true, force: true })
})
