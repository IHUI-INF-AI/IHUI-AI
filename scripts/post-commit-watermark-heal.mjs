#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 提交钩子脚本,输出落 hook 日志 */
/**
 * post-commit-watermark-heal.mjs — 提交后同步补注溯源水印(根治 --no-verify 绕门 47)
 *
 * 立因(2026-12-16 实测):2026-12-15 批量注水漏掉 scripts/ 且新 scripts/tests/*.test.mjs 未注入,
 * 而并发会话统一 `git commit --no-verify` 跳过 pre-commit 的门 47 自愈 ⇒ 未注水文件进 HEAD,
 * 第二天全量档判红。`--no-verify` 只跳过 pre-commit / commit-msg,post-commit 永远会跑,
 * 所以把"本次提交改动文件缺/坏水印"的兜底放在 post-commit 同步段,不再依赖调用方自觉。
 *
 * 行为:
 *   1. 只看 HEAD 本次提交改动文件(不扫全仓);合并提交跳过(双方已各自带水印)。
 *   2. 逐文件复用 watermark.mjs 的 injectText 判定/构造 + 第三方/工具生成/分发脚本排除面,
 *      判据与门 47 同一套(不另写第二份水印规则)。
 *   3. 缺/坏的在对象空间补注:临时索引 read-tree HEAD → update-index → write-tree →
 *      commit-tree;不触碰其他未提交文件。默认 amend 刚落的本地提交(保留 author/committer/
 *      message);若该提交已被远端/标签包含或 HEAD 被并发推进,则落一枚 forward follow-up。
 *   4. CAS update-ref 成功后才同步索引/工作树(只在磁盘内容仍等于旧 blob 时写盘,避免覆盖
 *      并发会话的新编辑);CAS 撞并发则重读 HEAD 重试,不丢别人的提交。
 *   跳过:HUSKY_SKIP_WATERMARK_GUARD=1(与门 47 同一应急变量)或 IHUI_POST_COMMIT_WATERMARK_SKIP=1。
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  ABSENT,
  REPO_GIT_IDENTITY_ARGS,
  alignSharedIndex,
  attestBypassCommit,
  casUpdateRef,
  git,
  headBlobOf,
  writeBlob,
} from './lib/bypass-git.mjs'
import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'
import { createExclusionPredicate } from './lib/third-party-roots.mjs'
import { judgeToolGenerated, loadToolGeneratedEntries } from './lib/tool-generated-roots.mjs'
import { judgeDistScript, loadDistScriptEntries } from './lib/watermark-dist-scripts.mjs'
import { __test__ as WM, injectText } from './watermark.mjs'

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 取 HEAD 提交改动路径;合并提交返回 merge:true(不代改合并树)。 */
export function changedPathsOf(root, head = 'HEAD') {
  const parents = git(['rev-list', '--parents', '-n', '1', head], { root }).split(/\s+/).slice(1)
  if (parents.length > 1) return { merge: true, paths: [] }
  const raw = git(
    ['diff-tree', '--root', '--no-commit-id', '--name-only', '-r', '-z', head],
    { root, raw: true },
  )
  return {
    merge: false,
    paths: [...new Set(raw.split('\0').filter(Boolean).map((p) => p.replaceAll('\\', '/')))],
  }
}

export function modeOfPath(root, ref, rel) {
  const line = git(['ls-tree', '-z', ref, '--', rel], { root, raw: true })
  const m = /^(\d{6}) /.exec(line)
  return m ? m[1] : '100644'
}

/**
 * 判定当前 HEAD 树里 targets 中哪些文件需要补注。
 * 返回 [{rel, oldText, newText}];排除第三方/工具生成/分发脚本/不可注入类型。
 */
export function judgeChangedFiles(root, targets) {
  if (targets.length === 0) return []
  // 只列本次改动路径(不 ls-tree 整仓数万枚路径),同轮用于存在性/排除面判定。
  const listing = git(['ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', ...targets], {
    root,
    raw: true,
  })
  const headSet = new Set(listing.split('\0').filter(Boolean))
  const excl = createExclusionPredicate(root, [...headSet])
  const toolGenEntries = loadToolGeneratedEntries(root)
  const distEntries = loadDistScriptEntries(root)
  const bad = []
  for (const target of targets) {
    const rel = String(target).replaceAll('\\', '/')
    if (!headSet.has(rel)) continue // 本次提交删除的文件不在 HEAD 树里
    if (WM.underSkipDir(rel) || !WM.injectableRel(rel)) continue
    if (excl.isExcluded(rel)) continue
    const oldText = git(['cat-file', 'blob', `HEAD:${rel}`], { root, raw: true })
    if (judgeToolGenerated({ rel, text: oldText, entries: toolGenEntries }).exempt) continue
    if (judgeDistScript({ rel, text: oldText, entries: distEntries }).exempt) continue
    const injected = injectText(oldText, { rel })
    if (injected.action === 'skip-done' || injected.action === 'skip-type') continue
    if (injected.action !== 'injected' && injected.action !== 'reseated') continue
    // 自证补注后确实达到 skip-done;不成立则不写(避免把坏形态送进提交)
    if (injectText(injected.text, { rel }).action !== 'skip-done') continue
    bad.push({ rel, oldText, newText: injected.text })
  }
  return bad
}

