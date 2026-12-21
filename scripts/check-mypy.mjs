#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * mypy 类型检查守门(2026-07-26 立;2026-09-29 补"判定面 vs 机器现场")
 *
 * 防止 ai-service Python 代码类型错误回退:
 *   项目刚完成 mypy 全库清零(4 批次累计 256→0 errors,226 source files),
 *   但当前 mypy 检查只在 `pnpm typecheck:full` 中手工运行,没有 pre-commit 守门。
 *   一旦有 agent 改 Python 代码引入类型错误,typecheck:full 可能被 --no-verify 跳过,
 *   导致 mypy errors 回退。本脚本在 staged 涉及 apps/ai-service 下任意 .py 文件时触发
 *   mypy 检查,0 errors 才通过。
 *
 * 判定面(2026-09-29 改,与守门 70/77/83/98/103/118 同口径):
 *   全量档   ⇒ **HEAD 面**;`--staged` ⇒ **索引面**;`--worktree` ⇒ 磁盘(仅人工逃生舱)
 *   两个面旗同给 ⇒ exit 2(互斥,取哪一面都会让另一面成为假绿)。
 *   面内容经 `scripts/lib/face-reader.mjs` 的 catBatch 取,再**物化**到 `scripts/lib/scratch-dir.mjs`
 *   的临时目录里跑 mypy —— mypy 是外部工具,它只能看见磁盘,所以"判被审面"必须先物化。
 *
 * 为什么要物化(实测,不是假想):
 *   旧版把 mypy 跑在**共享工作树**上,于是邻居未提交的在飞文件被算成本仓类型债。本仓 2026-09-29
 *   现读到的形态:工作树里并存 `app/services/sandbox.py`(已跟踪)与 `app/services/sandbox/`
 *   (**未跟踪**包)⇒ Python 包遮蔽同名模块,mypy 解到那一份未跟踪包,报出 2 条 attr-defined;
 *   而这两条报错的**语句本身**在 HEAD 与索引面逐字相同 —— 被审代码无罪,红的是机器现场。
 *   后果是 AGENTS §12e 那一型:任何人暂存 ai-service 的 .py 都被这道与己无关的红挡住,
 *   一次绕过 = 该提交全部守门作废。
 *   同一轮对照:HEAD 面另有 2 条**真**已入库错误(`app/routers/llm.py` 的 arg-type),
 *   物化后照旧判红 ⇒ 本次改动只关掉误红,没有削弱对已入库代码的判红能力。
 *
 * 用法:
 *   node scripts/check-mypy.mjs             全量档:判 HEAD 面(物化后跑 mypy)
 *   node scripts/check-mypy.mjs --staged    仅 staged 涉及 apps/ai-service 下 .py 时判索引面
 *   node scripts/check-mypy.mjs --worktree  人工复现工作树跑法(结论不得作为提交门禁)
 *   node scripts/check-mypy.mjs --help      打印帮助
 *
 * 退出码:
 *   0  判定面 0 errors;或 --staged 无 Python 改动;或本机拿不到 mypy(环境缺失,非代码问题)
 *   1  判定面确有 mypy 类型错误
 *   2  **无法判定**:取材/物化取不到、面上枚举到 0 个可检文件、mypy 自身以 rc≠0/1 退出、两面旗同给
 *      —— 既不冒红也不记绿(把没判写成判过了是本仓最高频失效型)
 *
 * 跳过方式(紧急场景):
 *   HUSKY_SKIP_MYPY=1 git commit ...
 *
 * 与 guardian-runner.mjs 集成位置:
 *   guardian-runner 第 35 项(blocking),在 30a(check-commit-loss-guard)之后、
 *   2d(warn-only 区)之前。原任务描述要求 id '31',但 '31' 已被 verify-auth-shell.mjs
 *   占用(同日 2026-07-26 新增),'34' 也被 check-ts-ignore.mjs 占用,故用下一个可用
 *   编号 '35'。
 *
 * 依赖:apps/ai-service/pyproject.toml 的 [tool.mypy] 配置(已就绪,不修改)。
 *   mypy 命令继承 pyproject.toml 配置 + --ignore-missing-imports 兼容第三方库
 *   + --strict 强制严格模式(防止 pyproject.toml strict 被改回 false 降级)。
 */
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  Undetermined,
  assertRepoRoot,
  catBatch,
  gitRaw,
  selectFace,
  listFacePathsFor,
} from './lib/face-reader.mjs'
import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'

/** ROOT 由脚本自身位置推导(AGENTS §15)。旧写法按调用者的当前目录取根,让"扫哪棵树"随站位漂 —— 守门 70 的镜像测试 13/14 恒红就是这一型。 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const AI_REL = 'apps/ai-service'
const AI_PREFIX = 'apps/ai-service/'
const GIT_TIMEOUT = 120000
const BATCH_TIMEOUT = 240000
/** 一次全量 mypy 实测 43–60s(物化面没有热缓存);环境变量只用于放宽,不用于关掉判定。 */
const MYPY_TIMEOUT = Number(process.env.IHUI_MYPY_GATE_TIMEOUT_MS || 900000)
const argv = process.argv.slice(2)
const showHelp = argv.includes('--help') || argv.includes('-h')

// === 颜色(对齐 guardian-runner.mjs 的 C 对象) ===
const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

