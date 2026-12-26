// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * object-space-land 删除档(LAND_REMOVE_PATHS)的镜像测试 —— G-926 的器物侧。
 *
 * 立项因由(全部现读,不是推理):G-926 的 B 档 58 枚"已跟踪却被 .gitignore 覆盖"的临时件
 * 卡在台账里,题面原话是"拦路的不是判断而是器物:取消跟踪 = 从树里摘路径,而
 * scripts/object-space-land.mjs 结构上表达不了删除",唯一已具备判据的底层是
 * lib/bypass-git.mjs 的 commitTreeWithIndex(`entries:[{path,deleted:true}]`,G-1080881)。
 * 本测试钉的就是"把那条底层能力暴露成声明式出口"这件事本身没走样:
 *
 *  T1  反向自证:删除项问的是"**不在**树里",不是写入档那把"在树里"的尺子
 *      (拿错尺子量删除 ⇒ 一条都没删也能过 —— 2026-10-18 空内容守卫那次事故的同型)
 *  T2  工作树不被动:取消跟踪 ≠ 删盘上文件(否则就是替别人做了一次 rm)
 *  T3  正控:声明摘除后 `git ls-tree` 查不到,且**反向**自证通过
 *  T4  反证:声明一个基线里不在位的路径 ⇒ 拒(底层护栏,不得静默变成"什么都没删")
 *  T5  互斥:同一路径同时出现在 LAND_PATHS 与 LAND_REMOVE_PATHS ⇒ 拒(自相矛盾)
 *  T6  纯删除是合法入口:两边都空才拒,只有 LAND_REMOVE_PATHS 必须放行(G-926 的 58 枚就是零写入)
 *  T7  clobber 同语义:CAS 期间 HEAD 推进而该路径在位性变了 ⇒ 拒绝照旧删
 *  T8  写删混同一次落地:既有写入又有摘除,两条自证各自问各自的方向
 *  T9  形状锁:源码里删除档的接线在位(import 了 commitTreeWithIndex、entries 里有 deleted 项)
 *  T10 器物自证入口:`--self-test` 真跑得通(交付现场没有 node --test 也能问"删除档还在不在")
 *  T11 落地后三方对账:`git diff --cached --name-status` 必须 0 行,磁盘必须有新内容
 *  T12 阴性对照:同一现场不调用对齐 ⇒ 出现假 `D `,调用后 ⇒ 0 行且磁盘补齐(2026-11-05 补)
 *
 * 一律走 mkScratch 临时仓(退出即回收),**不碰真仓**;不跑会写工作树的命令。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { resolveGitBin } from '../lib/gitdir.mjs'
import { __test__ as LANDER } from '../object-space-land.mjs'
import { alignLandingPaths } from '../lib/landing-worktree-align.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = join(HERE, '..', 'object-space-land.mjs')
const SRC = readFileSync(SCRIPT, 'utf8')
/**
 * 自含电池的**字面期望**(期望值不许由被测函数生成,否则变异测不出 —— 仓内同族惯例):
 * 落地器 SELF_TEST_PLAN 少一条、改一个 id、或把"必须拒"的例子换成放行,这里立刻红。
 * 2026-11-01(S-SELFTEST):ST8–ST12(声明式还原通道 LAND_RESTORE_MANIFEST)在器里已立,
 * 镜像侧漏同步 ⇒ 补到 12 条,**name 也按行为规格**(否则只锁条数与期望、不锁用例内容,
 * 器里把某条改成"另一件事"照样绿)。改器里任何一条文案都必须同步改到这里 —— 这是判据本意。
 */
