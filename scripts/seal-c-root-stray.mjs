// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 盘根写歪项封口器。
//
// 要根治的不是"这几个目录",而是它们的**成因**:一批程序(剪映、微信输入法、MSYS 侧工具、
// 各类安装器)用**相对路径**写自己的状态,而它们的进程工作目录恰好是 `C:\` —— 于是
// `common_attachment/`、`persistent_data/`、`tmp/`、`tools/` 直接长在盘根。删掉只会再长回来
// (成因没变),而改它们的代码不可能(第三方闭源)。
//
// 所以这里做的是**载体替换**:把这些名字改道成 junction,指向 §15b 批准的外置根。
// 程序照旧按原路径读写(不报错、不崩、无需改一行它们的代码),内容却落在 D 盘,
// C 盘 footprint 恒为 0。与 §26 的工具态改道同一机制 —— junction 对硬编码路径同样生效。
//
// 用法:
//   node scripts/seal-c-root-stray.mjs --check     只判定,零副作用(守门/巡检用)
//   node scripts/seal-c-root-stray.mjs --dry-run   预演:打印将做什么,不写不删
//   node scripts/seal-c-root-stray.mjs --apply     执行封口 + 清孤儿文件(幂等,可反复跑)
//   node scripts/seal-c-root-stray.mjs --self-test 判据取证(纯函数 + 临时夹具端到端)
//
// 退出码:0 = 全部已封口且无孤儿;1 = 有待处置项(check 模式)或 apply 有失败;2 = 脚本自身异常。
//
// 换机 / 重装后需重跑一次 `--apply`(与 install-console-window-hook.mjs 同一类"每机一次")。

import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, parse, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { countScratchSegments } from './lib/scratch-dir.mjs'
import { requireFlagValue } from './lib/flag-value.mjs'
// 搬完再删源的对账 = 与 §26 改道修复器共用**同一份**内容校验链(守门/台账 G-1018197):
// 此前本工具自己只比"路径清单在不在",配上 cpSync 的 force:false,目标已有同名文件时
// 保留的是目标侧旧字节,而源紧接着就被 rmSync 删掉了。
import { fingerprintTree, diffFingerprint, firstContentMismatch } from './lib/mirror-verify.mjs'
import { makeThunkCasePusher } from './lib/selftest-registrant.mjs'
/**
 * pwsh 的唯一取径。§27/§5b 实测:本机 `pwsh` 常只在绝对路径(C:/Program Files/PowerShell/7),
 * 不在会话 PATH —— 裸 `pwsh.exe` 会 ENOENT,而 setLinkHidden 的 catch 把它与"PowerShell 报错"
 * 折成同一个 false ⇒ 隐藏机制静默失效(Explorer 里那些 junction 又露出来),账面什么都没有。
 * 候选序:env IHUI_PWSH → PS7 标准安装路径 → 裸命令名(有 PATH 的机器/CI 走这条)。
 */
const PWSH_CANDIDATES = [
  ...(process.env.IHUI_PWSH ? [process.env.IHUI_PWSH] : []),
  'C:/Program Files/PowerShell/7/pwsh.exe',
  'pwsh.exe',
]
let pwshBinResolved = null
function pwshBin() {
  if (pwshBinResolved) return pwshBinResolved
  for (const c of PWSH_CANDIDATES) {
    try {
      execFileSync(c, ['-NoProfile', '-NonInteractive', '-Command', 'exit 0'], {
        windowsHide: true,
        timeout: 15000,
        stdio: 'ignore',
      })
      pwshBinResolved = c
      return c
    } catch {}
  }
  pwshBinResolved = PWSH_CANDIDATES[PWSH_CANDIDATES.length - 1]
  return pwshBinResolved
}

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

/**
 * 外置根推导:与 lib/scratch-dir.mjs 同一套(工作树所在盘的 DevEnv),不写死盘符。
 * 之所以不直接 import 那个模块:它只导出夹具出口,没有 DevEnv 根出口。
 *
 * **为什么不能"仓根向上数两级"**(G-345 第④格,2026-09-29 实测):`resolve(REPO,'..','..')`
 * 只有在"工作树恰好挂在盘根下一层"时才凑巧等于盘根;工作树落在两层深的目录里
 * (`X:\a\b\IHUI-AI`,本仓的夹具/次级 worktree 就是这个形态)时它返回 `X:\a`,
 * 于是 `DevEnv` 被推进**别人正在写的父目录** —— 而守门 92 / 备份审计 / 恢复演练都吃这一个出口。
 * 正解是问 `path.parse` 要**根**(它对任何深度都稳定),并按 `scratch-dir.countScratchSegments`
 * (判据只此一份,`lib/gitdir.mjs` 吃的是同一个出口)拒绝"仓本身在夹具里"——那种情况下安静返回一个
 * 落在夹具内的 DevEnv 等于把 §26 唯一批准的临时物落点当成真外置根,错推导必须喊出来而不是被用下去。
 */
export function devEnvRoot(repoRoot = REPO) {
  const override = process.env.IHUI_DEVENV_ROOT
  if (override) return resolve(override)
  if (countScratchSegments(repoRoot) > 0)
    throw new Error(
      `devEnvRoot 拒绝推导:仓库根本身位于 scratch 夹具内(${repoRoot})—— ` +
        `此时"盘根 + DevEnv"会落在夹具里,而 §26 批准的临时物落点与真外置根是两回事。先修调用方的 ROOT 推导,别换路径继续跑。`,
    )
  // 双形态推导(2026-09-30,G-814433 搬迁前置):DevEnv 搬入项目内(<repoRoot>/.DevEnv)后
  // 外置根换了地方;搬迁前老机器仍是 <盘根>/DevEnv。优先项目内形态(存在才选),
  // 否则回落盘根形态 —— 搬迁前后两条机器都不改行为,搬迁本身成为纯 fs 操作。
  const inRepo = join(repoRoot, '.DevEnv')
  if (existsSync(inRepo)) return inRepo
  return join(parse(repoRoot).root, 'DevEnv')
}

/**
 * 封口清单 —— 单一真相源,守门 92 直接 import 本数组,不再抄第二份。
 * target 一律落在 §15b 批准的三个落点内(cache / Temp / tools)。
 */