// === Help ===
if (showHelp) {
  console.log(`
check-mypy.mjs — mypy 类型检查守门(防 ai-service Python 类型回退)

判定面(先选面,再跑工具):
  默认        判 **HEAD 面** —— 先把该面上的 Python 文件物化到临时目录,再在那里跑 mypy
  --staged    判 **索引面** —— 即"这次会被提交进去的那一份内容";邻居在工作树里改的、
              以及未跟踪的在飞文件都不参与,因此不会被算成本仓类型债
  --worktree  判磁盘(仅人工复现用,结论不得作为提交门禁)
  --staged 与 --worktree 同给 ⇒ exit 2(两面互斥,取哪一面都会让另一面成为假绿)

用法:
  node scripts/check-mypy.mjs             全量档(判 HEAD 面)
  node scripts/check-mypy.mjs --staged    提交链档(判索引面,无 ai-service .py 暂存则跳过)
  node scripts/check-mypy.mjs --worktree  人工:在工作树复现旧行为
  node scripts/check-mypy.mjs --help      打印此帮助

退出码:
  0  判定面 0 errors(或 --staged 无 Python 改动 / 本机拿不到 mypy:环境缺失,非代码问题)
  1  判定面确有 mypy 类型错误
  2  无法判定(取材或物化取不到、面上枚举到 0 个可检文件、mypy 以 rc∉{0,1} 退出、两面旗同给)

跳过方式(紧急场景,不推荐):
  HUSKY_SKIP_MYPY=1 git commit ...

执行命令(在**物化出来的判定面**里):
  mypy app --ignore-missing-imports --strict
  (继承该面上的 pyproject.toml [tool.mypy] 配置 + --strict 双保险)

背景:
  项目刚完成 mypy 全库清零(4 批次 256→0 errors,226 source files),
  本守门防止后续 agent 改 Python 代码引入类型错误回退。
  集成位置:guardian-runner.mjs 第 35 项(blocking,pre-commit 一律带 --staged)。
`)
  process.exit(0)
}

// ===========================================================================
// 纯判据(§22c:导出给镜像测试,测试里不得再抄一份)
// ===========================================================================

/**
 * 哪些路径进物化集合。
 * `.py`/`.pyi` **整个 apps/ai-service 子树都取**(不只 app/ 下面):mypy 虽然只检 `app`,
 * 但会顺着 import 走;少物化一个兄弟模块 + `ignore_missing_imports=true` = 静默少检,
 * 那等于给判定面发一张假合格证。`pyproject.toml` 是 mypy 的配置源,必须在面内。
 */
export function isMaterializable(rel) {
  if (!rel.startsWith(AI_PREFIX)) return false
  if (rel === `${AI_PREFIX}pyproject.toml`) return true
  return rel.endsWith('.py') || rel.endsWith('.pyi')
}

/** 面上的 blob 规格前缀:索引面 `:path`、HEAD 面 `HEAD:path`(与守门 105/118 同一条写法)。 */
export function faceSpecPrefix(face) {
  if (face === 'staged') return ':'
  if (face === 'head') return 'HEAD:'
  return null
}

/**
 * mypy 的"实检 N 个源文件" —— 两种版式都要认(纯函数):
 *   Success: no issues found in 571 source files
 *   Found 2 errors in 1 file (checked 571 source files)
 * 只写后一种的旧判据会把成功跑读成 `?`,而"实检数"正是覆盖面自证唯一的那个数 ——
 * 读不到它,那条防线等于没有。
 */
export function checkedCount(text) {
  const s = String(text || '')
  const found = /\(checked (\d+) source files?\)/.exec(s) || /checked (\d+) source files?/.exec(s)
  if (found) return Number(found[1])
  const ok = /no issues found in (\d+) source files?/.exec(s)
  return ok ? Number(ok[1]) : null
}

/**
 * mypy 的退出码分流(纯函数)。
 * 旧版把 rc∉{0} 一律说成"Python 代码有 mypy 类型错误",而 rc=2 是 mypy **自身**(配置错/内部错误)
 * 的退出码 —— 那不是一个类型结论。把工具故障说成代码回归,与 2026-09-12 修掉的"环境缺失伪装成
 * 代码回归"是同一条禁令的另一半。
 */
export function classifyMypyStatus(status, signal) {
  if (signal) return 'killed'
  if (status === null || status === undefined) return 'killed'
  if (status === 0) return 'pass'
  if (status === 1) return 'errors'
  return 'broken'
}

/** 面标签(每一行结论都要带上它,免得读报告的人把某一面当成仓库事实)。 */
export function faceLabelOf(face) {
  if (face === 'staged') return '索引 blob(物化后判定)'
  if (face === 'head') return 'HEAD blob(物化后判定)'
  return '工作树磁盘(人工逃生舱,不得作为提交门禁)'
}

/** 在一个面上枚举可检文件清单(只做路径枚举,内容一律经 catBatch)。 */
export function listFacePaths(root, face) {
  // listFacePathsFor 枚举整仓;本门只检 apps/ai-service 下可物化的 Python/pyi/配置,
  // 必须先按 isMaterializable 收口,否则会把 2 万+ 非 Python 文件拖进物化面。
  return listFacePathsFor(root, face, { timeout: GIT_TIMEOUT }).filter(isMaterializable)
}

/**
 * 把一个面物化成临时目录里的 `apps/ai-service/...`,返回 {dir, written, missing, appPyOnFace}。
 * 内容只来自 `catBatch`(取材层),所以"枚举"与"内容"同面同轮 —— 混着取会产出自洽却错位的尺子。
 */
export function materializeFace(root, face, paths) {
  const prefix = faceSpecPrefix(face)
  if (!prefix) throw new Undetermined(`面 ${face} 不经物化通道(worktree 走磁盘)`)
  const map = catBatch(
    root,
    paths.map((p) => `${prefix}${p}`),
    {
      timeout: BATCH_TIMEOUT,
      maxBuffer: 1 << 29,
    },
  )
  const dir = mkScratch(`check-mypy-${face}-`)
  const missing = []
  let appPyOnFace = 0
  try {
    for (const rel of paths) {
      const text = map.get(`${prefix}${rel}`)
      if (typeof text !== 'string') {
        missing.push(rel)
        continue
      }
      if (rel.startsWith(`${AI_PREFIX}app/`) && rel.endsWith('.py')) appPyOnFace += 1
      const abs = join(dir, ...rel.split('/'))
      mkdirSync(dirname(abs), { recursive: true })
      writeFileSync(abs, text, 'utf8')
    }
  } catch (e) {
    rmScratch(dir)
    throw e
  }
  return { dir, written: paths.length - missing.length, missing, appPyOnFace }
}

