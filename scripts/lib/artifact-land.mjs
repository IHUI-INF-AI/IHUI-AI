#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * artifact-land — 签名与提交一体机(P0-1,2026-12-05 立)。
 *
 * ## 治什么
 *
 * 受保护面(`scripts/lib/**` / `scripts/check-*.mjs` / `scripts/auto-evolve.mjs` …)落地时,
 * 提交信息必须同时带 `immutable-exempt:` 与 `immutable-exempt-sig:`,而签名载荷把
 * **提交标题逐字**、**声明路径集**、**每条路径的 blob**、**签发时 HEAD(base)** 全钉进 HMAC。
 * 旧流程是两段式(先签、再另起一条命令提交),两段之间任何一步走样都会毁签:
 *   - 标题在提交时被改写一个字 ⇒ `subject-polluted`;
 *   - 提交时多/少一条路径 ⇒ `sig-invalid`;
 *   - 签名后被 pre-commit 格式化改写 blob ⇒ `sig-invalid`。
 * 2026-12-04 实测就栽在第一格:签的时候写 `(P0-3)`,提交时写成别的,连试两轮都被拒。
 *
 * 本器把四步收成一条命令:算声明集 → 建私有索引 → `--sign-staged`(借用同一份签发判据)
 * → 拼两行 → `isolated-git commit -F`。**签名与提交用同一个标题常量、同一份路径集**,
 * 结构上消灭"两段式走样"。
 *
 * ## 边界(明写)
 *
 *  - 只负责**落地**,不负责决定"该不该落地":门禁结论由钩子链/调用方自己取证;
 *  - 不跳钩、不改钩子、不碰共享索引:索引走 `GIT_INDEX_FILE` 私有文件,提交走
 *    `scripts/isolated-git.mjs`(§12i);
 *  - 签发密钥取不到 ⇒ 当场拒绝(`key-unavailable`,fail-closed),绝不落一条没签名的受保护面提交;
 *  - 提交后自证:标题逐字相等 + 声明集 ⊆ 提交改动集;任一不符即报失败(不猜)。
 */
import { shortIdPrefix as short } from './script-utils.mjs'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT_DEFAULT = resolve(HERE, '..', '..')

const EXEMPT_TRAILER = 'immutable-exempt:'
const SIG_TRAILER = 'immutable-exempt-sig:'
const SIG_V2_RE = /^v2:[0-9a-f]{40}:[0-9a-f]{64}$/i
const MIN_REASON_CHARS = 10


/** 代码级错误:带稳定 code,调用方按 code 分支,不解析中文。 */
export class LandError extends Error {
  constructor(code, message, detail = {}) {
    super(message)
    this.name = 'LandError'
    this.code = code
    this.detail = detail
  }
}

