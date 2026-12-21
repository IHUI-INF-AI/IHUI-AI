#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 守门:门脚本的取材面纪律对账(新增判据必须走统一取材层,存量只报数)
//
// 在修什么(2026-09-25 立,第八批吸收线):
//   本仓的守门里有相当一部分**按磁盘判**(`readFileSync(join(ROOT, …))` / `git show` 散写),
//   而 AGENTS §4/§12 反复实测到"共享工作树常年滞后 HEAD" —— 按磁盘判的门会在恒红/假绿之间
//   来回跳,并且会把错的计数写回棘轮基线(守门 83 一天内 R3 登记被整文件回退三次即此型)。
//   统一出口是 `scripts/lib/face-reader.mjs`(全量判 HEAD blob / `--staged` 判索引 blob /
//   取不到 ⇒ exit 2「无法判定」)。实测现走它的是 26 道门,而"读内容却没走它"的有 122 道。
//
// 为什么不一次收紧、也不建豁免清单:
//   ① 当场把 122 道判红就是一台恒红门,唯一结局是各会话 `--no-verify` 连带废掉全部守门
//      (§12e、守门 77/83 同一条教训);
//   ② 手工白名单必然腐烂(守门 77 对 `RN_ONLY_BRAND_KEYS` 的教训)。
//   所以判据锚在**"这次改动"**上:一枚提交如果**新增**了一道按磁盘判的门,或**改**了一道
//   门并把它的取材方式退回散写,就红;存量门不去碰它就只报数。这是结构上的棘轮,
//   不需要清单,也不会因为别人欠债把无关提交钉红。
//
// 四种形态(判据只在能肯定时才判红,宁漏不误报):
//   git 面散写   ⇒ 判红(点名 `cat-file` / `gitRaw(… 'show' …)` / `--batch`)
//   磁盘面散写   ⇒ 判红(`readFileSync(` 且同文件出现 `join(ROOT` / `resolve(ROOT` 这类仓库锚点)
//   磁盘面**预拼常量** ⇒ 判红(锚点被拼进模块作用域的 `const <UPPER_SNAKE>` 里,readFileSync 现场
//                  看不见 ROOT ⇒ 原判据把这一型读成 no-content;2026-09-26 补,见 prejoinedRepoConsts)
//   只读临时夹具 ⇒ **不计违规也不判红**,归入"未判定"如实报数(它读的不是仓库内容,判红是误伤)
//
// 手动:
//   node scripts/check-gate-face-discipline.mjs            # 全量档:只报数,恒 exit 0(除脚本自身异常)
//   node scripts/check-gate-face-discipline.mjs --staged   # 提交链:改到的门必须走取材层
//   node scripts/check-gate-face-discipline.mjs --self-test
//   node scripts/check-gate-face-discipline.mjs --root <目录>   # 镜像测试/人工取证通道:值必须存在、
//                                                                非空且不以 - 开头,否则 exit 2 点名
//                                                                实得 token(2026-09-28 修 G-322 第三处)
// 紧急跳过:HUSKY_SKIP_GATE_FACE_DISCIPLINE=1

import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  Undetermined,
  assertRepoRoot,
  catBatch,
  gitRaw,
  readWorktreeFile,
  selectFace,
  readFace as readFaceShared,
} from './lib/face-reader.mjs'
// 遮噪层**只有一份实现**,住在 `./lib/code-mask.mjs`(2026-09-28 上收:本文件曾自带一台
// 认正则的分词器,而 `lib/code-mask.mjs` 里是另一台不认正则的 —— 两台机器一条规则就是本仓
// 记过最多次的漂移成因(§22c / 守门 103 的"取源只能有一份实现")。上收后本门只留判据。
// 下面这几个名字既被本门内部使用,也由 `__test__` 交给镜像测试(§22d/§22c:测试 import 判据,
// 不得在测试里再抄一份)。
import {
  blankByMask,
  blankStrings,
  maskComments,
  regexCanStart,
  scanLiterals,
  scanSpans,
} from './lib/code-mask.mjs'
import { flagValue } from './lib/flag-value.mjs'

export { blankByMask, blankStrings, maskComments, regexCanStart, scanLiterals, scanSpans }
// 遮噪**不复用** `check-compaction-denominator.mjs` 的 `markHidden`:那一档连字符串一起抹,
// 而本门要区分"模块说明符 / git 动词是字符串"(必须保留)与"readFileSync 是调用"(必须抹字符串)。
// 两处判的不是同一件事 —— 上面 maskComments / blankStrings 各管一层,但共用同一台分词器。
// 曾经 import 着却没用,eslint 的 no-unused-vars 把每一个碰这个文件的人挡在提交链外
// (HEAD 里躺了几轮没人发现)。

const HERE = dirname(fileURLToPath(import.meta.url))
/** ROOT 由脚本自身位置推导(§15,不得写死盘符) */
const ROOT = resolve(HERE, '..')

export const SELF_SKIP = 'HUSKY_SKIP_GATE_FACE_DISCIPLINE'
export const GATE_GLOB = /^scripts\/(check|scan|guard)[^/]*\.mjs$/
/** 本门自己与取材层必然出现这些标识符(判据模式串),按文件名前缀跳过 */
const SELF_EXEMPT = ['scripts/check-gate-face-discipline.mjs', 'scripts/lib/face-reader.mjs']
const GIT_TIMEOUT = 120000

/** 只是"引了这层"的证据 —— **不再单独构成合规**(判序见 classify) */
const FACE_IMPORT_RE = /from\s*['"][^'"]*lib\/face-reader\.mjs['"]/
/**
 * 走统一取材层的**真**证据:调用这层的读取入口取过内容。只认这两个,是因为 face-reader 的其余导出
 * **不产生内容**:`selectFace` 只选面、`gitBinary` 只给二进制路径、`gitErrText`/`assertRepoRoot` 是错误与
 * 前置检查、`catBatchOids`/`catBatchSizes`/`catBatchCheck` 拿的是 oid/尺寸而不是正文。把门面函数当成
 * 读取凭证,等于给"引了层却自己 git show 读内容"那种形态发通行证 —— 实测 HEAD 面有 6 道门 import 了
 * 层而不走层读内容。命名空间形态(`face.catBatch(`)同视,否则新判据会对合法写法产假阳。
 */