/**
 * ===========================================================================
 * 覆盖面账目(2026-10-10 G-1117435):把"覆盖面不闭合"那条提示**自己算出来说的是哪些文件**
 * ===========================================================================
 * 立票现读(HEAD 面):mypy 实检 602 vs 面内 `app/` 下的 .py 数 603。四条曾被怀疑的解释都被现读证伪:
 *   ① pyproject `[tool.mypy] exclude = ["tests/","migrations/","alembic/"]` 在 app/ 下命中 0 条;
 *   ② 大小写同名路径 0 对;③ 包解析下的模块身份 603 条互不相同;④ 取材缺 0 个(catBatch 全命中)。
 * **实测到的口径差**在 mypy 的目录扫描层,不在物化层,也不等于"内容没被读过":
 *   依据文件 `apps/ai-service/.venv/Lib/site-packages/mypy/find_sources.py`(mypy 2.3.1,现读):
 *     :110-136 `SourceFinder.find_sources_in_dir` —— 同一目录清单里命中**目录**且其内有源 ⇒
 *            `seen.add(目录名)`;文件走 `if stem not in seen and suffix in PY_EXTENSIONS` ⇒
 *            **同目录同 stem 的后来者被静默跳过**,而 `checked N source files` 数的就是这批 BuildSource。
 *     :58-64   `keyfunc` 的排序契约逐字写着 `foo < foo.pyi < foo.py` ⇒ 同 stem 时目录最先、
 *            `.pyi` 存根次之、`.py` 最后 ⇒ 输掉位置的那个不计入 N。
 *   本面命中两条(逐条点名即可复核):
 *     A `app/services/sandbox.py` —— 被同名**包目录** `app/services/sandbox/`(HEAD 内只含
 *       `models.py`,无 `__init__.py`)占掉 `sandbox` 位;该文件本身仍经 import 跟踪被读取,日志原文
 *       `LOG:  Parsing <物化面>\app\services\sandbox.py (app.services.sandbox)` ⇒ **不是漏检**,只是不占 BuildSource。
 *     B `app/types/api_client.py` —— 被同名**存根** `app/types/api_client.pyi` 占位,日志原文
 *       `LOG:  Parsing app\types\api_client.pyi (app.types.api_client)`(同目录没有 `.py` 的 Parsing 行)
 *       ⇒ 类型口径本来就以 `.pyi` 为准,而存根自己计入 checked(净 +1 −1)。
 *   对账逐字成立:`603(app/ 下 .py) + 1(app/ 下 .pyi) − 2(同目录同 stem 去重) = 602 = mypy 实检`。
 *   复核方式(不改判定,只取证):物化面后在该面目录跑
 *     `mypy app --ignore-missing-imports --strict -v`
 *   取 `LOG:  Found source: ... path='...'` 的 path 集,与面内 `app/` 下的 .py/.pyi 清单求集合差 ⇒
 *   正好"少 2 个 .py、多 1 个 .pyi"(即上面的 A、B 加那个存根)。
 * 结论因此写进判据而不是只写在注释里:下面三个纯函数把"差集为空但计数不等"与"真的漏物化"分成两种
 * 输出形态,前者点名口径项并给出闭合的算式,**不再含糊地喊"请人工确认不是漏物化"**。
 * 三态一律**不改退出码**(主流程那句"刻意不因不等而改退出码"保持不变;拿它判红就是造一台与任何
 * 提交都无关的恒红门,§12e)。
 */

/** mypy 目录扫描认作源的扩展名集合(与 `find_sources.py` 的 PY_EXTENSIONS 同一族)。 */
export const MYPY_SOURCE_EXTS = ['.py', '.pyi']

/** 面内 `app/` 下会被 mypy 目录扫描看到的源路径(.py + .pyi;比 appPyOnFace 更贴 checked 的口径)。 */
export function appSourcePaths(paths) {
  return paths.filter(
    (p) => p.startsWith(`${AI_PREFIX}app/`) && MYPY_SOURCE_EXTS.some((e) => p.endsWith(e)),
  )
}

/**
 * 物化目录里**真实存在**的 `app/` 源路径清单 —— 与面内清单同口径,用来求集合差。
 * 为什么必须现读盘而不能只信 `written`:`written = paths.length - missing.length` 统计的是
 * "从面上取到了内容",证不了"落到了盘上"(Windows 上写失败的形态有多种)。集合差才是漏物化的凭据。
 * 2026-10-10 G-1117437:返回值改成 `{ paths, unreadable }` —— 旧写法把"某一层 readdir 失败"只留给
 * 调用方靠集合差去猜,那是把"目录树读不出"这一格静默吞掉;现在逐条报名,遮蔽轴据此判"判不出"。
 */
export function listDiskAppSources(scratchDir) {
  const base = join(scratchDir, 'apps', 'ai-service', 'app')
  const paths = []
  const unreadable = []
  const walk = (absDir, relDir) => {
    let entries
    try {
      entries = readdirSync(absDir, { withFileTypes: true })
    } catch {
      // 整层读不出 ⇒ 点名到层(面内有、盘上没有的那些仍会由调用方的集合差暴露,两格各说各的)
      unreadable.push(relDir)
      return
    }
    for (const e of entries) {
      const abs = join(absDir, e.name)
      const rel = `${relDir}/${e.name}`
      if (e.isDirectory()) walk(abs, rel)
      else if (MYPY_SOURCE_EXTS.some((x) => e.name.endsWith(x))) paths.push(rel)
    }
  }
  if (!existsSync(base)) unreadable.push(`${AI_PREFIX}app`)
  else walk(base, `${AI_PREFIX}app`)
  return { paths, unreadable }
}

/** mypy `keyfunc` 的同 stem 排序契约:目录(无扩展名) < .pyi < .py。 */
function stemRank(name) {
  if (name.endsWith('.py')) return 2
  if (name.endsWith('.pyi')) return 1
  return 0
}

/**
 * 「谁把谁挤掉了、按什么规则判的」里那条**规则**的出处(按行为规格上方 G-1117435 注释块里现读的 mypy 口径)。
 * 2026-10-10 G-1117437:出处必须挂在每一条被遮蔽记录**自己身上**,不能只写在头部说明里 ——
 * 「`app/types/api_client.py` 的类型口径由同名 `api_client.pyi` 决定」这一判要的正是"哪一份赢、凭什么赢",
 * 一条只说"被占位"的记录没有出处,下游机器无从引用。
 */
