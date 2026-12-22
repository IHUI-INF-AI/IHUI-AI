#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * win-git-lock-sweeper — Windows 上 git 的 *.lock 残留清道夫(2026-12-08 立)。
 *
 * 背景:本机 D:\DevEnv 与 C:\ProgramData 都被安全软件把 unlink(DeleteFile) 挂成
 * DeletePending —— DeleteFile 返回成功、目录项却一直不消失。于是 git 每次写操作
 * 收尾建的 *.lock 永远留着,下一轮 `git commit` 直接 "File exists" 失败。
 * 唯一可用的动作是 rename(Move):把 *.lock 改名成 *.lock.stale-<时间戳>。
 * **refs/ 下的锁必须移出 refs 命名空间**(gitDir/lost-found/lock-sweep/):原地改名会留下
 * `refs/heads/main.lock.stale-*` 这类伪引用,0 字节的那枚会让 `git fetch` 报 bad object,
 * 整条推送链被误判成"出网不可达"(2026-12-11 实测事故)。
 *
 * 安全判据(不可放宽):
 *   - 只清 mtime 距现在 >= minAge 秒的锁(默认 60),更年轻的锁视为可能活跃,跳过;
 *   - 不跟随符号链接;只碰 git dir,绝不碰工作树;
 *   - 冲突 fail-closed:rename 失败只记录,不重试、不 delete。
 *
 * 用法:
 *   node scripts/win-git-lock-sweeper.mjs                    # 扫主仓 git dir
 *   node scripts/win-git-lock-sweeper.mjs --git-dir <path>   # 指定 git dir
 *   node scripts/win-git-lock-sweeper.mjs --min-age 60 --json
 *   node scripts/win-git-lock-sweeper.mjs --dry-run
 *   node scripts/win-git-lock-sweeper.mjs --self-test
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  utimesSync,
  writeFileSync,
  lstatSync,
} from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const DEFAULT_MIN_AGE_SEC = 60

function parseArgs(argv = process.argv.slice(2)) {
  const opts = {
    gitDir: '',
    minAge: DEFAULT_MIN_AGE_SEC,
    json: false,
    dryRun: false,
    selfTest: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--git-dir') {
      opts.gitDir = argv[i + 1] ?? ''
      i += 1
    } else if (a.startsWith('--git-dir=')) opts.gitDir = a.slice('--git-dir='.length)
    else if (a === '--min-age') {
      opts.minAge = Number(argv[i + 1] ?? DEFAULT_MIN_AGE_SEC)
      i += 1
    } else if (a.startsWith('--min-age=')) opts.minAge = Number(a.slice('--min-age='.length))
    else if (a === '--json') opts.json = true
    else if (a === '--dry-run') opts.dryRun = true
    else if (a === '--self-test') opts.selfTest = true
  }
  if (!Number.isFinite(opts.minAge) || opts.minAge < 0) opts.minAge = DEFAULT_MIN_AGE_SEC
  return opts
}

/** 解析 git dir:显式参数 > <repo>/.git 文件里的 gitdir: 指针 > <repo>/.git 目录。 */
export function resolveGitDir(repoRoot = ROOT, explicit = '') {
  if (explicit) return resolve(explicit)
  const dotGit = join(repoRoot, '.git')
  if (!existsSync(dotGit)) return ''
  const st = lstatSync(dotGit)
  if (st.isDirectory()) return dotGit
  const text = readFileSync(dotGit, 'utf8')
  const m = /^gitdir:\s*(.+)$/m.exec(text)
  return m ? resolve(m[1].trim()) : ''
}

/** 递归收集 *.lock(跳过 *.lock.stale-* 这类已清残留)。 */
function collectLocks(dir, acc = []) {
  if (!existsSync(dir)) return acc
  for (const name of readdirSync(dir)) {
    if (name.endsWith('.lock.stale-') || /\.lock\.stale-[0-9]/i.test(name)) continue
    const p = join(dir, name)
    let st
    try {
      st = lstatSync(p)
    } catch {
      continue
    }
    if (st.isSymbolicLink()) continue
    if (st.isDirectory()) {
      collectLocks(p, acc)
      continue
    }
    if (name.endsWith('.lock')) acc.push({ path: p, mtimeMs: st.mtimeMs, size: st.size })
  }
  return acc
}

/** 锁改名目标:refs/ 下的锁一律移出 refs 命名空间(否则改名本身会造出伪引用)。 */
function staleTarget(gitDir, lockPath, stamp) {
  const rel = relative(gitDir, lockPath)
  const inRefs = rel === 'refs' || rel.startsWith(`refs${sep}`)
  if (!inRefs) return `${lockPath}.stale-${stamp}`
  const dir = join(gitDir, 'lost-found', 'lock-sweep')
  mkdirSync(dir, { recursive: true })
  return join(dir, `${rel.split(sep).join('__')}.stale-${stamp}`)
}

/** 只清"够老"的锁:rename 成 *.lock.stale-<yyyyMMddHHmmssfff>。 */
export function sweepLocks({
  gitDir,
  minAgeSec = DEFAULT_MIN_AGE_SEC,
  dryRun = false,
  nowMs = Date.now(),
} = {}) {
  const result = { gitDir, scanned: 0, swept: [], skippedYoung: [], failed: [] }
  if (!gitDir) return result
  const locks = collectLocks(gitDir)
  result.scanned = locks.length
  const stamp = new Date(nowMs)
    .toISOString()
    .replace(/[-:T.Z]/g, '')
    .slice(0, 17)
  for (const item of locks) {
    const ageSec = (nowMs - item.mtimeMs) / 1000
    if (ageSec < minAgeSec) {
      result.skippedYoung.push(item.path)
      continue
    }
    const target = staleTarget(gitDir, item.path, stamp)
    if (dryRun) {
      result.swept.push({ path: item.path, wouldRename: target })
      continue
    }
    try {
      renameSync(item.path, target)
      result.swept.push({ path: item.path, to: target })
    } catch (err) {
      result.failed.push({
        path: item.path,
        error: `${err?.code ?? ''} ${err?.message ?? err}`.trim(),
      })
    }
  }
  return result
}