function buildTreeWithEntries(root, baseRef, bad) {
  const scratch = mkScratch('post-commit-wm-tree-')
  try {
    const idx = join(scratch, 'index')
    const env = { GIT_INDEX_FILE: idx }
    git(['read-tree', baseRef], { root, env })
    for (const item of bad) {
      const mode = modeOfPath(root, baseRef, item.rel)
      const blob = writeBlob(item.newText, { root })
      git(['update-index', '--add', '--cacheinfo', `${mode},${blob},${item.rel}`], { root, env })
    }
    return git(['write-tree'], { root, env })
  } finally {
    rmScratch(scratch)
  }
}

function parseCommitMeta(root, head) {
  const raw = git(['cat-file', 'commit', head], { root, raw: true })
  const sep = raw.indexOf('\n\n')
  const header = sep >= 0 ? raw.slice(0, sep) : raw
  const message = sep >= 0 ? raw.slice(sep + 2) : ''
  const pick = (role) => {
    const line = header.split('\n').find((l) => l.startsWith(`${role} `))
    const m = line ? /^[a-z]+ (.+) <([^>]+)> (\d+ [+-]\d{4})$/.exec(line) : null
    return m ? { name: m[1], email: m[2], date: m[3] } : null
  }
  return { message, author: pick('author'), committer: pick('committer') }
}

function createAmendCommit(root, head, tree, meta) {
  const scratch = mkScratch('post-commit-wm-msg-')
  try {
    const msgPath = join(scratch, 'message')
    writeFileSync(msgPath, meta.message, 'utf8')
    const parents = git(['rev-list', '--parents', '-n', '1', head], { root })
      .split(/\s+/)
      .slice(1)
    const args = ['commit-tree', tree, ...parents.flatMap((p) => ['-p', p]), '-F', msgPath]
    const env = {}
    if (meta.author) {
      env.GIT_AUTHOR_NAME = meta.author.name
      env.GIT_AUTHOR_EMAIL = meta.author.email
      env.GIT_AUTHOR_DATE = meta.author.date
    }
    if (meta.committer) {
      env.GIT_COMMITTER_NAME = meta.committer.name
      env.GIT_COMMITTER_EMAIL = meta.committer.email
      env.GIT_COMMITTER_DATE = meta.committer.date
    }
    return git(args, { root, env })
  } finally {
    rmScratch(scratch)
  }
}

function createFollowupCommit(root, parentHead, tree) {
  const message = `chore(provenance): 补齐 ${parentHead.slice(0, 9)} 提交漏注的溯源水印`
  return git([...REPO_GIT_IDENTITY_ARGS, 'commit-tree', tree, '-p', parentHead, '-m', message], {
    root,
  })
}

function isPublished(root, sha) {
  const out = git(
    ['for-each-ref', `--contains=${sha}`, '--format=%(refname)', 'refs/remotes', 'refs/tags'],
    { root, allowFail: true },
  )
  return Boolean(out && out.trim())
}

function normalizeFsPath(p) {
  return resolve(p).replaceAll('\\', '/').toLowerCase()
}

function indexBlobAt(root, indexFile, rel) {
  const line = git(['ls-files', '-s', '--', rel], {
    root,
    env: { GIT_INDEX_FILE: indexFile },
    allowFail: true,
  })
  if (line === null) return 'UNKNOWN'
  if (line === '') return ABSENT
  return line.split(' ')[1] || 'UNKNOWN'
}

function alignPrivateIndex(root, indexFile, bad, oldHead) {
  const moved = []
  const skipped = []
  for (const item of bad) {
    const want = headBlobOf('HEAD', item.rel, { root })
    const cur = indexBlobAt(root, indexFile, item.rel)
    if (cur === want) continue
    const old = headBlobOf(oldHead, item.rel, { root })
    if (cur === ABSENT || cur === old) {
      const mode = modeOfPath(root, 'HEAD', item.rel)
      git(['update-index', '--add', '--cacheinfo', `${mode},${want},${item.rel}`], {
        root,
        env: { GIT_INDEX_FILE: indexFile },
      })
      moved.push(item.rel)
    } else {
      skipped.push(item.rel)
    }
  }
  return { moved, already: [], skipped, undetermined: [], lockAbandoned: false, failed: false }
}