export const SHADOW_RULES = {
  'pkg-dir':
    'mypy 2.3.1 mypy/find_sources.py:110-136(同一目录清单里命中"其内有源"的目录即 seen.add(目录名),同名 .py 走 if stem not in seen 被跳过)',
  stub: 'mypy 2.3.1 mypy/find_sources.py:110-136 + :58-64(keyfunc 排序契约 foo < foo.pyi < foo.py ⇒ 同 stem 时 .pyi 先占位,同名 .py 被跳过)',
}

/**
 * 复现 mypy 的"同目录同 stem 只留一个"(依据见上方注释块 :110-136 / :58-64)。
 * 返回 `{ counted, dropped, conflicts, unenumerable }`:
 *   counted      = 该面应有的 BuildSource 清单(与 checked 同一条口径),
 *   dropped      = 被同目录同名条目占掉位置的文件,逐条带 `by`(挤掉它的那一份)、`kind`
 *                  ('pkg-dir' | 'stub')与 `rule`(判这条占位所依据的 mypy 口径出处;G-1117437),
 *   conflicts    = 同一次遍历里数出来的"同目录同 stem 争位"对数(Σ 每个位置上的争位者数 − 1),
 *                  用来**自证**遮蔽清单有没有把枚举到的冲突一条不漏地列出来;
 *   unenumerable = 判不出的那一格,逐条 `{subject, reason}`(取不到面 / 枚举到 0 个源),
 *                  枚举失败时 conflicts = null(说不清就是说不清,不得当成 0)。
 * 输入只有路径清单(不碰磁盘、不起 mypy),所以能用构造面证明,也不会随 mypy 版本漂成哑巴。
 */
export function stemDedupSources(sourcePaths) {
  if (!Array.isArray(sourcePaths)) {
    return {
      counted: [],
      dropped: [],
      conflicts: null,
      unenumerable: [
        {
          subject: '面内 app/ 源清单',
          reason: `枚举结果取不到(拿到的是 ${String(sourcePaths)})⇒ 遮蔽轴只能判"判不出",不得读成"没有遮蔽"`,
        },
      ],
    }
  }
  if (sourcePaths.length === 0) {
    return {
      counted: [],
      dropped: [],
      conflicts: null,
      unenumerable: [
        {
          subject: '面内 app/ 源清单',
          reason: '枚举到 0 个 app/ 源 ⇒ 尺子失效,遮蔽轴没有可判的对象(判不出,不是"无遮蔽")',
        },
      ],
    }
  }
  const entriesByParent = new Map()
  const pushEntry = (parent, entry) => {
    if (!entriesByParent.has(parent)) entriesByParent.set(parent, [])
    entriesByParent.get(parent).push(entry)
  }
  const dirs = new Set()
  for (const p of sourcePaths) {
    const segs = p.split('/')
    const name = segs.pop()
    pushEntry(segs.join('/'), { name, path: p, kind: 'file' })
    for (let i = 1; i <= segs.length; i++) {
      const d = segs.slice(0, i).join('/')
      if (d === `${AI_PREFIX}app` || d.startsWith(`${AI_PREFIX}app/`)) dirs.add(d)
    }
  }
  for (const d of dirs) {
    const segs = d.split('/')
    const name = segs.pop()
    // mypy 只对"其内有源"的目录 seen.add(名字);空目录不占位(find_sources.py:129-131)。
    const hasSources = sourcePaths.some((p) => p.startsWith(`${d}/`))
    pushEntry(segs.join('/'), { name, path: `${d}/`, kind: 'dir', hasSources })
  }
  const counted = []
  const dropped = []
  let conflicts = 0
  for (const [, list] of entriesByParent) {
    const ordered = list
      .slice()
      .sort(
        (a, b) =>
          stemRank(a.name) - stemRank(b.name) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
      )
    const held = new Map() // stem -> 占住该位置的条目
    const contested = new Map() // stem -> 这个位置上有几条同名争位者(与 dropped 同一次遍历数出来 ⇒ 遮蔽清单的自证尺子)
    for (const e of ordered) {
      if (e.kind === 'dir') {
        // mypy 只对"其内有源"的目录 seen.add(名字);空目录不占位、也不参与争位(find_sources.py:129-131)。
        if (!e.hasSources) continue
        contested.set(e.name, (contested.get(e.name) || 0) + 1)
        if (!held.has(e.name)) held.set(e.name, e)
        continue
      }
      const stem = e.name.replace(/\.(?:pyi|py)$/, '')
      contested.set(stem, (contested.get(stem) || 0) + 1)
      const winner = held.get(stem)
      if (winner) {
        const kind = winner.kind === 'dir' ? 'pkg-dir' : 'stub'
        dropped.push({
          path: e.path,
          by: winner.path,
          kind,
          rule: SHADOW_RULES[kind],
        })
      } else {
        held.set(stem, e)
        counted.push(e.path)
      }
    }
    for (const n of contested.values()) if (n > 1) conflicts += n - 1
  }
  return { counted, dropped, conflicts, unenumerable: [] }
}

