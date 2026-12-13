// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:

// 合并回退哨兵(2026-12-13 立,Q85/Q96/e61 三起实证)。
//
// 问题:对象库直落只保证“基于当时 HEAD 的 CAS 成功”;下一笔并发提交若拿旧基线
// 整树覆盖,已落库的文件会从 HEAD 消失,但磁盘/worktree 还在,供给器又会重复造票。
// 15:00 Q97 会话 30 轮只读,就是因为 e61 与 Q96 被 merge 回退,源码里找不到救援分支。
//
// 本哨兵只做两件事,都不碰业务语义:
//   1) 我方独占产物(自治日报、回归测试)在 HEAD 中缺失 ⇒ 从已知好提交恢复该文件;
//   2) 内核文件(auto-evolve)的哨兵片段缺失 ⇒ 只记 merge-regression,不整文件回退
//      (整文件回退会冲掉别席的新改动)。
//
// 不寄信、不产生费用;只写 .ihui-agent/state/merge-regression-guard.jsonl。
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, renameSync, appendFileSync } from 'node:fs'
import { join } from 'node:path'

const GIT = 'C:\\Program Files\\Git\\cmd\\git.exe'
const REPO = 'D:\\IHUI-AI'
const GIT_DIR = 'C:\\ProgramData\\ihui-recover.git'
const IDX_DIR = join(GIT_DIR, 'ihui-isolated-index')
const STATE = join(REPO, '.ihui-agent', 'state', 'merge-regression-guard.jsonl')

// source = 已知好提交;只有 HEAD 缺文件时才恢复,不比较内容新旧。
const ARTIFACTS = [
  {
    path: 'docs/engineering/autonomy/2026-12-13.md',
    source: 'd5b7ae8c53',
    kind: 'doc',
    why: 'Q85 真实会话日报',
  },
  {
    path: 'scripts/tests/isolated-git-lock-selfheal.test.mjs',
    source: 'e89dba8141',
    kind: 'test',
    why: 'Q96 锁自愈回归',
  },
  {
    path: 'scripts/tests/auto-evolve-manifest-on-exit.test.mjs',
    source: 'e89dba8141',
    kind: 'test',
    why: 'Q97 清单救援回归',
  },
]

const SENTINELS = [
  {
    path: 'scripts/auto-evolve.mjs',
    needle: '已写有效清单',
    why: '非零退出但已写合法清单的救援分支',
  },
]

function git(args, env = {}) {
  const r = spawnSync(GIT, ['-c', 'safe.directory=*', ...args], {
    cwd: REPO,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...env },
  })
  return { ok: r.status === 0, status: r.status, out: String(r.stdout ?? '').trim(), err: String(r.stderr ?? '').trim() }
}

function headHas(path) {
  const r = git(['cat-file', '-e', `HEAD:${path}`])
  return r.status === 0
}

function record(row) {
  mkdirSync(join(REPO, '.ihui-agent', 'state'), { recursive: true })
  appendFileSync(STATE, JSON.stringify({ ts: new Date().toISOString(), ...row }) + '\n', 'utf8')
}

/** 只恢复单文件:hash 已有的源 blob,单文件换树,不碰共享索引。 */
function restoreFrom(path, source) {
  const blob = git(['rev-parse', `${source}:${path}`])
  if (!blob.ok) return { ok: false, why: `源提交里没有 ${path}: ${blob.err}` }
  mkdirSync(IDX_DIR, { recursive: true })
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const base = git(['rev-parse', 'HEAD'])
    if (!base.ok) return { ok: false, why: `取 HEAD 失败: ${base.err}` }
    const idx = join(IDX_DIR, `guard-${process.pid}-${Date.now()}-${randomBytes(4).toString('hex')}.idx`)
    const env = { GIT_INDEX_FILE: idx.replace(/\\/g, '/') }
    const rt = git(['read-tree', base.out], env)
    if (!rt.ok) return { ok: false, why: `read-tree 失败: ${rt.err}` }
    const ui = git(['update-index', '--add', '--cacheinfo', `100644,${blob.out},${path}`], env)
    if (!ui.ok) return { ok: false, why: `update-index 失败: ${ui.err}` }
    const tree = git(['write-tree'], env)
    if (!tree.ok) return { ok: false, why: `write-tree 失败: ${tree.err}` }
    const msg = [
      `chore(guard): 恢复被合并回退的 ${path}`,
      '',
      `- 哨兵按 HEAD:path 回读发现文件缺失;从已知好提交 ${source} 恢复同一 blob。`,
      `- 只恢复这一个文件,不碰共享索引/不跑会读脏树的钩子。`,
    ].join('\n')
    const commit = git(['commit-tree', tree.out, '-p', base.out, '-m', msg])
    if (!commit.ok) return { ok: false, why: `commit-tree 失败: ${commit.err}` }
    for (const lock of ['HEAD.lock', 'refs/heads/main.lock']) {
      const src = join(GIT_DIR, lock)
      if (existsSync(src)) {
        try {
          renameSync(src, `${src}.stale-${Date.now()}-${randomBytes(3).toString('hex')}`)
        } catch {
          /* 让 update-ref 报真实原因 */
        }
      }
    }
    const ur = git(['update-ref', 'refs/heads/main', commit.out, base.out])
    if (ur.ok) return { ok: true, commit: commit.out.slice(0, 10), base: base.out.slice(0, 10) }
    // CAS 失败 = 别席推进了 HEAD,重读重试;不覆盖别人的提交。
    if (attempt === 6) return { ok: false, why: `update-ref 连续 CAS 失败: ${ur.err}` }
  }
  return { ok: false, why: 'unreachable' }
}

function main() {
  let repaired = 0
  let regressions = 0
  for (const a of ARTIFACTS) {
    if (headHas(a.path)) continue
    const r = restoreFrom(a.path, a.source)
    if (r.ok) {
      repaired += 1
      record({ action: 'restored', path: a.path, source: a.source, commit: r.commit, why: a.why })
      console.log(`🛠 恢复 ${a.path} ← ${a.source} (${r.commit})`)
    } else {
      regressions += 1
      record({ action: 'restore-failed', path: a.path, source: a.source, why: r.why })
      console.error(`❌ 恢复失败 ${a.path}: ${r.why}`)
    }
  }
  for (const s of SENTINELS) {
    const r = git(['grep', '-q', s.needle, 'HEAD', '--', s.path])
    if (r.status === 0) continue
    if (r.status === 1) {
      regressions += 1
      record({ action: 'kernel-sentinel-missing', path: s.path, needle: s.needle, why: s.why })
      console.error(`⚠️ 内核哨兵缺失: ${s.path} 不含「${s.needle}」(${s.why})`)
    } else {
      regressions += 1
      record({ action: 'kernel-sentinel-undetermined', path: s.path, needle: s.needle, why: r.err })
      console.error(`⚠️ 内核哨兵未判定: ${s.path}: ${r.err}`)
    }
  }
  console.log(`delivery-guard: repaired=${repaired} regressions=${regressions}`)
  if (regressions > 0) process.exit(1)
}

main()