const SELF_TEST_PLAN_FOR_TEST = [
  { id: 'ST1', expect: 'accept', name: '正控:摘一枚基线在位的跟踪件 ⇒ 树里没有、磁盘纯残骸清掉、台账同批登记、反向自证留痕' },
  { id: 'ST2', expect: 'reject', name: '反证:摘一枚基线不在位的路径 ⇒ 拒(不得静默变成"什么都没删")' },
  { id: 'ST3', expect: 'reject', name: '互斥:同一路径同时声明写入与删除 ⇒ 拒(自相矛盾)' },
  { id: 'ST4', expect: 'accept', name: '纯删除是合法入口:只有 LAND_REMOVE_PATHS ⇒ 放行(ST1 已跑,这里钉"不误拒")' },
  { id: 'ST5', expect: 'accept', name: '写删混同:一次落地既有写入又有摘除 ⇒ 两条自证各问各的方向' },
  { id: 'ST6', expect: 'accept', name: '嵌套路径:sub/stay.txt 摘除后父目录与其他文件原样' },
  { id: 'ST7', expect: 'reject', name: '双边空清单 ⇒ 拒(空清单会把 undefined 当路径,本仓踩过)' },
  { id: 'ST8', expect: 'accept', name: '声明式还原·正控:复活行被清单逐条声明且核验过 ⇒ 放行落地,清单逐字进提交信息' },
  { id: 'ST9', expect: 'reject', name: '声明式还原·反向①:同枚落地夹带一行未声明的滞后复活 ⇒ 当场拒落并点名(守卫没整颗关掉)' },
  { id: 'ST10', expect: 'reject', name: '声明式还原·反向②:假 restoredFrom(那枚 blob 里没这行)⇒ 拒;why 过短 ⇒ exit 2' },
  { id: 'ST11', expect: 'reject', name: '声明式还原·反向③:不传旗 ⇒ 与设立前同形(同一现场照旧被陈旧守卫拒)' },
  { id: 'ST12', expect: 'reject', name: '声明式还原·未被消费的声明(该行没复活)⇒ 拒;与 ALLOW_STALE 同举 ⇒ exit 2' },
  { id: 'ST13', expect: 'reject', name: '无需落地档:整片声明与基线逐字节相同 ⇒ rc=3 且逐条举证(绝不与 0 共用)' },
  { id: 'ST14', expect: 'accept', name: '落地自证:真建提交必须打印 LANDED <40 位 sha>,且回读 HEAD 逐字节等于它' },
  { id: 'ST15', expect: 'reject', name: '空跑必须响:带完整落地基约却没被认成直接执行 ⇒ 非零 + 点名"一个字节都没落地"(旧形态是静默 rc=0)' },
]
const GIT = resolveGitBin() || 'git'
const RUN_OPTS = { encoding: 'utf8', windowsHide: true, timeout: 120_000, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] }
const runGit = (dir, args) =>
  execFileSync(GIT, ['-c', 'safe.directory=*', '-c', 'user.email=t@e2e.local', '-c', 'user.name=e2e', '-c', 'core.autocrlf=false', '-C', dir, ...args], RUN_OPTS)

/** 造一个三文件临时仓:gone.txt(待摘) / keep.txt(不动) / sub/stay.txt(嵌套路径)。 */
function makeRepo(t) {
  const dir = mkScratch('osl-rm-')
  t.after(() => rmScratch(dir))
  runGit(dir, ['init', '-q'])
  // 临时仓显式关掉 autocrlf:对齐腿的 checkout 必须把 blob **逐字节**落到盘上,
  // 否则 Windows 全局 autocrlf=true 会把 LF 落成 CRLF,T12 的"内容等于 blob"就测不出来。
  runGit(dir, ['config', 'core.autocrlf', 'false'])
  writeFileSync(join(dir, 'gone.txt'), 'to be untracked\n')
  writeFileSync(join(dir, 'keep.txt'), 'keep me\n')
  mkdirSync(join(dir, 'sub'), { recursive: true })
  writeFileSync(join(dir, 'sub', 'stay.txt'), 'stay\n')
  runGit(dir, ['add', '-A'])
  runGit(dir, ['commit', '-q', '-m', 'init'])
  return dir
}

/**
 * 真跑一次落地。跳过三项在临时仓里判不出的预检(它们各有自己的应急出口与留痕,
 * 与删除档判据正交):水印(临时仓无横幅基线)、悬空引用(closure 未复制)、
 * 门 98(树不是本仓 HEAD)。**暖色描边门不跳** —— G-929 起门体支持 `--root`,
 * 落地器把它透传给门,临时仓的真树真判(射程外 ⇒ 本门不适用 ⇒ 放行)。
 */
