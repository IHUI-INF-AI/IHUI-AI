import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const HOOK = join(ROOT, '.husky', 'reference-transaction')

/** 在隔离临时仓里跑真实 git 提交，验证引用事务钩子不依赖 --no-verify 之外的自觉。 */
test('reference-transaction: 拦截非法/缺失 app-version.json，合法版本放行', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'ihui-ref-tx-'))
  t.after(() => rmSync(repo, { recursive: true, force: true }))

  const git = (args) =>
    spawnSync('git', args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: repo,
      encoding: 'utf8',
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' },
    })
  const mustOk = (args) => {
    const r = git(args)
    assert.equal(r.status, 0, `git ${args.join(' ')} 失败: ${r.stderr || r.stdout}`)
    return r
  }
  const commit = (message) => git(['-c', 'commit.gpgsign=false', 'commit', '--no-verify', '-m', message])
  const head = () => mustOk(['rev-parse', 'HEAD']).stdout.trim()
  const writeVersion = (version) =>
    writeFileSync(join(repo, 'app-version.json'), `${JSON.stringify({ version }, null, 2)}\n`)

  mustOk(['init', '-q', '-b', 'main'])
  mustOk(['config', 'user.email', 'hook-test@ihui.local'])
  mustOk(['config', 'user.name', 'IHUI Hook Test'])
  const hooksDir = join(repo, '.githooks')
  mkdirSync(hooksDir, { recursive: true })
  copyFileSync(HOOK, join(hooksDir, 'reference-transaction'))
  try {
    chmodSync(join(hooksDir, 'reference-transaction'), 0o755)
  } catch {
    // Windows 不支持 POSIX 权限位，Git for Windows 仍会按 shebang 调用 sh
  }
  mustOk(['config', 'core.hooksPath', hooksDir.replace(/\\/g, '/')])

  writeVersion('1.35.0')
  mustOk(['add', 'app-version.json'])
  const first = commit('test: valid version baseline')
  assert.equal(first.status, 0, `合法版本应放行: ${first.stderr || first.stdout}`)
  const goodHead = head()

  writeVersion('1.34.10')
  mustOk(['add', 'app-version.json'])
  const bad = commit('test: illegal version')
  assert.notEqual(bad.status, 0, '非法版本 1.34.10 必须被引用事务钩子拦下')
  assert.match(`${bad.stderr}\n${bad.stdout}`, /app-version-shape-guard/)
  assert.equal(head(), goodHead, '被拦提交不得移动 HEAD')

  writeVersion('1.35.1')
  mustOk(['add', 'app-version.json'])
  const bump = commit('test: valid patch bump')
  assert.equal(bump.status, 0, `合法补丁版本应放行: ${bump.stderr || bump.stdout}`)

  unlinkSync(join(repo, 'app-version.json'))
  mustOk(['add', '-A'])
  const beforeMissing = head()
  const missing = commit('test: delete app-version.json')
  assert.notEqual(missing.status, 0, '删除版本真源必须被引用事务钩子拦下')
  assert.match(`${missing.stderr}\n${missing.stdout}`, /app-version-shape-guard/)
  assert.equal(head(), beforeMissing, '缺失版本真源的提交不得移动 HEAD')
})