const LAYER_READ_RE =
  /(?:^|[^.\w$])(?:catBatchBinary|catBatch|readWorktreeFile)\s*\(|[A-Za-z_$][\w$.]*\.(?:catBatchBinary|catBatch|readWorktreeFile)\s*\(/
/**
 * 层的读取入口。**必须解析 import 子句里的局部名** —— 只认字面 `catBatch(` 会把合法写法误伤:
 * `import { catBatch as readBlobs }` 之后调 `readBlobs(` 同样是走层(别名与多行导入是 ESM 常见形态,
 * 而"判据看不见门自己允许的写法"本仓记过多次:77 B6 只认点号、门 74 只认对象词表)。
 */
const LAYER_READ_ENTRIES = ['catBatchBinary', 'catBatch', 'readWorktreeFile']
const LAYER_CLAUSE_RE = /import\s*\{([^}]*)\}\s*from\s*['"][^'"]*lib\/face-reader\.mjs['"]/gs
const LAYER_NS_RE =
  /import\s*\*\s*as\s*([A-Za-z_$][\w$]*)\s*from\s*['"][^'"]*lib\/face-reader\.mjs['"]/g

/**
 * 经**已认证的同面封装**取内容:单源词汇表(模块 → 读取入口)。
 *
 * 为什么需要(2026-11-08 现读):`usesLayerRead` 只认直接调用 face-reader 的读取入口。实测 HEAD 面
 * 有 12 道门把正文读取收进了同面封装 —— `lib/face-scan.mjs` 的 `readSources`、`lib/gate-face.mjs`
 * 的 `readFaceOne/readFaceBatch`、跨端尺子的 `faceRead/collect*`。这些封装**取哪一面由调用方的
 * face 参数决定**,内部一律走 `readWorktreeFile` / `catBatch`;单文件正则看不见封装内部,于是这 12
 * 道被误报成 no-content(另有 1 道薄壳二跳,见表末)。那是**漏报**(判据对"读内容"失明),不是
 * "不读内容"。
 *
 * 收在**模块 → 入口**的白名单里,而不是"引了某个 lib 就算过":
 *   · 只有真读正文的那几个出口在册;同模块的纯函数(`evaluateMap` / `faceList` 只拿现成文本或只列
 *     路径)不在册 —— 引了它们不会变绿。
 *   · 在册模块**自身**必须仍含同面读取(`catBatch(` / `readWorktreeFile(`);该自证在镜像测试里逐模块
 *     读源执行(判据保持纯函数,不做跨文件 IO)。谁把封装改成按磁盘读,那条自证先红。
 * 自检 V14–V18 与本表成对:命中在册出口 ⇒ face;引了封装却不调用 + 自己读盘 ⇒ 仍 loose-fs(红);
 * 引了在册模块的非读取出口 ⇒ 仍 no-content。
 */
export const FACE_HELPER_MODULES = new Map([
  ['lib/face-scan.mjs', new Set(['readSources'])],
  ['lib/gate-face.mjs', new Set(['readFaceOne', 'readFaceBatch'])],
  [
    'check-cross-end-screen-coverage.mjs',
    new Set(['faceRead', 'collectShared', 'collectRn', 'collectMiniapp']),
  ],
  [
    'check-web-rn-screen-parity.mjs',
    new Set([
      'collectRnScreens',
      'loadMap',
      'loadMapDetailed',
      'collectPortalRoutes',
      'collectNavEntries',
    ]),
  ],
  // 薄壳一跳:run({root, face}) 的正文读取住在 plan-tasks.readPlan(内部 catBatch/readWorktreeFile),
  // 自证时连上游一起看(T32 的 TRANSITIVE_HELPERS)。
  ['lib/ledger-eaten-rows.mjs', new Set(['run'])],
])
const HELPER_CLAUSE_RE = /import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/gs
const HELPER_NS_RE = /import\s*\*\s*as\s+([A-Za-z_$][\w$]*)\s*from\s*['"]([^'"]+)['"]/g
const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** `./lib/x.mjs` / `../lib/x.mjs` 归一成表键 `lib/x.mjs`。 */
const helperModuleKey = (spec) =>
  String(spec)
    .replace(/\\/g, '/')
    .replace(/^(?:\.\.?\/)+/, '')

/** 这道文件是否**真的**用层的读取入口取过内容(含别名 / 命名空间形态)。纯函数,构造面可证。 */
export function usesLayerRead(code) {
  if (LAYER_READ_RE.test(code)) return true
  const names = new Set()
  for (const m of code.matchAll(LAYER_CLAUSE_RE)) {
    for (const raw of m[1].split(',')) {
      const spec = raw.trim()
      if (!spec) continue
      const parts = spec.split(/\s+as\s+/)
      const imported = parts[0].trim()
      const local = (parts[1] || parts[0]).trim()
      if (LAYER_READ_ENTRIES.includes(imported)) names.add(local)
    }
  }
  for (const n of names) if (new RegExp(`(?:^|[^.\\w$])${n}\\s*\\(`).test(code)) return true
  for (const ns of code.matchAll(LAYER_NS_RE)) {
    for (const e of LAYER_READ_ENTRIES)
      if (new RegExp(`${ns[1]}\\.${e}\\s*\\(`).test(code)) return true
  }
  // 同面封装的**已认证出口**:模块在表内且真被调用(命名导入含别名,`__test__ as X` 走对象形态)。
  for (const m of code.matchAll(HELPER_CLAUSE_RE)) {
    const entries = FACE_HELPER_MODULES.get(helperModuleKey(m[2]))
    if (!entries) continue
    for (const raw of m[1].split(',')) {
      const spec = raw.trim()
      if (!spec) continue
      const parts = spec.split(/\s+as\s+/)
      const imported = parts[0].trim()
      const local = (parts[1] || parts[0]).trim()
      if (imported === '__test__') {
        for (const e of entries)
          if (new RegExp(`(?:^|[^.\\w$])${escapeRe(local)}\\.${escapeRe(e)}\\s*\\(`).test(code))
            return true
      } else if (entries.has(imported)) {
        if (new RegExp(`(?:^|[^.\\w$])${escapeRe(local)}\\s*\\(`).test(code)) return true
      }
    }
  }
  for (const m of code.matchAll(HELPER_NS_RE)) {
    const entries = FACE_HELPER_MODULES.get(helperModuleKey(m[2]))
    if (!entries) continue
    for (const e of entries)
      if (new RegExp(`(?:^|[^.\\w$])${escapeRe(m[1])}\\.${escapeRe(e)}\\s*\\(`).test(code))
        return true
  }
  return false
}
/**
 * 散写 git 内容读取的**结构**特征:以 git 为可执行程序派生,且参数里带内容类动词。
 * 刻意要求"同一处调用里两者都在"(`GIT_SPAWN_RE` 与内容动词在同一段 120 字符窗口内),
 * 否则注释、字符串夹具、以及把动词拼进变量的间接调用都会被当成散写(误伤)。
 */
const GIT_SPAWN_RE =
  /(?:execFileSync|execSync|spawnSync|spawn)\s*\(\s*(?:GIT_BIN|gitPath|gitBinary\s*\(\s*\)|['"]git['"])/
// 层的 transport 被拿来自己读内容(`gitRaw(['show', …])`)同样是散写 —— 管子共用不等于面共用。
const GIT_RAW_RE = /\bgitRaw\s*\(/
/**
 * **"读内容"与"枚举"必须分开**,否则判据会把自己立项的口径说歪:本门守的是"判内容取哪个面",
 * 而 `cat-file -e`(存在性)、`ls-tree --name-only`(路径清单)、`rev-list` / `merge-base` / `rev-parse`
 * (提交图)都**不产生 blob 正文**。把它们算成"散写读内容"有两个后果:① 给一道只是枚举文件清单的
 * 门发违规(误伤 ⇒ 逼人绕钩子);② 更要紧的是让"读内容"这个词在报告里失去含义 —— 数字看着多,
 * 其实一格真缺陷都没有。2026-09-26 实测:`check-merge-addition-loss.mjs` 被上一版算成半接线,
 * 它全部 git 调用是 `cat-file -e` / `ls-tree --name-only` / `rev-list`,**没有一处读 blob**。
 */
const GIT_ENUM_ONLY_CALL_RE =
  /'cat-file'\s*,\s*'-e'|'ls-tree'[^)]*?--name-only|'grep'[^)]*?(?:-l|--files-with-matches|--name-only)|'rev-list'|'rev-parse'|'merge-base'|'symbolic-ref'|'name-rev'/g
// 2026-11-08 补 `grep`:git grep 默认**逐行输出 blob 正文**(本仓 check-next-env-dist 正是用它判内容),
// 旧版只把 `grep -l`(仅文件名)当枚举,于是「自己派生 git 读正文」的那道门被判成 no-content ——
// 分类器的口径与它自己写的定义(loose-git = 取 blob 正文)不符。补这一格是**收紧**,不是放宽:
// 带 -l/--files-with-matches/--name-only 的仍由上面那条枚举剔除,不产生正文。
const GIT_BLOB_ARG_RE =
  /['"]cat-file['"]|['"]show['"]|--batch(?!-check)|'cat-file-prompt'|['"]grep['"]/
/** 纯函数:遮噪后的源码里有没有"取 blob 正文"的 git 用法(枚举类调用先剔除)。 */
export function gitContentReads(maskedCode) {
  return GIT_BLOB_ARG_RE.test(maskedCode.replace(GIT_ENUM_ONLY_CALL_RE, ' '))
}
/**
 * 仓库锚点**只认大写 `ROOT`**,这是刻意为之而不是判据漏风(2026-09-26 试过再放宽,数据否决):
 * 把 `join(root, …)` / `join(repoRoot, …)` 也算锚点后,`loose` 从 74 涨到 93,而新增里两格是**假阳** ——
 * `check-merge-addition-loss.mjs` 读的是 `.ihui-agent/state/…-audited.json`(被 gitignore 的运行台账,
 * 结构上没有"面"可言),`check-prod-bundle-shadow.mjs` 读的更是**按设计只存在于部署机**的忽略副本
 * (它的退出码为此专门分了三态)。把"读状态文件"判成"按磁盘判仓库内容",就是把一条好判据做成恒红门。
 * 代价如实登记:小写模块根 + 读盘的门会落进 `unknown`(全量档 16 道),而 `unknown` 不判红 ——
 * 这是**已知判据空档**,不是"没有违规"。补它需要能区分"读被审内容"与"读运行态",那要求判据
 * 认识 gitignore 语义(见 `check-prod-bundle-shadow` 的 S2 判据),不是一行正则的事。
 */
const FS_LOOSE_RE = /readFileSync\s*\(/
/**
 * 仓库锚点 = **ROOT 出现在路径拼装调用里**。旧写法还带一条 `|\bROOT\s*,`,它会把
 * `function audit(limit = 400, cwd = ROOT, p = …)` 这种"把仓库根当默认实参传下去"的形状
 * 当成锚点,于是 `check-merge-addition-loss.mjs` 被判成半接线 —— 而它 git 侧只做
 * `cat-file -e`(存在性)与 `ls-tree --name-only`(路径清单),**一处 blob 都没读**。
 * 判据的口径写歪一格,报告里就多一格假缺陷,而且假阳比漏报更贵:它会让人去"修"没坏的东西。
 * 代价如实登记:锚在路径函数上的写法(join(pathmod, ROOT) 之后自己拼)会落到 `unknown`。
 */
const REPO_ANCHOR_RE = /(?:join|resolve|normalize|dirname|isAbsolute)\s*\([^)]{0,40}\bROOT\b/
/**
 * 曾在本票里试过给上面那条合取加一道"内容限定"否决(只有当文件里的路径字面量**全部**指向
 * 未跟踪位置时才免判)。现读数据否决了它,两种错都犯:
 *  - **该否决的没否决**:`check-artifact-budget.mjs`(唯一真正的产物门)里有一条 `app.json`,
 *    它按根级被跟踪文件的形状被判成"指向被跟踪内容"⇒ 门照常红;
 *  - **不该否决的全否决**:`check-no-divider` / `check-file-size` / `check-pwsh-version` /
 *    `check-portal-fixed` 等 **14 道**盘判的门,其路径全部动态拼(`join(ROOT, rel)`,清单来自
 *    `git ls-files`),字面量里只剩 `.tsx`/`.css` 这类扩展名 ⇒ 被判成"只读未跟踪位置"⇒ 红没了。
 * 教训:**"读被审内容 vs 读机器态"不能靠字面量猜** —— 这条判据要成立必须认识 gitignore 语义
 * (参照 `check-prod-bundle-shadow` 的 S2:哪一侧按设计只存在于部署机),那不是一行正则的事。
 * 因此本文件维持原判据形状,并把那一格**如实登记为已知假阳**(见 classify 的 `loose-fs` 一行),
 * 不拿一台会误伤 14 处的尺子去修一处。
 */

// ─── 预拼常量形态(2026-09-26 补;此前本门对这一型是**漏报**)───────────────────
/**
 * 被报告的缺陷形态:绝对路径在模块作用域**拼好一次**,调用现场旁边没有 ROOT ——
 *
 *   const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
 *   const TOOL_DISPLAY_FILE = join(ROOT, 'packages', 'shared', 'src', 'chat', 'tool-display.ts')
 *   …
 *   readFileSync(TOOL_DISPLAY_FILE, 'utf8')
 *
 * 票面给的归因("readFileSync 旁边没有锚点 ⇒ REPO_ANCHOR_RE 判空")**经现读不成立**,这里按量到的
 * 写:旧 looseFs 判据是**整文件合取**(`FS_LOOSE_RE.test(全文)` && `REPO_ANCHOR_RE.test(全文)`,
 * 不做就近配对),而这类文件里 `join(ROOT,` 明明在场。真正让它沉默的是**遮噪层**:朴素状态机
 * `blankStrings` 不认正则字面量,`const re = /:\s*(["'])…/g` 里那个单引号被当成字符串开头,一路找
 * 不到配对 ⇒ 后半份文件被吞进一个永不闭合的串 ⇒ `readFileSync(` 这个 token 在遮噪后的文本里一个
 * 不剩(实测那道门原文 4 处 → 遮噪后 0 处;HEAD 面共 **24 道门**中招)。归因错了,修法就会错 ——
 * 只补"常量→读取"这一型的话,尺子本身还是盲的。
 * **2026-09-26 本票已把遮噪层收成一份**:`blankStrings` 现在是 `scanLiterals` 的投影,
 * `maskComments` 与它共用同一个 `scanSpans`,所以这一型由**两条** loose-fs
 * 现场同时可见:旧合取与预拼常量规则各都能判出来。旧的"新判据自带第二遍遮噪"那种绕法
 * 已删除 —— 两条实现一条规则正是本仓记的最多的漂移成因(§22c)。
 * **2026-09-28 这一台分词器整体搬到 `scripts/lib/code-mask.mjs`**(本文件只留判据):它当时是本门
 * 私有的,而共用层里另有一台不认正则的朴素机器 —— 同一件事两台尺子,正是上面那段话点名的形态。
 * 上收后共用层的旧导出**行为逐字节不变**(兼容性由 `scripts/tests/code-mask.test.mjs` 的 M1 钉住),
 * 需要认正则的那一侧(守门 156)改用新导出 `maskCommentsStringsAndRegex`。
 *
 * 判据三条**同时**成立才算:
 *   ① 模块作用域(第 0 列)的 `const <UPPER_SNAKE> = <初值>`:初值按括号深度走到表达式结束,故跨行的
 *      `join(\n  ROOT, …)` 也算;字面量体整体跳过,所以模板串/文档串里的这种写法不会被当成声明
 *      (F15 同一条防线,只是换到声明侧);
 *   ② 初值里有仓库锚点(**沿用 REPO_ANCHOR_RE,一字未放宽**)+ ROOT 是**基参数** + 首个路径段落在
 *      "仓库内容"白名单里;
 *   ③ 内容读取调用(readFileSync / readFile / openSync / createReadStream)的**实参**里出现这个常量名。
 *
 * 为什么要有 ② 的白名单:本节上方已记录两次"把锚点放宽"的否决 —— 一次把 `join(root, …)` 小写根
 * 也算锚点,loose 从 74 涨到 93,其中两格是**假阳**(一格读 `.ihui-agent/state` 运行台账,一格读按设计
 * 只存在于部署机的 gitignore 副本)。同一型东西换成大写常量再出现在新判据里,所以同一条理由必须
 * 在这里再生效一次:判据分不清"读被审内容"与"读运行态/机器态",就不该据此判红。
 * 选白名单而非黑名单是**取向**而非省事:白名单漏配 → 退回本改动之前的 no-content/unknown(漏报,
 * 与现状同形,不会有人被无关的红钉住);黑名单漏配 → 新增一道 blocking 假红 → 逼人 `--no-verify`
 * 连带废掉全部守门(§12e 记过的正是这一型)。两处已知漏报如实钉在自检 P20/P21 与镜像 T22。
 */

/**
 * 仓库里**确定是被跟踪源码树**的首段。`deploy/` 刻意**不在**此列:整目录被 `.gitignore` 忽略的
 * `deploy/prod-bundle/` 正是 §5e/守门 124 记过的那一格"按设计只存在于部署机"的副本 ——
 * 按磁盘读它是**正确行为**,判它红就是把那条决策当漏洞。实测 HEAD 面零个门用
 * `join(ROOT,'deploy',…)` 形态的常量,所以这条排除**不损失任何现有覆盖**(反例见自检 P6)。
 */
export const REPO_CONTENT_DIRS = [
  'apps',
  'packages',
  'config',
  'scripts',
  'docs',
  'sdks',
  'monitoring',
  'products',
  'cert',
  'patches',
  '.github',
  '.husky',
]
const REPO_CONTENT_DIR_RE = new RegExp(
  `^(${REPO_CONTENT_DIRS.map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(/|$)`,
)
/** 仓库根上的**被跟踪单文件**(pnpm-lock.yaml / PROJECT_PLAN.md / knip-baseline.json …)。
 *  必须以字母开头且带扩展名 —— 这条同时挡掉 `.ihui-agent/state/`、`.ihui-agent/`(点开头)、
 *  `__gate_result.txt`(下划线开头,CI tee 的运行产物)与任何目录段。 */
export const REPO_CONTENT_FILE_RE =
  /^[A-Za-z0-9][A-Za-z0-9._-]*\.(json|ya?ml|md|ts|tsx|js|mjs|cjs|sql)$/
/** 本规则的读取词汇表:FS_LOOSE_RE 只认 readFileSync,新判据按票面扩到同一族读取(不改旧判据)。 */
const FS_READ_FNS = ['readFileSync', 'readFile', 'openSync', 'createReadStream']
const PREJOINED_DECL_RE = /^(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=/gm

/**
 * 从 `from` 起走到"这个表达式结束":深度 >0 时跨行继续(所以多行 join(...) 是一个整体),
 * 深度 0 遇换行即止。返回表达式文本。调用方传入的文本必须已把字面量体清空(串内括号不参与配平)。
 */
function takeExpr(text, from) {
  let depth = 0
  let i = from
  for (; i < text.length; i++) {
    const c = text[i]
    if (c === '(' || c === '[' || c === '{') depth += 1
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) break
      depth -= 1
    } else if (c === '\n' && depth === 0) break
  }
  return text.slice(from, i)
}

/**
 * ROOT 必须是这次路径拼接的**基参数**(`join(ROOT, …)` / `path.join(ROOT, …)` / `resolve(ROOT, …)`)。
 * 这条不是形式主义:`dirname(ROOT)` 也满足 REPO_ANCHOR_RE,但它算出来的是**仓库外**的父目录
 * (check-parent-pollution 那一族的落点),把它拼出来的读取说成"按磁盘判仓库内容"就是假阳。
 */
const ROOT_BASE_RE = /^\s*(?:[A-Za-z_$][\w$]*\.)?(?:join|resolve|normalize)\s*\(\s*ROOT\s*[,)]/
/**
 * ②:锚点 + 基参数 + **首个**路径段落在仓库内容白名单里。
 * 只看首段(不是 `.some()`):`join(ROOT, '.ihui-agent', 'state', 'push-state.json')` 的末段也是 `*.json`,
 * 按 some() 判就会被放行 —— 而它首段说的是"这是运行台账"。首段才是这条路径**挂在仓库里的位置**。
 */
function isRepoContentInitializer(initText, initStrings) {
  if (!REPO_ANCHOR_RE.test(initText) || !ROOT_BASE_RE.test(initText)) return false
  const first = initStrings.find((s) => s.closed && !s.isTemplate)
  return !!first && (REPO_CONTENT_DIR_RE.test(first.body) || REPO_CONTENT_FILE_RE.test(first.body))
}

/**
 * 纯函数:源码里有哪些**预拼仓库常量**名(① + ②)。导出给镜像测试,不得在测试里再抄一份判据(§22c)。
 * `scanned` 可复用调用方已算好的一次扫描(避免同一文件扫两遍);不给就自己扫。
 * 只收列首(第 0 列)开始的 const 声明 —— 缩进的声明在块作用域里,通常是**动态**路径
 * (实测 `const ZH_CN_PATH = path.join(ROOT, messagesPath)` 正是这种),把它们算进来就把"模块级
 * 拼一次的那个常量"稀释成"任何含 ROOT 的 const",而那已经不是本条要钉的形态。
 */
export function prejoinedRepoConsts(maskedCode, scanned) {
  const scanned2 = scanned || scanLiterals(maskedCode)
  const { mask, strings } = scanned2
  const blanked = scanned2.blanked || blankByMask(maskedCode, mask)
  const names = new Set()
  for (const m of maskedCode.matchAll(PREJOINED_DECL_RE)) {
    if (mask[m.index]) continue
    const from = m.index + m[0].length
    const initText = takeExpr(blanked, from)
    // blankByMask 逐字符等长 ⇒ 字符串记录的偏移在 blanked 上原样可用,按区间取即可(不靠"顺序猜")
    const initStrings = strings.filter((s) => s.start >= from && s.end <= from + initText.length)
    if (isRepoContentInitializer(initText, initStrings)) names.add(m[1])
  }
  return names
}

/** ③:内容读取调用的**实参**里出现该常量名。在遮噪后的文本上判(串内的假调用已被清空)。
 *  实参用括号深度配对取,**不**用 `[^)]*` —— 后者遇到 `readFileSync(resolve(BASE_DIR, 'x'))`
 *  这种嵌套会在第一个 `)` 截断,正好漏掉最常见的一手拼法。 */
export function readsPrejoinedConst(text, names) {
  if (!names.size) return []
  const hit = []
  for (const fn of FS_READ_FNS) {
    const re = new RegExp(`(?:^|[^.\\w$])${fn}\\s*\\(`, 'g')
    for (const m of text.matchAll(re)) {
      const args = takeExpr(text, m.index + m[0].length)
      for (const n of names) if (new RegExp(`\\b${n}\\b`).test(args)) hit.push(`${fn}(${n})`)
    }
  }
  return hit
}

/**
 * 单文件定性。返回 `{ kind, why }`:
 *  - `face`        调用过取材层的读取入口取内容(**或**经 `FACE_HELPER_MODULES` 里已认证的同面封装
 *                  转调同一层)⇒ 合规
 *  - `half-wired`  **引了这层却没用它读内容**,内容由自派生 git 或磁盘 readFileSync 取 ⇒ 判红
 *                  (2026-09-26 补:旧版把"import 了 face-reader"直接当合规,而实证门 36/124 就是这样
 *                   一边 import 一边默认读磁盘 —— 一门自称守取材面纪律,对半接线全盲)
 *  - `loose-git`   散写 git 取 **blob 正文** ⇒ 判红(存在性/路径清单类调用不算,见 GIT_ENUM_ONLY_CALL_RE)
 *  - `loose-fs`    散写"从仓库锚点读文件" ⇒ 判红。两种现场都算:
 *                  (a) readFileSync 旁边就有仓库锚点(join/resolve(ROOT))——原判据;
 *                  (b) **预拼常量**(绝对路径在模块作用域拼好一次,调用现场没有锚点)——2026-09-26 补,
 *                      见上方 prejoinedRepoConsts;判不出首段是否属仓库内容时一律不判(退回 unknown)
 *                  ⚠️ **已知假阳(2026-09-26 现读登记,不是本票新增)**:(a) 那条合取**整文件**成立,
 *                  既不做就近配对、也不看白名单 ⇒ 一道只读构建产物 / 只读 gitignore 运行台账的门
 *                  (实测 `check-artifact-budget.mjs`:全部磁盘读都在各端 dist 里,那些路径既不在
 *                  HEAD 也不在索引)也会被记成 loose-fs。它**不是**新出现的形状 —— 拿遮噪修复前的
 *                  分类器跑一份不带那行致盲正则的同型夹具,结论同样是 loose-fs。给合取加"字面量
 *                  内容限定"的窄判据已被数据否决(见 REPO_ANCHOR_RE 之后那段:漏判目标、误伤 14 道
 *                  真盘判门),要收这一格必须认识 gitignore 语义(`check-prod-bundle-shadow` 的 S2
 *                  那一族),那是另一票。**不得**为此放宽合取,也不得拿豁免清单冒充修好。
 *  - `no-content`  根本不读仓库内容 ⇒ 不适用(不计违规也不计数)。经同面封装读正文的**不算**这一档
 *                  (2026-11-08 前误报过 12 道,见 FACE_HELPER_MODULES)
 *  - `unknown`     读文件但找不到仓库锚点 ⇒ 只报数(临时夹具这一型结构上判不了)
 */
export function classify(rel, src) {
  if (typeof src !== 'string') return { kind: 'unreadable', why: '内容取不到' }
  if (SELF_EXEMPT.includes(rel)) return { kind: 'self', why: '本门/取材层自身' }
  const code = maskComments(src)
  // 判序先认"真调用过层的读取入口",再判"引了层却没用它读内容"(半接线),最后才是原来两档散写。
  // 顺序反了就会把 half-wired 吞进 face —— 那正是旧版行为:FACE_IMPORT_RE 一刀命中即放行。
  const usesLayer = usesLayerRead(code)
  const selfServesGit = (GIT_SPAWN_RE.test(code) || GIT_RAW_RE.test(code)) && gitContentReads(code)
  // **一次**扫描喂全部判定:所有判据(散写 git / 磁盘 readFileSync / 预拼常量 / no-content)
  // 都跑在同一份遮噪上。旧写法在这里另起一台不认正则的机器,于是同一份文件"这半边看得见、
  // 那半边看不见",而看不见的那半边恰好是本票立项要抓的那一型。
  const scanned = scanLiterals(code)
  const noStrings = scanned.blanked
  const looseFs = FS_LOOSE_RE.test(noStrings) && REPO_ANCHOR_RE.test(noStrings)
  // 预拼常量:与 looseFs 平行的第二条 loose-fs 现场。looseFs 已命中就无需再算(结论同形,省一遍匹配)。
  let constReads = []
  if (!looseFs) {
    const names = prejoinedRepoConsts(code, scanned)
    if (names.size) constReads = readsPrejoinedConst(noStrings, names)
  }
  if (usesLayer)
    return {
      kind: 'face',
      why:
        '调用取材层的读取入口(catBatchBinary / catBatch / readWorktreeFile)取内容,' +
        '或经已认证的同面封装(readSources / readFaceOne / faceRead …)转调同一层',
    }
  if (FACE_IMPORT_RE.test(code) && (selfServesGit || looseFs || constReads.length))
    return {
      kind: 'half-wired',
      why:
        '引了 lib/face-reader.mjs 却**没有**用它读内容:内容仍由自己派生 git 或按磁盘 readFileSync 取' +
        '(半接线 —— 这层看起来在用,判定面其实没换)' +
        (constReads.length ? ` [预拼常量:${constReads.join(', ')}]` : ''),
    }
  if (selfServesGit)
    return {
      kind: 'loose-git',
      why: '自己派生 git **取 blob 正文**(cat-file / show / --batch / grep 未 -l)而未经取材层',
    }
  if (looseFs)
    return { kind: 'loose-fs', why: 'readFileSync + 仓库锚点(join/resolve(ROOT)) ⇒ 按磁盘判' }
  if (constReads.length)
    return {
      kind: 'loose-fs',
      why: `按磁盘读**预拼仓库常量**路径(绝对路径在模块作用域拼好一次,调用现场没有 ROOT ⇒ 原判据看不见):${constReads.join(', ')}`,
    }
  if (FS_LOOSE_RE.test(noStrings))
    return { kind: 'unknown', why: '读文件但找不到仓库锚点(可能是临时夹具)' }
  return { kind: 'no-content', why: '不读仓库内容' }
}

/** 判红集只有一处定义 —— decide 与"哪些形态算违规"都从它读,不在别处再抄 kind 名单。 */
const RED_KINDS = new Set(['loose-git', 'loose-fs', 'half-wired'])

/** 聚合(纯函数,自检/镜像靠构造输入证明它有牙)。 */
export function decide({ verdicts, mode, pending = [] }) {
  const red = []
  const inherited = []
  const counts = {
    face: 0,
    loose: 0,
    halfWired: 0,
    unknown: 0,
    noContent: 0,
    unreadable: 0,
    self: 0,
    inheritedRed: 0,
    pendingInIndex: pending.length,
  }
  for (const v of verdicts) {
    if (v.kind === 'face') counts.face++
    // 半接线既计入 loose 总量(它就是散写的一种),也单列计数:报告里必须能看出这次收紧抓到了几道,
    // 否则新档等于不存在 —— 只报 total 的聚合会把"收紧"退化成"多一种没人看的形态"。
    else if (RED_KINDS.has(v.kind)) {
      if (v.kind === 'half-wired') counts.halfWired++
      counts.loose++
      // **差值棘轮的锚点 = 该文件 HEAD 自己是不是已经红**(§0.5/§12e)。本档头注写的从来是
      // "把取材方式**退回**散写就红;存量门不去碰它就只报数",而实现过去只看"这次碰没碰"——
      // 于是任何人在一扇本来就以散写入库的门里改一行无关代码,都会被定责成"本任务自己的红",
      // 2026-10-16 实测:`check-public-path-probe.mjs` 的 HEAD blob 与索引 blob 分类**完全同形**
      // (都是 loose-fs,读的全是不在 HEAD 树里的运行台账),照样挡住那次交付。
      // `headKind` 缺省(旧调用方/构造输入)⇒ 按"没对照过"处理,一律判红 —— 收紧方向不松动。
      if (mode === 'staged') {
        if (RED_KINDS.has(v.headKind)) inherited.push(v)
        else red.push(v)
      }
    } else if (v.kind === 'unknown') counts.unknown++
    else if (v.kind === 'no-content') counts.noContent++
    else if (v.kind === 'self') counts.self++
    else counts.unreadable++
  }
  counts.inheritedRed = inherited.length
  const exit = counts.unreadable > 0 ? 2 : red.length > 0 ? 1 : 0
  return { exit, red, inherited, counts, mode }
}

/** 取材(与守门 113/77/83 同形):全量判 HEAD blob、`--staged` 判索引 blob、`--worktree` 逃生舱 */
export function readFace(root, face, paths) {
  return readFaceShared(root, paths, face, { timeout: GIT_TIMEOUT })
}

/**
 * 清单取材按面选命令(2026-09-30 立,本门自身的同面纪律缺陷)。
 * 旧写法全量档用 `git ls-files`(那是**索引**清单)去配 `readFace` 的 `HEAD:<path>` 内容 ——
 * 于是任何人 `git add` 一份新门脚本而尚未提交时,本门在 HEAD 档必然把它读成"内容取不到",
 * 而"取不到"在本门是 **exit 2 无法判定**。也就是说:本门替别人看守"清单与内容是否同面",
 * 自己却用两份面取数,并且失效方向是**把整面结论作废**(一台与任何提交都无关的恒红/恒未判定门,
 * 唯一结局是逼人 `--no-verify` 连带废掉全部守门,§12e 同型)。
 * 现在:全量档清单与内容同取 HEAD 树;`--staged` 档清单(diff --cached)与内容(索引 blob)同取索引。
 * "已在索引、尚未入 HEAD"的门脚本单列 `pendingInIndex` **逐条报名**:那是别人在飞的交付,
 * 既不算本面射程内的缺陷,也**不得**被读成"这一格不存在"(只报数不判红、不参与退出码)。
 */
export function listArgsFor(face) {
  return face === 'staged'
    ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']
    : ['ls-tree', '-r', '--name-only', '-z', 'HEAD']
}

export function listGates(root, face) {
  const paths = gitRaw(listArgsFor(face), root, { timeout: GIT_TIMEOUT })
    .split('\0')
    .filter(Boolean)
    .filter((p) => GATE_GLOB.test(p))
  if (face !== 'head') return { paths, pendingInIndex: [] }
  // 只在 HEAD 档多问一次索引:用途是"点名在飞的门",不参与判定,取不到就如实留空
  let pendingInIndex = []
  try {
    const idx = gitRaw(['ls-files', '-z'], root, { timeout: GIT_TIMEOUT })
      .split('\0')
      .filter(Boolean)
      .filter((p) => GATE_GLOB.test(p))
    const inHead = new Set(paths)
    pendingInIndex = idx.filter((p) => !inHead.has(p))
  } catch {
    pendingInIndex = []
  }
  return { paths, pendingInIndex }
}

export function analyze(root, face) {
  const { paths: all, pendingInIndex } = listGates(root, face)
  const mode = face === 'staged' ? 'staged' : 'full'
  // 全量面枚举到 0 道门 ⇒ 判据失效,不得表现为"扫 0 记绿"
  if (face === 'head' && all.length === 0)
    throw new Undetermined('HEAD 面枚举到 0 个门脚本 —— 判据失效不计通过')
  let gates = all
  if (mode === 'staged') {
    // 只审"这次改动动过的门";暂存集为空则退回全量报数(防"空暂存恒绿"的错觉)
    if (all.length === 0)
      return {
        ...decide({ verdicts: [], mode: 'full-noop' }),
        notices: ['--staged 暂存集内没有门脚本改动 ⇒ 本档无事可判(如实说明,不冒充"全部合规")'],
      }
    gates = all
  }
  const texts = readFace(root, face, gates)
  // `--staged` 档要问的第二面:**同一批文件在 HEAD 里长什么样**。差值棘轮的锚点必须是它自己
  // 的存量(§0.5),否则改一行无关代码就会替一扇本来就散写入库的门挨这一刀(§12e 恒红门)。
  // 对照面整块取不到 ⇒ **不放松**:退回"照判红",并报名依据 —— 宁多拦一次,绝不静默放行。
  let headKinds = null
  const notices = []
  if (mode === 'staged') {
    try {
      const headTexts = readFace(root, 'head', gates)
      headKinds = new Map(gates.map((p) => [p, classify(p, headTexts.get(p)).kind]))
    } catch (e) {
      notices.push(
        `⚠️ 存量对照面(HEAD)取不到:${(e?.message ?? String(e)).split(/\r?\n/)[0]} ⇒ 本档退回"照判红"(不因为量不到就放行)`,
      )
    }
  }
  const verdicts = gates.map((p) => {
    const c = classify(p, texts.get(p))
    // headKind 缺 'absent' 一档:HEAD 里没有这个文件 = 本次新增的门 ⇒ 存量 0 ⇒ 照判红。
    const headKind = headKinds ? headKinds.get(p) || 'absent' : undefined
    return { file: p, ...c, ...(headKind ? { headKind } : {}) }
  })
  const base = decide({ verdicts, mode, pending: pendingInIndex })
  return {
    ...base,
    verdicts,
    pendingInIndex,
    notices: [
      ...notices,
      ...(base.inherited || []).map(
        (v) =>
          `存量同档(该门在 HEAD 里本来就是 ${v.headKind},本次没有把它接回取材层 ⇒ 只报数不判红,§12e):${v.file}`,
      ),
      mode === 'staged' || pendingInIndex.length === 0
        ? null
        : `在飞未入库的门脚本 ${pendingInIndex.length} 个(已 staged 未提交,不在 HEAD 面射程;只报名不判红、不参与退出码):${pendingInIndex
            .slice(0, 5)
            .join(', ')}${pendingInIndex.length > 5 ? ' …' : ''}`,
    ].filter(Boolean),
  }
}

/**
 * 带值旗标的取值(2026-09-28 修 G-322 这一族的第三处;
 * **口径照抄枚 380431ffc / 636c28f58 / 8832e73a4,不另发明**):紧邻的下一个 token 必须
 * **存在、非空且不以 `-` 开头**,才算该旗标的值。
 */
export { flagValue }

/**
 * `--root` 的取值 + 「判不出」的报告形态(2026-09-28 修;**只改形态,判据一字未动**)。
 * 返回 { root, errorLines } —— errorLines 非空即调用方 exit 2,不再往下判。
 *
 * 两处旧形态实测(HEAD):
 *   ① `--root --staged` ⇒ root 被顶成 `--staged`,`--staged` 档同时消失 ⇒ 对着一个不存在的
 *      目录判,而抛出来的是 `Undetermined: git rev-parse 失败: … ENOENT` 的**裸栈 + RC=1**;
 *   ② `--root <非仓库根>` ⇒ assertRepoRoot 抛 Undetermined **逃出 main**(旧 try 只包 analyze)
 *      ⇒ 同样是裸栈 + RC=1;
 *   ③ `--root`(结尾无值)⇒ 旧写法 `|| '.'` 静默回落到 cwd,等于"没给值也算给了"。
 * 本仓对「判不出」的口径是 **exit 2 + 点名原因**(见同文件 analyze 的 catch 与 face-reader 的
 * Undetermined 约定),所以三条统一收成:值无效 ⇒ exit 2 并点名实得 token;面的基准不对 ⇒ exit 2
 * 并转述 assertRepoRoot 的原话;真正的脚本内部异常仍保留栈(那是 bug,该看得见)。
 */
export function resolveRootArg(argv) {
  const f = flagValue(argv, '--root')
  if (f.present && !f.valid) {
    const got = f.token === null ? '(其后没有任何参数)' : JSON.stringify(f.token)
    return {
      root: null,
      errorLines: [
        `❌ 无法判定(exit 2): --root 没有收到有效的目录 —— 紧邻的 token 实得:${got}`,
        '   带值旗标的值必须存在、非空且不以 - 开头;否则 --root --staged 会把 --staged 当成根,',
        '   于是既丢了 --staged 档、又对着一个不存在的路径判 —— 这比判红更糟(账面读起来像跑过)。',
        '   出路:--root <目录> 给真实目录(该旗标是镜像测试/人工取证通道,提交链的 runner 不传它),',
        '   或者整个去掉 --root(默认按脚本自身位置推导仓库根)。',
      ],
    }
  }
  const root = f.present ? resolve(f.value) : ROOT
  try {
    assertRepoRoot(root, '本门')
  } catch (e) {
    // Undetermined = "判不出"(按口径转述原因,不打栈);其它异常 = 脚本自身故障,保留栈可诊断。
    if (e instanceof Undetermined)
      return { root: null, errorLines: [`❌ 无法判定(exit 2): ${e.message}`] }
    return {
      root: null,
      errorLines: [`❌ 无法判定(exit 2): ${e?.message ?? String(e)}`, e?.stack ?? ''],
    }
  }
  return { root, errorLines: [] }
}

function main(argv) {
  const { root, errorLines } = resolveRootArg(argv)
  if (errorLines.length) {
    for (const line of errorLines) console.error(line)
    return 2
  }
  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  if (error) {
    console.error(`❌ 无法判定: ${error}`)
    return 2
  }
  let out
  try {
    out = analyze(root, face)
  } catch (e) {
    // 并发会话在「清单取材」与「内容取材」两次 git 调用之间推进 HEAD 时,清单面与内容面会短暂错代,
    // 表现为个别路径读空并被折成未判定。只在 HEAD 档整面重取一次;真缺文件重试后仍报 exit 2。
    if (e instanceof Undetermined && face === 'head') {
      try {
        out = analyze(root, face)
      } catch (e2) {
        const msg2 = e2 instanceof Undetermined ? e2.message : (e2?.message ?? String(e2))
        console.error(`❌ 无法判定(exit 2): ${msg2}`)
        if (!(e2 instanceof Undetermined)) console.error(e2?.stack ?? '')
        return 2
      }
    } else {
      const msg = e instanceof Undetermined ? e.message : (e?.message ?? String(e))
      console.error(`❌ 无法判定(exit 2): ${msg}`)
      if (!(e instanceof Undetermined)) console.error(e?.stack ?? '')
      return 2
    }
  }
  if (argv.includes('--json')) {
    console.log(JSON.stringify(out, null, 2))
    return out.exit
  }
  for (const n of out.notices || []) console.log(`ℹ️  ${n}`)
  if (out.red.length) {
    console.error(
      `❌ 检出 ${out.red.length} 道**本次改动动过的**门脚本按磁盘/散写判内容(应经 scripts/lib/face-reader.mjs):`,
    )
    for (const r of out.red) console.error(`   ${r.file} —— ${r.why}`)
    console.error(
      '   出路:改用 face-reader 的 selectFace/readFace(全量判 HEAD blob、--staged 判索引、取不到 exit 2);',
    )
    console.error(
      '         若这道门判的**不是仓库内容**(纯计算/外部输入),改成不读 ROOT 锚点即可,或按 --staged 之外的档只报数。',
    )
  }
  const c = out.counts
  const tag =
    out.mode === 'staged' ? '本次改动' : '全量(只报数,不判红 —— 存量 122 型一次性判红就是恒红门)'
  console.log(
    `${out.exit === 0 ? '✅' : out.exit === 2 ? '❌ 无法判定' : '❌ 判红'} ${tag}:经取材层 ${c.face} / 散写 ${c.loose}(其中存量同档不判红 ${c.inheritedRed}) / 判不了(疑临时夹具) ${c.unknown} / 不读内容 ${c.noContent} / 取不到 ${c.unreadable} / 在飞未入库 ${c.pendingInIndex}`,
  )
  return out.exit
}

/** 判据自检:纯函数 + 构造面,零副作用。 */
function selfTest() {
  let ran = 0
  let fail = 0
  const eq = (label, got, want) => {
    ran++
    const g = JSON.stringify(got)
    const w = JSON.stringify(want)
    if (g !== w) {
      fail++
      console.log(`  ❌ ${label}\n      got  ${g}\n      want ${w}`)
    } else console.log(`  ✅ ${label}`)
  }
  const OK =
    "import { catBatch } from './lib/face-reader.mjs'\nconst t = catBatch(ROOT, ['HEAD:a.ts'])\n"
  const OK_BIN =
    "import { catBatchBinary } from './lib/face-reader.mjs'\nconst t = catBatchBinary(ROOT, ['HEAD:a.ts'])\n"
  const NS =
    "import * as face from './lib/face-reader.mjs'\nconst t = face.catBatch(ROOT, ['HEAD:a.ts'])\n"
  const HALF =
    "import { gitBinary, gitErrText, selectFace } from './lib/face-reader.mjs'\n" +
    "execFileSync(gitBinary(), ['show', 'HEAD:a.ts'])\n"
  const HALF_FS =
    "import { selectFace } from './lib/face-reader.mjs'\nimport { readFileSync } from 'node:fs'\nreadFileSync(join(ROOT, 'a.ts'), 'utf8')\n"
  const HELPER_ONLY =
    "import { assertRepoRoot, gitErrText } from './lib/face-reader.mjs'\nconsole.log('不读仓库内容')\n"
  const GIT =
    "import { execFileSync } from 'node:child_process'\nexecFileSync('git', ['cat-file', 'blob', h])\n"
  const FS =
    "import { readFileSync } from 'node:fs'\nreadFileSync(join(ROOT, 'package.json'), 'utf8')\n"
  const FIXTURE =
    "import { readFileSync } from 'node:fs'\nreadFileSync(join(dir, 'x.json'), 'utf8')\n"
  const PURE = 'export function f(x) { return x + 1 }\n'
  eq('F1 经取材层 ⇒ face', classify('scripts/check-a.mjs', OK).kind, 'face')
  eq(
    'F1b 二进制读取出口 catBatchBinary ⇒ 同样算 face(G-467,判字节门的 sanctioned 通路)',
    classify('scripts/check-a.mjs', OK_BIN).kind,
    'face',
  )
  // G1–G6:2026-09-26 两处收紧的反向锁。"读内容"与"枚举"不分,报告里的数字就失去含义;
  // 锚点只认大写 ROOT,最常见的小写模块根写法就会掉进不判红的 unknown ⇒ 免检票。
  eq(
    'G1 借层的 transport 自己读 blob(gitRaw([show,…]))⇒ half-wired',
    classify(
      'scripts/check-g1.mjs',
      "import { gitRaw } from './lib/face-reader.mjs'\nfunction gs(spec){ return gitRaw(['show', spec], root) }\nconst a = gs(`HEAD:${REL}`)\n",
    ).kind,
    'half-wired',
  )
  eq(
    'G2 只做存在性检查(cat-file -e)不算读内容 ⇒ no-content(不得误伤)',
    classify(
      'scripts/check-g2.mjs',
      "const git=(a)=>execFileSync(GIT_BIN,a)\ngit(['cat-file','-e',`${sha}^{commit}`])\n",
    ).kind,
    'no-content',
  )
  eq(
    'G3 只列路径清单(ls-tree --name-only / rev-list / merge-base)不算读内容 ⇒ no-content',
    classify(
      'scripts/check-g3.mjs',
      "const git=(a)=>execFileSync(GIT_BIN,a)\ngit(['ls-tree','-r','--name-only',oid,'-z'])\ngit(['rev-list',ref])\ngit(['merge-base','--all',...p])\n",
    ).kind,
    'no-content',
  )
  eq(
    'G4 散写 cat-file blob ⇒ 仍 loose-git(收紧不得顺手放过真散写)',
    classify('scripts/check-g4.mjs', "execFileSync(GIT_BIN, ['cat-file', 'blob', oid])\n").kind,
    'loose-git',
  )
  // G6a/G6b:2026-11-08 补 `grep`。旧版只把 `grep -l` 认成枚举,于是「自己派生 git grep 取正文」的门
  // 被判成 no-content(在本仓就是 check-next-env-dist:它靠 git grep 的**输出行**判内容)。
  // 两条必须一起读:G6a 钉"无 -l 即正文",G6b 钉"有 -l 仍不产生正文",否则"补一格"可能顺手把枚举也判红。
  eq(
    'G6a git grep 未 -l ⇒ 逐行输出 blob 正文 ⇒ loose-git(不是 no-content)',
    classify(
      'scripts/check-g6a.mjs',
      "execFileSync(GIT_BIN, ['grep', '-I', '-n', '-F', '-e', PAT, 'HEAD', '--'])\n",
    ).kind,
    'loose-git',
  )
  eq(
    'G6b git grep -l ⇒ 只输出路径清单 ⇒ 仍 no-content(枚举不产生正文)',
    classify(
      'scripts/check-g6b.mjs',
      "execFileSync(GIT_BIN, ['grep', '-l', '-F', '-e', PAT, 'HEAD', '--'])\n",
    ).kind,
    'no-content',
  )
  eq(
    'G6c 引了层却自己 git grep 取正文 ⇒ half-wired(实战形态:check-next-env-dist)',
    classify(
      'scripts/check-g6c.mjs',
      "import { gitRaw } from './lib/face-reader.mjs'\n" +
        "function rows(f){ return String(gitRaw(['grep', '-I', '-n', '-F', '-e', PAT, f, '--'], ROOT)) }\n",
    ).kind,
    'half-wired',
  )
  // G5a/G5b 把"为什么不再放宽锚点"变成机器记录:一次放宽把 74 涨到 93,其中两格是假阳 ——
  // `check-merge-addition-loss.mjs` 读 gitignore 的运行台账、`check-prod-bundle-shadow.mjs` 读按设计
  // 只存在于部署机的忽略副本。判据认不出"读被审内容 vs 读运行态",就不该假装认得。
  // G5a/G5b 把「为什么不再放宽锚点」变成机器记录:一次把 join(root,…) 也算锚点,loose 从 74 涨到 93,
  // 其中两格是假阳 —— check-merge-addition-loss 读 gitignore 的运行台账、check-prod-bundle-shadow 读按设计
  // 只存在于部署机的忽略副本。判据认不出"读被审内容 vs 读运行态",就不该假装认得(§12e 同型:恒红门的结局是跳门)。
  eq(
    'G5a 大写 ROOT + 读盘 ⇒ loose-fs(既有口径,本票不动)',
    classify(
      'scripts/check-g5a.mjs',
      "const ROOT = resolve(__dirname, '..')\nreadFileSync(join(ROOT, REL), 'utf8')\n",
    ).kind,
    'loose-fs',
  )
  eq(
    'G5b 小写 root + 读盘 ⇒ unknown(已知空档:不误判红,也不假装看见)',
    classify(
      'scripts/check-g5b.mjs',
      "const root = resolve(__dirname, '..')\nreadFileSync(join(root, REL), 'utf8')\n",
    ).kind,
    'unknown',
  ) // F6–F9:收紧"import 层 ≠ 走层"的成对证明。四条要一起读 —— F6/F7 的红必须由 F1/F8 的绿
  // 反向钉住,否则"不红"可能只是判据失效;而 F8 防的是新判据把合法写法误伤(命名空间导入)。
  eq(
    'F6 引了层却自己 git show 读内容 ⇒ half-wired(半接线)',
    classify('scripts/check-f6.mjs', HALF).kind,
    'half-wired',
  )
  eq(
    'F7 引了层却按磁盘 readFileSync 读 ⇒ half-wired',
    classify('scripts/check-f7.mjs', HALF_FS).kind,
    'half-wired',
  )
  eq(
    'F8 命名空间导入 face.catBatch( ⇒ 仍算 face(新判据不得产假阳)',
    classify('scripts/check-f8.mjs', NS).kind,
    'face',
  )
  eq(
    'F9 只用层的非读取导出且不读内容 ⇒ no-content(不把门面函数当读取凭证,也不判红)',
    classify('scripts/check-f9.mjs', HELPER_ONLY).kind,
    'no-content',
  )
  // ─── V14–V18:同面封装(2026-11-08)─────────────────────────────────────────
  // 立因:13 道门把正文读取收进 readSources / readFaceOne / cov.faceRead 这类**同面封装**
  // (取哪一面由调用方 face 参数决定,封装内部走 catBatch / readWorktreeFile)。单文件正则看不见
  // 封装内部,于是整批被误报成 no-content —— 那是漏报。四条要一起读才成立:
  //   ① 命中在册出口 ⇒ face;② 引了封装却不调用、自己读盘 ⇒ 仍 red;③ 非读取出口 ⇒ 仍 no-content
  //   (否则"引了模块"会被当成通行证,正是 2026-09-26 收紧过的那一型)。
  const HELPER_READ_SOURCES =
    "import { readSources } from './lib/face-scan.mjs'\nconst { texts } = readSources(ROOT, 'head', files)\n"
  const HELPER_READ_SOURCES_ALIAS =
    "import { readSources as rs } from '../lib/face-scan.mjs'\nconst { texts } = rs(ROOT, 'head', files)\n"
  const HELPER_READ_SOURCES_NS =
    "import * as scan from './lib/face-scan.mjs'\nconst { texts } = scan.readSources(ROOT, 'head', files)\n"
  const HELPER_COV =
    "import { __test__ as cov } from './check-cross-end-screen-coverage.mjs'\nconst t = cov.faceRead('head', rel)\n"
  const HELPER_PARITY =
    "import { __test__ as parity } from './check-web-rn-screen-parity.mjs'\nconst m = parity.loadMapDetailed('head')\n"
  const HELPER_GATE_FACE =
    "import { readFaceBatch } from './lib/gate-face.mjs'\nconst m = readFaceBatch(ROOT, face, rels)\n"
  const HELPER_UNUSED =
    "import { readSources } from './lib/face-scan.mjs'\nimport { readFileSync } from 'node:fs'\nreadFileSync(join(ROOT, 'a.ts'), 'utf8')\n"
  const HELPER_NON_READ_ENTRY =
    "import { __test__ as cov } from './check-cross-end-screen-coverage.mjs'\nconst e = cov.evaluateMap(a, b, c, 'head')\n"
  const HELPER_SHELL =
    "import { run } from './lib/ledger-eaten-rows.mjs'\nconst got = run({ root, face })\n"
  eq(
    'V14a 经 face-scan.readSources 取内容 ⇒ face(此前误报 no-content)',
    classify('scripts/check-f14a.mjs', HELPER_READ_SOURCES).kind,
    'face',
  )
  eq(
    'V14b 别名导入 readSources as rs ⇒ face(不得只认字面导入名)',
    classify('scripts/check-f14b.mjs', HELPER_READ_SOURCES_ALIAS).kind,
    'face',
  )
  eq(
    'V14c 命名空间导入 scan.readSources ⇒ face(同 LAYER_NS_RE 口径)',
    classify('scripts/check-f14c.mjs', HELPER_READ_SOURCES_NS).kind,
    'face',
  )
  eq(
    'V15a __test__ as cov 后 cov.faceRead ⇒ face',
    classify('scripts/check-f15a.mjs', HELPER_COV).kind,
    'face',
  )
  eq(
    'V15b __test__ as parity 后 parity.loadMapDetailed ⇒ face',
    classify('scripts/check-f15b.mjs', HELPER_PARITY).kind,
    'face',
  )
  eq(
    'V15c gate-face.readFaceBatch ⇒ face',
    classify('scripts/check-f15c.mjs', HELPER_GATE_FACE).kind,
    'face',
  )
  eq(
    'V16 引了封装却不调用、自己 readFileSync(join(ROOT…)) ⇒ 仍 loose-fs(引模块 ≠ 走了封装)',
    classify('scripts/check-f16.mjs', HELPER_UNUSED).kind,
    'loose-fs',
  )
  eq(
    'V17 引了在册模块的**非读取**出口(cov.evaluateMap)⇒ 仍 no-content(不得发通行证)',
    classify('scripts/check-f17.mjs', HELPER_NON_READ_ENTRY).kind,
    'no-content',
  )
  eq(
    'V18 薄壳 run({root, face}) ⇒ face(正文读取住在 plan-tasks.readPlan,仍按 face 参数取)',
    classify('scripts/check-f18.mjs', HELPER_SHELL).kind,
    'face',
  )
  // F10:half-wired 必须真的进判红集(staged 档),且单列计数 —— 只报总数等于没做这次收紧
  {
    const hw = decide({
      verdicts: [{ file: 'scripts/check-f6.mjs', kind: 'half-wired', why: 'x' }],
      mode: 'staged',
    })
    eq('F10a half-wired 在 staged 档判红', hw.exit, 1)
    eq('F10b half-wired 计入 counts.halfWired', hw.counts.halfWired, 1)
    eq(
      'F10c 全量档只报数不判红(存量一次性判红 = 恒红门)',
      decide({ verdicts: [{ file: 'a', kind: 'half-wired', why: 'x' }], mode: 'full' }).exit,
      0,
    )
  }
  // ─── F11–F13:清单与内容同面(2026-09-30 本门自身的缺陷)──────────────────────
  // 旧写法全量档拿 `git ls-files`(索引清单)去配 `HEAD:<path>` 的内容,于是别人一次 `git add`
  // 就能把本门的 HEAD 档打成 exit 2 无法判定 —— 本门看守的正是"清单与内容不得两面取数"。
  // 这三例的牙:把 listArgsFor('head') 退回 'ls-files' ⇒ F11 当场翻红(不是文案,是命令形状)。
  eq(
    'F11 全量档清单必须取 HEAD 树(ls-tree … HEAD)',
    listArgsFor('head').join(' '),
    'ls-tree -r --name-only -z HEAD',
  )
  eq(
    'F12 --staged 档清单仍取索引(diff --cached)',
    listArgsFor('staged').slice(0, 2).join(' '),
    'diff --cached',
  )
  eq(
    'F13 在飞未入库的门只报数,不改退出码(不得把别人的 staged 打成"无法判定")',
    decide({ verdicts: [], mode: 'full', pending: ['scripts/check-x.mjs'] }).exit,
    0,
  )
  eq(
    'F14 在飞未入库必须被量出来并计数(报了才不算静默漏掉)',
    decide({ verdicts: [], mode: 'full', pending: ['scripts/check-x.mjs'] }).counts.pendingInIndex,
    1,
  )
  eq(
    'F15 未声明 pending 时计数为 0(不得凭空冒出债务)',
    decide({ verdicts: [], mode: 'full' }).counts.pendingInIndex,
    0,
  )
  eq('F2 散写 git 内容 ⇒ loose-git', classify('scripts/check-b.mjs', GIT).kind, 'loose-git')
  eq('F3 磁盘 + 仓库锚点 ⇒ loose-fs', classify('scripts/check-c.mjs', FS).kind, 'loose-fs')
  eq(
    'F4 只读夹具(无仓库锚点)⇒ unknown,不判红',
    classify('scripts/check-d.mjs', FIXTURE).kind,
    'unknown',
  )
  eq('F5 不读内容 ⇒ no-content', classify('scripts/check-e.mjs', PURE).kind, 'no-content')
  // ─── P 系列:预拼常量(2026-09-26)────────────────────────────────────────
  // 一条**必须一起读**的设计:P 里除了 P1/P9/P10,都插了 BLIND 那一行。原因不是审美 ——
  // 旧的 looseFs 判据是**整文件合取**(文中任一处 readFileSync( + 任一处 join(ROOT ⇒ loose-fs),
  // 而预拼常量声明本身就把 `join(ROOT` 写进了文本。所以不遮蔽朴素遮噪机的话,这些夹具全部由**旧**
  // 判据判红,新判据一条都不被问到最后"全绿"却毫无牙齿(§22c:判据失效的表现永远是安静)。
  // BLIND = `/(["']/g`:朴素机器把那个单引号当字符串开头,一路找不到配对 ⇒ 此后半份文件被吞掉,
  // `readFileSync(` 这个 token 在遮噪后的文本里一个不剩。这正是 HEAD 面上 24 道门的真实处境。
  const PJ_HEAD =
    "import { readFileSync } from 'node:fs'\nimport { dirname, join, resolve } from 'node:path'\nimport { fileURLToPath } from 'node:url'\nconst ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')\n"
  const PJ_TAIL = "const display = readFileSync(TOOL_FILE, 'utf8')\n"
  const BLIND = 'const qre = /["\']/g\n'
  // P1 用**票面那段原样代码**(不含 BLIND):要的就是"这一型的结果必须是 loose-fs"这个终态。
  eq(
    'P1 票面原样形态(预拼常量 + 调用现场无锚点)⇒ loose-fs',
    classify(
      'scripts/check-p1.mjs',
      PJ_HEAD +
        "const TOOL_FILE = join(ROOT, 'packages', 'shared', 'src', 'chat', 'tool-display.ts')\n" +
        PJ_TAIL,
    ).kind,
    'loose-fs',
  )
  // P2 = P1 去掉旧判据的遮蔽版:证明"loose-fs"这一格是新判据给的,不是旧合取顺手接住的。
  eq(
    'P2 同型 + 朴素遮噪被吞 ⇒ 仍 loose-fs(新判据建在认正则的第二遍上)',
    classify(
      'scripts/check-p2.mjs',
      PJ_HEAD +
        BLIND +
        "const TOOL_FILE = join(ROOT, 'packages', 'shared', 'src', 'chat', 'tool-display.ts')\n" +
        PJ_TAIL,
    ).kind,
    'loose-fs',
  )
  eq(
    'P3 多行初值 join(\\n ROOT, …) 也算声明位 ⇒ loose-fs',
    classify(
      'scripts/check-p3.mjs',
      PJ_HEAD +
        BLIND +
        "const TOOL_FILE = join(\n  ROOT,\n  'apps',\n  'web',\n  'x.ts',\n)\n" +
        PJ_TAIL,
    ).kind,
    'loose-fs',
  )
  eq(
    'P4 嵌套拼法 readFileSync(join(BASE_DIR, f)) ⇒ loose-fs(实参按深度配对,不被 [^)] 截断)',
    classify(
      'scripts/check-p4.mjs',
      PJ_HEAD +
        BLIND +
        "const BASE_DIR = join(ROOT, 'packages', 'database', 'drizzle')\nreadFileSync(join(BASE_DIR, f), 'utf8')\n",
    ).kind,
    'loose-fs',
  )
  // P5–P8 / P20:白名单边界的反向锁。**这两条必须一起读,而且方向要说清**:
  //  ① 预拼常量规则(它才是本票要测的那条)对这些形态**必须一条都不 qualify** —— 由 `pre` 计数钉死;
  //  ② `classify` 的最终档在遮噪修复之后是 **loose-fs**,因为**旧的那条整文件合取**
  //     (`readFileSync(` 任一处 × `join(ROOT` 任一处,不做就近配对)本来就不看白名单。
  // 这不是本票新引入的假阳:用 HEAD 那版分类器跑**不带 BLIND**的同一份夹具,结论同样是
  //  loose-fs(实测 A/B:OLD 无 BLIND=loose-fs / OLD 带 BLIND=no-content / NEW 两种都 loose-fs)。
  // BLIND 那行过去只是**碰巧**把合取的两半一起吞掉了,所以这些夹具测到的一直是遮噪机的失明,
  // 而不是白名单在守门 —— 把它当白名单的胜利会替一个潜在假阳背书。那一格的真正出口是
  // **认识 gitignore 语义**的窄判据(参照 `check-prod-bundle-shadow` 的 S2),已按现读数据登记在
  // REPO_ANCHOR_RE 的头注里,不得用"给白名单再加几个名字"冒充修好它。
  const pShape = (body) => {
    const code = maskComments(PJ_HEAD + body)
    const scanned = scanLiterals(code)
    const names = prejoinedRepoConsts(code, scanned)
    return {
      kind: classify('scripts/p.mjs', PJ_HEAD + body).kind,
      // qual = 预拼规则**登记到**的仓库常量名个数;read = 这些常量真出现在某次读取的**实参**里
      qual: names.size,
      read: readsPrejoinedConst(scanned.blanked, names).length,
    }
  }
  // 阳性对照:同一台 pShape 在"白名单内 + 直接读取"的形态上必须报 qual:1 / read:1。
  // 没有这条,下面那一排 read:0 完全可能只是"helper 根本没跑"(§22c 的复读机教训)。
  eq(
    'P4b pShape 阳性对照(白名单内 + 直接读取 ⇒ qual 1 / read 1)',
    pShape("const PLAN_FILE = join(ROOT, 'PROJECT_PLAN.md')\nreadFileSync(PLAN_FILE, 'utf8')\n"),
    { kind: 'loose-fs', qual: 1, read: 1 },
  )
  eq(
    'P5 .ihui-agent/state 运行台账 ⇒ 预拼规则不 qualify(合取仍判 loose-fs,见上)',
    pShape(
      "const LEDGER = join(ROOT, '.ihui-agent', 'state', 'push-state.json')\nreadFileSync(LEDGER, 'utf8')\n",
    ),
    { kind: 'loose-fs', qual: 0, read: 0 },
  )
  eq(
    'P6 deploy/prod-bundle(按设计只存在于部署机)⇒ 预拼规则不 qualify',
    pShape(
      "const RUNNING = join(ROOT, 'deploy', 'prod-bundle', 'monitor.ps1')\nreadFileSync(RUNNING, 'utf8')\n",
    ),
    { kind: 'loose-fs', qual: 0, read: 0 },
  )
  eq(
    'P7 CI tee 产物 __gate_result.txt ⇒ 预拼规则不 qualify',
    pShape(
      "const RESULT_FILE = join(ROOT, '__gate_result.txt')\nreadFileSync(RESULT_FILE, 'utf8')\n",
    ),
    { kind: 'loose-fs', qual: 0, read: 0 },
  )
  eq(
    'P8 dirname(ROOT) 逃到父目录(ROOT 不是基参数)⇒ 预拼规则不 qualify',
    pShape("const PARENT = dirname(ROOT)\nreadFileSync(join(PARENT, 'x.txt'), 'utf8')\n"),
    { kind: 'loose-fs', qual: 0, read: 0 },
  )
  eq(
    'P9 路径来自 argv ⇒ 不得 loose-fs(提交者结构上满足不了)',
    classify(
      'scripts/check-p9.mjs',
      "const TARGET = process.argv[2]\nreadFileSync(TARGET, 'utf8')\n",
    ).kind,
    'unknown',
  )
  eq(
    'P10 临时夹具根 ⇒ 不得 loose-fs',
    classify(
      'scripts/check-p10.mjs',
      "const SCRATCH_DIR = mkScratch('t')\nreadFileSync(SCRATCH_DIR, 'utf8')\n",
    ).kind,
    'unknown',
  )
  // P11/P12:判序锁 —— 新判据不许插队到"层"与"半接线"前面。
  eq(
    'P11 走了层的读取入口 + 预拼常量 ⇒ 仍 face',
    classify(
      'scripts/check-p11.mjs',
      "import { catBatch } from './lib/face-reader.mjs'\n" +
        PJ_HEAD +
        BLIND +
        "const TOOL_FILE = join(ROOT, 'packages', 'a.ts')\ncatBatch(ROOT, ['HEAD:a.ts'])\n" +
        PJ_TAIL,
    ).kind,
    'face',
  )
  eq(
    'P12 引了层却按预拼常量读盘 ⇒ half-wired(不是 loose-fs)',
    classify(
      'scripts/check-p12.mjs',
      "import { selectFace } from './lib/face-reader.mjs'\n" +
        PJ_HEAD +
        BLIND +
        "const TOOL_FILE = join(ROOT, 'packages', 'a.ts')\n" +
        PJ_TAIL,
    ).kind,
    'half-wired',
  )
  // P13/P14:遮噪方向 —— 文档串里逐字写着这种调用不得算调用(F15 在新判据上的等价物);
  // P14 是它的阳性对照,否则 P13 可能只是"判据根本没跑"。
  eq(
    'P13 模板串里的 readFileSync(TOOL_FILE) 不算调用 ⇒ no-content',
    classify(
      'scripts/check-p13.mjs',
      PJ_HEAD +
        BLIND +
        "const TOOL_FILE = join(ROOT, 'packages', 'a.ts')\nconst doc = `readFileSync(TOOL_FILE, 'utf8')`\n",
    ).kind,
    'no-content',
  )
  eq(
    'P14 同一份文件真有一处调用 ⇒ loose-fs(P13 不是恒绿的证明)',
    classify(
      'scripts/check-p14.mjs',
      PJ_HEAD +
        BLIND +
        "const TOOL_FILE = join(ROOT, 'packages', 'a.ts')\nconst doc = `readFileSync(TOOL_FILE, 'utf8')`\nreadFileSync(TOOL_FILE, 'utf8')\n",
    ).kind,
    'loose-fs',
  )
  // P15 名单正向证明(门 120 同族规矩):白名单不能是张死表 —— 每个在册首段都必须真能被命中一次。
  for (const d of REPO_CONTENT_DIRS)
    eq(
      `P15 白名单首段 ${d}/ 真能命中`,
      classify(
        'scripts/check-p15.mjs',
        PJ_HEAD +
          BLIND +
          `const ONE_PATH = join(ROOT, '${d}', 'a.ts')\nconst v = readFileSync(ONE_PATH, 'utf8')\n`,
      ).kind,
      'loose-fs',
    )
  // P16 的 `\b` 牙齿现在**必须在单元层测**:classify 的档位由整文件合取给出(文件里同时有
  // `join(ROOT` 与 `readFileSync(`),预拼规则有没有把 TOOLX 误认成 TOOL,合取一点也看不见。
  // 把它留在 classify 层,等于让一条不参与该结论的判据拿合取产出的红去发合格证。
  {
    const body = "const TOOL = join(ROOT, 'packages', 'a.ts')\nreadFileSync(TOOLX, 'utf8')\n"
    const code = maskComments(PJ_HEAD + body)
    const names = prejoinedRepoConsts(code)
    eq('P16a 声明侧认出的常量名恰为 TOOL', [...names].sort(), ['TOOL'])
    eq(
      'P16b 前缀不得误伤 TOOLX(\\b 有牙,单元层证明)',
      readsPrejoinedConst(scanLiterals(code).blanked, names),
      [],
    )
    eq(
      'P16c 同一份文本最终由**合取**判 loose-fs(与预拼规则无关,故牙齿不得放这层)',
      classify('scripts/check-p16.mjs', PJ_HEAD + BLIND + body).kind,
      'loose-fs',
    )
  }
  // P17:反向锁 —— 这条规则**不是**把锚点判据放宽了。REPO_ANCHOR_RE 的源码形态必须逐字未动。
  // 档位由 no-content 变 **unknown**:遮噪修好后 `readFileSync(` 这个 token 回来了,"读文件但找不到
  // 仓库锚点"被如实命中;unknown **不进判红集**,所以"小写 root 不当锚点"这条锁的强度一字未变。
  eq(
    'P17 小写 root 仍不被当锚点(票面"不得放宽 REPO_ANCHOR_RE";落 unknown,不判红)',
    classify(
      'scripts/check-p17.mjs',
      "const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')\n" +
        BLIND +
        "const TOOL_FILE = join(root, 'packages', 'a.ts')\nreadFileSync(TOOL_FILE, 'utf8')\n",
    ).kind,
    'unknown',
  )
  eq(
    'P18 REPO_ANCHOR_RE 源码未被改写',
    REPO_ANCHOR_RE.source,
    '(?:join|resolve|normalize|dirname|isAbsolute)\\s*\\([^)]{0,40}\\bROOT\\b',
  )
  // P19:REPO_CONTENT_FILE_RE 也需要正向证明(门 120 的规矩:只有反向锁的名单可以是死表)。
  eq(
    'P19 根级被跟踪单文件命中 FILE_RE ⇒ loose-fs',
    classify(
      'scripts/check-p19.mjs',
      PJ_HEAD +
        BLIND +
        "const PLAN_FILE = join(ROOT, 'PROJECT_PLAN.md')\nreadFileSync(PLAN_FILE, 'utf8')\n",
    ).kind,
    'loose-fs',
  )
  // P20/P21 记的是**预拼规则自己的两格看不见**,不是"classify 不判红":
  //  遮噪修好后 `readFileSync(` 这个 token 一直在场,而合取判据本来就不看白名单、不做配对,
  //  所以这两格的 classify 终态是 loose-fs。**这两条必须读成"白名单在此不参与"** ——
  //  否则会把合取顺手接住的一格,误记成预拼规则赢下的一格(§22c 的复读机正是这个形状)。
  //  P20 点开头的根级文件被 FILE_RE 挡在外面:点前缀在本仓是机器态的标记(`.ihui-agent/state/`、
  //     `.ihui-agent/`、`.deploy.lock/`、`.env*`),判据不认识 gitignore 就分不开 ⇒ qual 0。
  //     **这一格由上面的构造面证明(qual 0 而终态 loose-fs),不靠仓里恰好有样本** ——
  //     原先写的是"唯一这么写的 `check-api-routes.mjs` 由合取兜住",而该文件已于
  //     2026-09-26(`1e7ed628e9b`,守门 8 扩三端)迁进取材层变成 `face`,那句"现读有样本"当场失真。
  //     教训与镜像 T22 同一条:**不得把仓库瞬时状态当恒定前提**,证一条排除的代价只能用构造面。
  //     人群侧的活体检查改由镜像 T22 承担:HEAD 上任何读点开头根级文件的门,终态不得是
  //     `no-content`(看不见),必须是 `loose-fs`(合取接住)或 `face`(已迁移)。
  //  P21 常量喂给遍历器、真正的读取发生在遍历里(两跳)⇒ 常量**在册**(qual 1)但读取实参里
  //     找不到它(read 0):本规则不追数据流。HEAD 面这两跳门(check-tagsview-visual /
  //     check-i18n-namespace-passing)现在**由合取**判红,所以这一格不再是"整道门看不见",
  //     只是"这一条规则不追"。
  eq(
    'P20 点开头根级文件 ⇒ qual 0(已知漏报,理由见注释;终态由合取给)',
    pShape("const IGNORE_FILE = join(ROOT, '.x-ignore.json')\nreadFileSync(IGNORE_FILE, 'utf8')\n"),
    { kind: 'loose-fs', qual: 0, read: 0 },
  )
  eq(
    'P21 两跳(常量→walker→局部变量)⇒ qual 1 但 read 0(本规则不追数据流)',
    pShape(
      "const WEB_ROOT = resolve(ROOT, 'apps/web')\nwalkFiles(WEB_ROOT, files)\nfor (const file of files) readFileSync(file, 'utf8')\n",
    ),
    { kind: 'loose-fs', qual: 1, read: 0 },
  )
  // ─── R 系列:本票的核心缺陷(遮噪不认正则字面量)───────────────────────────
  // R1 阳性对子:**唯一**一处内容读取藏在一行正则字面量之后。修遮噪之前这里是 no-content
  // (朴素机器把 `'` 当字符串开栏,后半份文件整片被吞),修之后必须是 loose-fs。
  // 这一条就是"24 道门被误判"那一型的最小复现,不得用"给白名单加名字"之类的旁路消掉。
  eq(
    'R1 正则字面量之后的唯一读取 ⇒ loose-fs(修遮噪前 = no-content)',
    classify(
      'scripts/check-r1.mjs',
      "import { readFileSync } from 'node:fs'\nconst re = /[\"']/g\nreadFileSync(join(ROOT, 'apps/web/src/x.ts'), 'utf8')\n",
    ).kind,
    'loose-fs',
  )
  // R1b 遮噪**仍然有效**的反向对照:同一个 token 写在正则**体内**时不得被当成调用。
  // 没有这条,R1 的红可能只是"遮噪被整体关掉"的假象(判据失效的表现永远是安静)。
  eq(
    'R1b 正则体内写着 readFileSync(join(ROOT 不算读取 ⇒ no-content',
    classify('scripts/check-r1b.mjs', 'const re = /readFileSync\\(join\\(ROOT/g\nconst n = 1\n')
      .kind,
    'no-content',
  )
  // R2 阴性对子:**真除法**不得开正则状态。`width / height` 之后同行还有一个字符串字面量,
  // 若那个 `/` 被误认成正则起始,扫描器会把一路到行尾(或到下一个 `/`)都当成正文清掉,
  // `'apps/web'` 就从 strings 清单里消失 —— 消失即"首段白名单再也看不见",判据会静默变宽。
  {
    const div =
      "const ratio = width / height\nconst note = 'apps/web'\nreadFileSync(join(ROOT, note), 'utf8')\n"
    const { strings } = scanLiterals(maskComments(div))
    eq(
      'R2 除法不开正则状态(同行的字符串仍然在册)',
      strings.some((s) => s.body === 'apps/web'),
      true,
    )
    eq(
      'R2b 同份文本仍判 loose-fs(阴性对子不得把真读取也一起吞掉)',
      classify('scripts/check-r2.mjs', div).kind,
      'loose-fs',
    )
    // R2c:除法链不能被当成正则(两个 `/` 都不闭合 ⇒ 任何东西都不许被清)
    eq(
      'R2c 连续除法不误开正则状态',
      scanSpans('const q = a / b / c\n').filter((s) => s.kind === 'regex').length,
      0,
    )
  }
  // R3(不在这里,刻意留空):"只剩一台遮噪机"这件事**不能**用 blankStrings 与
  // scanLiterals 的输出等值来证明 —— 前者本就是后者的投影,那是条恒真式(§22c:测试只复读
  // 实现就是复读机)。锁放在镜像测试里按**源码形状**判(mirror T24)。

  eq('F6 非门脚本文件名不参与 glob', GATE_GLOB.test('apps/cli/src/tools/memory.ts'), false)
  eq(
    'F7 注释里的标识符不算调用(遮噪后不可见)',
    classify('scripts/check-f.mjs', '// 这里解释 cat-file 是什么\nexport const x = 1\n').kind,
    'no-content',
  )
  eq(
    'F8 自豁免在位(本门不得把自己判红)',
    classify('scripts/check-gate-face-discipline.mjs', GIT).kind,
    'self',
  )
  // 聚合的两档方向:同一份散写,提交档判红、全量档只报数
  const v = [{ file: 'scripts/check-b.mjs', kind: 'loose-git', why: 'x' }]
  eq('F9 staged 档:散写判红', decide({ verdicts: v, mode: 'staged' }).exit, 1)
  eq(
    'F10 full 档:同一份散写只报数(存量不得钉红无关提交)',
    decide({ verdicts: v, mode: 'full' }).exit,
    0,
  )
  eq(
    'F11 取不到内容 ⇒ exit 2(不冒红也不记绿)',
    decide({ verdicts: [{ file: 'x', kind: 'unreadable', why: 'y' }], mode: 'staged' }).exit,
    2,
  )
  eq(
    'F12 全合规 ⇒ 0',
    decide({ verdicts: [{ file: 'x', kind: 'face', why: '' }], mode: 'staged' }).exit,
    0,
  )
  eq(
    'F13 unknown 一律不进红(宁漏不误报)',
    decide({ verdicts: [{ file: 'x', kind: 'unknown', why: '' }], mode: 'staged' }).exit,
    0,
  )
  // 差值棘轮的锚点方向(2026-10-16 补):`--staged` 的红必须是**本次带进来的**,存量同档只报数。
  // 这四格各自钉住一个失效方向,少任何一格都等于把判据做成恒红门或把它挖空。
  eq(
    'F13b 存量同档(HEAD 本来就是 loose-fs)⇒ 不判红,但必须报数',
    (() => {
      const r = decide({
        verdicts: [{ file: 'x', kind: 'loose-fs', headKind: 'loose-fs', why: '' }],
        mode: 'staged',
      })
      return (
        r.exit === 0 &&
        r.red.length === 0 &&
        r.inherited.length === 1 &&
        r.counts.loose === 1 &&
        r.counts.inheritedRed === 1
      )
    })(),
    true,
  )
  eq(
    'F13c 牙还在:HEAD 经取材层而现在散写 ⇒ 照判红',
    decide({
      verdicts: [{ file: 'x', kind: 'loose-fs', headKind: 'face', why: '' }],
      mode: 'staged',
    }).exit,
    1,
  )
  eq(
    'F13d 没带对照(旧调用方/对照面取不到)⇒ 一律照判红,收紧方向不许因为量不到就松动',
    decide({ verdicts: [{ file: 'x', kind: 'loose-fs', why: '' }], mode: 'staged' }).exit,
    1,
  )
  eq(
    'F13e HEAD 里没有这个文件(本次新增的门)⇒ 判红',
    decide({
      verdicts: [{ file: 'x', kind: 'loose-fs', headKind: 'absent', why: '' }],
      mode: 'staged',
    }).exit,
    1,
  )
  eq(
    'F13f 换个散写形态(HEAD loose-git → 现在 loose-fs)仍是同一扇红门:不新增红,但报数',
    (() => {
      const r = decide({
        verdicts: [{ file: 'x', kind: 'loose-fs', headKind: 'loose-git', why: '' }],
        mode: 'staged',
      })
      return r.exit === 0 && r.inherited.length === 1 && r.counts.loose === 1
    })(),
    true,
  )
  eq(
    'F13g full 档不受对照影响:同一份散写仍然只报数(存量语义与 headKind 无关)',
    decide({ verdicts: [{ file: 'x', kind: 'loose-fs', headKind: 'face', why: '' }], mode: 'full' })
      .exit,
    0,
  )
  // 遮噪两层各自的方向(第一版就是因为混用一层而 F1/F2 双双假绿)
  eq(
    'F14 注释里写 face-reader 路径不算合规(伪合规必须被拒)',
    classify('scripts/check-g.mjs', "// 建议改成 from './lib/face-reader.mjs'\n" + FS).kind,
    'loose-fs',
  )
  eq(
    'F15 模板串里的 readFileSync 不算调用(遮噪后不可见)',
    classify(
      'scripts/check-h.mjs',
      'const doc = `readFileSync(join(ROOT, x))`\nexport const y = 1\n',
    ).kind,
    'no-content',
  )
  eq(
    'F16 别名导入读取入口并真调用(as + 多行)⇒ face',
    classify(
      'scripts/check-i.mjs',
      "import {\n  catBatch as readBlobs,\n} from '../lib/face-reader.mjs'\nconst t = readBlobs(ROOT, ['HEAD:a.ts'])\n",
    ).kind,
    'face',
  )
  eq(
    'F16b 别名导入却从不调用 ⇒ 不算 face(收紧的边界:引了名字不等于用了它)',
    classify(
      'scripts/check-i2.mjs',
      "import {\n  catBatch as readBlobs,\n} from '../lib/face-reader.mjs'\nconsole.log(1)\n",
    ).kind,
    'no-content',
  )
  console.log(
    fail
      ? `\n❌ 自检 ${fail}/${ran} 例失败`
      : `\n全部 ${ran} 例通过(四形态分类 + 遮噪反向 + 两档方向对照 + 三态退出码)`,
  )
  process.exit(fail ? 1 : 0)
}

// §22d:被 import 时不得触发 CLI 副作用(镜像测试要 import 判据函数)
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  if (process.argv[2] === '--self-test') selfTest()
  else process.exit(main(process.argv.slice(2)))
}

export const __test__ = {
  classify,
  decide,
  listArgsFor,
  listGates,
  usesLayerRead,
  gitContentReads,
  flagValue,
  resolveRootArg,
  prejoinedRepoConsts,
  readsPrejoinedConst,
  scanLiterals,
  scanSpans,
  regexCanStart,
  blankByMask,
  blankStrings,
  maskComments,
  REPO_CONTENT_DIR_RE,
  REPO_CONTENT_DIRS,
  REPO_CONTENT_FILE_RE,
  FS_READ_FNS,
  GATE_GLOB,
  SELF_EXEMPT,
  analyze,
  listGates,
  SELF_SKIP,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