export const SEALED_DIRS = [
  {
    name: 'common_attachment',
    target: 'cache/c-root-stray/common_attachment',
    owner: '剪映 JianyingPro',
    evidence:
      '盘根文件 attachment_clipflow_cache.json 的键形(task_id/state/algorithm_type/node_infos)与 ' +
      'JianyingPro Drafts/<日期>/common_attachment/attachment_async_tasks.json 同族,且 mtime 与草稿目录名同日',
  },
  {
    name: 'persistent_data',
    target: 'cache/c-root-stray/persistent_data',
    owner: '微信输入法 WeType',
    evidence:
      '同名文件 user_dict_clean_up.bin 在 AppData\\LocalLow\\Tencent\\WeType\\ImeDir\\persistent_data\\ 下' +
      '有一份(内容不同 ⇒ 各写各的,盘根那份是以 C:\\ 为工作目录时写歪的副本)',
  },
  {
    name: 'tmp',
    target: 'Temp/c-root-tmp',
    owner: 'MSYS/安装器约定的 C:\\tmp',
    evidence:
      '实测内容:本仓 8 月几次 git 抢救的文件副本(git-recovery*)、他 IDE 的 tasks 输出、' +
      '一个 skill 安装包。守门 92 因 tmp 在 FOREIGN_ROOT 里而对这里的残骸**完全失明**',
  },
  {
    name: 'tools',
    target: 'tools/c-root-tools',
    owner: '安装器约定的 C:\\tools',
    evidence: '实测内容:OpenSSH-Win64.msi(已装完,sshd 正跑在 C:\\Program Files\\OpenSSH)',
  },
]

/** 一次性孤儿文件:同名组件的在用版本在 System32,盘根这份是安装/解包留下的旧版重复件。 */
export const ORPHAN_FILES = [
  {
    name: 'appverifUI.dll',
    reason:
      'Application Verifier 组件(微软签名)。System32 有在用版且体积/哈希均不同 ⇒ 盘根为旧版孤儿,' +
      '全仓与计划任务对它零引用',
  },
  {
    name: 'vfcompat.dll',
    reason: '同上,FileVersion 10.0.26100.7705 与已装 Windows SDK 同版号;System32 在用版哈希不同',
  },
]

export function pathsFor(entry, root, devEnv) {
  return { link: join(root, entry.name), target: join(devEnv, ...entry.target.split('/')) }
}

/**
 * 第 91 项(2026-11-21):「已实测不可建」台账。
 *
 * 病灶(一手):`common_attachment` / `persistent_data` 两枚在 `C:\` 根建 junction 属**结构性不可达**
 * (本机实测:`symlinkSync` EPERM;`cmd /c mklink /J` 在管理员身份下同样 `Access is denied`;
 * `fsutil reparsepoint query` 亦 `Error 5`)。第 85 项只做到"如实报 EPERM",但下一轮 `--check` 仍把
 * 它们判成 MISSING ⇒ `--apply` 又去建一次 ⇒ 每 30 分钟撞同一面墙,守护日志天天「盘根封口仍有未处置项」。
 * 这不是"这次没成、下次再来",而是同一条 ACL 事实;反复重试只会把一条真的告警淹掉(§12e 恒红门禁令)。
 *
 * 形状:盘上一次**实测失败**才记(不是猜),TTL 到期自动复核(真改了 ACL 就能转成 sealed);
 * 台账读不到 / 形状坏 ⇒ 按空处理 ⇒ 回落旧行为(照常尝试),不拿"读不到"当放行。
 */
const UNREACHABLE_LEDGER = join(REPO, '.ihui-agent', 'state', 'c-root-seal-unreachable.json')
const UNREACHABLE_TTL_MS = 24 * 60 * 60 * 1000
// 台账落点必须可重定向(第 91 项实测教训):自检/镜像测试跑假 root,但**台账落点是真**的,
// 一次夹具里的 EPERM 会写进生产台账 ⇒ 后续用例继承那条"实测不可建"而集体误红(§5 测试隔离)。
// 默认值仍是生产路径,只在显式给了 opts.ledgerPath 或 env 时才改道。
export function defaultLedgerPath() {
  return process.env.IHUI_C_ROOT_SEAL_LEDGER || UNREACHABLE_LEDGER
}

export function readUnreachableLedger(path = UNREACHABLE_LEDGER, nowMs = Date.now()) {
  const out = new Map()
  let raw
  try {
    raw = readFileSync(path, 'utf8')
  } catch {
    return out
  }
  let obj
  try {
    obj = JSON.parse(raw)
  } catch {
    return out
  }
  if (!obj || typeof obj !== 'object') return out
  for (const [name, rec] of Object.entries(obj)) {
    const atMs = Number(rec?.atMs) || 0
    const code = String(rec?.code ?? '')
    if (!atMs || nowMs - atMs > UNREACHABLE_TTL_MS) continue // 过期 ⇒ 当没记过,重新实测
    out.set(name, { atMs, code, at: String(rec?.at ?? new Date(atMs).toISOString()) })
  }
  return out
}

export function recordUnreachable(name, code, path = UNREACHABLE_LEDGER, nowMs = Date.now()) {
  let prev = {}
  try {
    prev = JSON.parse(readFileSync(path, 'utf8')) || {}
  } catch {
    prev = {}
  }
  if (!prev || typeof prev !== 'object') prev = {}
  prev[name] = { atMs: nowMs, at: new Date(nowMs).toISOString(), code: String(code) }
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `${JSON.stringify(prev, null, 2)}\n`)
    return true
  } catch {
    return false
  }
}

export function clearUnreachable(name, path = UNREACHABLE_LEDGER) {
  try {
    const prev = JSON.parse(readFileSync(path, 'utf8')) || {}
    if (!prev || typeof prev !== 'object' || !(name in prev)) return true
    delete prev[name]
    if (Object.keys(prev).length === 0) rmSync(path, { force: true })
    else writeFileSync(path, `${JSON.stringify(prev, null, 2)}\n`)
    return true
  } catch {
    return false
  }
}


/**
 * 封口后给该 junction 的**链接本体**加 Hidden(用户 2026-09-24 拍板:"设隐藏,保留改道")。
 * 必须是**策略而不是手工做一次**:apply 每次都会确保它是隐藏的,否则哪天封口被重建
 * (新链接不带 H)就又在资源管理器里露出来 —— 而"看见了"正是这次动机的起点。
 *
 * ⚠️ 不能用 `attrib +h <junction>`:实测它把 Hidden 设到**目标**那侧,链接本体属性纹丝不动,
 * 而 attrib 回显时又顺着链接读目标 ⇒ 看上去"成功"了(本工具第一版就被这个回显骗过,
 * 结果 4 个 D 盘目标被误隐藏、而 C 盘那 4 个名字一个都没藏住)。
 * 正确设法是 PowerShell 提供器的位或;唯一可信的 oracle 是**父目录枚举**
 * (`Get-ChildItem <父目录> -Force`),因为那正是 Explorer 读的那份目录项属性。
 */