function selfTest() {
  const checks = []
  const push = (name, ok, detail = '') => checks.push({ name, ok, detail })
  const sandbox = join(tmpdir(), `ihui-lock-sweeper-selftest-${process.pid}-${Date.now()}`)
  mkdirSync(join(sandbox, 'refs', 'heads'), { recursive: true })
  try {
    // 1) 老锁被清
    const oldLock = join(sandbox, 'index.lock')
    writeFileSync(oldLock, '')
    const oldTime = new Date(Date.now() - 5 * 60 * 1000)
    utimesSync(oldLock, oldTime, oldTime)
    // 2) 年轻锁被跳过
    const youngLock = join(sandbox, 'refs', 'heads', 'main.lock')
    writeFileSync(youngLock, '')
    // 3) 非 .lock 文件不受影响
    const notLock = join(sandbox, 'config')
    writeFileSync(notLock, 'ok')

    const r = sweepLocks({ gitDir: sandbox, minAgeSec: 60 })
    push(
      '老锁被 rename 清掉',
      existsSync(oldLock) === false && r.swept.length === 1,
      JSON.stringify(r.swept),
    )
    push(
      '清后留下 .stale- 残留(不需要 delete)',
      existsSync(r.swept[0]?.to ?? ''),
      r.swept[0]?.to ?? '',
    )
    push(
      '60 秒内的年轻锁被跳过',
      existsSync(youngLock) === true && r.skippedYoung.length === 1,
      youngLock,
    )
    push(
      '非 lock 文件未被动',
      existsSync(notLock) === true && readFileSync(notLock, 'utf8') === 'ok',
    )

    // 4) dry-run 不真改名
    const dryLock = join(sandbox, 'HEAD.lock')
    writeFileSync(dryLock, '')
    utimesSync(dryLock, oldTime, oldTime)
    const d = sweepLocks({ gitDir: sandbox, minAgeSec: 60, dryRun: true })
    push(
      'dry-run 只报告不改名',
      existsSync(dryLock) === true && d.swept.some((s) => s.path === dryLock),
      JSON.stringify(d.swept.map((s) => s.path)),
    )

    // 5) 幂等:先真清一遍(收掉 dry-run 留下的老 HEAD.lock),再扫不应再有可清项
    sweepLocks({ gitDir: sandbox, minAgeSec: 60 })
    const r2 = sweepLocks({ gitDir: sandbox, minAgeSec: 60 })
    push('幂等(第二遍不再清老锁)', r2.swept.length === 0, JSON.stringify(r2.swept))

    // 6) refs/ 下的老锁必须移到 refs 之外 —— 原地改名会造伪引用,0 字节那枚会把 fetch 打断
    const refLock = join(sandbox, 'refs', 'heads', 'feat-x.lock')
    writeFileSync(refLock, '')
    utimesSync(refLock, oldTime, oldTime)
    const r3 = sweepLocks({ gitDir: sandbox, minAgeSec: 60 })
    const moved = r3.swept.find((s) => s.path === refLock)
    push(
      'refs 锁移到 refs 命名空间之外',
      !!moved && !moved.to.startsWith(join(sandbox, 'refs') + sep) && existsSync(moved.to),
      moved?.to ?? '',
    )
  } finally {
    // 沙箱在系统临时目录,允许失败;不 delete(本机 unlink 不可靠)
    void sandbox
  }
  const pass = checks.filter((c) => c.ok).length
  for (const c of checks)
    console.log(`${c.ok ? '✅' : '❌'} ${c.name}${c.detail ? `  ${c.detail}` : ''}`)
  console.log(`\n${pass}/${checks.length} 通过`)
  return pass === checks.length
}

function main() {
  const opts = parseArgs()
  if (opts.selfTest) process.exit(selfTest() ? 0 : 1)
  const gitDir = resolveGitDir(ROOT, opts.gitDir)
  if (!gitDir) {
    console.error('无法定位 git dir:既没有 --git-dir,也没在 .git 里找到 gitdir: 指针')
    process.exit(2)
  }
  const r = sweepLocks({ gitDir, minAgeSec: opts.minAge, dryRun: opts.dryRun })
  if (opts.json) {
    console.log(JSON.stringify({ ...r, dryRun: opts.dryRun, minAgeSec: opts.minAge }, null, 2))
  } else {
    console.log(`git dir: ${gitDir}`)
    console.log(
      `扫描 ${r.scanned} 个 *.lock;清掉 ${r.swept.length};跳过(年轻) ${r.skippedYoung.length};失败 ${r.failed.length}${opts.dryRun ? ' [dry-run]' : ''}`,
    )
    for (const s of r.swept) console.log(`  swept ${s.path}`)
    for (const f of r.failed) console.log(`  FAILED ${f.path} :: ${f.error}`)
  }
  // 有 rename 失败时给出非零退出码(fail-closed 让调用方看得见),但年轻锁跳过不算失败。
  process.exit(r.failed.length > 0 ? 3 : 0)
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) main()

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