/**
 * 覆盖面账目(纯函数):两侧集合 + mypy 读数 ⇒ 该打印什么。**门里只有这一份覆盖面判据**(§22c)。
 *   state 'closed'     —— 差集为空且 checked == 面内 app/ 下的 .py 数 ⇒ 计数轴什么都不印
 *   state 'missing'    —— 差集非空(面内有、物化目录没有)⇒ **逐条点名**,这才是"漏物化"
 *   state 'count-only' —— 差集为空但计数不等 ⇒ 明说「计数口径不等但差集为空」,再给口径账
 * 两档各自出声、绝不并桶:计数相等时**只**点名差集(不出口径账那种噪声);计数不等时才出口径账;
 * 差集为空 + 计数相等时一个字都不多说(把口径差喊成漏检就是这一档的失效形态)。
 * `closure`:'exact' = 差额被同目录同 stem 去重完全解释(逐条点名 + 对账等式);
 *            'partial' = 解释不完 ⇒ 把没解释掉的差额原样报出来,绝不静默、也绝不冒红。
 *
 * 2026-10-10 G-1117437 —— **遮蔽轴**(shadowState / shadowItems / shadowConflicts / shadowClosure /
 * shadowUndetermined)。计数轴有一个自己掩缺陷的形态,真仓已经撞上:`app/types/api_client.py` 被同名
 * 存根 `api_client.pyi` 占位是"净 +1 −1",单独成对时 `checked === facePy`,于是计数轴在
 * `if (checked === facePy) return v` 那一格直接收口,**"被遮蔽"这件事一个字都不说** —— 而"类型口径
 * 由 `.pyi` 决定、两者可能漂移"恰恰只写在头部注释里,读数上读不出"谁把谁挤掉了、按什么规则判的"。
 * 所以出处被补成一条**不依赖 mypy 读数**的独立结论,三态绝不并桶:
 *   'none'         无遮蔽 —— 枚举成功且没有争位(不出声,但字段可机读)
 *   'shadowed'     被遮蔽 —— 逐条点名 `被挤掉 → 挤掉者(kind)+ rule(依据)`
 *   'undetermined' 判不出 —— 取不到面 / 枚举到 0 个源 / 目录树读不出 / 清单与枚举对不上:
 *                   逐条报名并给原因,**绝不静默成"没有遮蔽"**
 * `shadowClosure`:'exact' = 遮蔽清单条数 == 同一次遍历数到的争位对数,且面内每条源都归了位;
 *                 'unclosed' = 对不上 ⇒ 喊"不闭合",而不是报 0;'unknown' = 枚举本身取不到。
 * 本函数**不产出退出码**(退出码语义留在主流程那句"刻意不因不等而改退出码")。
 */
export function coverageVerdict({ checked, faceSources, diskSources, diskUnreadable }) {
  const faceList = Array.isArray(faceSources) ? faceSources : null
  const faceSeen = faceList || []
  const diskList = Array.isArray(diskSources) ? diskSources : []
  const faceSet = new Set(faceSeen)
  const diskSet = new Set(diskList)
  const onlyOnFace = faceSeen.filter((p) => !diskSet.has(p))
  const onlyOnDisk = diskList.filter((p) => !faceSet.has(p))
  const facePy = faceSeen.filter((p) => p.endsWith('.py')).length
  const facePyi = faceSeen.length - facePy
  const { counted, dropped, conflicts, unenumerable } = stemDedupSources(faceSources)
  const v = {
    state: 'closed',
    closure: 'exact',
    checked,
    facePy,
    facePyi,
    faceSourceCount: faceList === null ? null : faceSeen.length,
    diskSourceCount: diskList.length,
    onlyOnFace,
    onlyOnDisk,
    dropped,
    predicted: counted.length,
    shadowState: 'none',
    shadowItems: dropped,
    shadowConflicts: conflicts,
    shadowClosure: 'unknown',
    shadowUndetermined: [...unenumerable],
    lines: [],
  }
  // —— 遮蔽轴:先算、先出声(它不吃 mypy 读数,所以读数缺席时也照样点名)——
  for (const d of Array.isArray(diskUnreadable) ? diskUnreadable : []) {
    v.shadowUndetermined.push({
      subject: `物化目录 ${d}`,
      reason: '目录树读不出(readdir 失败)⇒ 遮蔽清单无法与盘面对自证,这一格是"判不出"',
    })
  }
  if (conflicts === null) v.shadowClosure = 'unknown'
  else if (dropped.length !== conflicts || faceSeen.length !== counted.length + dropped.length)
    v.shadowClosure = 'unclosed'
  else v.shadowClosure = 'exact'
  if (v.shadowClosure !== 'exact' || v.shadowUndetermined.length > 0) v.shadowState = 'undetermined'
  else if (dropped.length > 0) v.shadowState = 'shadowed'
  const itemLines = dropped.map((d) => {
    const what = d.kind === 'pkg-dir' ? '包目录' : '.pyi 存根'
    return `     · 被挤掉:${d.path} ⇐ 挤掉者:${d.by}(同目录同名的${what},kind=${d.kind})—— 依据:${d.rule}`
  })
  if (v.shadowState === 'shadowed') {
    v.lines.push(
      `⚠️ 同目录同 stem 遮蔽(三态=被遮蔽):面内枚举到同名争位 ${conflicts} 处、遮蔽清单 ${dropped.length} 条(一条不漏 ⇒ 自证闭合);逐条"被谁挤掉 + 依据"如下 —— 判"漂移发生在 .py 那一侧还是 .pyi/包目录那一侧"吃的就是这一格,计数相等时它也必须出声:`,
    )
    v.lines.push(...itemLines)
    v.lines.push(
      '     注:不占 BuildSource ≠ 内容没被读过 —— 同名 .pyi 存根**就是**该模块对外生效的类型口径(同名 .py 写了什么不改变这一条);被同名包目录占位的 .py 仍会经 import 跟踪进入解析(取证行见上方注释块)。',
    )
  } else if (v.shadowState === 'undetermined') {
    v.lines.push('⚠️ 同目录同 stem 遮蔽**判不出**(三态=判不出;不得读成"没有遮蔽"),逐条报名 + 原因:')
    for (const u of v.shadowUndetermined) v.lines.push(`     - ${u.subject} —— ${u.reason}`)
    if (v.shadowClosure === 'unclosed') {
      v.lines.push(
        `     - 遮蔽清单与枚举不自证(不闭合)—— 同一次遍历数到同名争位 ${conflicts} 处,清单只列出 ${dropped.length} 条(差 ${conflicts - dropped.length});宁可不闭合,也绝不报 0/"无遮蔽"`,
      )
    }
    if (itemLines.length > 0) {
      v.lines.push('     已枚举到的部分(不保证一条不漏 ⇒ 仍算判不出):')
      v.lines.push(...itemLines)
    }
  }
  if (checked === null || checked === undefined) return v
  if (onlyOnFace.length > 0 || onlyOnDisk.length > 0) {
    v.state = 'missing'
    if (onlyOnFace.length > 0) {
      v.lines.push(
        `⚠️ 漏物化点名:面内 app/ 有 ${onlyOnFace.length} 个源没出现在物化目录里(判定面不完整;这是集合差,不是猜):`,
      )
      for (const p of onlyOnFace) v.lines.push(`     - 面内有、盘上没有:${p}`)
    }
    if (onlyOnDisk.length > 0) {
      v.lines.push(
        `⚠️ 物化目录里有 ${onlyOnDisk.length} 个 app/ 源不在面内清单上(本门写不出这种文件,请查临时判定面是否被复用/污染):`,
      )
      for (const p of onlyOnDisk) v.lines.push(`     - 盘上有、面内没有:${p}`)
    }
  }
  if (checked === facePy) return v
  if (v.state === 'closed') v.state = 'count-only'
  if (v.state === 'count-only') {
    v.lines.push(
      `⚠️ 计数口径不等但差集为空:mypy 实检 ${checked} vs 面内 app/**/*.py ${facePy}(面内 app/ 源 ${faceSeen.length} 个已逐条核到物化目录,集合差为空 ⇒ **不是漏物化**)`,
    )
  }
  if (v.predicted === checked) {
    v.closure = 'exact'
    v.lines.push(
      `     口径账:${facePy}(app/**/*.py)+ ${facePyi}(app/**/*.pyi)− ${dropped.length}(同目录同 stem 被 mypy 目录扫描去重)= ${v.predicted} = mypy 实检 ${checked}(闭合)`,
    )
  } else {
    v.closure = 'partial'
    v.lines.push(
      `     口径账不闭合:按 stem 去重预测应检 ${v.predicted},mypy 读数 ${checked}(差 ${checked - v.predicted})—— 已知口径解释不完剩余差额,请人工确认;pyproject exclude 现读为 ["tests/","migrations/","alembic/"](app/ 下的命中数须按同一把尺子逐条核,不得照抄本行)`,
    )
  }
  return v
}

