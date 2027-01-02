#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * 容器圆角守门 — 防止新增 rounded-full / rounded-pill / 9999px / 50% 用于容器。
 *
 * 依据 AGENTS.md 第 4 节"前端 UI 约束"(强制):任何承载内容或交互的容器
 * (卡片 / 面板 / 按钮 / 输入框 / 弹窗 / 标签条 / 侧栏项 / 操作行 / 列表项 /
 *  气泡 / 工具栏 / 浮层 / 徽章容器 等)一律不得使用纯圆 / 胶囊圆角。
 *  只允许规范圆角档位(唯一真相源 packages/design-tokens/src/radius.js,2026-09-23 起按 web
 *  Tailwind v4 语义统一):rounded-xs(2px)/ rounded-sm(4px)/ rounded-md(6px)/
 *  rounded-lg(8px)/ rounded-xl(12px)/ rounded-2xl(16px)。裸 rounded 与 lg 同值(8px)。
 *  档位引用面由守门 77 scripts/check-radius-single-source.mjs 管,本脚本只管容器纯圆/胶囊。
 *
 * 唯一豁免(仅限非容器装饰元素,不承载主要内容/交互):
 *   1. SwitchPrimitives.Thumb 或 data-[state=checked]:translate-x 上下文(Switch 拇指)
 *   2. 极小尺寸纯装饰状态点(w-2 h-2 / h-1.5 w-1.5 等,<= 8px 装饰)
 *   3. 未读红点底(bg-red-500 + min-w-[16px] h-4 上下文)
 *   4. 进度环 / LoadingSpinner 的 border + animate-spin(纯装饰动画)
 *   ⚠️ 2026-12-17 李总定档「头像框不允许有描边,而且不能是圆形」:原「<img>/<Image>/AvatarImage
 *   头像图片」「Avatar shape=circle」「正方盒自动算真圆」「CSS .avatar 选择器 50%」四条头像豁免
 *   全部移除 —— 头像不再是任何圆形豁免的挡箭牌,命中按违规判。
 *
 * 用法:
 *   node scripts/check-rounded-full.mjs --staged   (pre-commit, 新增违规则 exit 1)
 *   node scripts/check-rounded-full.mjs             (全量扫描 HEAD blob 面，发现违规则 exit 1 阻塞)
 */
import { readFileSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import {
  boxDims,
  constsForLines,
  ownShortSidePx,
  objectDims,
  boxDimsOwn,
  dimsFromText,
  scopeDimTexts,
} from './lib/box-geometry.mjs'
import { radiusLookup, radiusPxInLine } from './lib/radius-tokens.mjs'
import { catBatch, gitRaw, stagedAddedLines } from './lib/face-reader.mjs'
import {
  cacheEnabled,
  captureStdout,
  digestOf,
  readConclusion,
  replayNote,
  writeConclusion,
} from './lib/gate-conclusion-cache.mjs'
import { COLORS as C } from './lib/logger.mjs'
import { makeRootTextReader } from './lib/script-utils.mjs'

const ROOT = process.cwd()
const isStaged = process.argv.includes('--staged')

const SCAN_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.css', '.scss']

import { VIOLATION_PATTERNS, isExempt, isCssExempt } from './lib/rounded-full-rules.mjs'

// collectFiles 已随全量档枚举迁到 git ls-tree HEAD 后失去调用方,故删除(不留 _ 前缀糊 lint)。
function getStagedFiles() {
  try {
    const output = gitRaw(['diff', '--cached', '--name-only', '--diff-filter=ACM'], ROOT)
    return output
      .split('\n')
      .filter(Boolean)
      .filter((f) => SCAN_EXTS.some((e) => f.endsWith(e)))
      .filter((f) => !isExcludedDirName(f.split('/')[0]))
      .map((f) => join(ROOT, f))
      .filter((f) => existsSync(f))
  } catch {
    return []
  }
}

console.log(
  `${C.cyan}${C.bold}[容器圆角守门] 扫描 rounded-full / rounded-pill / 9999px / 50% 违规...${C.reset}`,
)
console.log(
  `${C.dim}规则: AGENTS.md 第 4 节 — 容器/头像禁用纯圆(头像与正经容器无豁免), 仅 Switch/Radio/<=14px 装饰点/红点底/animate-spin 等非容器装饰件可豁免${C.reset}`,
)
console.log(
  `${C.dim}模式: ${isStaged ? 'staged (新增违规阻塞 commit)' : '全量 (warn-only, exit 0)'}${C.reset}`,
)
console.log('')

let files = []
let addedLinesMap = new Map()
/** 全量档的 `(路径 → blob sha)`：结论缓存的输入面指纹就从这份清单出，不另起一次 ls-tree。 */
const faceBlobs = new Map()

if (isStaged) {
  addedLinesMap = stagedAddedLines(ROOT)
  files = getStagedFiles().filter((f) => addedLinesMap.has(f))
  if (files.length === 0) {
    console.log(`${C.green}✅ 暂存区无 .ts/.tsx/.js/.jsx/.css/.scss 变更,跳过${C.reset}`)
    process.exit(0)
  }
} else {
  /**
   * 全量:清单也从**被审面**枚举(`git ls-tree HEAD`),不再 `readdirSync` 磁盘。
   * 实测按磁盘枚举 + 按 HEAD 取内容会撞上 153 个"盘上有、面里没有"的 gitignore 产物
   * (`apps/web/public/vs/*.js`、`tw-check.config.js` 等)⇒ 整门 exit 2 无法判定。
   * 清单与内容必须同面同轮 —— 否则产出的不是"少扫几个文件",而是"这一轮什么都没判"。
   */
  let listing
  try {
    // 枚举同走取材层(§0.4 清单与内容同面同轮;显式 stdio 由 gitRaw 统一提供,免 EBUSY 病窗)。
    // 2026-11-18 提速:改取 `-z` 全档(`<mode> <type> <sha>\t<path>\0`),清单与 blob sha 一次到手 ——
    // 结论缓存要的输入面指纹就是这批 sha,另起一次 `--name-only` 只会白跑一次枚举。
    // 格式解析失败的行直接跳过(取不到 sha ⇒ 该文件不进指纹 ⇒ 缓存键算不出 ⇒ 整门实跑,§0.3)。
    listing = gitRaw(['ls-tree', '-r', '-z', 'HEAD'], ROOT, {
      maxBuffer: 1 << 27,
      timeout: 120000,
    })
  } catch (e) {
    /**
     * git 问不到 ⇒ **"无法判定"**,不是"通过"。旧写法让未捕获异常直接 crash 并把整段
     * 调用栈喷到 stderr(隔离检出/无 .git 的目录实测如此),而崩溃在账面与"扫过且干净"
     * 长得很像 —— 调用方只看退出码就会把一次没判当成一次通过。口径同守门 77/94/99/101。
     */
    console.error(`⚠️ 无法判定:全量档枚举取不到(本目录不在可判定的 git 提交面内)`)
    console.error(`   原因:${String(e?.stderr || e?.message || e).split('\n')[0]}`)
    console.error(`   这不是"通过",也不是"没有胶囊" —— 请在被审面(有 HEAD 的检出)里重跑。`)
    process.exit(2)
  }
  for (const rec of listing.split('\u0000')) {
    if (!rec) continue
    const tab = rec.indexOf('\t')
    if (tab < 0) continue
    const meta = rec.slice(0, tab).split(' ')
    if (meta.length < 3) continue
    faceBlobs.set(rec.slice(tab + 1), meta[2])
  }
  files = [...faceBlobs.keys()]
    .filter((p) => /^(apps|packages)\//.test(p))
    .filter((p) => SCAN_EXTS.some((e) => p.endsWith(e)))
    .filter((p) => !p.split('/').some((seg) => isExcludedDirName(seg)))
    .map((p) => join(ROOT, p))
}

/**
 * 内容一律从**被审面**取(全量 = HEAD blob,`--staged` = 索引 blob),不再 `readFileSync` 磁盘:
 * 共享工作树常年滞后 HEAD,按磁盘判会在"恒红"与"假绿"之间来回跳(守门 77/83/118 同一条口径);
 * 更要紧的是 `--staged` 判的是**将要提交的那份内容**,磁盘上别人未提交的半编辑态不该替它背锅。
 * 清单与内容同面同轮:一次 catBatch 读满,不得"清单来自盘、内容来自 git"。
 */
const facePrefix = isStaged ? ':' : 'HEAD:'
const isWorktree = process.argv.includes('--worktree')
const safeRead = makeRootTextReader(ROOT)
/**
 * `--worktree` 只是**人工逃生舱**(与守门 77 / 83 / 118 同一约定):要证明"刚写下去的标记真被
 * 读到"而没有别的通道 —— 全量档判 HEAD、暂存档只看新增行,两者都看不见"未提交但对已有行的
 * 上方新增注释"这一格。它绝不进提交链。
 */
const relPaths = files
  .map((f) => relative(ROOT, f).replace(/\\/g, '/'))
  .filter((p) => (isStaged || isWorktree ? true : !p.startsWith('apps/web/public/vs/')))
/**
 * 测试/规范面排除:`expect(cls).not.toContain('rounded-full')` 是**门在执行自己那条规矩**,
 * 不是界面有胶囊。实测 33 处"违规"里 11 处(33%)是这一类 —— 一座会把自己立规矩的动作判成
 * 违规的门,读数没人敢信,也就没人去修真的那批。口径同守门 70 / 102。
 * 排除必须**如实报数**,静默排除与看不见在账面上同形。
 */
const isTestPath = (p) =>
  /(^|\/)(tests?|__tests__|e2e)(\/|$)/.test(p) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(p)
/**
 * 离线兜底页快照不是产品源码:apps/desktop/src-tauri/offline/** 是 Tailwind 编译后的
 * 构建生成物(offline/source/shell.css、offline/index.html)。2027-01-01 刷新快照后,
 * 编译产物原样带出 `.rounded-full{border-radius:2147483647px}` 与
 * `.\!rounded-full{border-radius:2147483647px!important}` 的工具类定义,被本门
 * 当成"容器胶囊"误报 1 处(行 1:1 整份 minified CSS 是一行,尺子量不到盒形)。
 * 与 no-glass-scan / check-no-divider 对 offline 快照的豁免口径一致:扫描面排除并如实报数。
 */
const isGeneratedSnapshotPath = (p) => p.startsWith('apps/desktop/src-tauri/offline/')
const keptRel = []
let skippedTestFiles = 0
let skippedSnapshotFiles = 0
for (const p of relPaths) {
  if (isTestPath(p)) {
    skippedTestFiles++
    continue
  }
  if (isGeneratedSnapshotPath(p)) {
    skippedSnapshotFiles++
    continue
  }
  keptRel.push(p)
}
// catBatch 在取面超时 / 派生失败时会**抛**(face-reader 的 BATCH_TIMEOUT)。此前未捕获 ⇒ 进程以
// rc=1 退出,而落地器把 blocking 门的 rc=1 记成"判红" ⇒ 一次取面超时冒充成"规则违规"。
// §0.3:取不到输入是**未判定**(exit 2),不是红也不是绿。这里兜住异常转成空表,让下面既有的
// undetermined 分支统一判 2,出口不新增第二套判据。

/**
 * 判据指纹：本门脚本 + 它 import 的判定库 + 圆角档位表。
 * 取**正在执行的这份内容**(工作树版)而不是 HEAD blob：runner 允许用 worktree 门体在跑,
 * 那一份才是这一轮真正生效的判据;判据一改 ⇒ 指纹变 ⇒ 缓存键变 ⇒ 绝不可能回放旧规矩的绿。
 * 任一读不到 ⇒ null ⇒ 不查也不写缓存(实跑),失效方向恒为"多跑一次"(§0.3/§0.10)。
 */
function judgeFingerprint() {
  try {
    return digestOf([
      readFileSync(fileURLToPath(import.meta.url), 'utf8'),
      readFileSync(join(ROOT, 'scripts/lib/face-reader.mjs'), 'utf8'),
      readFileSync(join(ROOT, 'scripts/lib/exclude-dirs.mjs'), 'utf8'),
      readFileSync(join(ROOT, 'scripts/lib/radius-tokens.mjs'), 'utf8'),
      readFileSync(join(ROOT, 'scripts/lib/box-geometry.mjs'), 'utf8'),
      readFileSync(join(ROOT, 'scripts/lib/gate-conclusion-cache.mjs'), 'utf8'),
      readFileSync(join(ROOT, 'packages/design-tokens/src/radius.js'), 'utf8'),
    ])
  } catch {
    return null
  }
}

/**
 * 结论缓存只在**全量档**启用(`--staged` / `--worktree` 一律实跑):
 * - `--staged` 是 blocking 面且只判新增行(几十个文件、亚秒级),缓存它只有风险没有收益;
 * - `--worktree` 是人工逃生舱,判的就是"刚写下去的那份",绝不能回放。
 * 全量档本身是 warn-only(exit 0,不阻塞提交),回放偏差的最坏后果是"少报几处存量计数",
 * 而新增面由 staged 档独立判 —— 这条安全边界就是它敢缓存的前提。
 */
const conclusionKey =
  !isStaged && !isWorktree && cacheEnabled()
    ? (() => {
        const fp = judgeFingerprint()
        if (!fp) return null
        let missing = 0
        const entries = [...keptRel]
          .sort()
          .map((p) => {
            const sha = faceBlobs.get(p)
            if (!sha) missing++
            return `${p}:${sha || '?'}`
          })
        // 有一个文件取不到 blob sha ⇒ 键算不全 ⇒ 退化为实跑(不猜,也不写半截键)
        if (missing > 0) return null
        return digestOf(['rounded-full:full:v1', fp, keptRel.length, ...entries])
      })()
    : null

if (conclusionKey) {
  const cached = readConclusion(ROOT, 'check-rounded-full')
  if (cached && cached.key === conclusionKey) {
    console.log(replayNote(cached, conclusionKey))
    for (const l of cached.lines) console.log(l)
    process.exit(cached.exitCode)
  }
  // 未命中 ⇒ 把这一段起的全部输出收进缓冲,退出码定下来时连结论一起落盘(原子写,写坏不影响退出码)
  const cap = captureStdout()
  process.on('exit', (code) => {
    try {
      cap.restore()
    } catch {
      /* 还原失败不许改退出码 */
    }
    if (cap.lines.length > 0)
      writeConclusion(ROOT, 'check-rounded-full', {
        key: conclusionKey,
        exitCode: Number.isFinite(code) ? code : 0,
        lines: cap.lines,
        note: 'full-face',
      })
  })
}

let got
try {
  got = isWorktree
    ? new Map(keptRel.map((p) => [facePrefix + p, safeRead(p)]))
    : catBatch(
        ROOT,
        keptRel.map((p) => facePrefix + p),
        { maxBuffer: 1 << 28 },
      )
} catch (e) {
  console.error(
    `${C.red}⚠️  取面失败(${String(e?.message || e).slice(0, 140)})⇒ ${keptRel.length} 个文件全部按未判定处理${C.reset}`,
  )
  got = new Map()
}
const undetermined = []
const contents = []
for (const p of keptRel) {
  const t = got.get(facePrefix + p)
  if (t === null || t === undefined) {
    undetermined.push(p)
    contents.push(null)
  } else contents.push(t)
}
if (isWorktree)
  console.log(`${C.yellow}⚠ 人工档 --worktree:判的是磁盘副本,不是 HEAD/索引 —— 只用于自验标记是否被读到,不得进提交链${C.reset}`)
if (undetermined.length) {
  console.log(
    `${C.red}❌ ${facePrefix === 'HEAD:' ? 'HEAD' : '索引'}面取不到 ${undetermined.length} 个文件 ⇒ 无法判定(不记绿也不记红):${undetermined.slice(0, 5).join(', ')}${undetermined.length > 5 ? ' …' : ''}${C.reset}`,
  )
  process.exit(2)
}

let totalViolations = 0
/**
 * C2 需要的档位表 —— 与守门 77 / 128 / 150 同一份 `radius.js`(经 `radiusLookup` 展开成
 * 档名与 `role:<角色>` 两类键)。取不到 ⇒ **整门无法判定**:少了表就是"这一维没判",
 * 而门继续对其它四种写法报绿,账面与"扫过且干净"同形。
 */
const TABLE_REL = 'packages/design-tokens/src/radius.js'
const tableSrc = isWorktree
  ? safeRead(TABLE_REL)
  : catBatch(ROOT, [facePrefix + TABLE_REL], { maxBuffer: 1 << 26 }).get(facePrefix + TABLE_REL)
const RADIUS_TABLE = tableSrc ? radiusLookup(tableSrc) : null
if (!RADIUS_TABLE) {
  /**
   * 表取不到 ⇒ **C2 那一维未判定**,但本门主判据(`rounded-full` / `pill` / `9999px` / `50%`)
   * 与它无关,照旧判 —— 因为 C2 现在只报名不判红,为一维报数而让整门 exit 2 会把"其实判过了"
   * 也一起抹掉(镜像夹具就是被这一条打成 17 例红的:夹具里没有档位表)。
   * 若哪天 C2 升级成判据,这里必须同时升成 exit 2 —— 判红用的输入取不到,不配出任何结论。
   */
  console.log(`${C.yellow}⚠ C2 未判定:${facePrefix === 'HEAD:' ? 'HEAD' : '索引'}面取不到档位表 ${TABLE_REL}(其余四判据照判)${C.reset}`)
}
const fileReports = []
/**
 * C2 的三个计数(**只报名,不判红** —— 判红在守门 150,那里才量得出"这是哪一类元素"):
 * 正方真圆(允许的形态)/ 半径取到短边一半的宽扁盒 / 量不到。
 */
const c2 = { circle: 0, capsule: 0, undetermined: 0, tierChecked: 0 }

/**
 * C7 的上限 = **档位表里的最大档**(2xl = 16px),与守门 77 的 B9 同一个来源、同一条口径:
 * 抄一份 `16` 进来,档位表一改本门就对着旧表打分(AGENTS §4 圆角条记过这一型)。
 * 表取不到 ⇒ 本维**判不出**,由下面 `capUndetermined` 逐条计入报名 —— 不得退化成"没有超标"。
 */
const MAX_CAP = RADIUS_TABLE
  ? Math.max(
      ...Object.entries(RADIUS_TABLE)
        .filter(([k]) => !k.startsWith('role:'))
        .map(([, v]) => v)
        .filter((n) => Number.isFinite(n)),
    )
  : null
const c7 = { breached: 0, unknown: 0, unknownList: [] }
/**
 * 全圆写法在一行上的等效半径(px)。刻意**只判本门自己那一族**(`rounded-full` / `rounded-pill` /
 * `9999px` / `50%`),数值与档位形态的圆角由守门 77 的 B9 判 —— 同一笔债两道门各计一次,
 * 两份基线就会互相顶掉(守门 83 为这条写过明文),所以这里不接 `radiusPxInLine`。
 *
 * **盒形只能取自这一行自己**,不得用 `boxDims`(它的窗口向后 6 行、向前 2 行是刻意放宽给
 * "本门主判据"的口径,那条判据宁宽不漏)。上限是一条**判红**判据,拿邻居的尺寸判在自己盒上
 * 就是假阳:今天实测同一枚 `w-2.5 h-2.5`(10×10,等效半径 5px)的红点,被窗口里邻行的
 * `w-[88rpx]` 头像顶成 44×44 ⇒ 等效 22px 被判红。假阳的代价从来不是"多一条红",
 * 是逼人把一颗本来正确的圆改方。顺序:① 本行文本 ② 本对象作用域(CSS 规则块 / StyleSheet
 * 里的 `width/height` 常在邻行)③ 都没有 ⇒ 未判定报名,绝不读成"没超标"。
 * @returns {{value: number|null, unknown: boolean}}
 */
function capOfFullCircle(line, lines, idx) {
  /**
   * 两种书写面都要认,否则"把这一族交给本门"就等于把它交给一台看不见它的尺子:
   * 类名/CSS 侧写 `rounded-full` / `border-radius: 50%`,RN StyleSheet 侧写
   * `borderRadius: '50%'`(守门 77 的 B9 原来判的就是这一支,本条接手后必须同形覆盖)。
   */
  const full =
    /rounded-(?:full|pill)\b/.test(line) ||
    /border-?radius\s*:\s*(?:['"])?9999px/i.test(line) ||
    /\bborderRadius\s*:\s*['"]9999px['"]/i.test(line)
  const pct = /border-?radius\s*:\s*['"]?50%['"]?/i.test(line) || /\bborderRadius\s*:\s*['"]50%['"]/.test(line)
  if (!full && !pct) return { value: null, unknown: false }
  /** 注释行不参与判定:门在自己解释自己的散文里写 `rounded-full`,那是说明不是取用(守门 131 同型)。 */
  if (/^\s*(?:\/\/|\/\*|\*|\{\/\*|<!--)/.test(line)) return { value: null, unknown: false }
  const short = ownShortSidePx(lines, idx)
  if (short === null) return { value: null, unknown: true }
  // 全圆写的就是"半径 = 短边一半"(CSS 会把半径夹到半边,9999px 与 50% 在渲染上同值)。
  return { value: short / 2, unknown: false }
}
/**
 * **正圆豁免的证据**(2026-11-04 用户裁定):全圆写法(`rounded-full` / `pill` / `50%` / `9999px`)
 * 的等效半径恒为短边一半,所以"这是不是正圆"只差一条证据 —— **该处这个盒能不能证成宽 = 高**。
 * 证明**只取归属明确的那一份**,按三档就地收窄(取材面与 `lib/box-geometry` 的 `ownShortSidePx` 同源):
 *  ① 本行自己写下的尺寸(单行 JSX 的 `w-10 h-10` / 单行 CSS 声明);
 *  ② 该元素**自己的属性区**(跨行 `className`/`style`,要求开标签闭合可确定);
 *  ③ 本对象作用域(RN StyleSheet 条目 / CSS 规则块 —— 尺寸常与半径写在同一个对象里)。
 * ②有结论就到此为止:读出不等于,就**不**再向外层的对象作用域借尺寸 —— 函数体里另一枚方盒
 * 不能替这一枚胶囊作证。④ 字面口径兜底(与守门 77 的 `circleVerdict` / `isHalfOfDeclaredSide`
 * 同一份证据):同一对象里两条边写成**同一个字面**(如 `width/height: rnGeometry.fabBox`),
 * 不依赖数值解析与单位折算。
 * 量不全 / 宽高不等 / 解不出等值关系 ⇒ 不豁免(宁可不豁免,也不把"任意表达式"放过)。
 * @returns {number} >0 = 可证正圆(值为边长);0 = 不豁免
 */
function provenSquarePx(line, lines, idx) {
  const c = constsForLines(lines)
  /** 两条边都量到 ⇒ 同值返回边长、不等返回 0;缺一条边 ⇒ -1(允许继续向外找) */
  const judge = (d) => (d.w > 0 && d.h > 0 ? (d.w === d.h ? d.w : 0) : -1)
  const direct = judge(dimsFromText(String(lines[idx] ?? ''), c))
  if (direct >= 0) return direct
  if (/<[A-Za-z][\w.]*/.test(line) || /\b(?:className|style)\s*=/.test(line)) {
    const own = boxDimsOwn(lines, idx, c)
    return own.confident ? Math.max(0, judge(own)) : 0
  }
  const byObject = judge(objectDims(lines, idx, c))
  if (byObject >= 0) return byObject
  const sides = scopeDimTexts(lines, idx)
  return sides.length >= 2 && new Set(sides).size === 1 ? 1 : 0
}
const checkCap = (line, lines, idx) => {
  if (MAX_CAP === null) return false
  const { value } = capOfFullCircle(line, lines, idx)
  if (value === null) return false
  /**
   * 正圆不属于"圆角过大"的定档约束:几何可证的正圆在任何边长下都不是"过大的圆角",
   * 它本来就是圆的形状本身。非正方(胶囊/卡片上的 9999px)照旧判上限。MAX_CAP 不动。
   */
  if (provenSquarePx(line, lines, idx) > 0) return false
  return value > MAX_CAP
}
const capUndetermined = (line, lines, idx) => {
  const { value, unknown } = capOfFullCircle(line, lines, idx)
  if (!unknown) return false
  /** 已有"它是正圆"结论的站点不是尺子的盲区,不进未判定账(与 checkCap 同一份证明)。 */
  if (provenSquarePx(line, lines, idx) > 0) return false
  return !(MAX_CAP !== null && value !== null && value > MAX_CAP)
}

for (let fi = 0; fi < keptRel.length; fi++) {
  const rel = keptRel[fi]
  const file = files[relPaths.indexOf(rel)]
  const src = contents[fi]
  const lines = src.split('\n')
  const findings = []

  lines.forEach((line, idx) => {
    const lineNumber = idx + 1
    // staged 模式只检查新增行
    if (isStaged) {
      const allowed = addedLinesMap.get(file)
      if (!allowed || !allowed.has(lineNumber)) return
    }
/**
 * C7 · **圆角上限**(2026-09-29 用户定档:任何圆角半径不得超过档位表最大档 2xl = 16px,
 * 圆形头像 / 圆形图标底板不再豁免)。必须排在**所有豁免通道之前**:下面那些豁免族放行的是
 * "这颗圆是不是有正当用途",而"半径过大"与用途无关 —— 48dp 头像上的 `rounded-full` 等效半径
 * 24px,按旧口径会被"Avatar 豁免"整条放走,那正是本次要清掉的一族。
 *
 * **射程分工(一台尺子只量一段,同一枚站点不得两处计数)**:
 *  - 本门判**全圆写法**的等效半径 —— `rounded-full` / `rounded-pill` / `border-radius: 50%` /
 *    `9999px` / RN `borderRadius: '50%'`。这一族原来在本门是**免检**的(正方盒就当几何真圆放行),
 *    所以 48dp 头像这类"半径 24px"完全不在任何上限判据的射程里,本次接上。
 *  - **写死数字**那一族(StyleSheet `borderRadius: 24`、CSS `border-radius: 24px`、
 *    `rounded-[24px]`)由守门 77 判 —— 那才是"绕档位表写死数字"的归属门(B1/B3/B4,上限是 B9)。
 * **量不到盒形 ⇒ 计未判定并报名,绝不读成"没超标"**(与本仓"把没判写成判过了"那条禁令同形)。
 */
    if (checkCap(line, lines, idx)) {
      c7.breached++
      findings.push({
        line: lineNumber,
        col: 1,
        label: `圆角超过上限 ${MAX_CAP}px —— 项目定档不允许圆角过大(圆形头像/图标底板不豁免),改取 ≤2xl 的档`,
        snippet: line.trim().slice(0, 140),
      })
      return
    }
    if (capUndetermined(line, lines, idx)) {
      c7.unknown++
      c7.unknownList.push({
        file: relative(ROOT, file).replace(/\\/g, '/'),
        line: lineNumber,
        snippet: line.trim().slice(0, 120),
      })
    }
    if (isExempt(line, file, lines, idx)) return
    if (isCssExempt(lines, idx, file)) return
    /**
     * **不再查标记**(用户 2026-09-27:「不允许有任何豁免 本项目就是不允许有胶囊型」)。
     * 这里曾经是第二条免检通道(与 isExempt 里那条同族),专门放行"radius-exempt: 原因"
     * 写在同行或上一行的站点 —— 排障实测:同一枚宽扁胶囊,不带注释判红、带注释判绿。
     * 判据现在只认形状量算:方形盒 = 正圆(允许的形态),宽扁盒 = 胶囊(无出路)。
     */
    for (const { re, label } of VIOLATION_PATTERNS) {
      const m = re.exec(line)
      if (m) {
        findings.push({
          line: lineNumber,
          col: m.index + 1,
          label,
          snippet: line.trim().slice(0, 140),
        })
      }
    }
    /**
     * C2 · 档位半径取到短边一半 = 与胶囊同形(票⑲ 登记的那格"没有判据",本条补上)。
     * 上面那四条只认 `rounded-full` / `9999px` / `50%` 这类**显式全圆**写法,而真实站点是把
     * 档位表里的最大档取到一个矮盒上:`height: 32` + `rnRadius['2xl']`(=16) 在屏幕上就是一枚
     * 药丸,账面却一条"全圆"字样都没有。三处已入库站点就是这么活着并挂着豁免标记的。
     * 判据只认几何量算(与旧那条 `radius-exempt` 免检通道同一条理由:**标记不是出路**),
     * 量不到宽高 ⇒ 计入"未判定"并如实报数,绝不静默算通过。
     */
    if (VIOLATION_PATTERNS.some(({ re }) => re.test(line))) return
    if (!RADIUS_TABLE) return
    const radii = radiusPxInLine(line, RADIUS_TABLE, constsForLines(lines))
    if (!radii.length) return
    c2.tierChecked++
    const dims = boxDims(lines, idx)
    const short = Math.min(dims.w || Infinity, dims.h || Infinity)
    const r = Math.max(...radii)
    if (!Number.isFinite(short) || short === Infinity) {
      c2.undetermined++
      return
    }
    if (r < short / 2) return
    if (dims.shape === 'square') c2.circle++
    else if (dims.shape === 'wide') c2.capsule++
    else c2.undetermined++
  })

  if (findings.length > 0) {
    totalViolations += findings.length
    fileReports.push({ file: relative(ROOT, file), findings })
  }
}

console.log(
  `${C.dim}  C2 档位半径 vs 盒形(只报名,问责在守门 150):量得出的取用 ${c2.tierChecked} 处 ⇒ 正方真圆(允许形态)${c2.circle} / ` +
    `半径≥短边一半的宽扁盒 ${c2.capsule} / 量不到 ${c2.undetermined}${C.reset}`,
)
console.log(
  `${C.dim}  本门不据此判红的理由:"胶囊"是**角色件**的错档(输入框/按钮/徽章取了半高半径),而按几何量还会` +
    `把 4px 骨架条、进度条这类无角色证据的装饰线段一起卷进来,并对 StyleSheet 对象 blead 邻行尺寸` +
    `(实测把 8×8 圆点量成 40×8)。类别由守门 150 五级证据判,形状由本门判 — 两台尺子各量一段。${C.reset}`,
)
console.log(
  `${C.dim}  C7 半径上限(档位表最大档 = ${MAX_CAP === null ? '未取到表 ⇒ 本维未判定' : `${MAX_CAP}px`}):` +
    `超标 ${c7.breached} 处(已计入违规) / 全圆写法但量不到自己那个盒 ${c7.unknown} 处 —— ` +
    `后者**不是"没超标"**,是把尺寸写在别的行或动态类名里,尺子看不见(报数不静默)。${C.reset}`,
)
/**
 * **未判定必须报名,不得只报数**(2026-09-29):一个计数无法被下一个人清偿 —— 他既不知道该看哪个文件,
 * 也无法证明这一格后来是被修好了还是被尺子漏掉了。门 128 的"射程边界必须报名"是同一条规矩。
 * 报名只给"文件:行 + 原文 + 为什么量不到",不改判定、不改退出码。
 */
if (c7.unknownList.length > 0) {
  console.log(
    `${C.dim}  ⚠ C7 未判定逐条 ${c7.unknownList.length} 处(出路只有一条:把盒尺寸写进同一作用域,` +
      `让尺子量得到 —— 不是给站点补标记):${C.reset}`,
  )
  for (const u of c7.unknownList) {
    console.log(`${C.dim}     ${u.file}:${u.line}  「${u.snippet}」${C.reset}`)
  }
}
console.log(`${C.bold}扫描结果:${C.reset}`)
console.log(`  扫描文件: ${files.length} 个`)
console.log(`  违规数:   ${totalViolations} 处`)
console.log(
  `${C.dim}  已排除:   测试/规范面 ${skippedTestFiles} 个文件(门在测试里的反向断言不是界面有胶囊)、` +
    `离线兜底生成快照 ${skippedSnapshotFiles} 个文件(构建产物不是产品源码)、` +
    `构建/取证副本目录见 lib/exclude-dirs${C.reset}`,
)
console.log('')

if (totalViolations === 0) {
  console.log(
    `${C.green}${C.bold}✅ 容器圆角守门通过${C.reset}`,
  )
  process.exit(0)
}

console.log(`${C.red}${C.bold}❌ 发现 ${totalViolations} 处违规:${C.reset}`)
console.log('')
for (const { file, findings } of fileReports) {
  console.log(`${C.red}${file}${C.reset}`)
  for (const f of findings) {
    console.log(
      `  ${C.dim}行 ${f.line}:${f.col}${C.reset} ${C.red}[${f.label}]${C.reset} ${f.snippet}`,
    )
  }
  console.log('')
}
console.log(`${C.dim}修复方法:${C.reset}`)
/**
 * 档位数字**从 radius.js 现读**,不得写死在这里:本行曾长期写着 `rounded-sm(2px) / rounded(4px)`,
 * 而 2026-09-23 档位表收口把 sm 改成 4px、裸 rounded 改成 8px —— 门自己的修复提示在教一套已作废的
 * 数字,照它改就偏一档。头注写对了、提示没跟着改,正是 AGENTS §4 记过的"散文与判据两边一起漏"那一型。
 */
let tierHint = 'rounded-xs / sm / md / lg / xl / 2xl(取值见 packages/design-tokens/src/radius.js)'
try {
  const { radiusLookup } = await import('./lib/radius-tokens.mjs')
  const t = radiusLookup(readFileSync(join(ROOT, 'packages/design-tokens/src/radius.js'), 'utf8'))
  if (t)
    tierHint = ['xs', 'sm', 'md', 'lg', 'xl', '2xl']
      .map((s) => `rounded-${s}(${t[s]}px)`)
      .join(' / ')
} catch {
  /* 取不到表就用档名列(不改判据,只改提示;静默降级不得影响退出码) */
}
console.log(`  1. 容器改用规范圆角: ${tierHint}`)
console.log(
  `     哪类元素取哪档见 radius.js 的 RADIUS_ROLES(卡片 = lg);胶囊/正圆容器一律不得用 rounded-full 表达`,
)
console.log(
  `  2. 确认是否属于非容器装饰豁免(Switch/Radio/<=14px 装饰点/红点底/animate-spin 加载环);头像与容器一律不豁免,请改规范圆角`,
)
console.log(
  `  3. 详细规则见 AGENTS.md 第 4 节"前端 UI 约束"`,
)
console.log('')

if (isStaged) {
  console.log(`${C.red}${C.bold}❌ 容器圆角守门失败 — 提交已阻止${C.reset}`)
} else {
  console.log(`${C.red}${C.bold}❌ 容器圆角守门失败 — 阻塞(blocking)${C.reset}`)
}
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