function setLinkHidden(link, wantHidden) {
  const dir = dirname(link)
  const name = basename(link)
  const expr = wantHidden
    ? `$i.Attributes = $i.Attributes -bor [System.IO.FileAttributes]::Hidden`
    : `$i.Attributes = $i.Attributes -band (-bnot [System.IO.FileAttributes]::Hidden)`
  try {
    execFileSync(
      pwshBin(),
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `$i=Get-Item -LiteralPath '${link.replace(/'/g, "''")}' -Force; ${expr}`,
      ],
      { windowsHide: true, timeout: 30000, stdio: 'ignore' },
    )
    // 用自己的视角复核一遍(父目录枚举),不采信"没抛错"
    const listed = execFileSync(
      pwshBin(),
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Get-ChildItem -LiteralPath '${dir.replace(/'/g, "''")}' -Force | Where-Object Name -eq '${name.replace(/'/g, "''")}' | ForEach-Object { $_.Attributes }`,
      ],
      {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 30000,
        /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: [
          'ignore',
          'pipe',
          'pipe',
        ],
      },
    ).trim()
    return wantHidden ? /Hidden/i.test(listed) : !/Hidden/i.test(listed)
  } catch {
    return false
  }
}

/** 父目录枚举(`名字=属性`)—— Explorer 读的就是这份,故作为隐藏与否的唯一 oracle。 */
function parentListing(dir) {
  return execFileSync(
    pwshBin(),
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Get-ChildItem -LiteralPath '${String(dir).replace(/'/g, "''")}' -Force | ForEach-Object { "{0}={1}" -f $_.Name, $_.Attributes }`,
    ],
    {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 30000,
      /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: [
        'ignore',
        'pipe',
        'pipe',
      ],
    },
  )
}

/** 封口后是否给该 junction 加 Hidden 属性(用户 2026-09-24 拍板:"设隐藏,保留改道")。
 *  apply 每次都确保它在位 —— 否则封口被重建(新链接不带 H)就又露出来。 */
function ensureHidden(link, dryRun) {
  if (dryRun) return true
  return setLinkHidden(link, true)
}

/** 父目录枚举结果(`lnk=Hidden, Directory, ReparsePoint` 这种行)→ 该项是否隐藏。纯函数。 */
export function isHiddenInParentListing(lines, name) {
  for (const line of String(lines || '').split(/\r?\n/)) {
    const m = line.match(/^\s*(.+?)\s*=\s*(.+?)\s*$/)
    if (m && m[1].toLowerCase() === String(name).toLowerCase()) return /hidden/i.test(m[2])
  }
  return null
}

/**
 * 纯判据:一个盘根名字当前是什么形态。抽成纯函数是为了让 --self-test 不碰真盘也能钉死它 ——
 * 本工具唯一危险的分支就是"把别人的真目录当链接删"或"对着已有链接再套一层"。
 *
 * 搬迁过渡期双根(2026-10-24 立):G-814433/G-158 把外置根迁入 <repoRoot>/.DevEnv,但该票
 * 执行清单第 2 步(C 盘 junction 重建指向新根)从未执行 —— 现存 C 盘 junction 仍指向
 * 搬迁前旧根(<盘>/DevEnv),而它是 §26 在册批准落点,改道本身合法。此前单目标判据把
 * 这批 junction 永判 FOREIGN-LINK ⇒ 恒红 + 自愈 touch-nothing 死锁(guardian 每轮 ⚠)。
 * 现 acceptableTargets 传"新旧两根"候选,匹配任一即 SEALED;真·别处才 FOREIGN-LINK。
 */
export function classifyEntry({
  exists,
  unreadable,
  isLink,
  linkTarget,
  expectedTarget,
  isDir,
  acceptableTargets,
}) {
  // 第 85 项(2026-11-21):**读不到 ≠ 不存在**。实测 C:\tmp / C:\tools 是既存的 junction,
  // 而本进程 `lstatSync` 对它们抛 EPERM(盘上在、问不到)⇒ 旧写法把它当 MISSING ⇒ apply 去
  // "建"一个已存在的东西(EEXIST)⇒ check 永远报"有待处置",守护每轮喊"需人工看输出"。
  // 未判定必须单独成态:既不记绿,也不触发任何写动作(§0.3 / §0.10)。
  if (unreadable) return 'UNREADABLE'
  if (!exists) return 'MISSING'
  if (isLink) {
    if (!linkTarget) return 'UNREADABLE-LINK'
    const candidates = [
      ...(Array.isArray(acceptableTargets) ? acceptableTargets : []),
      expectedTarget,
    ].filter(Boolean)
    if (candidates.some((c) => resolve(c) === resolve(linkTarget))) return 'SEALED'
    return 'FOREIGN-LINK'
  }
  if (isDir) return 'REAL-DIR'
  return 'REAL-FILE'
}

/** 搬迁过渡期的合法封口根候选:[新根 <repoRoot>/.DevEnv, 旧根 <盘>/DevEnv](去重)。
 *  新根优先(devEnvRoot 同一优先级):自愈真要新建/搬迁时仍落新根;旧根只用于"认账"
 *  —— 判现存 junction 是否合法,绝不往旧根新写。scratch 夹具形态与 devEnvRoot 同拒。 */
export function devEnvTargetRoots(repoRoot = REPO) {
  if (countScratchSegments(repoRoot) > 0)
    throw new Error(
      `devEnvTargetRoots 拒绝推导:仓库根在 scratch 夹具内(${repoRoot})—— 先修调用方 ROOT 推导`,
    )
  const inRepo = join(repoRoot, '.DevEnv')
  const legacy = join(parse(repoRoot).root, 'DevEnv')
  // G-50 收口(2026-10-31):旧根已退役 —— 实体目录删除、备份卷改道 D:\DevEnv、junction 全指仓内。
  // 旧根不存在时不再把它留在候选里:否则 acceptableTargets 永远认一个不存在的落点,
  // "过渡双根"会变成永久双根(devenv-migrate 步骤 6 的判据正是这一格)。
  if (!existsSync(legacy)) return [inRepo]
  return resolve(inRepo) === resolve(legacy) ? [inRepo] : [inRepo, legacy]
}

/** 搬迁过渡期的**按件**根候选(只给根,不拼件):显式 IHUI_DEVENV_ROOT 是强声明(只认它,不越权回落),
 *  否则按 devEnvTargetRoots 的新根→旧根顺序给出所有根。
 *  这是"根在、子树没搬"那类机器的唯一选根出口 —— 调用方不得再各抄一份候选序。
 *  件路径由下面两个出口各拼一次(本函数不拼,否则 join 会叠成 monitor/prometheus/monitor/prometheus)。 */
function devEnvArtifactBaseRoots(repoRoot = REPO, env = process.env) {
  const explicit = String(env.IHUI_DEVENV_ROOT || '').trim()
  if (explicit) return [resolve(explicit)]
  return devEnvTargetRoots(repoRoot)
}

/** 按件选根需要的候选落点序列(按优先级去重)。 */
export function devEnvArtifactCandidates(
  relPath,
  { repoRoot = REPO, env = process.env, roots = null } = {},
) {
  const out = []
  for (const root of roots ?? devEnvArtifactBaseRoots(repoRoot, env)) {
    const p = join(root, relPath)
    const key = resolve(p)
    if (!out.includes(key)) out.push(key)
  }
  return out
}