function alignAfterHeal(root, bad, oldHead) {
  const orig = String(process.env.IHUI_POST_COMMIT_ORIG_INDEX || '').trim()
  const mainIndex = git(['rev-parse', '--git-path', 'index'], { root, allowFail: true })
  const mainAbs = mainIndex ? resolve(root, mainIndex) : null
  if (orig && existsSync(orig) && (!mainAbs || normalizeFsPath(orig) !== normalizeFsPath(mainAbs))) {
    return alignPrivateIndex(root, resolve(orig), bad, oldHead)
  }
  return alignSharedIndex({
    root,
    paths: bad.map((b) => b.rel),
    parentRef: oldHead,
    rounds: 5,
    waitMs: 100,
  })
}

function syncWorktree(root, bad) {
  const written = []
  const skipped = []
  for (const item of bad) {
    const abs = join(root, item.rel)
    try {
      if (!existsSync(abs)) continue
      const disk = readFileSync(abs, 'utf8')
      if (disk === item.oldText) {
        writeFileSync(abs, item.newText, 'utf8')
        written.push(item.rel)
      } else {
        skipped.push(item.rel)
      }
    } catch {
      skipped.push(item.rel)
    }
  }
  return { written, skipped }
}

/**
 * 对当前 HEAD 做一次同步水印自愈。返回状态:
 *  clean / skip-merge / amended / followup / healed-earlier(并发已补齐)
 */
export function healHeadWatermark({ root = SCRIPT_ROOT, maxRounds = 5 } = {}) {
  const info = changedPathsOf(root, 'HEAD')
  if (info.merge) return { status: 'skip-merge', healed: [] }
  if (info.paths.length === 0) return { status: 'clean', healed: [], reason: 'no-changed-files' }
  const initialHead = git(['rev-parse', 'HEAD'], { root })
  for (let round = 1; round <= maxRounds; round++) {
    const head = git(['rev-parse', 'HEAD'], { root })
    const bad = judgeChangedFiles(root, info.paths)
    if (bad.length === 0) {
      return {
        status: round === 1 ? 'clean' : 'healed-earlier',
        head,
        healed: [],
      }
    }
    const tree = buildTreeWithEntries(root, head, bad)
    const meta = parseCommitMeta(root, head)
    const canAmend =
      head === initialHead && !isPublished(root, head) && Boolean(meta.author && meta.committer)
    const newCommit = canAmend
      ? createAmendCommit(root, head, tree, meta)
      : createFollowupCommit(root, head, tree)
    const casOpts = canAmend
      ? { root, allowNonFastForward: `post-commit 水印自愈 amend ${head.slice(0, 9)} 尚未推送` }
      : { root }
    const ok = casUpdateRef(newCommit, head, casOpts)
    if (!ok) continue
    attestBypassCommit(newCommit, {
      root,
      headBefore: head,
      source: 'post-commit-watermark-heal',
      reason: 'post-commit 同步补注溯源水印改写了 HEAD 对象(不改业务语义)',
    })
    const worktree = syncWorktree(root, bad)
    const index = alignAfterHeal(root, bad, head)
    return {
      status: canAmend ? 'amended' : 'followup',
      from: head,
      to: newCommit,
      healed: bad.map((b) => b.rel),
      worktree,
      index,
    }
  }
  throw new Error(`水印自愈 CAS 连续 ${maxRounds} 轮未落地(HEAD 持续被并发推进)`)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  if (
    process.env.HUSKY_SKIP_WATERMARK_GUARD === '1' ||
    process.env.IHUI_POST_COMMIT_WATERMARK_SKIP === '1'
  ) {
    process.exit(0)
  }
  try {
    const res = healHeadWatermark({ root: SCRIPT_ROOT })
    const extra =
      res.status === 'amended' || res.status === 'followup'
        ? ` ${res.from?.slice(0, 9)}→${res.to?.slice(0, 9)} 文件=${res.healed.join(',')}` +
          ` 工作树补写=${res.worktree?.written?.length ?? 0}` +
          `(跳过 ${res.worktree?.skipped?.length ?? 0})` +
          ` 索引对齐=${res.index?.failed ? 'failed' : `moved=${res.index?.moved?.length ?? 0}`}`
        : ''
    console.log(`[post-commit-watermark] status=${res.status} healed=${res.healed?.length ?? 0}${extra}`)
  } catch (e) {
    console.error(`[post-commit-watermark] 未判定/失败:${e?.message ?? e}`)
    process.exitCode = 2
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