// 缺省正文同 conflict-gate 那档:旧 `e2e` 从 2026-11-04 正文形状档立项起让本档 6 枚用例整片红,
// 死因与删除档无关(先被形状档拒成 exit 2)。改夹具不改判据。
function land(dir, {
  paths = '',
  remove = '',
  msg = 'test(land): 删除档夹具正文 —— 需过落地器的正文形状档',
  extra = {},
}) {
  const r = spawnSync(process.execPath, [SCRIPT], {
    env: {
      ...process.env,
      LAND_ROOT: dir,
      LAND_PATHS: paths,
      LAND_REMOVE_PATHS: remove,
      LAND_MSG: msg,
      IHUI_LAND_SKIP_WATERMARK: '1',
      IHUI_LAND_SKIP_IMPORT_CHECK: '1',
      IHUI_LAND_SKIP_DANGLING_GATE: '1',
      ...extra,
    },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 180_000,
    maxBuffer: 64 << 20,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return r
}

const inTree = (dir, p) => {
  try {
    runGit(dir, ['cat-file', '-e', `HEAD:${p}`])
    return true
  } catch {
    return false
  }
}

test('T1 反向自证:删除项问的是"不在树里"而不是"在树里"(拿错尺子 ⇒ 一条没删也能过)', () => {
  // 源码形状:删除档的自证必须走 present→拒绝、absent→放行 这一族,
  // 而写入档是 absent→拒绝。两把尺子方向相反,这里锁的是"确实存在另一把反向的尺子"。
  assert.match(SRC, /删除档反向自证/, '必须有删除档专属的反向自证段')
  assert.match(SRC, /delFace\.present\.length > 0/, '仍在树里必须判红(不是拿写入档的 absent 当尺子)')
  assert.match(SRC, /✅ 删除档反向自证/, '放行必须打出可读结论,不得静默')
  // 且它问的是删除清单,不是写入清单;且这把尺子在 CAS **之前**跑(2026-11-09 先验后落)
  assert.match(SRC, /commitFacePresence\(\{ root, commit, paths: removePaths \}\)/, '反向自证的输入必须是 removePaths')
  const verifyAt = SRC.indexOf('const pre = verifyMadeCommitFace(')
  const casAt = SRC.indexOf('casUpdateRef(commit, head')
  assert.ok(verifyAt !== -1 && casAt !== -1 && verifyAt < casAt, `删除档反向自证必须先于 CAS(实测 verify@${verifyAt} / cas@${casAt})`)
})

test('T2 删除档清理磁盘纯残骸:取消跟踪的旧副本与父提交逐字节相同 ⇒ 盘上同步清掉,不留回潮源', (t) => {
  const dir = makeRepo(t)
  const r = land(dir, { remove: 'gone.txt' })
  assert.equal(r.status, 0, `纯删除必须成功:${r.stdout}\n${r.stderr}`)
  assert.equal(inTree(dir, 'gone.txt'), false, 'HEAD 树里必须没有它')
  assert.equal(existsSync(join(dir, 'gone.txt')), false, '与父提交逐字节相同的磁盘旧副本必须清掉(否则下次整工作区快照会把它带回 HEAD)')
  assert.match(r.stdout, /已清理 1 个已删路径的磁盘旧副本/, '清理必须留可见结论')
  assert.equal(inTree(dir, 'keep.txt'), true, '无关文件必须原样在位')
})

test('T3 正控:嵌套路径也能摘,且自证打出来', (t) => {
  const dir = makeRepo(t)
  const r = land(dir, { remove: 'sub/stay.txt' })
  assert.equal(r.status, 0, `应成功:${r.stdout}\n${r.stderr}`)
  assert.equal(inTree(dir, 'sub/stay.txt'), false)
  assert.match(r.stdout, /删除档反向自证 1\/1 路径已不在树/, '自证结论必须可见')
  assert.equal(inTree(dir, 'gone.txt'), true, '未声明的路径必须不动')
})

test('T4 反证:声明一个基线里不在位的路径 ⇒ 拒(不得静默变成"什么都没删")', (t) => {
  const dir = makeRepo(t)
  const headBefore = runGit(dir, ['rev-parse', 'HEAD']).trim()
  const r = land(dir, { remove: 'never-existed.txt' })
  assert.notEqual(r.status, 0, '摘一个不在位路径必须拒绝')
  assert.match(`${r.stdout}${r.stderr}`, /不在位|拒绝|拒/, `拒绝理由必须点名,实得:${r.stdout}${r.stderr}`)
  assert.equal(runGit(dir, ['rev-parse', 'HEAD']).trim(), headBefore, '拒绝路径上 HEAD 不得动')
})

test('T5 互斥:同一路径同时声明写入与删除 ⇒ 拒(自相矛盾)', (t) => {
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'gone.txt'), 'changed\n')
  const r = land(dir, { paths: 'gone.txt', remove: 'gone.txt' })
  assert.notEqual(r.status, 0)
  assert.match(`${r.stdout}${r.stderr}`, /自相矛盾/, '必须说清是互斥冲突')
})