/** 第一个**真有这个件**的根;全都没有时交回主候选(devEnvRoot),由调用方落未判定并点名。
 *  `roots`/`exists` 可注入 ⇒ §22c 构造面可证,不赌本机此刻是哪一种形态。 */
export function devEnvArtifactRoot(
  relPath,
  { repoRoot = REPO, env = process.env, exists = existsSync, roots = null } = {},
) {
  const candidates = roots ?? devEnvArtifactBaseRoots(repoRoot, env)
  for (const root of candidates) if (exists(join(root, relPath))) return root
  return candidates[0] ?? devEnvRoot(repoRoot)
}

/**
 * 目录指纹(文件数 + 总字节 + 相对路径集)。**枚举本身已收进共用层** —— 这里只是
 * `fingerprintTree` 的投影,留 `{count,bytes,files}` 这个形状是因为巡检报告
 * (`check-c-drive-pollution` 与 `sealedFootprint`)按它消费。
 * 刻意**不**用它做删源前的对账:那个判据要逐文件字节与内容,走的是
 * `diffFingerprint` + `firstContentMismatch`(见 sealOne)。
 * 此前这里是一份自己走树的第二实现,而同样的树在 re-home-junctions 里还有第三份 —— 两份
 * 对"什么算一致"的答案不同,正是这一型让内容差异在账面上完全隐身。
 */
function fingerprint(dir) {
  const tree = fingerprintTree(dir)
  const files = [...tree.keys()].sort()
  let bytes = 0
  for (const size of tree.values()) bytes += size
  return { count: files.length, bytes, files }
}

/**
 * 封一个名字。返回 {action, ok, note}。
 * 硬护栏:① 链接路径不得在仓库树内;② 目标不得落在链接内部;③ 真目录必须先
 * "复制 → 逐文件对账 → 才删源",对账不过就拒绝封口并保留原样(绝不丢数据)。
 */
function sealOne(entry, root, devEnv, dryRun, acceptableRoots = [], unreachable = null, ledgerPath = defaultLedgerPath()) {
  const { link, target } = pathsFor(entry, root, devEnv)
  // 第 91 项:TTL 内的"实测不可建"记录先于任何探测生效 —— 同一条 ACL 事实不该每轮重试一次。
  const recorded = unreachable?.get?.(entry.name)
  if (recorded) {
    const ageMin = Math.round((Date.now() - recorded.atMs) / 60000)
    return {
      action: 'skip',
      ok: false,
      blocked: true,
      state: 'UNREACHABLE',
      note:
        `已实测不可建(${recorded.code} @ ${recorded.at}, ${ageMin}min 前)⇒ 本轮不重试,` +
        `${Math.round(UNREACHABLE_TTL_MS / 3600000)}h 后自动复核;` +
        '处置方向:改 C:\\ 根 ACL 或把该名移出封口清单(不是"再跑一次就会好")',
    }
  }
  let st = null
  // 第 85 项:只把 ENOENT 当"不存在";其余错误码(`EPERM` / `EACCES` / `ENOTDIR` …)一律
  // 记"读不到",绝不拿它去驱动"建一个".现读实测:C:\tmp / C:\tools 是既存 junction,
  // node 侧 lstat 抛 EPERM,而旧写法 st=null ⇒ exists=false ⇒ MISSING ⇒ EEXIST 死循环。
  let unreadable = false
  let unreadableWhy = ''
  try {
    st = lstatSync(link)
  } catch (e) {
    if (e && e.code !== 'ENOENT') {
      unreadable = true
      unreadableWhy = String(e.code || e.message || e)
    }
  }
  let linkTarget = null
  if (st && st.isSymbolicLink()) {
    try {
      linkTarget = readlinkSync(link)
    } catch {
      linkTarget = null
    }
  }
  const state = classifyEntry({
    exists: !!st,
    unreadable,
    isLink: !!st && st.isSymbolicLink(),
    linkTarget,
    expectedTarget: target,
    acceptableTargets: acceptableRoots.map((r) => join(r, ...entry.target.split('/'))),
    isDir: !!st && !st.isSymbolicLink() && st.isDirectory(),
  })

  if (state === 'SEALED') {
    // 已是链接也要确保隐藏属性在位:封口被人重建过(新链接不带 H)就会重新露出来
    const kept = entry.hide === false || dryRun || ensureHidden(link, dryRun)
    if (!dryRun) clearUnreachable(entry.name, ledgerPath) // 第 91 项:真封上了就把旧"不可建"记录销掉
    return {
      action: 'skip',
      ok: kept,
      note: kept ? '已封口' : '已封口,但隐藏属性设置失败(不影响改道)',
      state,
    }
  }
  if (state === 'UNREADABLE')
    return {
      action: 'touch-nothing',
      ok: false,
      // 第 91 项:读不到 ≠ 待处置。它是一份"未判定"(§0.3),再跑一次读数一样 ——
      // 折进 needsAction 就等于把结构性不可判写成恒红,真正会变的那几条被淹掉。
      undetermined: true,
      note: `盘上有这个名、但本进程读不到(lstat ${unreadableWhy})⇒ 不建不删,按未判定(§0.3);处置方向:核实 ACL / 用能读它的身份复核,别对同一路径反复"建"`,
      state,
    }
  if (state === 'UNREADABLE-LINK')
    return {
      action: 'touch-nothing',
      ok: false,
      undetermined: true,
      note: `该名字是指向别处的链接,但目标读不到(${linkTarget ?? '读不到'})⇒ 未判定,不建不删`,
      state,
    }
  if (state === 'FOREIGN-LINK')
    return {
      action: 'touch-nothing',
      ok: false,
      note: `该名字已是指向别处的链接(${linkTarget ?? '读不到'})`,
      state,
    }
  if (state === 'REAL-FILE')
    return {
      action: 'touch-nothing',
      ok: false,
      undetermined: true,
      note: '盘根是个文件而非目录,不猜测意图',
      state,
    }

  // 目标若已存在且非空:只做**合并式**复制,不清目标 —— 目标里可能是上一次封口搬进来的内容。
  if (resolve(target).startsWith(resolve(link) + '\\') || resolve(target) === resolve(link))
    return { action: 'reject', ok: false, note: '目标落在链接内部,会自指', state }

  if (dryRun) {
    return {
      action: state === 'MISSING' ? 'create-link' : 'move-then-link',
      ok: true,
      note:
        state === 'MISSING'
          ? `预演:建 ${target} 并在 ${link} 放 junction`
          : `预演:把 ${link} 内容搬进 ${target}(逐文件对账后删源),再放 junction`,
      state,
    }
  }

  mkdirSync(target, { recursive: true })

  if (state === 'REAL-DIR') {
    try {
      cpSync(link, target, { recursive: true, errorOnExist: false, force: false })
    } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM')
        return { action: 'move', ok: false, note: `复制失败:${e.code || e.message}`, state }
      // EEXIST = 目标里已有同名文件。本工具的语义是"改道",不是"覆盖":保留目标侧现有内容。
      // 但"保留目标侧字节"意味着**源的内容根本没搬过去** —— 所以差异必须被下面的内容闸
      // 拦下来,而不是留给"看一眼路径清单"的对账放过去(那正是 G-1018197 的病灶三段)。
    }
    // 快照取复制**之后**的源:边写边搬的目录里,"复制前的源"与"复制后的目标"可能永远对不上,
    // 而对上又不等于安全 —— 判据必须问"此刻要删掉的那份东西,目标里是否逐字节存在"。
    const srcFp = fingerprintTree(link)
    const dstFp = fingerprintTree(target)
    const d = diffFingerprint(srcFp, dstFp)
    // diffFingerprint(a=src, b=dst) 的方向必须是**现在读一遍实现**而不是凭印象:
    // onlyA = 源有而目标没有(= 真没复制上,绝不能删源);onlyB = 目标多出源没有的东西
    // (= 合法合并形态,目标里可能是上次搬进来的内容或别人的文件,这不构成拒绝理由)。
    if (d.onlyA.length) {
      return {
        action: 'move',
        ok: false,
        note: `复制后目标仍缺 ${d.onlyA.length} 个文件(例 ${d.onlyA.slice(0, 3).join(', ')})⇒ 拒绝删源`,
        state,
      }
    }
    if (d.differ.length) {
      return {
        action: 'move',
        ok: false,
        note:
          `同路径但字节数不同 ${d.differ.length} 个(例 ${d.differ.slice(0, 3).join(', ')})` +
          ' ⇒ 不建 junction、不删源;多半是目标侧已有同名旧文件而 cpSync(force:false) 按定义不覆盖',
        state,
      }
    }
    // 最终内容闸:尺寸全等而内容不同 —— 上一版的对账看不见这一格,而它的下一步就是 rmSync 删源。
    const mismatch = firstContentMismatch(link, target, srcFp, dstFp)
    if (mismatch !== null) {
      return {
        action: 'move',
        ok: false,
        note:
          `尺寸全等而内容不同(首个:${mismatch})⇒ 不建 junction、不删源;` +
          '目标侧那份是别人的字节,源侧这份只存在于源,删掉就是销毁数据',
        state,
      }
    }
    try {
      rmSync(link, { recursive: true, force: true })
    } catch (e) {
      return {
        action: 'unlink-source',
        ok: false,
        note: `源删除失败:${e.code || e.message}(目标内容完好)`,
        state,
      }
    }
  }

  try {
    symlinkSync(target, link, 'junction')
  } catch (e) {
    const code = String(e.code || e.message)
    // 第 85 项(2026-11-21):在 C:\ 根建链接被 OS 拒(`EPERM`)不是"这次没成、下次再来",
    // 本机实测 `cmd /c mklink /J` 在管理员身份下同样 `Access is denied`(#fsutil reparsepoint query
    // 对既有项也 `Error 5`)。把这句落到读数里,人才不会按"重试"去治结构性不可达(§0.10)。
    const structural = code === 'EPERM' || code === 'EACCES'
    // 第 91 项:结构性不可达要**记成事实**,否则下一轮 --check 又判 MISSING、--apply 又撞同一面墙。
    if (structural && !dryRun) recordUnreachable(entry.name, code, ledgerPath)
    return {
      action: 'link',
      ok: false,
      note: structural
        ? `建 junction 失败:${code}(盘根 ACL 拒绝 ⇒ 结构性不可达,重试不会好;处置方向:改 C:\\ 根 ACL,或把该名移出封口清单)`
        : `建 junction 失败:${code}`,
      state,
    }
  }
  // 建完立刻按策略隐藏(用户 2026-09-24 拍板:"设隐藏,保留改道");失败只降级为提示,不算封口失败
  const hidden = entry.hide === false || ensureHidden(link, false)
  clearUnreachable(entry.name, ledgerPath) // 第 91 项:建成了 ⇒ 旧的"不可建"记录不再成立
  return {
    action: 'sealed',
    ok: true,
    note: `${link} → ${target}${hidden ? ' +Hidden' : ' (隐藏属性未设上)'}`,
    state,
  }
}