/**
 * "机器现场遮蔽判定面"的检测:未跟踪的**包**目录与面上已跟踪的**同名模块**并存时,
 * 在工作树里跑的 mypy 会把 import 解到那份未跟踪包上(本仓 2026-09-29 现读到的形态),
 * 报出来的错误不属于任何一面被审内容。本门判的是面,所以这里**只点名不判红** ——
 * 让下一个人看见"为什么我手跑红、门绿",而不是替他裁那批未跟踪文件该不该留(§12)。
 */
export function findShadowedModules(root, facePaths, face) {
  const refSet = new Set(
    face === 'worktree'
      ? gitRaw(['ls-files', '-z', '--', AI_REL], root, { timeout: GIT_TIMEOUT })
          .split('\0')
          .filter(Boolean)
      : facePaths,
  )
  const others = gitRaw(['ls-files', '--others', '--exclude-standard', '-z', '--', AI_REL], root, {
    timeout: GIT_TIMEOUT,
  })
    .split('\0')
    .filter(Boolean)
  const shadowed = []
  let untrackedPy = 0
  for (const p of others) {
    if (p.endsWith('.py')) untrackedPy += 1
    if (!p.endsWith('/__init__.py')) continue
    const modulePath = `${p.slice(0, -'/__init__.py'.length)}.py`
    if (refSet.has(modulePath)) shadowed.push({ pkg: p, module: modulePath })
  }
  return { shadowed, untrackedPy }
}

/**
 * mypy 二进制解析。绝对路径(仓内 venv)走 shell:false —— 带空格的路径进 shell 会被拆;
 * 裸名 `mypy`(走 PATH,Windows 上常是 .cmd shim)必须走 shell:true,否则派生直接失败。
 */
export function resolveMypy(root) {
  const aiDir = join(root, 'apps', 'ai-service')
  const candidates = [
    join(aiDir, '.venv', 'Scripts', 'mypy.exe'), // Windows venv
    join(aiDir, '.venv', 'bin', 'mypy'), // Unix/macOS venv
  ]
  const venv = candidates.find((p) => existsSync(p))
  return { candidates, executable: venv || 'mypy' }
}