test('T6 纯删除是合法入口:只有 LAND_REMOVE_PATHS 必须放行(G-926 的 58 枚就是零写入)', (t) => {
  const dir = makeRepo(t)
  const r = land(dir, { remove: 'gone.txt' })
  assert.equal(r.status, 0, `纯删除必须能落地:${r.stdout}\n${r.stderr}`)
  assert.match(r.stdout, /删除档 1 路径已摘除/, '报告行必须体现删除档')
})

test('T7 clobber 同语义:CAS 期间 HEAD 推进而该路径在位性变了 ⇒ 拒绝照旧删', (_t) => {
  // 直接验判据面(纯函数),不模拟真实并发(那需要两个落地进程竞争,夹具噪声大):
  // 在位性对账必须同时看 baseRef 与当下 HEAD 两侧。
  assert.match(SRC, /removeBase/, '删除档必须为在位性建基线快照')
  assert.match(SRC, /removeClobber/, '必须有删除档的 clobber 判定')
  assert.match(SRC, /headBlobOf\(head, p, \{ root \}\) !== removeBase\.get\(p\)/, '在位性比对必须是 baseRef 对当下 HEAD')
  assert.match(SRC, /待摘除路径的在位性被别人改过/, '拒绝理由必须点明是哪一档')
})

test('T8 写删混同一次落地:两条自证各问各的方向', (t) => {
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'keep.txt'), 'new content\n')
  const r = land(dir, { paths: 'keep.txt', remove: 'gone.txt' })
  assert.equal(r.status, 0, `混同落地必须成功:${r.stdout}\n${r.stderr}`)
  assert.equal(inTree(dir, 'keep.txt'), true, '写入的路径必须在树里')
  assert.equal(readFileSync(join(dir, 'keep.txt'), 'utf8') === 'new content\n', true, '写入内容必须真落地')
  assert.equal(inTree(dir, 'gone.txt'), false, '删除的路径必须不在树里')
  assert.match(r.stdout, /删除档反向自证 1\/1 路径已不在树/)
})