function removeOrphans(root, dryRun) {
  const out = []
  for (const o of ORPHAN_FILES) {
    const p = join(root, o.name)
    if (!existsSync(p)) {
      out.push({ name: o.name, action: 'skip', ok: true })
      continue
    }
    if (dryRun) {
      out.push({ name: o.name, action: 'delete', ok: true })
      continue
    }
    try {
      rmSync(p, { force: true })
      out.push({ name: o.name, action: 'deleted', ok: true })
    } catch (e) {
      out.push({ name: o.name, action: 'delete', ok: false, note: e.code || e.message })
    }
  }
  return out
}

export function run(opts = {}) {
  // 选项键拼错**必须抛错**:曾经有人(本仓的镜像测试作者,即我)把 `devEnv` 写成 `dev`,
  // 于是默认值生效 = **生产外置根 D:\DevEnv**,夹具内容被真写进 `D:\DevEnv\cache\c-root-stray\*`
  // 而测试照样全绿。静默降级比失败危险得多,这里直接拒。
  const unknown = Object.keys(opts).filter((k) => !['root', 'devEnv', 'mode', 'ledgerPath'].includes(k))
  if (unknown.length)
    throw new Error(`run() 收到不认识的选项:${unknown.join(', ')} —— 会被静默忽略并改用生产外置根`)
  const root = opts.root ?? 'C:'
  const devEnv = opts.devEnv ?? devEnvRoot()
  const mode = opts.mode ?? 'check'
  const ledgerPath = opts.ledgerPath ?? defaultLedgerPath()
  // 第 91 项:先读「已实测不可建」台账(TTL 内才生效;读不到 ⇒ 空表 ⇒ 回落旧行为)
  const unreachable = readUnreachableLedger(ledgerPath)
  const sealed = SEALED_DIRS.map((e) =>
    sealOne(e, root, devEnv, mode !== 'apply', devEnvTargetRoots(), unreachable, ledgerPath),
  )
  const orphans = mode === 'apply' ? removeOrphans(root, false) : probeOrphans(root)
  // blocked = 已实测结构性不可达 ⇒ 不是"待处置"(它没有可执行动作),但仍要在读数里逐条点名。
  const blocked = sealed.filter((s) => s.blocked)
  // undetermined = 本进程读不到 / 形态不可判 ⇒ 同样不是"待处置":再跑一次读数一模一样(§0.3)。
  const undetermined = sealed.filter((s) => s.undetermined)
  const nonActionable = (s) => s.blocked || s.undetermined
  const needsAction =
    sealed.some((s) => !nonActionable(s) && (!s.ok || s.action !== 'skip')) ||
    orphans.some((o) => o.action === 'present')
  return { root, devEnv, sealed, orphans, needsAction, blocked, undetermined }
}