function spawnMypy(exe, args, cwd, timeout) {
  return spawnSync(exe, args, {
    cwd,
    encoding: 'utf8',
    // 同族口径:Python 系子进程在 Windows 上默认按 ANSI 码页写管道 ⇒ 含中文的路径/报错会乱码。
    // mypy 的输出会进 `reasons` 与判定分支,故显式钉死 UTF-8。
    env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    shell: !isAbsolute(exe),
    windowsHide: true, // AGENTS §5b:缺它必弹可见 cmd 窗口
    timeout,
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

// ===========================================================================
// 主流程
// ===========================================================================

function printMypyOutput(text) {
  const combined = String(text || '').trim()
  if (!combined) return
  console.log(`${C.dim}--- mypy 输出 ---${C.reset}`)
  const lines = combined.split('\n')
  if (lines.length > 150) {
    console.log(`${C.dim}(输出超长,仅显示最后 100 行,共 ${lines.length} 行)${C.reset}`)
    console.log(lines.slice(-100).join('\n'))
  } else {
    console.log(combined)
  }
  console.log(`${C.dim}--- end ---${C.reset}`)
}

function main() {
  // === HUSKY_SKIP_MYPY 跳过(紧急场景) ===
  if (process.env.HUSKY_SKIP_MYPY === '1') {
    console.log(`${C.yellow}⚠️  mypy 守门已跳过(HUSKY_SKIP_MYPY=1,紧急场景,不推荐)${C.reset}`)
    return 0
  }

  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  if (error) {
    console.log(`${C.red}${C.bold}❌ mypy 守门无法判定(exit 2):${error}${C.reset}`)
    return 2
  }

  // === --staged 档:先判"这次提交够不够得着本门",够不着就跳过 ===
  let pyChanges = []
  if (face === 'staged') {
    let listed
    try {
      listed = gitRaw(
        ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z', '--', AI_REL],
        ROOT,
        { timeout: GIT_TIMEOUT },
      )
    } catch (e) {
      // 旧写法在这里 catch 后按"无改动"跳过 —— 那是把"没看见"写成"判过了"。
      // 取不到暂存清单就是没有结论:exit 2 并给出路,既不冒红也不记绿。
      console.log(
        `${C.red}${C.bold}❌ mypy 守门无法判定(exit 2):取不到索引面的改动清单(${e?.message ?? e})${C.reset}`,
      )
      console.log(
        `${C.dim}   出路:确认在 git 仓库内跑;或应急 HUSKY_SKIP_MYPY=1 git commit ...${C.reset}`,
      )
      return 2
    }
    pyChanges = listed
      .split('\0')
      .filter(Boolean)
      .filter((f) => f.endsWith('.py'))
    if (pyChanges.length === 0) {
      console.log(
        `${C.dim}⏭  mypy 类型检查守门(无 apps/ai-service/**/*.py staged 改动, 跳过)${C.reset}`,
      )
      return 0
    }
    console.log(
      `${C.cyan}${C.bold}[mypy 守门] staged 检测到 ${pyChanges.length} 个 Python 文件改动,触发 mypy 检查:${C.reset}`,
    )
    for (const f of pyChanges.slice(0, 10)) console.log(`${C.dim}  - ${f}${C.reset}`)
    if (pyChanges.length > 10) {
      console.log(`${C.dim}  ... 及其他 ${pyChanges.length - 10} 个文件${C.reset}`)
    }
    console.log('')
  }

  console.log(
    `${C.cyan}${C.bold}[mypy 守门] 判定面=${faceLabelOf(face)};命令 mypy app --ignore-missing-imports --strict${C.reset}`,
  )

  // === 解释器探测(机器态:拿不到 mypy ⇒ 不是代码问题,放行但明说) ===
  const { candidates, executable: mypyExecutable } = resolveMypy(ROOT)
  const probe = spawnMypy(mypyExecutable, ['--version'], ROOT, 60000)
  if (probe.error || probe.status !== 0) {
    console.log(
      `${C.yellow}${C.bold}⚠️  mypy 守门跳过:本机未安装 mypy(环境缺失,非代码问题)${C.reset}`,
    )
    console.log(
      `${C.dim}   探测命令: ${mypyExecutable} --version → ${probe.error ? probe.error.code || probe.error.message : `rc=${probe.status}`}${C.reset}`,
    )
    console.log(`${C.dim}   已尝试候选:${C.reset}`)
    for (const p of candidates) console.log(`${C.dim}     - ${p}${C.reset}`)
    console.log(`${C.dim}     - mypy(本机 PATH)${C.reset}`)
    console.log(`${C.dim}   启用方式: cd apps/ai-service && uv sync${C.reset}`)
    console.log(`${C.dim}   注:本次放行**不代表**类型检查通过,只是本机无工具可跑。${C.reset}`)
    return 0
  }

  const startTime = Date.now()
  let materialized = null
  let facePaths = []
  try {
    assertRepoRoot(ROOT, 'mypy 守门')
    // === 取判定面:先物化再跑(mypy 只看得见磁盘,所以"判被审面"= 把面物化到临时目录) ===
    let runDir
    if (face === 'worktree') {
      runDir = join(ROOT, 'apps', 'ai-service')
      const { shadowed, untrackedPy } = findShadowedModules(ROOT, [], 'worktree')
      printShadowNotice(shadowed, untrackedPy, face)
    } else {
      facePaths = listFacePaths(ROOT, face)
      if (facePaths.length === 0) {
        // 枚举到 0 个可检文件 = 尺子失效,不是"仓里没有错误"
        console.log(
          `${C.red}${C.bold}❌ mypy 守门无法判定(exit 2):${face} 面在 ${AI_REL}/ 下枚举到 0 个 Python/pyproject 文件 —— 判据失效不出具合格证${C.reset}`,
        )
        return 2
      }
      materialized = materializeFace(ROOT, face, facePaths)
      if (materialized.missing.length > 0) {
        console.log(
          `${C.red}${C.bold}❌ mypy 守门无法判定(exit 2):${face} 面有 ${materialized.missing.length} 个文件取不到内容,判定面不完整,不判红也不记绿${C.reset}`,
        )
        for (const p of materialized.missing.slice(0, 10))
          console.log(`${C.dim}   - ${p}${C.reset}`)
        return 2
      }
      runDir = join(materialized.dir, 'apps', 'ai-service')
      console.log(
        `${C.dim}   物化 ${materialized.written} 个文件到临时判定面(app/ 下 .py = ${materialized.appPyOnFace}),面内不含任何未跟踪/在飞文件${C.reset}`,
      )
      const { shadowed, untrackedPy } = findShadowedModules(ROOT, facePaths, face)
      printShadowNotice(shadowed, untrackedPy, face)
    }

    const r = spawnMypy(
      mypyExecutable,
      ['app', '--ignore-missing-imports', '--strict'],
      runDir,
      MYPY_TIMEOUT,
    )
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1)
    const combined = `${r.stdout || ''}\n${r.stderr || ''}`.trim()
    const kind = classifyMypyStatus(r.status, r.signal)
    const checked = checkedCount(combined)

    if (kind === 'pass') {
      if (combined) console.log(`${C.dim}${combined}${C.reset}`)
      // 覆盖面自证:mypy 实检数 vs 面上的 app/**/*.py 数。
      // 刻意**不因不等而改退出码** —— pyproject 的 exclude(tests/ 等)会让两侧合法不等,
      // 拿它判红就是一台与任何提交都无关的恒红门(§12e);但"少检"必须看得见。
      // 2026-10-10 G-1117435:这条提示不再只报两个数 —— 它自己把两侧集合求差并给出口径账,
      // 所以"请人工确认不是漏物化"被换成**点名到底是哪些文件、为什么少**(依据与对账见
      // coverageVerdict 上方注释块)。退出码语义一字未改:Success 但实检 0 个仍 exit 2,
      // 差集非空/计数不等仍只是黄字警示。
      // 2026-10-10 G-1117437:同一份判据里补上**遮蔽轴**(无遮蔽 / 被遮蔽(逐条"被谁挤掉 + 依据")/
      // 判不出(逐条报名给原因))。它不吃 mypy 读数,所以"同名 .pyi 占位但净 +1 −1"那种**计数相等**
      // 的形态不再一片太平 —— 真仓的 app/types/api_client.py 正是被这一格掩掉的。判据仍只有一份,
      // 实检文件数与退出码一字未改。
      if (face !== 'worktree' && checked === 0) {
        console.log(
          `${C.red}${C.bold}❌ mypy 守门无法判定(exit 2):Success 但实检 0 个源文件 —— 空扫不得当合格证${C.reset}`,
        )
        return 2
      }
      console.log(`${C.green}${C.bold}✅ mypy 守门通过(0 errors, ${elapsed}s)${C.reset}`)
      console.log(
        `${C.dim}   判定面=${faceLabelOf(face)},mypy 实检 ${checked ?? '?'} 个源文件${C.reset}`,
      )
      if (face !== 'worktree' && materialized?.dir) {
        const onDisk = listDiskAppSources(materialized.dir)
        const verdict = coverageVerdict({
          checked,
          faceSources: appSourcePaths(facePaths),
          diskSources: onDisk.paths,
          diskUnreadable: onDisk.unreadable,
        })
        for (const line of verdict.lines) console.log(`${C.yellow}   ${line}${C.reset}`)
      }
      return 0
    }

    console.log('')
    if (kind === 'errors') {
      console.log(`${C.red}${C.bold}❌ mypy 守门失败(${elapsed}s)${C.reset}`)
    } else if (kind === 'broken') {
      console.log(
        `${C.red}${C.bold}❌ mypy 守门无法判定(exit 2):mypy 以 rc=${r.status} 退出 —— 工具自身故障/配置错误,不构成类型结论${C.reset}`,
      )
    } else {
      console.log(
        `${C.red}${C.bold}❌ mypy 守门无法判定(exit 2):mypy 被 ${r.signal || `rc=${r.status}`} 终止 —— 没有结论,不判红也不记绿${C.reset}`,
      )
    }
    printMypyOutput(combined)
    console.log('')
    console.log(`${C.bold}修复方法:${C.reset}`)
    console.log(
      `  1. 复现本门的判定面(邻居在飞文件不参与): ${C.cyan}node scripts/check-mypy.mjs${face === 'staged' ? ' --staged' : ''}${C.reset}`,
    )
    console.log(
      `     要复现"工作树里手跑"的旧行为(仅人工诊断): ${C.cyan}node scripts/check-mypy.mjs --worktree${C.reset}`,
    )
    console.log(`  2. 根据 mypy 输出修复类型错误(常见:缺类型注解 / Optional / Union / return type)`)
    console.log(
      `  3. 详细 mypy 配置见 apps/ai-service/pyproject.toml [tool.mypy](本门不修改它,也不放宽 --strict)`,
    )
    console.log('')
    console.log(`${C.dim}紧急跳过(不推荐): HUSKY_SKIP_MYPY=1 git commit ...${C.reset}`)
    console.log(
      `${C.dim}背景: 项目刚完成 mypy 全库清零(4 批次 256→0 errors, 226 files),本守门防止回退${C.reset}`,
    )
    return kind === 'errors' ? 1 : 2
  } catch (e) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1)
    const isUndetermined = e instanceof Undetermined
    console.log(
      `${C.red}${C.bold}❌ mypy 守门无法判定(exit 2,${elapsed}s):${isUndetermined ? e.message : (e?.message ?? String(e))}${C.reset}`,
    )
    if (!isUndetermined) console.log(`${C.dim}${e?.stack ?? ''}${C.reset}`)
    console.log(
      `${C.dim}   "判不出"不是"通过",也不是"仓库有类型债" —— 先修取材链路,或应急 HUSKY_SKIP_MYPY=1。${C.reset}`,
    )
    return 2
  } finally {
    if (materialized?.dir) rmScratch(materialized.dir)
  }
}