test('T9 形状锁:源码里删除档的接线在位(import 了底层、entries 里有 deleted 项)', () => {
  assert.match(SRC, /commitTreeWithIndex,/, '必须 import 底层删除档的宿主函数')
  assert.match(SRC, /\{ path: p, deleted: true \}/, 'entries 必须真的带上 deleted 项(不是只在注释里声称)')
  assert.match(SRC, /LAND_REMOVE_PATHS/, 'env 名必须在源码里可寻')
  // 声明面必须并入留痕与混提核查(否则纯删除的落地从旁路台账整批消失)
  assert.match(SRC, /declaredFiles: paths\.concat\(removePaths\)/, '留痕的声明面必须含删除档')
  assert.match(SRC, /!removePaths\.includes\(p\)/, '混提核查必须把删除路径算作已声明')
  // 主索引对齐必须收到删除路径(否则索引留 `D `,下一次普通提交会把死文件加回 HEAD)
  assert.match(SRC, /paths: alignPaths,/, '索引+工作树对齐必须覆盖删除路径(经 alignPaths 汇总)')
  assert.match(SRC, /const alignPaths = ledgerAutoPath \? paths\.concat\(removePaths, ledgerAutoPath\) : paths\.concat\(removePaths\)/, 'alignPaths 至少含 paths + removePaths')
  // 2026-11-05:CAS 之后必须走"索引 + 工作树"同一出口(只对齐索引会留下磁盘缺内容)
  assert.match(SRC, /const landingAlign = alignLandingPaths\(/, '必须调用 landing-worktree-align 的唯一出口')
  assert.match(SRC, /from '\.\/lib\/landing-worktree-align\.mjs'/, '必须复用同一份对齐 lib(不另写第二支尺)')
  assert.doesNotMatch(SRC, /alignSharedIndex\(\{/, '不得绕过 lib 只对齐索引(那正是假 D 的根因)')
})

test('T10 器物自证入口:--self-test 真跑得通,且每条用例都点名(不是空跑)', (_t) => {
  // 票面原话"带 --self-test 与镜像用例"的前半截:交付现场/值守复盘没有 node --test,
  // `node scripts/object-space-land.mjs --self-test` 一条命令必须能自证删除档还在。
  // 它自己造自己的临时仓(走 mkScratch),这里只当调用方:问退出码、问汇总行、问每条用例都在。
  const r = spawnSync(process.execPath, [SCRIPT, '--self-test'], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 300_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  assert.equal(r.status, 0, `--self-test 必须全绿,实得 rc=${r.status}:${r.stdout}\n${r.stderr}`)
  assert.match(r.stdout, /self-test: \d+\/\d+ 通过/, '汇总行必须存在')
  const plan = SELF_TEST_PLAN_FOR_TEST
  assert.ok(Array.isArray(plan) && plan.length >= 5, `自含用例清单至少 5 条,实得 ${plan?.length}`)
  // 被测自己导出的清单必须与字面期望**逐条同 id 同期望同名** —— 否则"把 reject 的例子改成 accept"
  // 这种变异(自证失效的最危险形态)只靠输出里有个 ✅ 是拦不住的
  const actual = LANDER.SELF_TEST_PLAN
  assert.deepEqual(
    actual.map((c) => ({ id: c.id, expect: c.expect, name: c.name })),
    plan,
    'SELF_TEST_PLAN 的 id/期望/用例文案必须与字面清单逐条一致(改了就是变异)',
  )
  for (const c of plan) assert.ok(r.stdout.includes(c.id), `汇总输出必须点名 ${c.id}(空跑/漏跑都算坏)`)
  // 反证与互斥两条"必须拒"的用例不能悄悄变成放行(那等于自证失效)
  for (const c of plan.filter((x) => x.expect === 'reject'))
    assert.ok(r.stdout.includes(`✅ ${c.id}`), `拒的例子 ${c.id} 必须真拒(✅),实得输出里找不到它`)
})

test('T11 落地后三方对账:git diff --cached --name-status 必须 0 行,磁盘必须有新内容', (t) => {
  // 2026-11-05 根因:commit-tree+update-ref 不碰主索引/工作树 ⇒ 新路径在别人眼里是 `D `。
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'new.txt'), 'brand new\n')
  const r = land(dir, { paths: 'new.txt' })
  assert.equal(r.status, 0, `新增路径必须能落地:${r.stdout}\n${r.stderr}`)
  const cached = runGit(dir, ['diff', '--cached', '--name-status']).trim()
  assert.equal(cached, '', `落地后 git diff --cached 必须 0 行,实得:${JSON.stringify(cached)}`)
  assert.ok(existsSync(join(dir, 'new.txt')), '工作树必须仍有该路径(不能被对齐腿误删)')
  assert.equal(readFileSync(join(dir, 'new.txt'), 'utf8'), 'brand new\n', '磁盘内容必须等于落地 blob')
})

test('T12 阴性对照:同一现场不调用对齐 ⇒ 出现假 D ,调用后 ⇒ 0 行且磁盘补齐(删除不碰盘)', (t) => {
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'new.txt'), 'brand new\n')
  runGit(dir, ['add', 'new.txt'])
  runGit(dir, ['commit', '-q', '-m', 'add-new'])
  // 现场 = "CAS 已推进 HEAD,但索引与磁盘都没跟上":索引摘掉、磁盘删掉
  runGit(dir, ['update-index', '--force-remove', '--', 'new.txt'])
  rmSync(join(dir, 'new.txt'))
  const before = runGit(dir, ['diff', '--cached', '--name-status']).trim()
  assert.match(before, /^D\tnew\.txt$/m, `阴性对照必须出现假 D ,实得:${JSON.stringify(before)}`)
  const aligned = alignLandingPaths({ root: dir, paths: ['new.txt'], parentRef: 'HEAD~1' })
  assert.deepEqual(aligned.failed, [], `对齐不得报失败:${JSON.stringify(aligned.failed)}`)
  const after = runGit(dir, ['diff', '--cached', '--name-status']).trim()
  assert.equal(after, '', `对齐后 git diff --cached 必须 0 行,实得:${JSON.stringify(after)}`)
  assert.ok(existsSync(join(dir, 'new.txt')), '对齐后磁盘必须补齐(索引有、磁盘无同样编译失败)')
  assert.equal(readFileSync(join(dir, 'new.txt'), 'utf8'), 'brand new\n', '补齐内容必须等于新 HEAD 的 blob')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