/** 路径归一:去首尾空白、反斜杠转正斜杠、去 `./` 前缀;空项直接拒。 */
export function normalizePaths(paths) {
  const out = []
  for (const raw of paths ?? []) {
    const p = String(raw ?? '')
      .trim()
      .replace(/\\/g, '/')
      .replace(/^\.\//, '')
    if (!p) throw new LandError('empty-path', '声明集里出现了空路径')
    out.push(p)
  }
  return [...new Set(out)].sort()
}

/** 从 `--sign-staged` 的 stdout 取最后两行;形状坏一律拒(不猜、不补)。 */
export function parseSignStdout(text) {
  const lines = String(text ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  const exemptLine = [...lines].reverse().find((l) => l.startsWith(EXEMPT_TRAILER))
  const sigLine = [...lines].reverse().find((l) => l.startsWith(SIG_TRAILER))
  if (!exemptLine) throw new LandError('sign-stdout-missing-exempt', '签发输出里没有 immutable-exempt 行')
  if (!sigLine) throw new LandError('sign-stdout-missing-sig', '签发输出里没有 immutable-exempt-sig 行')
  const sig = sigLine.slice(SIG_TRAILER.length).trim()
  if (!SIG_V2_RE.test(sig)) throw new LandError('sign-stdout-bad-sig', `签名形状坏:${sig.slice(0, 24)}`)
  const reason = exemptLine.slice(EXEMPT_TRAILER.length).trim()
  if ([...reason].length < MIN_REASON_CHARS)
    throw new LandError('sign-stdout-short-reason', `理由不足 ${MIN_REASON_CHARS} 字`)
  return { exemptLine, sigLine, sig, reason }
}

/** 拼提交信息:标题 / 正文 / 两条 trailer 各就各位,trailer 只在末尾出现一次。 */
export function composeCommitMessage({ subject, body = '', exemptLine, sigLine }) {
  const s = String(subject ?? '').trim()
  if (!s) throw new LandError('empty-subject', '提交标题为空')
  if (s.includes('\n')) throw new LandError('multiline-subject', '提交标题不得含换行')
  const parts = [s]
  const b = String(body ?? '').trim()
  if (b) parts.push(b)
  parts.push(`${exemptLine}\n${sigLine}`)
  return `${parts.join('\n\n')}\n`
}

/** 标题逐字自证:提交面第一行必须与签发 title 完全相等。 */
export function assertSubjectMatches({ subject, message }) {
  const first = String(message ?? '').split(/\r?\n/, 1)[0]
  if (first !== subject)
    throw new LandError('subject-mismatch', `标题不符:签发 «${subject}» / 提交 «${first}»`)
}

/** 声明集 ⊆ 提交改动集;缺一枚即拒,多出来的(派生件)只报不拒。 */
export function assertDeclaredSubset({ declared, landed }) {
  const set = new Set(landed ?? [])
  const missing = (declared ?? []).filter((p) => !set.has(p))
  if (missing.length)
    throw new LandError('paths-mismatch', `提交改动集缺声明路径 ${missing.length} 枚:${missing.slice(0, 4).join(', ')}`, {
      missing,
    })
  const extra = [...set].filter((p) => !(declared ?? []).includes(p))
  return { extra }
}

/** 密钥必须真取到;`resolveSigningKey` 返回 `{key:null}` 时 fail-closed。 */
export function requireSigningKey(keyRes) {
  const key = String(keyRes?.key ?? '')
  if (!key) throw new LandError('key-unavailable', `签发密钥取不到:${keyRes?.why ?? '未知原因'}`)
  return key
}

function run(cmd, args, { cwd, env, allowFail = false } = {}) {
  const r = spawnSync(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
    timeout: 20 * 60 * 1000,
  })
  if (r.error) throw new LandError('spawn-failed', `${cmd} 起不来:${r.error.message}`)
  if (!allowFail && r.status !== 0)
    throw new LandError('command-failed', `${cmd} ${args.join(' ')} rc=${r.status}\n${String(r.stderr ?? '').slice(-2000)}`)
  return r
}

function gitOut(root, args, env) {
  return String(run('git', args, { cwd: root, env }).stdout ?? '').trim()
}

/**
 * 用私有索引签发:read-tree HEAD → add 声明集 → `check-immutable-guard --sign-staged`。
 * 索引文件落 `<root>/.ihui-agent/tmp/artifact-land-<pid>.idx`,结束即删。
 */
export function signDeclared({ root, subject, reason, paths, guardScript, log = console }) {
  const declared = normalizePaths(paths)
  if (!declared.length) throw new LandError('empty-paths', '声明集为空')
  if ([...String(reason ?? '')].length < MIN_REASON_CHARS)
    throw new LandError('short-reason', `理由不足 ${MIN_REASON_CHARS} 字`)
  const idxDir = join(root, '.ihui-agent', 'tmp')
  mkdirSync(idxDir, { recursive: true })
  const idx = join(idxDir, `artifact-land-${process.pid}-${Date.now()}.idx`)
  try {
    const env = { GIT_INDEX_FILE: idx }
    gitOut(root, ['read-tree', 'HEAD'], env)
    gitOut(root, ['add', '--', ...declared], env)
    const base = gitOut(root, ['rev-parse', 'HEAD'])
    const guard = guardScript ?? join(root, 'scripts', 'check-immutable-guard.mjs')
    if (!existsSync(guard)) throw new LandError('guard-missing', `签发判据不存在:${guard}`)
    const r = run(
      process.execPath,
      [guard, '--sign-staged', '--subject', subject, '--reason', reason, '--paths', declared.join(',')],
      { cwd: root, env, allowFail: true },
    )
    if (r.status !== 0)
      throw new LandError('sign-failed', `--sign-staged rc=${r.status}\n${String(r.stderr ?? '').slice(-2000)}`)
    const parsed = parseSignStdout(r.stdout)
    // 说明走 stderr,stdout 只留可贴进提交信息的两行(与 --sign-staged 同约定)。
    log.error?.(`已签 ${declared.length} 条声明路径(base=${short(base)})`)
    return { ...parsed, base, declared }
  } finally {
    try {
      rmSync(idx, { force: true })
      rmSync(`${idx}.lock`, { force: true })
    } catch {
      /* 删不掉由下次 sweep 兜 */
    }
  }
}

/**
 * 门体同代自动收敛(P0-2,最小可证形):工作树常驻并行改动时,门读到"本地门体 ≠ 索引门体"
 * 会整批判**未判定**(exit 2)—— 不是红,但也不是绿,提交通道被堵死。
 * 唯一合法逃生口是 `IHUI_GATE_BODY_SOURCE=worktree`(显式声明、如实落痕)。本函数只认
 * "不同代 + 未判定"这一格;出现任何**判红**一律不重试(红是缺陷,不是环境)。
 */
export function shouldRetryGateBody(stderr) {
  const s = String(stderr ?? '')
  if (!s) return false
  const provenance = /门体与被判修订不同代|门体与被判树不同代/.test(s)
  const undeterminedOnly = /未判定\(取不到输入\)|批量以 exit 2/.test(s)
  const red = /判红|BLOCKING|❌\s*\[[0-9]+\].*失败/.test(s)
  return provenance && undeterminedOnly && !red
}

/**
 * 落地:签发 → 拼信息 → isolated-git commit -F → 提交面自证。
 * `env` 原样透传给 isolated-git(调用方可注 `IHUI_GATE_BODY_SOURCE=worktree` 等显式声明)。
 */
export function landArtifact({
  root = ROOT_DEFAULT,
  subject,
  body = '',
  reason,
  paths,
  env = {},
  isolatedGit,
  guardScript,
  log = console,
}) {
  const signed = signDeclared({ root, subject, reason, paths, guardScript, log })
  const message = composeCommitMessage({
    subject,
    body,
    exemptLine: signed.exemptLine,
    sigLine: signed.sigLine,
  })
  assertSubjectMatches({ subject, message })
  const msgDir = join(root, '.ihui-agent', 'tmp')
  const msgFile = join(msgDir, `artifact-land-msg-${process.pid}-${Date.now()}.txt`)
  writeFileSync(msgFile, message, 'utf8')
  try {
    const ig = isolatedGit ?? join(root, 'scripts', 'isolated-git.mjs')
    if (!existsSync(ig)) throw new LandError('isolated-git-missing', `提交通道不存在:${ig}`)
    const beforeSha = gitOut(root, ['rev-parse', 'HEAD'])
    let r = run(process.execPath, [ig, 'commit', '-F', msgFile, '--', ...signed.declared], {
      cwd: root,
      env,
      allowFail: true,
    })
    let retried = false
    if (r.status !== 0 && shouldRetryGateBody(String(r.stderr ?? ''))) {
      // 先核事实:上一轮可能**已经落地**(进程被杀/钩子后失败),按标题认领,不重复提交。
      const now = gitOut(root, ['rev-parse', 'HEAD'])
      if (now !== beforeSha && gitOut(root, ['log', '-1', '--format=%s', now]) === subject) {
        return { ok: true, sha: now, subject, proof: 'landed-after-hook-failure', message }
      }
      log.error?.('门体与被判修订不同代(未判定)⇒ 按工作树门体重试一次(显式声明,如实落痕)')
      retried = true
      r = run(process.execPath, [ig, 'commit', '-F', msgFile, '--', ...signed.declared], {
        cwd: root,
        env: { ...env, IHUI_GATE_BODY_SOURCE: 'worktree' },
        allowFail: true,
      })
    }
    if (r.status !== 0)
      return {
        ok: false,
        code: 'commit-failed',
        status: r.status,
        retried,
        stderr: String(r.stderr ?? '').slice(-4000),
        message,
      }
    const sha = gitOut(root, ['rev-parse', 'HEAD'])
    const landedSubject = gitOut(root, ['log', '-1', '--format=%s', sha])
    try {
      if (landedSubject !== subject)
        throw new LandError('landed-subject-mismatch', `落库标题被改写:«${landedSubject}»`)
    } catch (e) {
      return { ok: false, code: e.code ?? 'verify-failed', sha, stderr: e.message, message }
    }
    const landed = gitOut(root, ['diff-tree', '--no-commit-id', '--name-only', '-r', '--no-renames', sha])
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    let extra = []
    try {
      ;({ extra } = assertDeclaredSubset({ declared: signed.declared, landed }))
    } catch (e) {
      return { ok: false, code: e.code ?? 'verify-failed', sha, stderr: e.message, message }
    }
    if (extra.length) log.warn?.(`提交里另有 ${extra.length} 枚派生件:${extra.slice(0, 4).join(', ')}`)
    return {
      ok: true,
      sha,
      subject,
      proof: retried ? 'subject+paths+gate-body-worktree' : 'subject+paths',
      message,
    }
  } finally {
    try {
      rmSync(msgFile, { force: true })
    } catch {
      /* 临时消息文件删不掉不阻塞 */
    }
  }
}

/** 4 例自检:正常 / 标题不符 / 路径不等 / 无密钥(纯函数,不碰 git)。 */
export function selfTest(log = console) {
  let failed = 0
  const ok = (name, cond, detail = '') => {
    if (cond) log.info?.(`  ✅ ${name}`)
    else {
      failed += 1
      log.error?.(`  ❌ ${name}${detail ? ` —— ${detail}` : ''}`)
    }
  }
  const exempt = `${EXEMPT_TRAILER} 补反查腿,进程被杀但提交已落地时按票键提交记已落地(P0-3)`
  const sig = `v2:${'a'.repeat(40)}:${'b'.repeat(64)}`

  ok(
    'S1 正常:拼出的信息标题逐字相同且两条 trailer 在末尾',
    (() => {
      const msg = composeCommitMessage({ subject: 'fix(x): y', body: '- 正文', exemptLine: exempt, sigLine: `${SIG_TRAILER} ${sig}` })
      const lines = msg.trimEnd().split('\n')
      assertSubjectMatches({ subject: 'fix(x): y', message: msg })
      return lines.at(-2) === exempt && lines.at(-1) === `${SIG_TRAILER} ${sig}`
    })(),
  )
  ok(
    'S2 标题不符:签发标题与提交标题差一个字 ⇒ 拒',
    (() => {
      try {
        assertSubjectMatches({ subject: 'fix(x): y(P0-3)', message: 'fix(x): y\n' })
        return false
      } catch (e) {
        return e.code === 'subject-mismatch'
      }
    })(),
  )
  ok(
    'S3 路径不等:提交改动集缺一枚声明路径 ⇒ 拒并点名',
    (() => {
      try {
        assertDeclaredSubset({ declared: ['a.mjs', 'b.mjs'], landed: ['a.mjs'] })
        return false
      } catch (e) {
        return e.code === 'paths-mismatch' && e.detail.missing.includes('b.mjs')
      }
    })(),
  )
  ok(
    'S4 无密钥:resolveSigningKey 没取到钥 ⇒ key-unavailable(fail-closed)',
    (() => {
      try {
        requireSigningKey({ key: null, why: '密钥文件不存在' })
        return false
      } catch (e) {
        return e.code === 'key-unavailable'
      }
    })(),
  )
  ok(
    'S5 签发输出:形状坏(非 v2/短理由)⇒ 拒,不拼一条假签名',
    (() => {
      try {
        parseSignStdout(`${EXEMPT_TRAILER} 理由够十个字了吧\n${SIG_TRAILER} v1:deadbeef`)
        return false
      } catch (e) {
        return e.code === 'sign-stdout-bad-sig'
      }
    })(),
  )
  ok(
    'S6 门体不同代:只对"不同代+未判定"重试;判红一律不重试',
    (() => {
      const prov = '因门体与被判修订不同代 ⇒ 本批判未判定(取不到输入)\n批量以 exit 2「未判定」收口'
      const red = '❌ [221] .mjs 语法对账 失败(判红)'
      return shouldRetryGateBody(prov) === true && shouldRetryGateBody(red) === false
    })(),
  )

  if (failed) {
    log.error?.(`artifact-land self-test: ${failed} 例失败`)
    return 1
  }
  log.info?.('artifact-land self-test: 全绿')
  return 0
}

function parseArgv(argv) {
  const opts = { paths: [] }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--self-test') opts.selfTest = true
    else if (a === '--dry-run') opts.dryRun = true
    else if (a === '--subject') opts.subject = argv[++i]
    else if (a === '--reason') opts.reason = argv[++i]
    else if (a === '--body') opts.body = argv[++i]
    else if (a === '--body-file') opts.bodyFile = argv[++i]
    else if (a === '--paths') opts.paths.push(...String(argv[++i] ?? '').split(','))
    else if (a === '--') {
      opts.paths.push(...argv.slice(i + 1))
      i = argv.length
    }
    else throw new LandError('bad-arg', `不认识的参数:${a}`)
  }
  return opts
}

export function main(argv = process.argv.slice(2)) {
  const opts = parseArgv(argv)
  if (opts.selfTest) return selfTest(console)
  if (!opts.subject || !opts.reason) throw new LandError('missing-arg', '--subject 与 --reason 必填')
  const body = opts.bodyFile ? readFileSync(opts.bodyFile, 'utf8') : (opts.body ?? '')
  if (opts.dryRun) {
    const signed = signDeclared({ root: ROOT_DEFAULT, subject: opts.subject, reason: opts.reason, paths: opts.paths })
    const msg = composeCommitMessage({ subject: opts.subject, body, exemptLine: signed.exemptLine, sigLine: signed.sigLine })
    process.stdout.write(msg)
    return 0
  }
  const r = landArtifact({ subject: opts.subject, reason: opts.reason, body, paths: opts.paths })
  if (!r.ok) {
    console.error(`❌ 落地失败(${r.code}):${r.stderr ?? ''}`)
    return 1
  }
  console.log(`✅ 已落地 ${r.sha.slice(0, 10)} · ${r.subject}`)
  return 0
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(`❌ [artifact-land] ${e?.code ?? 'error'}:${e?.message ?? e}`)
    process.exitCode = 1
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
