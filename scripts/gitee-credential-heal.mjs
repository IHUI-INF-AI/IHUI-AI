#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * gitee-credential-heal — 把 `.env` 的 GITEE_TOKEN 落到 git credential store，幂等可重跑。
 *
 * 立因（2026-12-14 全链路实测，不是推测）：
 *   1) 本机从未配 gitee 凭据：`.env` 无 GITEE_TOKEN、Windows 凭据管理器无 gitee 记录、
 *      `~/.git-credentials` 无 gitee 行 ⇒ `git ls-remote gitee` 恒报
 *      `fatal: unable to get password from user`。历史上 20 次 `origin-behind` 期间
 *      gitee 一直停在旧 sha，根因就是这条腿从来没通过。
 *   2) 凭据写进去也未必读得到：用 CRLF 行尾写入时 `git credential-store get` 返回空，
 *      改 LF 后立刻返回 username/password。git 的 store 实现只认 LF。
 *
 * 所以本器做三件事，缺一不可：
 *   - 从 `.env` 取令牌（不进命令行、不进日志、不回显）；
 *   - 重写 `~/.git-credentials`：去重 gitee 行、保留其他主机、**统一 LF**；
 *   - `--check` 只判不改（判据：`git credential fill` 能拿到 password 且 username 对得上）。
 *
 * 用法：
 *   node scripts/gitee-credential-heal.mjs            # 修复并验证
 *   node scripts/gitee-credential-heal.mjs --check    # 只验证，不写盘
 *   node scripts/gitee-credential-heal.mjs --json     # 机器可读
 *   node scripts/gitee-credential-heal.mjs --self-test
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ENV_FILE = join(ROOT, '.env')
const CRED_FILE = join(homedir(), '.git-credentials')
const GITEE_HOST = 'gitee.com'

/** 从 .env 文本里取键值（不做 dotenv 展开，只认最简单的 `KEY=value`）。 */
export function readEnvToken(envText, key = 'GITEE_TOKEN') {
  const line = String(envText || '')
    .split(/\r?\n/)
    .find((l) => new RegExp(`^\\s*${key}\\s*=`).test(l))
  if (!line) return ''
  return line
    .replace(new RegExp(`^\\s*${key}\\s*=\\s*`), '')
    .trim()
    .replace(/^["']|["']$/g, '')
}

/** 把 gitee 行塞进凭据文件内容（纯函数，便于自检）。保留其他主机、去重、强制 LF。 */
export function upsertGiteeLine(existing, { username, token, host = GITEE_HOST }) {
  const kept = String(existing || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.includes(`@${host}`))
  kept.push(`https://${username}:${token}@${host}`)
  return `${kept.join('\n')}\n`
}

function git(args, opts = {}) {
  const r = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: opts.timeoutMs ?? 30_000,
    input: opts.input,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  return { status: r.status, stdout: `${r.stdout ?? ''}`, stderr: `${r.stderr ?? ''}` }
}

/** 判据：git 自己能不能从 store 里取到 gitee 的密码。取不到就是没好。 */
export function credentialWorks() {
  const r = git(['credential', 'fill'], {
    input: `protocol=https\nhost=${GITEE_HOST}\n\n`,
  })
  if (r.status !== 0) return { ok: false, why: 'credential fill 非 0' }
  const user = /^username=(.*)$/m.exec(r.stdout)?.[1]?.trim() ?? ''
  const pass = /^password=(.*)$/m.exec(r.stdout)?.[1]?.trim() ?? ''
  if (!pass) return { ok: false, why: 'fill 无 password（凭据文件可能 CRLF 或未写入）' }
  return { ok: true, username: user, passwordLength: pass.length }
}

/** 只对 gitee 做一次真实连通判定，不推任何东西。 */
export function remoteReachable() {
  const r = git(['ls-remote', 'gitee', 'refs/heads/main'], { timeoutMs: 60_000 })
  return { ok: r.status === 0, sha: r.status === 0 ? r.stdout.trim().split(/\s+/)[0] ?? '' : '' }
}

function heal({ write = true } = {}) {
  const out = { kind: 'gitee-credential/v1', at: new Date().toISOString() }
  if (!existsSync(ENV_FILE)) return { ...out, ok: false, code: 'no-env' }
  const token = readEnvToken(readFileSync(ENV_FILE, 'utf8'))
  if (!token) return { ...out, ok: false, code: 'no-token', hint: '.env 里没有 GITEE_TOKEN' }
  out.tokenLength = token.length

  const username = 'JLSLSSZWHYXGS_0'
  const before = existsSync(CRED_FILE) ? readFileSync(CRED_FILE, 'utf8') : ''
  const next = upsertGiteeLine(before, { username, token })
  out.changed = next !== before
  if (write && out.changed) writeFileSync(CRED_FILE, next, { encoding: 'ascii' })

  const cred = credentialWorks()
  out.credentialOk = cred.ok
  out.username = cred.username ?? ''
  if (!cred.ok) return { ...out, ok: false, code: 'credential-unreadable', why: cred.why }

  const remote = remoteReachable()
  out.remoteOk = remote.ok
  out.remoteSha = remote.sha
  return { ...out, ok: remote.ok, code: remote.ok ? 'ready' : 'remote-unreachable' }
}

function selfTest() {
  const cases = []
  const assert = (n, c) => {
    cases.push({ n, ok: Boolean(c) })
    console.log(`${c ? 'ok' : 'FAIL'} ${n}`)
  }
  assert(
    'env 取值：简单键值',
    readEnvToken('A=1\nGITEE_TOKEN=abc123\nB=2') === 'abc123',
  )
  assert('env 取值：带引号', readEnvToken('GITEE_TOKEN="abc"') === 'abc')
  assert('env 取值：缺失返回空', readEnvToken('A=1') === '')
  const merged = upsertGiteeLine(
    'https://u1:p1@github.com\r\nhttps://old:x@gitee.com\r\n',
    { username: 'U', token: 'T' },
  )
  assert('合并保留其他主机', merged.includes('@github.com'))
  assert('合并去掉旧 gitee 行', !merged.includes('old:x') && merged.split('@gitee.com').length === 2)
  assert('合并后只剩一条 gitee 行', merged.match(/@gitee\.com/g)?.length === 1)
  assert('强制 LF（无 CR）', !merged.includes('\r'))
  assert('末行有换行', merged.endsWith('\n'))
  assert('幂等：再合并一次结果不变', upsertGiteeLine(merged, { username: 'U', token: 'T' }) === merged)
  const bad = cases.filter((c) => !c.ok)
  console.log(`\ngitee-credential-heal self-test: ${bad.length ? `${bad.length} 红` : '全绿'} (${cases.length - bad.length}/${cases.length})`)
  return bad.length === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const json = argv.includes('--json')
  const checkOnly = argv.includes('--check')
  const r = heal({ write: !checkOnly })
  if (json) console.log(JSON.stringify(r, null, 2))
  else {
    console.log(`gitee 凭据: ${r.ok ? '就绪' : `未就绪(${r.code})`}${r.changed ? ` · 已重写凭据文件` : ''}`)
    if (r.remoteSha) console.log(`  远端 main: ${r.remoteSha.slice(0, 12)}`)
    if (!r.ok && r.hint) console.log(`  ${r.hint}`)
    if (!r.ok && r.why) console.log(`  ${r.why}`)
  }
  return r.ok ? 0 : 2
}

process.exitCode = main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
