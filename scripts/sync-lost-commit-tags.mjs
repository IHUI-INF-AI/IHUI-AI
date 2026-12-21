#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * sync-lost-commit-tags.mjs — Lost commit tag 自动同步脚本(AGENTS.md §22 配套)
 *
 * 背景(2026-07-26 立,真实事故):
 *   本地 lost-commit/* 和 backup/* tag 被 git gc 清理,但 git log 看不到这些 commit
 *   (因为已不在任何 branch ref 上),所以用户以为丢失了。
 *   实际上远端有,但本地 fetch 失败(因为 fetch 不知道要 fetch 这些 tag,
 *   默认 fetch 不包含 tag)。这暴露了一个机制缺陷:tag 备份必须主动 push + 主动 fetch。
 *
 * 2026-10-14 扩射程(旧版两个盲区,均为真实事故):
 *   盲区 A「只看两个命名空间」:旧版只认 lost-commit/* 与 backup/*,对 desktop-v* / nightly-* /
 *     assistant-v* / 发布类 tag 的本地/远端分歧完全失明。
 *   盲区 B「只比名字不比 SHA」:旧版 diffTagSets 纯名字集合比较 ⇒ 同名不同 SHA(发布类 tag 的
 *     本地新链 vs origin 旧链,实测 7443 枚)完全看不见,而那正是最危险的分歧形态。
 *   本版:一次 ls-remote 取全量 tag 名字+SHA,与本地 for-each-ref 全量比对;覆盖**全部命名空间**。
 *
 * 脚本职责(3 件事):
 *   1. 自动 push: commit 后把本地**未上 origin**的 tag 推到 origin,防止 gc 后无远端备份
 *   2. 手动 fetch: 一键从 origin 拉回全部 tag(以 origin 为权威校准本地),修复本地 tag 缺失/分歧
 *   3. 手动 check: 校验**全部命名空间**本地 + origin tag 一致性(名字 + SHA)+ tag 对象可达性
 *
 * 为什么需要(2026-07-26 事故复盘):
 *   - tag 是 commit 的"指向引用",git gc 默认 14 天清理无引用对象
 *   - 丢失 commit 唯一可访问方式 = tag → tag 必须 push 到远端 + 本地 fetch 必须知道要 fetch
 *   - 机制:fatal: refusing to fetch into current branch refs/tags/* 报错是 fetch 语法问题
 *     → 用**强制** refspec 显式映射(现值见下方 fetchMode):`+refs/tags/*:refs/tags/*`。
 *       旧版只映射 `refs/tags/lost-commit/*` 一族,与 2026-10-14 扩射程后的全量校准不一致。
 *
 * CLI 模式(必须全部支持):
 *   --check       仅校验,不动 git 状态。比对**全部命名空间**本地 vs origin 的 tag 名字 + SHA,
 *                 并检查备份 tag 对象可达性。失败 exit 1,成功 exit 0。这是默认模式(无参数时)
 *   --fetch       从 origin 拉回全部 tag(以 origin 为权威校准本地)
 *   --auto-push   把本地**未上 origin**的 tag 推到 origin(用 --atomic 防止半失败)
 *   --dry-run     配合 --auto-push 用,只打印将要 push 的 tag 不实际 push
 *   --force       绕过限流与积压闸门。不得用无保护的 force 覆盖远端已有且 SHA 不同的
 *                 backup/* 与 lost-commit/*;远端 SHA 不同时拒绝覆盖并点名
 *   --json        配合 --check 用,输出 JSON 格式结果(给 CI/上层调用方)
 *   --prune-redundant  列出冗余 lost-commit/* tag(peel 后提交已在 remote-tracking refs 里)
 *   --bundle-archive=<绝对目录>  打离线冷归档 bundle(写完 list-heads + verify 双验)
 *   --if-changed  配合 --bundle-archive:集合指纹未变且归档在位则跳过(定时任务日常零写入)
 *   --apply       配合 --prune-redundant 真删;缺省只报不删
 *   --help        打印帮助并 exit 0
 *
 * 退出码:
 *   0 — 成功(全部命名空间 tag 本地+origin 名字与 SHA 一致 + 备份 tag 对象可达)
 *       含一种**如实上报的跳过**:未配置 origin **且**本地零枚 tag;
 *       "有 tag 却没有 origin" 不算跳过(那正是远端备份缺失的故障形态)
 *       含一种**告警但不失败**:非备份命名空间(如 nightly-* / desktop-v*)的 tag 仅远端 ——
 *       那只是"本地落后 origin",不构成备份缺口,故只报不判红(避免 CI 持续造 tag 导致恒红)
 *   1 — 失败(仅本地未推 / 同名 SHA 分歧 / 备份命名空间仅远端 / 备份 tag 对象不可达)
 *   2 — 异常(脚本执行错误,例如 git 命令找不到;或配了 origin 却取不到远端真值
 *       ⇒ 拒绝带着假结论继续)
 *
 * 豁免:
 *   HUSKY_SKIP_TAG_SYNC=1 — 跳过 --auto-push 模式(给 post-commit 钩子用,紧急场景)
 *
 * 用法:
 *   node scripts/sync-lost-commit-tags.mjs              # 默认 check
 *   node scripts/sync-lost-commit-tags.mjs --check      # 校验
 *   node scripts/sync-lost-commit-tags.mjs --check --json
 *   node scripts/sync-lost-commit-tags.mjs --fetch      # 拉回
 *   node scripts/sync-lost-commit-tags.mjs --auto-push  # 推送
 *   node scripts/sync-lost-commit-tags.mjs --auto-push --dry-run
 *   node scripts/sync-lost-commit-tags.mjs --prune-redundant            # 只报冗余数
 *   node scripts/sync-lost-commit-tags.mjs --prune-redundant --apply    # 真删冗余
 *   node scripts/sync-lost-commit-tags.mjs --bundle-archive=D:\backups\git-bundles --if-changed  # 冷归档
 *   HUSKY_SKIP_TAG_SYNC=1 git commit ...                # 紧急跳过
 *
 * 调用方:
 *   - .husky/post-commit 第 5 段(commit 后自动 push tag)
 *   - 手动验证: git gc 后跑 --fetch 拉回 + --check 确认一致
 *   - 定时任务: 每周一检查 tag 完整性(见 docs/lost-commit-archive.md 防护机制)
 */
import { execFileSync } from 'node:child_process'
import { makeSectionHeader } from './lib/script-utils.mjs'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { isAbsolute, join, resolve, sep } from 'node:path'
// 2026-10-16 取材层收口(face-reader 棘轮:型 C 自拼 batch 零容忍 + 型 A 裸 git 只减不增):
// 三处只读 git 派生全部改走共用层 —— for-each-ref / ls-remote 走 `gitRaw`(绝对路径 git +
// safe.directory + quotepath + 显式 stdio + EBUSY 兜底),`cat-file --batch-check` 走
// `catBatchCheck`(层内统一的 stdio[0]=pipe / 去重 / 块护栏 / missing 解析)。
// 失败语义不变:取不到 ⇒ 该面折空表 / 全体判不可达并点名原因(宁可响,绝不假绿,§0.3)。
import { gitRaw, catBatchCheck, gitBinary } from './lib/face-reader.mjs'

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

