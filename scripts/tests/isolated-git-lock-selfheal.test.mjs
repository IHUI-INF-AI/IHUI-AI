// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 回归:isolated-git 的两处「删除被环境层拦住 ⇒ 改同目录改名自愈」(Q37 / Q96)。
//   ① commitWithIndex:上一轮 `read-tree` 留下的 `<idx>.lock` 会让本轮在自己的锁上
//      永久撞 `File exists`,提交被卡死。
//   ② preparePrivateCommitContext:上一轮残留的 privDir 删不干净(ENOTEMPTY)时,
//      本次提交会在进入 git 之前就被打断。
// 两处的自愈手段都必须是「同目录改名」:本机环境层会拦删除(unlink 返回成功但目录项仍在),
// 所以断言只压在 rename 上——删除**不是**这两条路径的自愈依据。
//
// 判据用真 git 的等价行为模拟,不起真仓库、不碰业务代码:
//   - 在模块副本里把 `rawGit` 换成「索引锁在场就报 `File exists`」的替身(与真 git 同语义),
//     自愈没生效就一定会红,不会因为替身宽容而假绿。
//   - `commit` 只跑到 `read-tree` 就由注入的截断点收手,之后的步骤不执行。
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  PRIVATE_GITDIR_SUFFIX,
  childEnv,
  preparePrivateCommitContext,
} from '../isolated-git.mjs'

// 被检对象的源码(不是本测试文件自身 —— 判据只能读被测实现)
const SOURCE_OF_ISOLATED_GIT = fileURLToPath(new URL('../isolated-git.mjs', import.meta.url))
const SCRIPTS_DIR = dirname(SOURCE_OF_ISOLATED_GIT)
const ORIGINAL = readFileSync(SOURCE_OF_ISOLATED_GIT, 'utf8')

/** 在真实模块源码里查一个函数的实现体(按下一个顶层声明切块,不数花括号:
 *  函数体里的模板串 `${...}` 会把朴素配平算错,Q96 首轮就是因此在 ①-b/③ 误红)。 */
function sourceOf(name) {
  const start = ORIGINAL.indexOf(`export function ${name}(`)
  if (start < 0) throw new Error(`源码里找不到 ${name}`)
  const after = ORIGINAL.slice(start + 1)
  const next = after.search(/\n(?:export |function |const |\/\*\*)/)
  return ORIGINAL.slice(start, next < 0 ? ORIGINAL.length : start + 1 + next)
}

function makeTmp(prefix) {
  return mkdtempSync(join(tmpdir(), `ihui-isolated-git-${prefix}-`))
}

const cleanups = []
test.after(() => {
  for (const dir of cleanups) rmSync(dir, { recursive: true, force: true })
})

// ── ① 锁文件自愈:read-tree 不被 `File exists` 打断 ─────────────────────────────

// 注意:不走「往 PATH 塞假 git」那条路 —— 它要吃 gitBinary() 的解析细节,跨平台不可靠。
// 改为在模块副本里替换 rawGit 实现(patchModuleForReadTree),语义与真 git 的索引锁一致。