function probeOrphans(root) {
  return ORPHAN_FILES.map((o) => ({
    name: o.name,
    action: existsSync(join(root, o.name)) ? 'present' : 'skip',
    ok: true,
  }))
}

/** 封口目标的实际体积(它们在 D 盘,不在 C —— 守门要如实分开报)。 */
export function sealedFootprint(root, devEnv) {
  return SEALED_DIRS.map((e) => {
    const { target } = pathsFor(e, root, devEnv)
    const fp = fingerprint(target)
    return { name: e.name, target, ...fp }
  })
}

function selfTest() {
  // 第 91 项:整套自检必须活在**自己的台账**里。这是实测出来的:夹具里一次 EPERM 写进生产台账后,
  // 后面所有用例都读到那条"实测不可建"而集体误红 —— 假 root 配真台账 = 测试之间互相污染。
  const prevLedgerEnv = process.env.IHUI_C_ROOT_SEAL_LEDGER
  const selfLedgerDir = join(tmpdir(), `seal-selfledger-${Date.now()}`)
  mkdirSync(selfLedgerDir, { recursive: true })
  process.env.IHUI_C_ROOT_SEAL_LEDGER = join(selfLedgerDir, 'ledger.json')
  const restoreLedgerEnv = () => {
    if (prevLedgerEnv === undefined) delete process.env.IHUI_C_ROOT_SEAL_LEDGER
    else process.env.IHUI_C_ROOT_SEAL_LEDGER = prevLedgerEnv
  }
  const cases = []
  const t = makeThunkCasePusher(cases)
  const eq = (a, b, msg) => {
    if (a !== b) throw new Error(`${msg}: 期望 ${b},实际 ${a}`)
  }

  t('classifyEntry:不存在 → MISSING', () =>
    eq(
      classifyEntry({
        exists: false,
        isLink: false,
        linkTarget: null,
        expectedTarget: 'x',
        isDir: false,
      }),
      'MISSING',
      '形态',
    ),
  )
  t('classifyEntry:指向期望目标 → SEALED', () =>
    eq(
      classifyEntry({
        exists: true,
        isLink: true,
        linkTarget: 'D:\\DevEnv\\Temp\\c-root-tmp',
        expectedTarget: 'D:\\DevEnv\\Temp\\c-root-tmp',
        isDir: false,
      }),
      'SEALED',
      '形态',
    ),
  )
  t('classifyEntry:指向搬迁前旧根形态 → SEALED(过渡期双根认账,2026-10-24)', () =>
    eq(
      classifyEntry({
        exists: true,
        isLink: true,
        linkTarget: 'D:\\DevEnv\\Temp\\c-root-tmp',
        expectedTarget: 'D:\\IHUI-AI\\.DevEnv\\Temp\\c-root-tmp',
        acceptableTargets: [
          'D:\\IHUI-AI\\.DevEnv\\Temp\\c-root-tmp',
          'D:\\DevEnv\\Temp\\c-root-tmp',
        ],
        isDir: false,
      }),
      'SEALED',
      '形态',
    ),
  )
  t('classifyEntry:指向别处 → FOREIGN-LINK(不得当成已封口)', () =>
    eq(
      classifyEntry({
        exists: true,
        isLink: true,
        linkTarget: 'E:\\somewhere',
        expectedTarget: 'D:\\DevEnv\\Temp\\c-root-tmp',
        isDir: false,
      }),
      'FOREIGN-LINK',
      '形态',
    ),
  )
  t('classifyEntry:真目录 → REAL-DIR(会被搬)', () =>
    eq(
      classifyEntry({
        exists: true,
        isLink: false,
        linkTarget: null,
        expectedTarget: 'x',
        isDir: true,
      }),
      'REAL-DIR',
      '形态',
    ),
  )
  t('封口名字表必须是相对名(防止把整盘路径写进 join 而逃逸)', () => {
    for (const e of SEALED_DIRS) {
      if (/[\\/:]/.test(e.name)) throw new Error(`name 必须是单段目录名:${e.name}`)
      if (e.target.startsWith('..')) throw new Error(`target 不得上跳:${e.target}`)
    }
  })

  // —— 端到端:在临时"假盘根"上走一遍真目录改道 ——
  // 夹具必须活到用例**执行完**再清理:用例是登记后统一跑的,若在 try/finally 里删夹具,
  // 执行时路径已不存在 ⇒ 全红且红得莫名其妙(第一版就踩了这个)。
  const scratch = join(devEnvRoot(), 'Temp', 'ihui-scratch')
  mkdirSync(scratch, { recursive: true })
  const fake = join(scratch, `seal-e2e-${Date.now()}`)
  const fakeRoot = join(fake, 'root')
  const fakeDev = join(fake, 'devenv')
  const stray = join(fakeRoot, 'persistent_data')
  const marker = join(stray, 'sub', 'keep.bin')
  mkdirSync(join(stray, 'sub'), { recursive: true })
  writeFileSync(marker, 'must-survive')
  const fakeLedger = join(fake, 'ledger.json')
  const runFake = (mode) => run({ root: fakeRoot, devEnv: fakeDev, mode, ledgerPath: fakeLedger })

  t('dry-run 不改盘:真目录仍在、无链接', () => {
    runFake('dry-run')
    if (!existsSync(stray)) throw new Error('预演把源删了')
    if (lstatSync(stray).isSymbolicLink()) throw new Error('预演建了链接')
  })
  t('check 模式同样零副作用,且必须报出待处置', () => {
    const r = runFake('check')
    if (lstatSync(stray).isSymbolicLink()) throw new Error('check 把盘改了')
    if (!r.needsAction) throw new Error('check 报「无需处理」⇒ 本工具会永远绿灯')
  })
  t('apply 把真目录改道:路径仍可达 + 内容逐文件一致 + 源已变 junction', () => {
    // 把"源侧此刻有什么"先量下来,才配在 apply 之后说"逐文件一致"。
    // 旧写法只读回一个 marker,而 marker 恰好是同名同内容的那种文件 —— cpSync 保留
    // 目标侧旧字节时它同样读得出 'must-survive'(G-1018197 病灶⑤:自检标题承诺内容对账,
    // 实际只验了单个路径)。
    const srcMap = new Map()
    for (const rel of fingerprintTree(stray).keys()) srcMap.set(rel, readFileSync(join(stray, rel)))
    const r = runFake('apply')
    const ent = r.sealed[SEALED_DIRS.findIndex((x) => x.name === 'persistent_data')]
    if (!ent || !ent.ok) throw new Error(`封口失败:${ent && ent.note}`)
    if (!lstatSync(stray).isSymbolicLink()) throw new Error('源没变成 junction')
    if (readFileSync(marker, 'utf8') !== 'must-survive') throw new Error('经路径读不回原内容')
    const dstTree = fingerprintTree(join(fakeDev, 'cache/c-root-stray/persistent_data'))
    if (srcMap.size !== dstTree.size)
      throw new Error(`逐文件对账不闭合:源 ${srcMap.size} 个 / 目标 ${dstTree.size} 个`)
    for (const [rel, buf] of srcMap) {
      const got = readFileSync(join(fakeDev, 'cache/c-root-stray/persistent_data', rel))
      if (!got.equals(buf)) throw new Error(`目标侧 ${rel} 的字节与源不同 ⇒ 改道丢了内容`)
    }
  })

  // —— 内容闸的端到端夹具(G-1018197 三段病灶里最贵的那一段) ——
  // 场景:目标里**已有同名同尺寸、内容不同**的文件。cpSync(force:false) 按定义不覆盖 ⇒
  // 源的内容根本没搬过去;旧对账只看"路径清单",于是下一步 rmSync 会把只存在于源的那份字节删掉。
  const clash = join(scratch, `seal-clash-${Date.now()}`)
  const clashRoot = join(clash, 'root')
  const clashDev = join(clash, 'devenv')
  const clashEntry = SEALED_DIRS.find((e) => e.name === 'common_attachment')
  const clashStray = join(clashRoot, clashEntry.name)
  const clashTarget = pathsFor(clashEntry, clashRoot, clashDev).target
  const mkClash = (dstBytes, srcBytes) => {
    rmSync(clash, { recursive: true, force: true })
    mkdirSync(join(clashStray, 'sub'), { recursive: true })
    mkdirSync(join(clashTarget, 'sub'), { recursive: true })
    writeFileSync(join(clashStray, 'sub', 'dup.bin'), srcBytes)
    writeFileSync(join(clashTarget, 'sub', 'dup.bin'), dstBytes)
  }
  // run().sealed 的条目**没有 name 字段**(sealOne 只返回 {action,ok,note,state}),
  // 按名字 find 会恒得 undefined ⇒ 用例读起来像"闸没生效"而实际是夹具取错了行(与既有的
  // persistent_data 用例同一取法:按 SEALED_DIRS 的下标取)。
  const clashIdx = SEALED_DIRS.indexOf(clashEntry)
  const clashEnt = () => run({ root: clashRoot, devEnv: clashDev, mode: 'apply' }).sealed[clashIdx]
  t('目标已有同名同尺寸而内容不同的文件 ⇒ 拒绝删源,源仍是真目录且字节完好', () => {
    mkClash('BBBBBBBB', 'AAAAAAAA')
    const ent = clashEnt()
    if (!ent || ent.ok || ent.action !== 'move')
      throw new Error(`内容闸没拦住:${ent ? `${ent.action}/${ent.note}` : '该条目不在结果里'}`)
    if (lstatSync(clashStray).isSymbolicLink()) throw new Error('拒绝删源却还是建了 junction')
    const kept = readFileSync(join(clashStray, 'sub', 'dup.bin'), 'utf8')
    if (kept !== 'AAAAAAAA') throw new Error(`源侧内容被改/被删:${JSON.stringify(kept)}`)
  })
  t('目标同名而尺寸不同 ⇒ 同样拒绝(这一格旧对账连"清单齐不齐"都判得出是绿的)', () => {
    mkClash('BBB', 'AAAAAAAA')
    const ent = clashEnt()
    if (!ent || ent.ok) throw new Error(`尺寸闸没生效:${ent && ent.note}`)
    if (readFileSync(join(clashStray, 'sub', 'dup.bin'), 'utf8') !== 'AAAAAAAA')
      throw new Error('源被删了')
  })
  t('合法合并形态不得被闸死:目标多出源没有的文件,只要源的东西都在且逐字节相同,照旧封口', () => {
    mkClash('AAAAAAAA', 'AAAAAAAA')
    writeFileSync(join(clashTarget, 'sub', 'other.bin'), 'belongs-to-target')
    const ent = clashEnt()
    if (!ent || !ent.ok) throw new Error(`正当的合并式改道被拦:${ent && ent.note}`)
    if (!lstatSync(clashStray).isSymbolicLink()) throw new Error('没封口')
    if (readFileSync(join(clashTarget, 'sub', 'other.bin'), 'utf8') !== 'belongs-to-target')
      throw new Error('目标侧原有内容被动了')
  })
  t('幂等:再跑一次 apply 必须只 skip,且不得把链接当目录再搬', () => {
    const r = runFake('apply')
    const bad = r.sealed.filter((s) => s.action !== 'skip')
    if (bad.length)
      throw new Error(`二次运行仍在动:${bad.map((b) => `${b.action}/${b.note}`).join(' , ')}`)
  })
  t('check 在已封口后必须报「无需处理」', () => {
    if (runFake('check').needsAction) throw new Error('已封口仍报待处置 ⇒ 每日巡检会天天红')
  })
  t('隐藏策略:Explorer 的视角(父目录枚举)里链接本体必须带 Hidden,目标侧不得被隐藏', () => {
    const b = join(fake, 'hide-case')
    const r0 = join(b, 'root')
    const d0 = join(b, 'devenv')
    const e = SEALED_DIRS[1]
    const stray = join(r0, e.name)
    mkdirSync(stray, { recursive: true })
    writeFileSync(join(stray, 'keep.txt'), 'through')
    run({ root: r0, devEnv: d0, mode: 'apply' })
    // oracle 必须是父目录枚举。`attrib <链接>` 不能用 —— 它顺着链接读**目标**的属性,
    // 于是"把 Hidden 设到错误的一侧"也会显示成成功(本工具第一版正是这么假通过的)。
    const listed = parentListing(r0)
    if (!isHiddenInParentListing(listed, e.name))
      throw new Error(`链接本体未隐藏,Explorer 仍会显示:${JSON.stringify(listed.trim())}`)
    const target = pathsFor(e, r0, d0).target
    if (isHiddenInParentListing(parentListing(dirname(target)), basename(target)))
      throw new Error('Hidden 落在目标上 ⇒ 藏掉的是 D 盘数据目录,C 盘那个名字照旧可见')
    // 隐藏只该影响浏览,不该影响穿透 —— 这才是"设隐藏会不会弄坏改道"的真正答案
    if (readFileSync(join(stray, 'keep.txt'), 'utf8') !== 'through')
      throw new Error('隐藏后读不回原内容')
    writeFileSync(join(stray, 'w2.txt'), 'ok')
    if (!existsSync(join(target, 'w2.txt'))) throw new Error('隐藏后写入没落到目标 ⇒ 穿透被破坏')
    rmSync(b, { recursive: true, force: true })
  })
  t('isHiddenInParentListing:解析枚举结果;查无此项返回 null(不得当成"未隐藏")', () => {
    const l = 'lnk=Hidden, Directory, ReparsePoint\ntgt=Directory'
    eq(isHiddenInParentListing(l, 'lnk'), true, '链接应判隐藏')
    eq(isHiddenInParentListing(l, 'TGT'), false, '目标应判未隐藏(大小写不敏感)')
    eq(isHiddenInParentListing(l, 'nope'), null, '查无此项必须 null,否则漏报变通过')
  })
  t('删除只断链,不穿透目标(目标内容必须还在)', () => {
    const entry = SEALED_DIRS.find((x) => x.name === 'persistent_data')
    const { target } = pathsFor(entry, fakeRoot, fakeDev)
    rmSync(stray)
    if (!existsSync(join(target, 'sub', 'keep.bin'))) throw new Error('rmSync(link) 穿透删了目标')
  })

  let failed = 0
  for (const c of cases) {
    try {
      c.fn()
      console.log(`  ✔ ${c.name}`)
    } catch (e) {
      failed++
      console.log(`  ✖ ${c.name}\n    ${e?.message ?? e}`)
    }
  }
  rmSync(fake, { recursive: true, force: true })
  rmSync(clash, { recursive: true, force: true })
  // 台账隔离收口:自检期间改写了 env,必须还原 —— 否则同一进程里的后续调用会继承假落点。
  restoreLedgerEnv()
  rmSync(selfLedgerDir, { recursive: true, force: true })
  console.log(`\nseal-c-root-stray 自检:${cases.length - failed}/${cases.length} 通过`)
  return failed ? 1 : 0
}