const SKIP_ENV = 'HUSKY_SKIP_TAG_SYNC'
const skip = process.env[SKIP_ENV] === '1'
const args = new Set(process.argv.slice(2))
// 未知参数必须响:旧实现是 `isCheck = !has('--fetch') && !has('--auto-push')`,
// 于是任何拼错/缩写的开关(例如按文档"tag:sync:push"直觉写的 --push)都会**静默落到默认 --check**,
// 打印一句校验抬头就退出 0 —— 调用者读到的是"跑完了",实际一个 tag 都没推。
// 2026-09-25 实测踩中过一次(backup/wip-* 存档 tag 靠 --push 没上远端,显式 push 才落地)。
const KNOWN_FLAGS = new Set([
  '--help',
  '-h',
  '--check',
  '--fetch',
  '--auto-push',
  '--push',
  '--prune-redundant',
  '--bundle-archive',
  '--if-changed',
  '--apply',
  '--dry-run',
  '--force',
  '--json',
])
// 2026-11-12 立:--bundle-archive=<绝对目录> 把 lost-commit/* 备份 tag 打成**冷归档 bundle**。
// 立因:唯一备份面(指向远端不存在的提交)实测 596 提交 / 193,786 对象 / 7.8GB 未压缩,
// 推 origin 既违背"增长产线停用"的机主令,也会把仓库撑爆 ⇒ 正解是离线单文件归档 + 可复验,
// 而不是把 7.8GB 灌进远端。值走 `=` 形式(本器参数是 Set,不支持空格取值,拒绝静默吞下一个 token)。
const bundleArg = [...args].find((a) => a.startsWith('--bundle-archive='))
const unknownFlags = [...args].filter(
  (a) => !KNOWN_FLAGS.has(a) && !a.startsWith('--bundle-archive='),
)
if (unknownFlags.length > 0) {
  console.error(
    `❌ 未知参数:${unknownFlags.join(' ')}\n` +
      `   本脚本只认 --check / --fetch / --auto-push(推送)/ --prune-redundant / --apply / --dry-run / --force / --json。\n` +
      `   不接受缩写或同义词,是为了让拼错**当场失败**,而不是掉进默认分支假装执行。`,
  )
  process.exit(2)
}
const isHelp = args.has('--help') || args.has('-h')
const isFetch = args.has('--fetch')
// --push 是 --auto-push 的显式别名(文档里既写 `tag:sync:push` 又写 `--auto-push`,两种叫法都得能用)
const isAutoPush = args.has('--auto-push') || args.has('--push')
// 2026-11-22 用户定案:不保留历史 tag,也不再自动把 lost-commit/* 推到远端。
// post-commit 已默认不调;这里再加一道硬闸 —— 直接敲 CLI 也不能绕过。
// 显式放行:HUSKY_ENABLE_TAG_SYNC=1(与 post-commit 同一开关)或 IHUI_ALLOW_LOST_TAG_PUSH=1。
if (isAutoPush && process.env.HUSKY_ENABLE_TAG_SYNC !== '1' && process.env.IHUI_ALLOW_LOST_TAG_PUSH !== '1') {
  console.error('❌ --auto-push/--push 已停用(2026-11-22 定案:不保留历史 tag,不再自动回补)')
  console.error('   显式开启:HUSKY_ENABLE_TAG_SYNC=1 或 IHUI_ALLOW_LOST_TAG_PUSH=1')
  process.exit(0)
}
// --prune-redundant(2026-11-12 立):清理「指向的提交早已在远端分支里」的 lost-commit/* 备份 tag。
// 备份 tag 一旦所指向的提交后来被别人合入/落到 origin,它就只剩"占名"价值(可达性判据仍绿),
// 而悬空保活腿每天还在新增 ⇒ 不复位就单调增长(本仓实测 8,754 枚,其中 8,087 枚属此型)。
// 删除是**只减引用、不动对象**,且仅在 peel 后提交可从 remote-tracking refs 到达时才删 ⇒ 不产生备份缺口。
// 默认 dry-run;只有显式 --apply 才真删(§29:删除动作必须由人/显式开关拍板)。
const isPrune = args.has('--prune-redundant')
const isApply = args.has('--apply')
const isBundle = Boolean(bundleArg)
const isIfChanged = args.has('--if-changed')
const bundleDir = isBundle ? bundleArg.slice('--bundle-archive='.length).trim() : ''
const isCheck = args.has('--check') || (!isFetch && !isAutoPush && !isPrune && !isBundle)
const isDryRun = args.has('--dry-run')
const isForce = args.has('--force')
const isJson = args.has('--json')
if (args.has('--bundle-archive')) {
  console.error('❌ --bundle-archive 必须带值:--bundle-archive=<绝对目录>(本器不接受空格取值)')
  process.exit(2)
}
if (isBundle && !bundleDir) {
  console.error('❌ --bundle-archive= 目录为空')
  process.exit(2)
}
if (isBundle && !isAbsolute(bundleDir)) {
  console.error(`❌ --bundle-archive 需要绝对路径(归档落点不能随 cwd 漂):${bundleDir}`)
  process.exit(2)
}
if (isIfChanged && !isBundle) {
  console.error('❌ --if-changed 只能配合 --bundle-archive= 使用')
  process.exit(2)
}
if (isApply && !isPrune) {
  console.error('❌ --apply 只能配合 --prune-redundant 使用(其它模式没有"应用"语义,拒绝静默忽略)')
  process.exit(2)
}
if (isPrune && (isFetch || isAutoPush)) {
  console.error('❌ --prune-redundant 不能与 --fetch / --auto-push 同用(两种模式各自有独立的远端校准语义)')
  process.exit(2)
}
if (isBundle && (isFetch || isAutoPush || isPrune)) {
  console.error('❌ --bundle-archive 不能与 --fetch / --auto-push / --prune-redundant 同用(归档是只读打包,不掺远端校准与删 tag)')
  process.exit(2)
}
// 2026-09-17 根治:--auto-push 只推"远端缺失"的 tag(增量),不再每次全量推 5000 个。
//   旧行为: 每次 commit 后同步 `git push --atomic`(全部 tag) → 10+ 分钟阻塞 post-commit,
//   表现 = "推送早已完成但终端一直挂着等"。新行为: ls-remote 比对 → 只推缺失项(通常 0~3 个),
//   0 缺失时秒级退出;并加限流标记 + 超时,任何情况都不得长时间阻塞。
// 数值档一律走 envPositiveInt(理由见该函数注记)。
function envPositiveInt(name, dflt) {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return dflt
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) {
    // 走 stderr:--json 档的 stdout 必须保持纯 JSON,不能让提示把机器读者弄崩
    console.warn(`⚠️ 环境变量 ${name}=${raw} 不是正整数 ⇒ 按默认档 ${dflt} 执行`)
    return dflt
  }
  return n
}

const PUSH_CHUNK_SIZE = envPositiveInt('IHUI_TAG_PUSH_CHUNK', 20)
const PUSH_TIMEOUT_MS = envPositiveInt('IHUI_TAG_PUSH_TIMEOUT_MS', 300_000)
// 2026-09-17 实测: 单个 tag 推送需连带上传其历史对象, 20 个 tag ≈ 10 分钟(网络瓶颈)。
// 因此 auto 模式(钩子内调用)设积压上限: 超过则只记录不推, 交人工/后台慢速收敛,
// 保证 commit 路径永远不受 tag 同步拖累。
const AUTO_PUSH_MAX_BACKLOG = envPositiveInt('IHUI_TAG_AUTO_MAX', 50)
// 限流:同一间隔内(默认 60s)重复调用直接跳过,避免连续 commit 反复 ls-remote
const THROTTLE_MS = envPositiveInt('IHUI_TAG_SYNC_THROTTLE_MS', 60_000)

// 备份命名空间(§22 管辖对象):这两个命名空间的"仅远端"意味着本地备份 tag 丢失 ⇒ 判失败;
// 其余命名空间(desktop-v*/nightly-*/assistant-v*/发布类…)的"仅远端"只是本地落后 origin,只告警。
const BACKUP_NAMESPACES = ['lost-commit/', 'backup/']
function isBackupNamespace(tag) {
  return BACKUP_NAMESPACES.some((p) => tag.startsWith(p))
}

// 逐条清单的打印上限。本仓受管备份 tag 已 6981 枚,逐条打印会把 `--check` 刷成两万行,
// 结果是没人看这段输出 ⇒ 判据失效方向变成"安静"(AGENTS §12f)。汇总数字在第 5 节全量给出,
// 这里只保证"小夹具逐条可见"(回归测试断言的正是小夹具里的 tag 名)。
// 这个 knob 尤其不能让拼错漏过去:`Number('abc')` ⇒ NaN ⇒ `slice(0, NaN)` = [] ⇒
// 一个名字都不列、却照样按计数 exit,屏幕上看不出任何异常(§0.10 禁止这种失效方向)。
const LIST_CAP = envPositiveInt('IHUI_TAG_LIST_CAP', 20)

// ── 网络型 git 调用必须让 **git 自己** 放弃(2026-10-21 立)────────────────────────
// 病灶:execFileSync/execSync 的 `timeout` 在 Windows 上只杀得到**直接子进程** git.exe,
// 而它派生的 `git-remote-https`(孙进程)仍持有 stdout 管道句柄 ⇒ 父进程读不到 EOF、继续阻塞,
// 直到网络栈自己超时。实测 2026-10-21 23:07 的 post-commit:`git ls-remote --tags origin`
// 明明传了 `timeout: 180000`,却挂了 15+ 分钟(CPU 恒 0),把整个提交进程钉在 post-commit 段。
// 治本:注入 lowSpeed 阈值 —— 20 秒内低于 1KB/s 由 git 自己断开并报错,不再等 TCP 自己死。
// 本机 GitHub 直连被墙,这条不是可选优化:没有它,凡是走网络的 tag 同步就是无界阻塞。
const NET_TIMEOUT_ARGS = ['-c', 'http.lowSpeedLimit=1000', '-c', 'http.lowSpeedTime=20']

/**
 * 参数数组派生 git,不经 shell。
 * tag 名是合法 ref 的一部分,可以含 `;` `&` `|` 等;拼进 execSync 字符串后会被 cmd.exe 当命令执行。
 * shell 固定 false,且排在 opts 展开之后,调用方盖不掉。
 */
function runGit(args, opts = {}) {
  if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) {
    throw new Error('runGit 只接受字符串参数数组,拒绝把命令拼进 shell')
  }
  const { allowFail = false, ...execOpts } = opts
  try {
    const out = execFileSync(gitBinary(), args, {
      encoding: 'utf8',
      windowsHide: true,
      // 兜底硬上限(2026-10-21):调用方没显式给 timeout 时也必须封顶;显式 opts 仍可覆盖。
      // 与 NET_TIMEOUT_ARGS 分工:这一层管"进程被 kill",那一层管"git 自己先放弃" ——
      // 前者在 Windows 上杀不干净孙进程,所以网络命令两个都要。
      timeout: 120000,
      ...execOpts,
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY。
      // 返回值被消费(.trim() 后 return)⇒ stdout 仍须 pipe;调用方可以改 stdin(push 用 pipe)。
      stdio: execOpts.stdio ?? ['ignore', 'pipe', 'pipe'],
      shell: false,
    })
    return String(out ?? '').trim()
  } catch (e) {
    if (allowFail) return ''
    throw e
  }
}

/**
 * cmd.exe / sh 会把这些字符当成拆命令、管道或重定向。
 * 合法 git ref 可以包含它们,所以备份族必须走参数数组;非备份族一律拒绝,不许进任何派生命令。
 */