/** 造一份「rawGit 换成真 git 语义的本地替身 + commit 跑到 read-tree 就收手」的副本。 */
function patchModuleForReadTree(dir) {
  // 不依赖 PATH 找假 git(那要吃 gitBinary() 的解析细节,跨平台不可靠):
  // 直接把 rawGit 实现换成「索引锁在场就 File exists」的等价语义。
  const src = ORIGINAL.replace(
    /function rawGit\(args, \{ gitCwd, env, allowFail = false \} = \{\}\) \{/,
    `function rawGit(args, { gitCwd, env, allowFail = false } = {}) {
  const idx = env && env.GIT_INDEX_FILE
  const cmd = args[0] === '-c' ? args[2] : args[0]
  if (cmd === 'rev-parse') return { status: 0, stdout: 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef\\n', stderr: '' }
  if (cmd === 'read-tree') {
    if (idx && existsSync(idx + '.lock')) {
      const e = new Error("git read-tree 失败(exit 128): error: Unable to create '" + idx + ".lock': File exists.")
      throw e
    }
    try { writeFileSync(idx, '') } catch {}
    return { status: 0, stdout: '', stderr: '' }
  }
  return { status: 0, stdout: '', stderr: '' }
}
function __unusedRawGit(args, { gitCwd, env, allowFail = false } = {}) {`,
  )
  assert.notEqual(src, ORIGINAL, 'rawGit 替换点没找到,测试失效')
  const src2 = src.replace(
    '    rawGit([\'read-tree\', \'HEAD\'], ctx)',
    "    rawGit(['read-tree', 'HEAD'], ctx)\n    throw new Error('READ_TREE_OK')",
  )
  assert.notEqual(src2, src, 'read-tree 之后的截断点没找到,测试失效')
  const file = join(dir, 'isolated-git-patched.mjs')
  writeFileSync(file, src2)
  // 模块副本放在临时目录,但它 import 了 ./git-lock.mjs 与 ./lib/*;把依赖树一并复制,
  // 否则 Node 会在临时目录找 `git-lock.mjs` 直接 ERR_MODULE_NOT_FOUND(Q96 首轮实测)。
  cpSync(join(SCRIPTS_DIR, 'git-lock.mjs'), join(dir, 'git-lock.mjs'))
  cpSync(join(SCRIPTS_DIR, 'seal-c-root-stray.mjs'), join(dir, 'seal-c-root-stray.mjs'))
  cpSync(join(SCRIPTS_DIR, 'lib'), join(dir, 'lib'), { recursive: true })
  return file
}

test('① 已存在 <idx>.lock 时 read-tree 不被 File exists 打断(锁被改名移开)', async () => {
  const dir = makeTmp('lock')
  cleanups.push(dir)

  const indexFile = join(dir, '100-200-abcdef12.idx')
  writeFileSync(indexFile, '')
  // 上一轮遗留的锁:文件真实存在,等价于真 git 会拒绝占用的索引锁
  writeFileSync(`${indexFile}.lock`, 'left-by-previous-round')

  const patched = patchModuleForReadTree(dir)
  const mod = await import(`file://${patched.replace(/\\/g, '/')}?t=${Date.now()}`)
  const env = childEnv(indexFile, process.env)

  let raised = null
  try {
    mod.commitWithIndex({
      gitCwd: dir,
      env,
      gitDir: join(dir, 'dotgit'),
      commonDir: join(dir, 'dotgit'),
      commitOpts: ['-m', 'chore(test): lock selfheal'],
      paths: [],
      log: { warn() {} },
    })
  } catch (err) {
    raised = err
  }

  // 必须真的跑到 read-tree(截断点抛 READ_TREE_OK),否则"没报 File exists"是假的:
  // 上游任一步先失败,本用例会静默失去判别力。
  assert.ok(raised, '应被截断点终止:说明 read-tree 已经跑过')
  assert.equal(
    String(raised.message ?? raised),
    'READ_TREE_OK',
    `read-tree 没有跑通:${raised?.message ?? raised}`,
  )
  // 锁被移开(删除或同目录改名都算):临时目录里 unlink 可能真的成功,
  // 所以不能强制要求一定留下 .stale;rename 分支的存在性由 ①-b 的源码断言守住。
  assert.equal(existsSync(`${indexFile}.lock`), false, '原 <idx>.lock 应已被移走')
  const stales = readdirSync(dir).filter((n) => n.startsWith(`${basename(indexFile)}.lock.stale-`))
  assert.ok(stales.length <= 1, '最多留下一份 .lock.stale-* 改名产物')
})

test('①-b 删不掉的锁(rename 可用前提下)也不会把本轮打断:自愈不依赖 unlink 成功', () => {
  const body = sourceOf('commitWithIndex')
  // 自愈必须 post 在 read-tree 之前,否则顺序错了一切都白搭
  const lockHeal = body.indexOf('renameSync(')
  const readTree = body.indexOf("rawGit(['read-tree', 'HEAD'], ctx)")
  assert.ok(lockHeal > 0, 'commitWithIndex 里找不到锁自愈的 renameSync')
  assert.ok(readTree > lockHeal, '锁自愈必须在 read-tree 之前执行')
  // 自愈只能对自己的独占索引名动手,不能扫别人的锁
  assert.match(
    body.slice(lockHeal - 400, lockHeal),
    /existsSync\(`\$\{indexFile\}\.lock`\)/,
    '锁自愈必须只针对本进程独占的 <idx>.lock',
  )
  // 改名落到同目录(跨盘 rename 会以 EXDEV 失败,等于没自愈)
  assert.match(
    body.slice(lockHeal, lockHeal + 300),
    /`\$\{indexFile\}\.lock\.stale-/,
    '改名目标必须与原锁同目录(<idx>.lock.stale-*)',
  )
})

// ── ② privDir 残留 ENOTEMPTY ⇒ 改为 .stale 后重建 ─────────────────────────────

test('② 残留 .gitdir 目录存在时,改为 .stale 后重建且内容正确', () => {
  const dir = makeTmp('privdir')
  cleanups.push(dir)
  const gitDir = join(dir, 'dotgit')
  mkdirSync(gitDir, { recursive: true })
  writeFileSync(join(gitDir, 'HEAD'), 'ref: refs/heads/main\n')

  const indexFile = join(dir, '100-200-abcdef12.idx')
  writeFileSync(indexFile, '')
  const privDir = join(dir, `100-200-abcdef12${PRIVATE_GITDIR_SUFFIX}`)
  // 上一轮的残留(真实存在的非空目录):本机环境层里 rmSync 会以 ENOTEMPTY 失败
  mkdirSync(join(privDir, 'nested'), { recursive: true })
  writeFileSync(join(privDir, 'nested', 'leftover'), 'x')

  const ctx = preparePrivateCommitContext({
    gitCwd: dir,
    gitDir,
    commonDir: gitDir,
    indexFile,
    commitOpts: ['-m', 'chore(test): privdir selfheal'],
  })

  // 重建成功:目录在,关键文件内容对
  assert.ok(existsSync(privDir), 'privDir 必须被重建')
  assert.equal(readFileSync(join(privDir, 'HEAD'), 'utf8'), 'ref: refs/heads/main\n')
  assert.match(readFileSync(join(privDir, 'commondir'), 'utf8'), /dotgit/)
  const msgIdx = ctx.commitOpts.indexOf('-F')
  assert.ok(msgIdx >= 0, 'commitOpts 必须带 -F <messageFile>')
  const msgFile = ctx.commitOpts[msgIdx + 1]
  assert.ok(msgFile.startsWith(privDir), '消息文件必须落在本席 privDir 内')
  assert.match(readFileSync(msgFile, 'utf8'), /privdir selfheal/)
  assert.equal(ctx.expectedSubject, 'chore(test): privdir selfheal')

  // 残留的处置有两条合法结局,二者都必须保内容不丢:
  //   a) rmSync 成功(环境层不拦删除)⇒ 残留被清掉;
  //   b) rmSync 失败(ENOTEMPTY)⇒ 改名成 <privDir>.stale-*,残留内容整体搬过去。
  // 不能强求一定出现 .stale-*(正常环境下 a) 是常态),只能要求"没丢内容"。
  const stales = readdirSync(dir).filter((n) => n.startsWith(`${basename(privDir)}.stale-`))
  assert.ok(stales.length <= 1, `最多留一份 .stale-*,实际 ${stales.length}`)
  if (stales.length === 1) {
    assert.ok(
      existsSync(join(dir, stales[0], 'nested', 'leftover')),
      '走改名自愈时,残留内容必须整体搬到改名后的目录,不能丢',
    )
  }
})

test('②-a 强制 rmSync 抛 ENOTEMPTY 时,必须改名为 .stale 并在原路径重建', async () => {
  const dir = makeTmp('privdir-enotempty')
  cleanups.push(dir)
  const gitDir = join(dir, 'dotgit')
  mkdirSync(gitDir, { recursive: true })
  writeFileSync(join(gitDir, 'HEAD'), 'ref: refs/heads/main\n')

  const indexFile = join(dir, '100-200-abcdef12.idx')
  writeFileSync(indexFile, '')
  const privDir = join(dir, `100-200-abcdef12${PRIVATE_GITDIR_SUFFIX}`)
  mkdirSync(join(privDir, 'nested'), { recursive: true })
  writeFileSync(join(privDir, 'nested', 'leftover'), 'x')

  // 复刻「环境层拦删除」:把 fs 的 rmSync 换成抛 ENOTEMPTY 的桩,模块副本只替换这一处
  const src = ORIGINAL.replace(
    '  rmSync(privDir, { recursive: true, force: true })',
    "  if (existsSync(privDir)) {\n    const e = new Error(`ENOTEMPTY: directory not empty, rmdir '${privDir}'`)\n    e.code = 'ENOTEMPTY'\n    throw e\n  }",
  )
  assert.notEqual(src, ORIGINAL, 'rmSync 替换点没找到,自愈路径用例会失去判别力')
  const file = join(dir, 'isolated-git-enotempty.mjs')
  writeFileSync(file, src)
  // 同上:模块副本在临时目录,依赖树要一起复制(Q96 首轮 ERR_MODULE_NOT_FOUND)。
  cpSync(join(SCRIPTS_DIR, 'git-lock.mjs'), join(dir, 'git-lock.mjs'))
  cpSync(join(SCRIPTS_DIR, 'seal-c-root-stray.mjs'), join(dir, 'seal-c-root-stray.mjs'))
  cpSync(join(SCRIPTS_DIR, 'lib'), join(dir, 'lib'), { recursive: true })

  const mod = await import(`file://${file.replace(/\\/g, '/')}?t=${Date.now()}`)
  const ctx = mod.preparePrivateCommitContext({
    gitCwd: dir,
    gitDir,
    commonDir: gitDir,
    indexFile,
    commitOpts: ['-m', 'chore(test): enotempty selfheal'],
  })

  // 原路径已重建,内容正确
  assert.ok(existsSync(join(privDir, 'HEAD')), 'rmSync 失败后必须在原路径重建 privDir')
  assert.equal(readFileSync(join(privDir, 'HEAD'), 'utf8'), 'ref: refs/heads/main\n')
  assert.equal(ctx.expectedSubject, 'chore(test): enotempty selfheal')

  // 残留被改名成 <privDir>.stale-*,内容没丢
  const stales = readdirSync(dir).filter((n) => n.startsWith(`${basename(privDir)}.stale-`))
  assert.equal(stales.length, 1, 'ENOTEMPTY 时必须改名为 .stale-* 而不是卡住')
  assert.ok(
    existsSync(join(dir, stales[0], 'nested', 'leftover')),
    '改名必须整体搬走残留内容',
  )
})

test('②-b privDir 不存在时直通,不产生多余 .stale 目录', () => {
  const dir = makeTmp('privdir-clean')
  cleanups.push(dir)
  const gitDir = join(dir, 'dotgit')
  mkdirSync(gitDir, { recursive: true })
  writeFileSync(join(gitDir, 'HEAD'), 'ref: refs/heads/main\n')

  const indexFile = join(dir, '100-200-abcdef12.idx')
  writeFileSync(indexFile, '')
  const privDir = join(dir, `100-200-abcdef12${PRIVATE_GITDIR_SUFFIX}`)

  preparePrivateCommitContext({
    gitCwd: dir,
    gitDir,
    commonDir: gitDir,
    indexFile,
    commitOpts: ['-m', 'chore(test): clean privdir'],
  })

  assert.ok(existsSync(privDir))
  const stales = readdirSync(dir).filter((n) => n.includes('.stale-'))
  assert.equal(stales.length, 0, '干净场景不该留下 .stale 残留')
})

// ── ③ 两条都只用 rename,不靠删除 ─────────────────────────────────────────────

test('③ 两条自愈的失效方向:rename 才是依据,unlink/rm 失败不会阻断', () => {
  const lockBody = sourceOf('commitWithIndex')
  const head = lockBody.slice(0, lockBody.indexOf("rawGit(['read-tree', 'HEAD'], ctx)"))
  assert.ok(head.includes('renameSync('), '锁自愈块必须含 renameSync')
  // unlink 位于 try 里且不 rethrow:即使返回成功但目录项仍在,下面靠 rename 兜住
  const unlinkAt = head.indexOf('unlinkSync(`${indexFile}.lock`)')
  assert.ok(unlinkAt > 0, '应先尝试 unlink(<idx>.lock)')
  assert.ok(
    head.indexOf('renameSync(') > unlinkAt,
    'rename 必须排在 unlink 之后(unlink 已生效时改名是空操作)',
  )

  const privBody = sourceOf('preparePrivateCommitContext')
  assert.match(privBody, /renameSync\(privDir, `\$\{privDir\}\.stale-/, 'privDir 自愈必须是改名')
  assert.ok(
    privBody.indexOf('renameSync(') < privBody.indexOf('mkdirSync(privDir'),
    '改名必须先于 mkdirSync:目录还被占着时 mkdir 会失败',
  )
  // 两处都不得把失败升级成抛出:环境层拦删除是常态,不是错误
  assert.doesNotMatch(
    privBody.slice(privBody.indexOf('try {'), privBody.indexOf('mkdirSync(privDir')),
    /throw /,
    'privDir 自愈不得抛错',
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