function printShadowNotice(shadowed, untrackedPy, face) {
  if (face === 'worktree') {
    if (!shadowed.length && !untrackedPy) return
    console.log(
      `${C.yellow}   ⚠️ 本档判的是磁盘:工作树里有 ${shadowed.length} 处"未跟踪包遮蔽已跟踪模块"、${untrackedPy} 个未跟踪 .py —— 它们的错误会被算进这次结论,但该形态不属于任何一面被审内容。${C.reset}`,
    )
    for (const s of shadowed.slice(0, 10)) {
      console.log(`${C.dim}     - ${s.pkg} 遮蔽 ${s.module}${C.reset}`)
    }
    return
  }
  if (!shadowed.length && !untrackedPy) return
  console.log(
    `${C.yellow}   ⚠️ 机器现场与判定面不同形(以下未跟踪内容**不参与**本次判定,故手跑 mypy 可能与本门结论不一致):${C.reset}`,
  )
  for (const s of shadowed.slice(0, 10)) {
    console.log(
      `${C.dim}     - 未跟踪包 ${s.pkg} 遮蔽已跟踪模块 ${s.module}(工作树跑 mypy 会把 import 解到那一份包上)${C.reset}`,
    )
  }
  if (shadowed.length > 10) console.log(`${C.dim}     ... 另 ${shadowed.length - 10} 处${C.reset}`)
  console.log(
    `${C.dim}     - 工作树另有 ${untrackedPy} 个未跟踪 .py;这些路径由各自的在飞会话处置(本门只点名、不代裁,AGENTS §12)${C.reset}`,
  )
}

// §22d:被 import 时不得触发 CLI 副作用(镜像测试要 import 上面的判据函数)
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  process.exit(main())
}

export const __test__ = {
  ROOT,
  AI_REL,
  isMaterializable,
  faceSpecPrefix,
  listFacePaths,
  materializeFace,
  findShadowedModules,
  classifyMypyStatus,
  checkedCount,
  faceLabelOf,
  resolveMypy,
  spawnMypy,
  MYPY_SOURCE_EXTS,
  SHADOW_RULES,
  appSourcePaths,
  listDiskAppSources,
  stemDedupSources,
  coverageVerdict,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