const SHELL_EXEC_META = /[;&|`$<>%"'\r\n]/

function isDangerousNonBackupRef(tag) {
  return typeof tag === 'string' && !isBackupNamespace(tag) && SHELL_EXEC_META.test(tag)
}

/** 备份族里,远端已有同名且 peel 后 SHA 不同的 tag。这些不许被 force 覆盖。 */
function backupShaConflicts(localMap, remoteMap) {
  const out = []
  for (const [tag, local] of localMap) {
    if (!isBackupNamespace(tag)) continue
    if (!remoteMap.has(tag)) continue
    const remote = remoteMap.get(tag)
    if (remote !== local) out.push({ tag, local, remote })
  }
  out.sort((a, b) => a.tag.localeCompare(b.tag))
  return out
}

/**
 * 组装 `git push --atomic`(每个 refspec 独立参数)。
 * 永不带 `--force` / `+refs/...`:空 refspec 会退化成推当前分支,直接拒绝。
 */
function buildTagPushArgv(tags) {
  if (!Array.isArray(tags) || tags.length === 0) {
    throw new Error('拒绝空 refspec 的 push(空参数会推当前分支)')
  }
  const argv = [...NET_TIMEOUT_ARGS, 'push', '--atomic', 'origin']
  for (const tag of tags) {
    if (typeof tag !== 'string' || tag.length === 0) throw new Error('拒绝空 tag 名')
    if (isDangerousNonBackupRef(tag)) {
      throw new Error(`拒绝把非备份族危险 ref 放进推送命令: ${tag}`)
    }
    if (/[\s]/.test(tag) || tag.startsWith('-')) {
      throw new Error(`拒绝把可疑 ref 放进推送命令: ${tag}`)
    }
    argv.push(`refs/tags/${tag}`)
  }
  if (argv.some((a) => a === '--force' || a === '--force-with-lease' || a.startsWith('+'))) {
    throw new Error('推送参数不得包含无保护的 force')
  }
  return argv
}

function readThrottleStamp(marker) {
  try {
    const n = Number(String(readFileSync(marker, 'utf8')).trim())
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

function writeThrottleStamp(marker, now) {
  try {
    writeFileSync(marker, String(now))
  } catch {
    /* 标记写失败不阻断同步结论 */
  }
}

const header = makeSectionHeader(C)

function printHelp() {
  console.log(
    `${C.cyan}${C.bold}sync-lost-commit-tags.mjs${C.reset} — Lost commit tag 同步(AGENTS.md §22)`,
  )
  console.log('')
  console.log('用法:')
  console.log('  node scripts/sync-lost-commit-tags.mjs [mode] [flags]')
  console.log('')
  console.log('模式:')
  console.log('  --check       校验**全命名空间** tag 本地+远端一致性(名字 + SHA)(默认)')
  console.log('  --fetch       从 origin 拉回全部 tag(以 origin 为权威校准本地)')
  console.log('  --auto-push   把本地未上 origin 的 tag 推到 origin(post-commit 钩子调用)')
  console.log('  --prune-redundant  列出"提交已在远端分支"的冗余 lost-commit/* tag(默认 dry-run)')
  console.log('  --bundle-archive=<绝对目录>  把 lost-commit/* 备份 tag 打成离线 bundle 并双验')
  console.log('  --if-changed  配合 --bundle-archive 用:集合指纹未变且归档在位则跳过')
  console.log('')
  console.log('标志:')
  console.log('  --apply       配合 --prune-redundant 用,真删冗余 tag(不加则只报不删)')
  console.log('  --dry-run     配合 --auto-push 用,只打印不实际 push')
  console.log('  --force       绕过限流与积压闸门;不得覆盖远端已有且 SHA 不同的备份 tag')
  console.log('  --json        配合 --check 用,输出 JSON 格式')
  console.log('  --help        打印本帮助')
  console.log('')
  console.log('环境变量:')
  console.log(`  ${SKIP_ENV}=1            跳过 --auto-push 模式(紧急场景)`)
  console.log('  IHUI_TAG_LIST_CAP=N      逐条清单与判定行的名字上限(默认 20;计数与 JSON 恒为全量)')
  console.log('  IHUI_TAG_AUTO_MAX=N      --auto-push 待推积压上限(默认 50,超限只记录不推)')
  console.log('  IHUI_TAG_PUSH_CHUNK=N    --auto-push 分块大小(默认 20)')
  console.log('  IHUI_TAG_ONLY=a,b        --auto-push 精确投递清单(空壳 tag 连累整块时用)')
  console.log('  IHUI_TAG_REMOTE=<远端名>  测试接缝:指定被读的远端(默认 origin)')
  console.log('')
  console.log('退出码:')
  console.log('  0  成功')
  console.log('  1  失败(不一致/不可达)')
  console.log('  2  异常(git 命令找不到等)')
}

/**
 * 本地**全部** tag → 解析后的 commit sha(annotated 取 peel 后的 commit;lightweight 取指向对象)。
 * 一次 for-each-ref 取全(7468 枚也只需一个进程;逐枚 rev-parse 会慢到不可用)。
 * 用 `%09`(制表符)分隔,避免 tag 名里可能含空格导致串列错位。
 */
function listLocalTagMap() {
  const map = new Map()
  // 2026-11-04 性能票:`%(refname:short)` 的短名消歧是 O(n²)(912 ref 315ms / 23,115 ref 28,591ms),
  // 命名空间写死在参数里、前缀剥离零成本 ⇒ 取全名后本地剥 `refs/tags/`。
  const TAG_REF_PREFIX = 'refs/tags/'
  try {
    const out = gitRaw(
      ['for-each-ref', '--format=%(refname)%09%(objectname)%09%(*objectname)', 'refs/tags'],
      process.cwd(),
      { maxBuffer: 64 * 1024 * 1024 },
    )
    for (const line of out.split('\n')) {
      if (!line) continue
      const [fullName, obj, peeled] = line.split('\t')
      if (!fullName) continue
      const name = fullName.startsWith(TAG_REF_PREFIX) ? fullName.slice(TAG_REF_PREFIX.length) : fullName
      map.set(name, peeled || obj)
    }
  } catch {
    /* 无 tag / 非 git 仓 ⇒ 空表(与"干净仓库如实跳过"的语义一致) */
  }
  return map
}

/** origin 是否**配置了**(不是"配了但连不上"):无该 remote 时 get-url 非零退出 ⇒ ''。 */
function hasOriginRemote() {
  return runGit(['remote', 'get-url', 'origin'], { allowFail: true }).length > 0
}

/**
 * 「没配 origin」与「配了却读不到真值」是两件事,不能共用一个 exit 2(2026-09-24 修)。
 * 原实现把两者混在一起 ⇒ 一个刚 `git init`、一枚 tag 都没有的干净仓库(各道门的镜像测试
 * 就是在这种仓库里跑的)也被判成脚本异常 exit 2,而这工具自己的用例写的是 exit 0。
 *
 * 但**不许反过来放水**:只要本地还有**任何** tag,没有 origin 就等于"远端备份这条线压根不存在",
 * 那是真故障 —— 照旧交回 requireRemoteTagMap 走 fail-loud,因为上面那段注释记着的事故
 * (失败被吞成空集 ⇒ 全判"待推" ⇒ 撞阈值后整条静默失效)正是"把没有真值当成没有风险"造成的。
 * 只有"无 origin ∧ 本地零枚 tag"才允许如实跳过。
 *
 * @param {Map<string,string>} localMap 本地全量 tag 表(名字 → peeled commit sha)
 * @returns {boolean} true 表示已按跳过处理(调用方应立即返回)
 */
function skipIfNoOriginAndNoTags(localMap) {
  if (hasOriginRemote()) return false
  if (localMap.size > 0) return false
  const reason =
    '未配置 origin remote,且本地无任何 tag 待备份 ⇒ 没有远端可比,也没有任何东西处于未备份状态'
  if (isJson) {
    console.log(
      JSON.stringify(
        {
          status: 'ok',
          skipped: reason,
          local: { lostCommit: [], backup: [] },
          remote: null,
          diff: null,
          reachability: [],
          allTags: {
            localCount: 0,
            remoteCount: null,
            onlyLocal: [],
            onlyRemote: [],
            shaMismatch: [],
          },
          summary: { total: 0, reachable: 0, unreachable: 0 },
        },
        null,
        2,
      ),
    )
    process.exit(0)
  }
  console.log(`${C.yellow}⏭  ${reason} ⇒ 跳过远端一致性判定${C.reset}`)
  console.log(header('完整性判定'))
  console.log(`  ${C.green}✅ 无可比对象(如实跳过,不等于"已核验一致")${C.reset}`)
  process.exit(0)
  return true
}

/**
 * 一次 ls-remote 取**全部** tag 的「名字 → peel 后 commit sha」真值。
 * - annotated tag 在 ls-remote 里输出两行(`refs/tags/x` 与 `refs/tags/x^{}`),后者才是 peel 后的
 *   commit ⇒ 以 `^{}` 行为准,才能与本地 for-each-ref 的 `%(*objectname)` 同口径比 SHA。
 * - pattern 为 null 时取全量;失败返回 null(调用方据此 fail-closed)。
 */
function lsRemoteTagMap(pattern = null) {
  // IHUI_TAG_REMOTE 是**测试接缝**:注入一个不存在的远端名即可验证"取不到远端真值"这条
  // fail-closed 分支(实测用 GIT_CONFIG_* 覆盖 remote.origin.url 不生效,故留这个开关)。
  const remote = process.env.IHUI_TAG_REMOTE || 'origin'
  const argv = ['ls-remote', '--tags', remote]
  if (pattern) argv.push(pattern)
  try {
    // gitRaw 已自带 safe.directory 配置,无需在此重复;网络型调用追加低速超时(见 NET_TIMEOUT_ARGS)
    const out = gitRaw([...NET_TIMEOUT_ARGS, ...argv], process.cwd(), {
      timeout: 180000,
      maxBuffer: 64 * 1024 * 1024,
    })
    const map = new Map()
    for (const line of out.split('\n')) {
      if (!line) continue
      const [sha, ref] = line.split('\t')
      if (!ref) continue
      const raw = ref.replace(/^refs\/tags\//, '')
      if (raw.endsWith('^{}')) map.set(raw.slice(0, -3), sha) // peel 行优先(覆盖先到的浅行)
      else if (!map.has(raw)) map.set(raw, sha)
    }
    return map
  } catch (e) {
    console.error(
      `${C.red}❌ git ls-remote ${pattern ?? '<全部 tag>'} 失败,拿不到远端 tag 真值:${e?.message ?? e}${C.reset}`,
    )
    return null
  }
}

/**
 * 取远端全量 tag 真值,**取不到就拒绝继续**(exit 2)。
 * 为什么必须拒绝:此前失败会被 `allowFail` 吞成空串 ⇒ 空集被当成"远端一个 tag 都没有"
 * ⇒ 4283 枚本地 tag 全判成"待推",再撞上积压阈值就"跳过不推" —— 远端备份这条防线
 * 静默失效(实测同一段代码 --dry-run 报 10、真跑报 4253 两个互相矛盾的结论)。
 * 判"缺失"必须有真值;拿不到真值时宁可 exit 2 让人来看,绝不带着假结论往下走。
 */
function requireRemoteTagMap(label) {
  const map = lsRemoteTagMap()
  if (map === null) {
    console.error(
      `${C.red}❌ [${label}] 远端 tag 真值不可得 ⇒ 不做任何增量判定/推送(宁可停,绝不把全部本地 tag 判成"缺失")${C.reset}`,
    )
    process.exit(2)
  }
  return map
}

function diffTagSets(local, remote) {
  const localSet = new Set(local)
  const remoteSet = new Set(remote)
  const onlyLocal = local.filter((t) => !remoteSet.has(t))
  const onlyRemote = remote.filter((t) => !localSet.has(t))
  const both = local.filter((t) => remoteSet.has(t))
  return { onlyLocal, onlyRemote, both }
}

/**
 * 全命名空间 tag 比对(**名字 + SHA**)。
 * 这是旧版盲区 B 的解药:旧 diffTagSets 只比名字,同名不同 SHA(发布类 tag 的本地新链 vs
 * origin 旧链)完全看不见。这里同时给出名字差异与 SHA 分歧,并把"仅远端"按命名空间分流:
 *  - onlyRemoteBackup  备份命名空间(lost-commit/backup)的仅远端 ⇒ 本地备份缺失,判失败
 *  - onlyRemoteOther   其余命名空间(desktop-v* / nightly-* / assistant-v*…)的仅远端 ⇒ 本地落后
 *                      origin,只告警(避免 CI 持续造 tag 导致守门恒红)
 */
function diffTagMaps(localMap, remoteMap) {
  const onlyLocal = []
  const shaMismatch = []
  for (const [name, sha] of localMap) {
    if (!remoteMap.has(name)) onlyLocal.push(name)
    else if (remoteMap.get(name) !== sha)
      shaMismatch.push({ tag: name, local: sha, remote: remoteMap.get(name) })
  }
  const onlyRemote = []
  for (const name of remoteMap.keys()) {
    if (!localMap.has(name)) onlyRemote.push(name)
  }
  onlyLocal.sort()
  onlyRemote.sort()
  shaMismatch.sort((a, b) => a.tag.localeCompare(b.tag))
  const onlyRemoteBackup = onlyRemote.filter(isBackupNamespace)
  const onlyRemoteOther = onlyRemote.filter((t) => !isBackupNamespace(t))
  return { onlyLocal, onlyRemote, shaMismatch, onlyRemoteBackup, onlyRemoteOther }
}

/**
 * 远端可达提交集(所有 remote-tracking refs)。取不到 ⇒ null(调用方 fail-closed,绝不按空集删东西)。
 * 用 `--remotes` 而不是只看 origin/main:其他远端的跟踪分支同样是"已在远端存在"的证据。
 */
function listRemoteReachableCommits() {
  try {
    const out = gitRaw(['rev-list', '--remotes'], process.cwd(), {
      maxBuffer: 64 * 1024 * 1024,
      timeout: 180000,
    })
    return new Set(out.split('\n').filter(Boolean))
  } catch (e) {
    console.error(
      `${C.red}❌ git rev-list --remotes 失败,拿不到"哪些提交已在远端"的真值:${e?.message ?? e}${C.reset}`,
    )
    return null
  }
}

/**
 * 纯函数:冗余备份 tag 清单。
 * 冗余 = ① 属 `lost-commit/` 命名空间;② peel 后提交可从 remote-tracking refs 到达;
 *        ③ 远端没有同名 tag(远端存在即由远端背书,不由本地删)。
 * 只吃已取好的三份真值,便于单测直接喂夹具。
 */
export function redundantBackupTags(localMap, reachableCommits, remoteTagNames) {
  const out = []
  for (const [name, sha] of localMap) {
    if (!name.startsWith('lost-commit/')) continue
    if (remoteTagNames.has(name)) continue
    // tag 名来自 for-each-ref,天然是合法 ref;这里仍挡住空白/控制字符,避免拼进 update-ref 输入时串行
    if (/[\s\x00-\x1f]/.test(name)) continue
    if (sha && reachableCommits.has(sha)) out.push(name)
  }
  out.sort()
  return out
}

/**
 * 删 tag 同趟摘掉 gitdir 里的 `refs-manifest.json` 条目(2026-11-12 立,第二轮根因)。
 *
 * 立因:守护的「缺 ref 自愈」把 refs-manifest.json 当快照,发现清单里有、refs 里没有的
 * 嵌套 ref 就用 `git update-ref` 写回。而 backend tag 正是**故意删掉**的冗余 ref ⇒
 * 实测删 8,087 枚后 8 分钟内被原样回灌 8,759 枚(日志逐行 `- refs/tags/lost-commit/<sha> = …`),
 * 清理与自愈互相拉锯。清单是机器态(在 gitdir,不在仓内),所以这一步只能跟着删除动作走。
 *
 * 判据:清单不存在 = 该机没这套自愈 ⇒ 跳过;存在但读不动/形态不对 ⇒ **返回失败且一枚不删**
 * (先判后删:删是不可回滚的,清单写不进去就不该开始删)。
 */
function pruneRefsManifest(deletedTagNames) {
  try {
    const gitDir = runGit(['rev-parse', '--absolute-git-dir']).trim()
    const file = join(gitDir, 'refs-manifest.json')
    if (!existsSync(file)) return { ok: true, skipped: true, file }
    let map
    try {
      map = JSON.parse(readFileSync(file, 'utf8'))
    } catch (e) {
      return { ok: false, why: `refs 清单不可解析:${String(e?.message ?? e).slice(0, 120)}` }
    }
    if (!map || typeof map !== 'object' || Array.isArray(map)) {
      return { ok: false, why: 'refs 清单形态不是对象' }
    }
    let removed = 0
    for (const name of deletedTagNames) {
      const key = `refs/tags/${name}`
      if (Object.prototype.hasOwnProperty.call(map, key)) {
        delete map[key]
        removed += 1
      }
    }
    if (removed) writeFileSync(file, JSON.stringify(map, null, 1) + '\n', 'utf8')
    return { ok: true, removed, file }
  } catch (e) {
    return { ok: false, why: String(e?.message ?? e).slice(0, 160) }
  }
}

/**
 * --prune-redundant:复位"备份 tag 单调增长"(2026-11-12 机主令)。
 * 默认只报不删;`--apply` 才真删。删除走单进程 `git update-ref --stdin`(8 千枚不必起 8 千个进程),
 * 删完复读一遍给出实删数与剩余数 —— 计数与判定同一趟读数,不靠"以为删了"。
 */
function pruneRedundantMode() {
  console.log(`${C.cyan}${C.bold}🧹 冗余 lost-commit/* tag 清理(默认 dry-run)${C.reset}`)

  const localMap = listLocalTagMap()
  const localLostCount = [...localMap.keys()].filter((t) => t.startsWith('lost-commit/')).length
  if (localLostCount === 0) {
    console.log(`  ${C.dim}本地无 lost-commit/* tag,无需清理${C.reset}`)
    process.exit(0)
  }

  // 远端 tag 名字集:取不到 ⇒ exit 2(不能把"读不到远端"当成"远端没有")
  const remoteMap = requireRemoteTagMap('prune-redundant')
  const reachable = listRemoteReachableCommits()
  if (reachable === null) {
    console.error(`${C.red}❌ 取不到远端可达提交集 ⇒ 本轮不做任何删除(宁可停,绝不误删唯一备份)${C.reset}`)
    process.exit(2)
  }

  const redundant = redundantBackupTags(localMap, reachable, new Set(remoteMap.keys()))
  console.log(
    `  ${C.dim}本地 lost-commit/*: ${localLostCount} 枚 | 冗余(提交已在远端分支): ${redundant.length} 枚 | 保留(唯一备份): ${localLostCount - redundant.length} 枚${C.reset}`,
  )
  if (redundant.length === 0) {
    console.log(`  ${C.green}✅ 无冗余,无需清理${C.reset}`)
    process.exit(0)
  }
  console.log(`  ${C.yellow}冗余样例:${C.reset} ${nameList(redundant)}`)

  if (!isApply) {
    console.log(
      `\n${C.yellow}⚠️  dry-run:未删除任何 tag。确认后执行:${C.reset}\n   ${C.cyan}node scripts/sync-lost-commit-tags.mjs --prune-redundant --apply${C.reset}`,
    )
    process.exit(0)
  }

  // 先摘清单再删 ref:清单写不进去就不该开始删(删是不可回滚的,清单留着会让自愈把删掉的写回来)
  const manifest = pruneRefsManifest(redundant)
  if (!manifest.ok) {
    console.error(`${C.red}❌ refs 清单摘除失败 ⇒ 本轮一枚不删:${C.reset} ${manifest.why}`)
    process.exit(2)
  }

  const cmds = redundant.map((t) => `delete refs/tags/${t}`).join('\n') + '\n'
  try {
    runGit(['update-ref', '--stdin'], {
      input: cmds,
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 120000,
    })
  } catch (e) {
    console.error(`${C.red}❌ 删除失败:${C.reset} ${String((e?.stderr || e?.message || e)).slice(0, 1200)}`)
    process.exit(1)
  }

  // 复读:实删数 + 剩余数必须同一趟读数给出(不得拿"计划删"当"已删")
  const afterMap = listLocalTagMap()
  const afterLost = [...afterMap.keys()].filter((t) => t.startsWith('lost-commit/')).length
  const still = redundant.filter((t) => afterMap.has(t))
  console.log(
    `\n${C.green}✅ 已删除 ${redundant.length - still.length} 枚冗余 tag;本地 lost-commit/* 剩余 ${afterLost} 枚${C.reset}`,
  )
  if (still.length > 0) {
    console.error(`${C.red}❌ ${still.length} 枚未被删除(点名):${C.reset} ${nameList(still)}`)
    process.exit(1)
  }
  if (manifest.skipped) {
    console.log(`  ${C.dim}refs 清单:该机无 gitdir/refs-manifest.json,跳过(无自愈回灌面)${C.reset}`)
  } else {
    console.log(
      `  ${C.dim}refs 清单:摘除 ${manifest.removed} 条(${manifest.file}),自愈不会再把这些 tag 写回${C.reset}`,
    )
  }
  process.exit(0)
}

/**
 * --bundle-archive=<绝对目录> [--if-changed] [--dry-run]:把 lost-commit/* 备份 tag 打成离线 bundle。
 * 立因(2026-11-12):唯一备份面实测 596 提交 / 193,786 对象 / 7.8GB 未压缩 ——
 * 推 origin 既违背"增长产线停用"的机主令,也会把远端仓库撑爆;正解是**单文件冷归档 + 可复验**:
 *   ① 只有 peel 后提交不在 remote-tracking refs 里的 tag 才计入"唯一备份集";
 *   ② 集合指纹不变且旧归档在位时 --if-changed 直接跳过(定时任务日常零写入);
 *   ③ 写完立刻 `git bundle list-heads` + `git bundle verify` 双验,refs 数必须等于本地 tag 数;
 *      失败即删半成品,绝不把"写了一半的文件"当归档(§0.3)。
 * 归档目录禁止落在工作树内 —— 7.8GB 文件混进仓库树就是下一次误提交事故。
 */
function bundleArchiveMode() {
  const dir = resolve(bundleDir)
  const repoRoot = resolve(process.cwd())
  if (dir === repoRoot || dir.startsWith(repoRoot + sep)) {
    console.error(`${C.red}❌ 归档目录不能落在仓库工作树内(会被误提交):${dir}${C.reset}`)
    process.exit(2)
  }

  const localMap = listLocalTagMap()
  const tags = [...localMap].filter(([name]) => name.startsWith('lost-commit/'))
  console.log(`${C.cyan}${C.bold}🗄  lost-commit/* 冷归档(离线 bundle)${C.reset}`)
  if (tags.length === 0) {
    console.log(`  ${C.dim}本地无 lost-commit/* tag,无需归档${C.reset}`)
    process.exit(0)
  }

  const reachable = listRemoteReachableCommits()
  if (reachable === null) {
    console.error(`${C.red}❌ 取不到远端可达提交集 ⇒ 无法判定"唯一备份集",本轮不归档${C.reset}`)
    process.exit(2)
  }
  const unique = tags.filter(([, sha]) => !reachable.has(sha))
  const uniqueCommits = new Set(unique.map(([, sha]) => sha)).size
  if (unique.length === 0) {
    console.log(`  ${C.dim}全部备份 tag 的提交都已在远端,无唯一备份需要归档${C.reset}`)
    process.exit(0)
  }

  const setHash = createHash('sha256')
    .update(unique.map(([n, s]) => `${n}:${s}`).sort().join('\n'))
    .digest('hex')
  console.log(
    `  ${C.dim}备份 tag ${tags.length} 枚 | 唯一提交 ${uniqueCommits} 个 | 集合指纹 ${setHash.slice(0, 16)}${C.reset}`,
  )

  const manifestPath = join(dir, 'lost-commits.manifest.json')
  let prev = null
  try {
    prev = JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch {
    /* 无台账 = 首轮 */
  }
  if (isIfChanged && prev && prev.setHash === setHash && prev.bundle && existsSync(prev.bundle)) {
    console.log(`  ${C.dim}--if-changed:集合未变且归档在位 ⇒ 跳过(${prev.bundle})${C.reset}`)
    process.exit(0)
  }

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  const bundlePath = join(dir, `lost-commits-${stamp}.bundle`)
  if (isDryRun) {
    console.log(`  ${C.yellow}--dry-run:将写入 ${bundlePath}(未写任何文件)${C.reset}`)
    process.exit(0)
  }

  mkdirSync(dir, { recursive: true })
  console.log(`  ${C.dim}打包中(读全量对象闭包,首次/集合变更时耗时较长)...${C.reset}`)
  try {
    runGit(['bundle', 'create', bundlePath, '--glob=refs/tags/lost-commit/*'], {
      timeout: 1800000,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const heads = runGit(['bundle', 'list-heads', bundlePath], { timeout: 300000 })
      .split('\n')
      .filter(Boolean)
    runGit(['bundle', 'verify', bundlePath], {
      timeout: 1800000,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    if (heads.length !== tags.length) {
      throw new Error(`bundle refs=${heads.length} 与本地 lost-commit tag=${tags.length} 不一致`)
    }
    const bytes = statSync(bundlePath).size
    const restore = `git fetch "${bundlePath}" "refs/tags/lost-commit/*:refs/tags/lost-commit/*"`
    writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          createdAt: new Date().toISOString(),
          setHash,
          bundle: bundlePath,
          bundleBytes: bytes,
          tags: tags.length,
          uniqueCommits,
          verified: true,
          restore,
        },
        null,
        2,
      ) + '\n',
    )
    // 保留最近 2 份归档(bundle 名带 yyyymmddHHMMSS,字典序即时间序)
    const olds = readdirSync(dir)
      .filter((f) => /^lost-commits-\d{14}\.bundle$/.test(f))
      .sort()
    for (const f of olds.slice(0, Math.max(0, olds.length - 2))) unlinkSync(join(dir, f))
    console.log(
      `  ${C.green}✅ 已归档并复验:${bundlePath}(${(bytes / 1024 / 1024).toFixed(1)} MB,refs=${heads.length})${C.reset}`,
    )
    console.log(`  ${C.dim}恢复命令已写入台账:${manifestPath}${C.reset}`)
  } catch (e) {
    try {
      if (existsSync(bundlePath)) unlinkSync(bundlePath)
    } catch {
      /* 半成品删不掉也不掩盖真正的失败原因 */
    }
    console.error(
      `${C.red}❌ 归档失败(已删半成品,不动任何 tag):${C.reset} ${String(e?.stderr || e?.message || e).slice(0, 1200)}`,
    )
    process.exit(1)
  }
  process.exit(0)
}

/**
 * 备份 tag 的对象可达性 —— **单次** `git cat-file --batch-check` 判全部。
 *
 * 为什么不逐枚 `rev-parse` + `cat-file -e`(旧写法):每枚 tag 起两个进程,本仓受管备份 tag
 * 已 6981 枚 ⇒ 约 1.4 万次 spawn,`--check` 因此被拖成后台任务(实测记录
 * `.ihui-agent/archive/worktree-lag-orphans-2026-10-02.md` 第 851 行)。判据跑不动 = 判据不存在
 * (AGENTS.md §0.9),射程扩到全命名空间后更不可能让每次复跑刷两万行。
 *
 * 顺带修掉旧写法的一处**失效方向**:git 压根没跑起来时被 `allowFail` 吞成空串,而空串在旧判据里
 * 等于"可达"⇒ 记绿。现在进程失败 ⇒ 全体判不可达并点名原因(宁可响,绝不假绿,§0.3)。
 *
 * sha 直接取 `listLocalTagMap()` 已 peel 过的目标(annotated ⇒ commit,lightweight ⇒ 指向对象),
 * 与旧 `getTagCommitHash` 同口径,但不再为每枚 tag 单独起进程。
 *
 * @param {string[]} tagNames 待判 tag 名(受管备份命名空间)
 * @param {Map<string,string>} localMap 本地全量 tag 表(名字 → peel 后 sha)
 * @returns {Array<{tag:string,ok:boolean,hash:string,reason:string}>}
 */
function reachabilityBatch(tagNames, localMap) {
  const items = tagNames.map((tag) => ({ tag, hash: localMap.get(tag) || '' }))
  const shas = [...new Set(items.map((i) => i.hash).filter(Boolean))]
  // null = "这一轮没判成"(进程失败或没跑),与 Set(判成了,里面是缺的对象)严格区分
  let missing = null
  if (shas.length > 0) {
    try {
      // 层内 `catBatchCheck` = 本仓唯一一份 `cat-file --batch-check` 收口(stdio[0]=pipe /
      // 去重 / hex 过滤 / missing 解析全在层里,本仓 2026-10-02 实测病窗也一并兜住)。
      missing = catBatchCheck(process.cwd(), shas).missing
    } catch (e) {
      console.error(
        `${C.red}❌ 可达性判据跑不动(git cat-file --batch-check 失败):${e?.message ?? e} ⇒ 全体判不可达(取不到输入就不记绿)${C.reset}`,
      )
      missing = null
    }
  }
  return items.map(({ tag, hash }) => {
    if (!hash) return { tag, ok: false, hash: '', reason: 'tag 解析失败' }
    if (missing === null) return { tag, ok: false, hash, reason: '可达性判定未执行' }
    if (missing.has(hash)) return { tag, ok: false, hash, reason: '对象不可达' }
    return { tag, ok: true, hash, reason: '' }
  })
}

/**
 * 判定行的名字清单有界输出:**计数恒为全量**,只截名字。
 * 为什么必须统一:同一屏里"同名 SHA 分歧"那一行本来只给 20 个,而"仅本地/仅远端/不可达"
 * 三行不截 ⇒ 积压一上来就是单行几 KB;而"刷屏 ⇒ 没人读"正是 AGENTS §12f 点名的失效方向。
 * JSON 数组(`allTags.*` / `reachability`)不受本函数影响,机器读者永远拿全量。
 */
function nameList(items, cap = LIST_CAP) {
  if (items.length <= cap) return items.join(', ')
  return `${items.slice(0, cap).join(', ')} …(+${items.length - cap})`
}

function checkMode() {
  if (skip) {
    console.log(`${C.yellow}⚠ ${SKIP_ENV}=1 已跳过 tag 同步(不推荐)${C.reset}`)
  }

  if (!isJson) {
    console.log(`${C.cyan}${C.bold}🏷️  tag 一致性校验(全命名空间,AGENTS.md §22 配套)${C.reset}`)
  }

  const localMap = listLocalTagMap()
  // 无 origin ∧ 本地零枚 ⇒ 如实跳过(与"配了 origin 却读不到真值"分开处理,见 skipIfNoOriginAndNoTags)
  skipIfNoOriginAndNoTags(localMap)

  // 受管备份命名空间的本地视图(JSON 契约沿用旧字段名 lostCommit/backup)
  const localLost = [...localMap.keys()].filter((t) => t.startsWith('lost-commit/')).sort()
  const localBackup = [...localMap.keys()].filter((t) => t.startsWith('backup/')).sort()

  const remoteMap = requireRemoteTagMap('check')
  const remoteLost = [...remoteMap.keys()].filter((t) => t.startsWith('lost-commit/')).sort()
  const remoteBackup = [...remoteMap.keys()].filter((t) => t.startsWith('backup/')).sort()

  const lostDiff = diffTagSets(localLost, remoteLost)
  const backupDiff = diffTagSets(localBackup, remoteBackup)

  // 全命名空间比对(名字 + SHA):旧版盲区 A/B 的解药
  const fullDiff = diffTagMaps(localMap, remoteMap)

  // 可达性检查(仅受管备份命名空间,保持旧契约范围)
  const allLocalTags = [...localLost, ...localBackup]
  const reachability = reachabilityBatch(allLocalTags, localMap)
  const unreachable = reachability.filter((r) => !r.ok)
  // 打印段一律复用这一份结果 —— 旧写法在打印循环里又逐枚重算,把 spawn 量翻了三倍
  const reachByTag = new Map(reachability.map((r) => [r.tag, r]))

  // ── 双轨判定:issues 判失败(exit 1),warnings 仅告警(exit 0)──
  const issues = []
  const warnings = []
  if (fullDiff.onlyLocal.length > 0)
    issues.push(`${fullDiff.onlyLocal.length} 个 tag 仅本地(未 push):${nameList(fullDiff.onlyLocal)}`)
  if (fullDiff.shaMismatch.length > 0)
    issues.push(
      `${fullDiff.shaMismatch.length} 个 tag 同名但 SHA 分歧(本地新链 vs origin 旧链):${nameList(
        fullDiff.shaMismatch.map((m) => m.tag),
      )}`,
    )
  if (fullDiff.onlyRemoteBackup.length > 0)
    issues.push(
      `${fullDiff.onlyRemoteBackup.length} 个备份命名空间 tag 仅远端(本地备份缺失):${nameList(
        fullDiff.onlyRemoteBackup,
      )}`,
    )
  if (unreachable.length > 0)
    issues.push(
      `${unreachable.length} 个备份 tag 对象不可达:${nameList(unreachable.map((r) => r.tag))}`,
    )
  if (fullDiff.onlyRemoteOther.length > 0)
    warnings.push(
      `${fullDiff.onlyRemoteOther.length} 个非备份命名空间 tag 仅远端(本地落后 origin,仅告警):${nameList(fullDiff.onlyRemoteOther)}`,
    )

  const hasIssue = issues.length > 0

  if (isJson) {
    const result = {
      status: hasIssue ? 'fail' : 'ok',
      local: { lostCommit: localLost, backup: localBackup },
      remote: { lostCommit: remoteLost, backup: remoteBackup },
      diff: { lostCommit: lostDiff, backup: backupDiff },
      reachability,
      allTags: {
        localCount: localMap.size,
        remoteCount: remoteMap.size,
        onlyLocal: fullDiff.onlyLocal,
        onlyRemote: fullDiff.onlyRemote,
        shaMismatch: fullDiff.shaMismatch,
        onlyRemoteBackup: fullDiff.onlyRemoteBackup,
        onlyRemoteOther: fullDiff.onlyRemoteOther,
      },
      warnings,
      summary: {
        total: allLocalTags.length,
        reachable: reachability.filter((r) => r.ok).length,
        unreachable: unreachable.length,
      },
    }
    console.log(JSON.stringify(result, null, 2))
    process.exit(hasIssue ? 1 : 0)
  }

  // ── 1. 本地 lost-commit tag ──
  console.log(header('1. 本地 lost-commit/* tag'))
  if (localLost.length === 0) {
    console.log(`  ${C.dim}(无)${C.reset}`)
  } else {
    for (const tag of localLost.slice(0, LIST_CAP)) {
      const r = reachByTag.get(tag)
      const icon = r.ok ? C.green + '✅' : C.red + '❌'
      console.log(
        `  ${icon} ${C.cyan}${tag}${C.reset} → ${C.dim}${r.hash.slice(0, 12) || '?'}${C.reset}${r.ok ? '' : `  (${r.reason})`}${C.reset}`,
      )
    }
    if (localLost.length > LIST_CAP) {
      console.log(`  ${C.dim}…另有 ${localLost.length - LIST_CAP} 枚(全量比对见第 5 节)${C.reset}`)
    }
  }

  // ── 2. 本地 backup tag ──
  console.log(header('2. 本地 backup/* tag'))
  if (localBackup.length === 0) {
    console.log(`  ${C.dim}(无)${C.reset}`)
  } else {
    for (const tag of localBackup.slice(0, LIST_CAP)) {
      const r = reachByTag.get(tag)
      const icon = r.ok ? C.green + '✅' : C.red + '❌'
      console.log(
        `  ${icon} ${C.cyan}${tag}${C.reset} → ${C.dim}${r.hash.slice(0, 12) || '?'}${C.reset}${r.ok ? '' : `  (${r.reason})`}${C.reset}`,
      )
    }
    if (localBackup.length > LIST_CAP) {
      console.log(
        `  ${C.dim}…另有 ${localBackup.length - LIST_CAP} 枚(全量比对见第 5 节)${C.reset}`,
      )
    }
  }

  // ── 3. 远端 lost-commit tag ──
  console.log(header('3. 远端 lost-commit/* tag(origin)'))
  if (remoteLost.length === 0) {
    console.log(`  ${C.yellow}⚠️  远端无 lost-commit tag(本地 tag 未 push 风险)${C.reset}`)
  } else {
    const localLostSet = new Set(localLost)
    for (const tag of remoteLost.slice(0, LIST_CAP)) {
      const localMark = localLostSet.has(tag)
        ? C.green + '✓本地'
        : C.yellow + '⚠ 仅远端(本地缺失)'
      console.log(`  ${C.cyan}${tag}${C.reset}  ${localMark}${C.reset}`)
    }
    if (remoteLost.length > LIST_CAP) {
      console.log(
        `  ${C.dim}…另有 ${remoteLost.length - LIST_CAP} 枚(仅远端计数见第 5 节)${C.reset}`,
      )
    }
  }

  // ── 4. 远端 backup tag ──
  console.log(header('4. 远端 backup/* tag(origin)'))
  if (remoteBackup.length === 0) {
    console.log(`  ${C.dim}(无)${C.reset}`)
  } else {
    const localBackupSet = new Set(localBackup)
    for (const tag of remoteBackup.slice(0, LIST_CAP)) {
      const localMark = localBackupSet.has(tag)
        ? C.green + '✓本地'
        : C.yellow + '⚠ 仅远端(本地缺失)'
      console.log(`  ${C.cyan}${tag}${C.reset}  ${localMark}${C.reset}`)
    }
    if (remoteBackup.length > LIST_CAP) {
      console.log(
        `  ${C.dim}…另有 ${remoteBackup.length - LIST_CAP} 枚(仅远端计数见第 5 节)${C.reset}`,
      )
    }
  }

  // ── 5. 全命名空间比对(名字 + SHA)──
  console.log(header('5. 全命名空间比对(本地 vs origin,名字 + SHA)'))
  console.log(
    `  ${C.dim}本地 ${localMap.size} 枚 | origin ${remoteMap.size} 枚 | 仅本地 ${fullDiff.onlyLocal.length} | 仅远端 ${fullDiff.onlyRemote.length} | SHA 分歧 ${fullDiff.shaMismatch.length}${C.reset}`,
  )
  if (fullDiff.onlyLocal.length > 0) {
    console.log(
      `  ${C.yellow}⚠ 仅本地(未 push):${C.reset} ${nameList(fullDiff.onlyLocal)}`,
    )
  }
  if (fullDiff.shaMismatch.length > 0) {
    console.log(
      `  ${C.red}❌ 同名 SHA 分歧:${C.reset} ${nameList(fullDiff.shaMismatch.map((m) => m.tag))}`,
    )
  }
  if (fullDiff.onlyRemoteBackup.length > 0) {
    console.log(
      `  ${C.red}❌ 备份命名空间仅远端(本地缺失):${C.reset} ${nameList(fullDiff.onlyRemoteBackup)}`,
    )
  }
  if (fullDiff.onlyRemoteOther.length > 0) {
    console.log(
      `  ${C.yellow}⚠ 非备份命名空间仅远端(本地落后,仅告警):${C.reset} ${nameList(fullDiff.onlyRemoteOther)}`,
    )
  }

  // ── 6. 完整性判定 ──
  console.log(header('6. 完整性判定'))
  if (!hasIssue) {
    console.log(
      `  ${C.green}✅ 全部命名空间 tag 本地+origin 名字与 SHA 一致,备份 tag 对象全部可达${C.reset}`,
    )
    console.log(
      `  ${C.dim}  本地: ${localMap.size} 枚 | origin: ${remoteMap.size} 枚 | 受管备份 tag 可达: ${reachability.filter((r) => r.ok).length}/${reachability.length}${C.reset}`,
    )
    for (const w of warnings) console.log(`  ${C.yellow}⚠  ${w}${C.reset}`)
    process.exit(0)
  }

  for (const i of issues) {
    console.log(`  ${C.red}✗  ${i}${C.reset}`)
  }
  for (const w of warnings) {
    console.log(`  ${C.yellow}⚠  ${w}${C.reset}`)
  }
  console.log(`\n${C.red}${C.bold}❌ tag 一致性校验失败${C.reset}`)
  console.log(`  修复方法:${C.cyan}node scripts/sync-lost-commit-tags.mjs --fetch${C.reset}`)
  process.exit(1)
}

function fetchMode() {
  if (skip) {
    console.log(
      `${C.yellow}⚠ ${SKIP_ENV}=1 — 但 --fetch 模式不受 SKIP 影响(手动恢复必须执行)${C.reset}`,
    )
  }
  console.log(`${C.cyan}${C.bold}📥 从 origin 拉回全部 tag(以 origin 为权威校准本地)${C.reset}`)

  const fetchArgv = [...NET_TIMEOUT_ARGS, 'fetch', 'origin', '+refs/tags/*:refs/tags/*']
  console.log(`  ${C.dim}$ git fetch origin "+refs/tags/*:refs/tags/*"${C.reset}`)
  try {
    const stdout = runGit(fetchArgv, { timeout: 180000 })
    if (stdout) console.log(stdout)
    console.log(`\n${C.green}✅ fetch 完成,正在校验一致性...${C.reset}`)
    // fetch 后自动 check
    if (isCheck) args.delete('--check') // 防止递归
    checkMode()
  } catch (e) {
    console.error(`${C.red}❌ fetch 失败:${C.reset}`, e?.message ?? e)
    process.exit(1)
  }
}

function autoPushMode() {
  if (skip) {
    console.log(`${C.yellow}⚠ ${SKIP_ENV}=1 已跳过 auto-push(不推荐)${C.reset}`)
    process.exit(0)
  }
  // 2026-11-05 机主令:增长产线停用。本路径**没有命名空间白名单**,推的是"全部本地缺失 tag",
  // 故默认关:只有显式 IHUI_TAG_AUTOPUSH_ENABLED=1 才真正推送。--dry-run 不写远端,照常放行。
  if (!isDryRun && String(process.env.IHUI_TAG_AUTOPUSH_ENABLED || '') !== '1') {
    console.log(
      `${C.yellow}⚠ 增长产线停用:IHUI_TAG_AUTOPUSH_ENABLED!=1 ⇒ 不推送任何 tag(未改本地/远端 ref)${C.reset}`,
    )
    process.exit(0)
  }

  // ── 限流:间隔内重复调用直接跳过(避免连续 commit 反复 ls-remote)──
  // 注意: linked worktree 下 .git 是文件,须经 git rev-parse --git-dir 解析真实目录
  const gitDir = runGit(['rev-parse', '--git-dir'], { allowFail: true }) || '.git'
  const marker = `${gitDir}/ihui-last-tag-sync`
  const now = Date.now()
  if (!isForce) {
    try {
      const last = readThrottleStamp(marker)
      if (last && now - last < THROTTLE_MS) {
        console.log(
          `${C.dim}🏷️  tag 同步限流中(距上次 ${Math.round((now - last) / 1000)}s < ${Math.round(THROTTLE_MS / 1000)}s),跳过${C.reset}`,
        )
        process.exit(0)
      }
    } catch {
      /* 标记缺失/损坏 → 继续执行 */
    }
  }

  const localMap = listLocalTagMap()
  const allLocal = [...localMap.keys()].sort()

  if (allLocal.length === 0) {
    console.log(`${C.dim}🏷️  本地无任何 tag,跳过 push${C.reset}`)
    process.exit(0)
  }

  // ── 增量:只推远端缺失的 tag(2026-09-17 根治全量推 10+ 分钟阻塞)──
  // 远端真值取不到 ⇒ 直接 exit 2:**绝不**把"拿不到清单"当成"远端什么都没有",
  // 那会让 4283 枚本地 tag 全判成待推、再撞积压阈值静默跳过(远端备份形同虚设)。
  const remoteMap = requireRemoteTagMap('auto-push')
  const conflicts = backupShaConflicts(localMap, remoteMap)
  const conflictNames = new Set(conflicts.map((c) => c.tag))
  // 只推远端没有的名字。备份族同名不同 SHA 不在此列:那是覆盖,不是补缺。
  const onlyLocal = allLocal.filter((t) => !remoteMap.has(t))
  let dangerous = onlyLocal.filter((t) => isDangerousNonBackupRef(t))
  let missing = onlyLocal.filter((t) => !isDangerousNonBackupRef(t) && !conflictNames.has(t))
  // 2026-09-24 加 IHUI_TAG_ONLY:剩余缺失项里大多数是**空壳 tag**(对象已不在本机),
  // 逐枚推 = 每枚都要跑一遍推送门再被远端拒收(实测 109 枚要约 3 小时),而可推的只有个位数。
  // 允许调用方给一份精确清单(逗号分隔的短名),只推这些 —— 前提是清单由完整性判据产出:
  //   git rev-list --objects <commit> 退出码为 0 且 stderr 无 "fatal: missing"。
  const only = (process.env.IHUI_TAG_ONLY || '')
    .split(',')
    .map((s) => s.trim().replace(/^refs\/tags\//, ''))
    .filter(Boolean)
  if (only.length) {
    const onlyLocalSet = new Set(onlyLocal)
    const notMissing = only.filter((t) => !onlyLocalSet.has(t))
    if (notMissing.length)
      console.log(
        `${C.yellow}⚠️  IHUI_TAG_ONLY 里 ${notMissing.length} 个不在"仅本地"集合(已远端或不存在),忽略:${C.reset} ${notMissing.slice(0, 3).join(', ')}`,
      )
    const onlySet = new Set(only)
    dangerous = dangerous.filter((t) => onlySet.has(t))
    missing = missing.filter((t) => onlySet.has(t))
    console.log(`${C.cyan}按 IHUI_TAG_ONLY 精确投递:${missing.length} 个${C.reset}`)
  }

  if (dangerous.length > 0) {
    console.error(
      `${C.red}❌ 拒绝把非备份族危险 ref 放进命令(不经 shell 拼字符串,也不当成可执行命令):${C.reset} ${nameList(dangerous)}`,
    )
  }
  // --force 只绕过限流与积压。远端 backup/*、lost-commit/* 已有且 SHA 不同时拒绝覆盖并点名。
  if (isForce && conflicts.length > 0) {
    console.error(
      `${C.red}❌ 拒绝覆盖远端备份 tag(远端已有且 SHA 不同,不用无保护的 --force):${C.reset} ${nameList(conflicts.map((c) => c.tag))}`,
    )
    for (const c of conflicts.slice(0, LIST_CAP)) {
      console.error(`   ${c.tag} 本地 ${c.local} ≠ 远端 ${c.remote}`)
    }
  }
  const refusal = dangerous.length > 0 || (isForce && conflicts.length > 0)

  if (missing.length === 0) {
    if (refusal) process.exit(1)
    writeThrottleStamp(marker, now)
    console.log(
      `${C.green}✅ 全部 ${allLocal.length} 个 tag 远端已存在,无需 push(增量同步,秒级完成)${C.reset}`,
    )
    process.exit(0)
  }

  console.log(
    `${C.cyan}${C.bold}📤 增量推送 ${missing.length}/${allLocal.length} 个 tag 到 origin${isDryRun ? ' (dry-run)' : ''}${C.reset}`,
  )

  // ── 积压闸门(2026-09-17):超阈值只记录不推 ──
  // 实测单 tag 推送需连带上传历史对象(20 个 ≈ 10 分钟),大积压推送在网络上不可行,
  // 且会拖死 commit 路径。auto 模式直接跳过并留待办;人工补推用 --force 绕过此闸门。
  if (!isForce && missing.length > AUTO_PUSH_MAX_BACKLOG) {
    console.log(
      `${C.yellow}⚠️  待推积压 ${missing.length} 个 > 阈值 ${AUTO_PUSH_MAX_BACKLOG}(单 tag 推送需上传历史对象, 速度约 30s/个)${C.reset}`,
    )
    console.log(`${C.dim}   已跳过(不阻塞 commit)。需要远端备份时后台慢速补推:${C.reset}`)
    console.log(
      `${C.dim}   IHUI_TAG_PUSH_CHUNK=20 node scripts/sync-lost-commit-tags.mjs --auto-push --force${C.reset}`,
    )
    console.log(
      `${C.dim}   --force 只绕过本闸门,不会覆盖远端已有且 SHA 不同的 backup/* 与 lost-commit/*。${C.reset}`,
    )
    console.log(
      `${C.dim}   注: 本地 tag 已足以防 git gc 修剪(标签即引用, gc 不会删可达对象); 远端备份仅防本机丢失。${C.reset}`,
    )
    // 写限流标记: 积压未变时后续 commit 直接跳过 ls-remote(再省 10s+)
    writeThrottleStamp(marker, Date.now())
    process.exit(refusal ? 1 : 0)
  }
  // 2026-11-16 根治「必拦项拖垮整批」:非备份族、peel 后非 origin/main 祖先(或对象缺失空壳)的 tag,
  // 推送门按 fail-closed 必拦,且 --atomic 连整批陪葬(chunk1 两连死实证;109 枚空壳 3 小时老病灶同源)。
  // 这些隔离点名(建议归口 lost-commit/* 或器件命名规范化),不拖累可推批次。
  // 备份族本体就是"丢了也要备份"语义(门显式豁免)零触碰。放在积压闸之后:
  // post-commit 快路(超阈值直接退出)绝不承担本筛的 merge-base 开销。
  const ancestryQuarantine = []
  {
    const keep = []
    for (const t of missing) {
      if (isBackupNamespace(t)) { keep.push(t); continue }
      const peeled = localMap.get(t) || ''
      let ancestor = false
      if (peeled) {
        try {
          runGit(['merge-base', '--is-ancestor', peeled, 'origin/main'])
          ancestor = true
        } catch {
          ancestor = false
        }
      }
      if (ancestor) { keep.push(t); continue }
      ancestryQuarantine.push([t, peeled ? '非 origin/main 祖先(推送门必拦)' : 'peel 不到 commit(本地对象缺失)'])
    }
    missing = keep
  }
  // 2026-11-25 立「备份族推送体积闸」:备份族(lost-commit/*、backup/*)按语义跳过血统检查
  // ("丢了也要备份"),但一枚指向旧历史的 tag 会让 origin 一次性新增整条旧历史。
  // 本轮实测:本地 1.73GiB 里 1.6GB 正是 648 枚此类 tag 指向的旧历史,而 origin 全程只有 171MB。
  // 判据 = `git rev-list --objects <peeled> --not --remotes --disk-usage`(Git 2.56 输出纯字节数,
  // 2026-11-25 实测确认),语义即"推这一枚会让远端新增多少字节";单枚超
  // IHUI_TAG_PUSH_MAX_MB(默认 50MB)⇒ 隔离,只留本地 + 走 --bundle-archive 冷归档做远端备份。
  // 取不到体积 ⇒ 同样隔离:§0.3「没判」绝不写成「判过」,失效方向是多要一次定向说明。
  const sizeQuarantine = []
  {
    const maxBytes = envPositiveInt('IHUI_TAG_PUSH_MAX_MB', 50) * 1024 * 1024
    const survivors = []
    for (const t of missing) {
      if (!isBackupNamespace(t)) { survivors.push(t); continue }
      const peeled = localMap.get(t) || ''
      let bytes = null
      if (peeled) {
        try {
          const out = String(
            runGit(['rev-list', '--objects', peeled, '--not', '--remotes', '--disk-usage']),
          ).trim()
          if (/^\d+$/.test(out)) bytes = Number(out)
        } catch {
          bytes = null
        }
      }
      if (bytes === null) {
        sizeQuarantine.push([t, '取不到远端之外增量体积(未判定)'])
        continue
      }
      if (bytes > maxBytes) {
        sizeQuarantine.push([t, `远端之外新增 ${(bytes / 1048576).toFixed(1)}MB > ${(maxBytes / 1048576).toFixed(0)}MB`])
        continue
      }
      survivors.push(t)
    }
    missing = survivors
  }
  if (sizeQuarantine.length > 0) {
    console.log(
      `${C.yellow}🪶 备份族体积闸隔离 ${sizeQuarantine.length} 枚(不推远端;本地 tag 仍防 gc,远端备份走 --bundle-archive):${C.reset} ${sizeQuarantine
        .slice(0, LIST_CAP)
        .map(([t, r]) => `${t}〔${r}〕`)
        .join(', ')}${sizeQuarantine.length > LIST_CAP ? ` …另有 ${sizeQuarantine.length - LIST_CAP} 枚` : ''}`,
    )
    if (missing.length === 0) {
      console.log(`${C.dim}过滤后无可推项,本轮结束。${C.reset}`)
      writeThrottleStamp(marker, Date.now())
      process.exit(refusal ? 1 : 0)
    }
  }
  if (ancestryQuarantine.length > 0) {
    console.log(
      `${C.yellow}⚔ 必拦项已隔离 ${ancestryQuarantine.length} 枚(不拖累本批;建议归口 lost-commit/*、改器件命名或由器件自管远端面):${C.reset} ${ancestryQuarantine
        .slice(0, LIST_CAP)
        .map(([t, r]) => `${t}〔${r}〕`)
        .join(', ')}${ancestryQuarantine.length > LIST_CAP ? ` …另有 ${ancestryQuarantine.length - LIST_CAP} 枚` : ''}`,
    )
    if (missing.length === 0) {
      console.log(`${C.dim}过滤后无可推项(其余全在备份族/链上之外),本轮结束。${C.reset}`)
      writeThrottleStamp(marker, Date.now())
      process.exit(refusal ? 1 : 0)
    }
  }
  if (missing.length <= 20) {
    for (const tag of missing) console.log(`     ${C.cyan}${tag}${C.reset}`)
  } else {
    for (const tag of missing.slice(0, 10)) console.log(`     ${C.cyan}${tag}${C.reset}`)
    console.log(`     ${C.dim}…另有 ${missing.length - 10} 个${C.reset}`)
  }

  if (isDryRun) {
    console.log(`
${C.green}✅ dry-run 完成(未实际 push)${C.reset}`)
    process.exit(refusal ? 1 : 0)
  }

  // 分块 push + 硬超时:任何单块绝不长时间挂起
  let pushed = 0
  let skippedFailures = 0
  const CONTINUE_ON_FAIL = process.env.IHUI_TAG_PUSH_CONTINUE_ON_FAIL === '1'
  const chunks = []
  for (let i = 0; i < missing.length; i += PUSH_CHUNK_SIZE) {
    chunks.push(missing.slice(i, i + PUSH_CHUNK_SIZE))
  }

  for (const [idx, chunk] of chunks.entries()) {
    let argv
    try {
      argv = buildTagPushArgv(chunk)
    } catch (e) {
      console.error(`${C.red}❌ 拒绝推送:${C.reset} ${e?.message ?? e}`)
      process.exit(1)
    }
    console.log(
      `  ${C.dim}[${idx + 1}/${chunks.length}] $ git push --atomic origin <${chunk.length} tags>${C.reset}`,
    )
    try {
      runGit(argv, { timeout: PUSH_TIMEOUT_MS, stdio: ['pipe', 'pipe', 'pipe'] })
      pushed += chunk.length
    } catch (e) {
      // 单块失败不阻断:标记未更新,下次提交会重试该块
      // 2026-09-24 修可观测性:原先只打 e.message(恒为 "Command failed: git push …"),git 给出的
      // 真正原因整段躺在 e.stderr 里 —— 217 枚积压 tag 补推失败多天,输出里一个原因字都没有。
      // 2026-10-11 补另一半:**git push 的逐引用结果("! [remote rejected] …"/"error: failed to
      // push some refs")走的是 stdout**(hook 的提示才在 stderr)。原先只看 e.stderr,于是
      // 屏幕上留下的是钩子那串"全量 typecheck 验证…"的**无关**通知,读起来像"push 门把这次拦了",
      // 而真实原因(例如远端拒绝某个引用)一个字都没露 —— 与 §12f"失效方向是安静"同型:
      // 这不是"报了原因但原因没用",是"报了一份会误导人的原因"。两流并取,stdout 在前。
      // 两流**各取尾部并标注来源**:合并成一串再 slice(-12) 会让后拼的那一流把前一流挤出去
      // (第一版就是这么写的,结果屏幕上仍是钩子那串无关通知,git 的拒绝行一个字没露 ⇒ 修了个
      //  观察性缺陷却产出第二个"会误导人的原因",比原状更糟)。
      const tailOf = (s, n = 6) =>
        String(s ?? '')
          .split(String.fromCharCode(10))
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(-n)
          .join(' | ')
      const outTail = tailOf(e?.stdout)
      const errTail = tailOf(e?.stderr)
      const firstLine = (
        [outTail && `stdout: ${outTail}`, errTail && `stderr: ${errTail}`]
          .filter(Boolean)
          .join(' || ') || String(e?.message ?? e)
      )
        .toString()
        .slice(0, 2400)
      console.error(
        `${C.yellow}⚠️  第 ${idx + 1} 块 push 失败(${chunk.length} 个),下轮重试:${C.reset} ${firstLine}`,
      )
      // 2026-09-24:块是**原子**推送,而"空壳 tag"(历史链里有对象已不存在)是永久失败、重试无意义。
      // 首败即 break 会让排在它后面的可推 tag 永远推不上去 ⇒ 人工/后台可用
      // IHUI_TAG_PUSH_CONTINUE_ON_FAIL=1 逐项越过;钩内(post-commit)仍保持首败即停,不拖慢 commit。
      if (!CONTINUE_ON_FAIL) break
      skippedFailures += chunk.length
    }
  }

  if (skippedFailures) {
    console.log(
      `\n${C.yellow}⚠️  本轮因失败跳过 ${skippedFailures} 个 tag${
        CONTINUE_ON_FAIL ? '(已逐项越过)' : '(首败即停,未再试后续块)'
      }:${C.reset}\n   若原因里是 "fatal: unable to read <sha>" + "remote unpack failed",那是**空壳 tag**` +
        `(历史链里的对象本机已没有)⇒ 重试与换网络都没用,只能按 §29 人工 GC 或从有该对象的仓回补。`,
    )
  }

  if (pushed > 0) {
    writeThrottleStamp(marker, Date.now())
    if (refusal) {
      console.error(
        `${C.red}❌ 已推送 ${pushed} 个远端缺失 tag,但拒绝覆盖上面点名的备份 tag / 危险 ref${C.reset}`,
      )
      process.exit(1)
    }
    console.log(`
${C.green}✅ tag 增量 push 完成:${pushed} 个已同步(本地+远端一致)${C.reset}`)
    process.exit(0)
  }

  if (refusal) process.exit(1)

  console.log(`
${C.yellow}⚠️  无 tag 成功推送(已由限流/超时保护,不阻断 commit)${C.reset}`)
  process.exit(0)
}

function main() {
  if (isHelp) {
    printHelp()
    process.exit(0)
  }

  if (isFetch) {
    fetchMode()
    return
  }

  if (isAutoPush) {
    autoPushMode()
    return
  }

  if (isPrune) {
    pruneRedundantMode()
    return
  }

  if (isBundle) {
    bundleArchiveMode()
    return
  }

  // 默认 check 模式
  checkMode()
}

import { pathToFileURL } from 'node:url'

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

// main() 是同步函数(§22d:同步入口不得写成 main().catch(...) —— 那条链会当场 TypeError)
if (isDirectRun) {
  try {
    main()
  } catch (e) {
    console.error(`${C.red}❌ 脚本执行异常:${C.reset}`, e?.message ?? e)
    console.error(e?.stack ?? '(no stack)')
    process.exit(2)
  }
}

export const __test__ = {
  hasOriginRemote,
  isBackupNamespace,
  diffTagSets,
  diffTagMaps,
  redundantBackupTags,
  reachabilityBatch,
  listLocalTagMap,
  lsRemoteTagMap,
  isDangerousNonBackupRef,
  backupShaConflicts,
  buildTagPushArgv,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