function main(argv) {
  if (argv.includes('--self-test')) return selfTest()
  const mode = argv.includes('--apply') ? 'apply' : argv.includes('--dry-run') ? 'dry-run' : 'check'
  // G-322(本站 = 本仓**唯一会改盘根结构**的工具):`--root` 缺省是 `'C:'`,`--devenv` 缺省是 devEnvRoot()。
  // 旧写法 `rootIdx >= 0 && argv[rootIdx+1]` 只认"值不以 - 开头的字符串"以外的一切 —— 于是
  // `--apply --root --devenv D:/DevEnv` 这类写法会把默认盘根 C: 当成"调用方指定的根"去**封口**,
  // 而调用方以为自己在验另一块盘;§26 的递归穿透教训说明这种错方向的代价不是一次红,是 D 盘被清空。
  // 判据交单源出口:给了旗标就必须拿到值,否则未判定(不猜根、不把默认档当成"你指定的根")。
  const rootFlag = requireFlagValue(argv, '--root', { noun: '目录' })
  if (rootFlag.error) {
    console.error(`❌ ${rootFlag.error}`)
    return 2
  }
  const root = rootFlag.value ? resolve(rootFlag.value) : 'C:'
  const devFlag = requireFlagValue(argv, '--devenv', { noun: '目录' })
  if (devFlag.error) {
    console.error(`❌ ${devFlag.error}`)
    return 2
  }
  const devEnv = devFlag.value ? resolve(devFlag.value) : devEnvRoot()
  const r = run({ root, devEnv, mode })

  console.log(`盘根写歪项封口 —— 模式 ${mode}(盘根 ${root} → 外置根 ${r.devEnv})`)
  // run() 按 SEALED_DIRS 顺序 map,故下标即身份;不靠 note 文案反查名字。
  r.sealed.forEach((s, i) => {
    // 三档符号:✔ 封好 / • 不可执行(blocked·undetermined)/ ✖ 真的待处置。
    // 把前两类也画成 ✖ 是读数骗人:人看见 ✖ 会以为"再来一次就好",而那正是被禁的失效方向。
    const mark = s.ok ? '✔' : s.blocked || s.undetermined ? '•' : '✖'
    console.log(`  ${mark} ${SEALED_DIRS[i].name.padEnd(18)} [${s.state ?? '-'}→${s.action}] ${s.note}`)
  })
  for (const o of r.orphans) {
    const full = join(root, o.name)
    if (o.action === 'skip') console.log(`  ✔ [skip] ${full} 不在盘根,无需处理`)
    else console.log(`  ${o.ok ? '✔' : '✖'} [${o.action}] ${full}${o.note ? ` (${o.note})` : ''}`)
  }
  if (mode === 'check' && r.needsAction) {
    console.log('\n⇒ 有待处置项。执行:node scripts/seal-c-root-stray.mjs --apply(幂等,可反复跑)')
  }
  if (r.blocked.length) {
    const names = r.sealed
      .map((s, i) => (s.blocked ? SEALED_DIRS[i].name : null))
      .filter(Boolean)
    console.log(
      `\n⇒ 结构性不可达 ${names.length} 处(已实测,本轮不重试,24h 后自动复核):${names.join(' / ')}` +
        '\n   处置方向:改 C:\\ 根 ACL 或把该名移出封口清单 —— 不是"再跑一次就会好"(§0.10)',
    )
  }
  if (r.undetermined.length) {
    const names = r.sealed
      .map((s, i) => (s.undetermined ? `${SEALED_DIRS[i].name}[${s.state}]` : null))
      .filter(Boolean)
    // 与 blocked 分开报:这两类都**没有可执行动作**,但原因不同(一个试过、一个读不到),
    // 混成一条会让人按"改 ACL"去治"读不到",或者把"读不到"当成"又要重试"。
    console.log(
      `\n⇒ 未判定 ${names.length} 处(本进程读不到/形态不可判,不建不删,重跑不会变):${names.join(' / ')}` +
        '\n   处置方向:用能读它的身份复核 ACL 与重解析点;这属于体检口径问题,不是封口动作失败(§0.3)',
    )
  }
  if (mode === 'apply') {
    const fp = sealedFootprint(root, r.devEnv)
    const mb = fp.reduce((s, i) => s + i.bytes, 0) / 1048576
    console.log(
      `\n封口目标实际占用(已在 D 盘,不占 C):${mb.toFixed(2)} MB / ${fp.reduce((s, i) => s + i.count, 0)} 个文件`,
    )
  }
  if (mode === 'check') return r.needsAction ? 1 : 0
  // 第 91 项:blocked / undetermined 都不是失败(前者"实测过、不可达、已记账",后者"读不到、按未判定"),
  // 否则 apply 每次都 return 1 ⇒ 守护天天喊一条结构性事实,并淹掉真告警(§12e)。
  return r.sealed.every((s) => s.ok || s.blocked || s.undetermined) && r.orphans.every((o) => o.ok) ? 0 : 1
}

// `sameFingerprint` 此前在本文件里是**死码**(定义了、除了 __test__ 没人调用),且它比的是
// {count,bytes,files} 这种"路径清单"形状 —— 与共用层那份比 Map<rel,size> 的同名函数**同词不同义**。
// 把两个不同契约挤在同一个名字下正是本仓记过的那一型,所以这里直接摘掉本文件那一份,
// 判据一律走 `./lib/mirror-verify.mjs`。
export const __test__ = {
  classifyEntry,
  fingerprint,
  devEnvRoot,
  devEnvTargetRoots,
  pathsFor,
  readUnreachableLedger,
  recordUnreachable,
  clearUnreachable,
  UNREACHABLE_TTL_MS,
  SEALED_DIRS,
  ORPHAN_FILES,
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
    process.exit(2)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
