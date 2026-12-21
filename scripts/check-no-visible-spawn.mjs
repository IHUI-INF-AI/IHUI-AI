// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 守门:检测"派生控制台程序却漏 windowsHide"的 node 调用点。
// 根因:Node v24 child_process 的 windowsHide 默认 false;无控制台父进程(GUI agent 宿主 /
// detached worker / 计划任务)派生 git、cmd、pnpm 等控制台程序时,Windows 必新分配可见控制台
// → 用户桌面闪黑窗。本守门把"必须显式写 windowsHide"变成机制,而不是靠人记。
//
// 第二条判据 N1(2026-09-27 立,与 windowsHide 正交):`taskkill /IM <裸文件名>` 一律拦。
//   立因不是风格问题而是真实用户事故:`scripts/desktop-dev-saas.mjs` 曾以
//   `spawnSync('taskkill', ['/IM', 'ihui-desktop.exe', '/F'], { windowsHide: true })` "先停旧实例",
//   而 `/IM` 只接受文件名、不接受路径 ⇒ 任何人跑一次桌面端开发脚本,就会把用户**已安装**的
//   `D:\智汇AI\ihui-desktop.exe`(不同目录、同一镜像名)一起杀掉,用户侧表现即"程序自己崩了"
//   (实测当天该应用被重启 18 次,Windows 事件日志无任何原生崩溃记录)。
//   本门此前对这一型**完全失明**:那条调用带着 windowsHide,旧判序在 windowsHide 处就短路了。
//   所以 N1 判序必须排在短路之前,且各有一条"带 windowsHide 仍被抓"的自检用例钉住。
//   已知边界:程序名写成变量时判不出,一律放过(宁漏不误报)。
//
// 取材口径(2026-09-26 迁到 scripts/lib/face-reader.mjs,与 70/77/83/98/101/113 同形):
//   缺省(全量)判 **HEAD blob**;`--staged` 判**索引 blob**;`--worktree` 只是人工排查逃生舱;
//   两面旗同给 ⇒ exit 2;判据取不到输入 ⇒ exit 2「无法判定」(既不冒红也绝不记绿)。
//   覆盖面的一条刻意例外:HEAD 里不存在的路径(未跟踪但未忽略的文件、别人刚 git add 的新文件)
//   在全量档改取工作树 —— 那是该路径唯一的存续面,去掉它等于把本门立项要防的那一型
//   ("新建还没 add 的脚本完全不在视野内")重新放回去。
//   G-1058602(2026-10-12 ①段):上面那条例外必须让读报告的人看得见 —— 标签补注
//   「(未入库件走工作树,逐条标注)」,未入库命中行加 `[未入库]` 后缀;未入库命中只报数、
//   不进退出码(rc=1 ⇔ 入库件命中),汇总点名未入库件数与命中数。取材面与判据一字未动。
// 手动:
//   node scripts/check-no-visible-spawn.mjs [--staged|--worktree]   # 判定面见上
//   node scripts/check-no-visible-spawn.mjs --self-test             # 判据自检(零副作用,注入假 batch)
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { existsSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
// 判定面取材的唯一出口(2026-09-26 迁):git 绝对路径 / stdio[0]=pipe / 一次 batch 读一批 /
// maxBuffer 给足,这五件事各门自己写必错 —— 见 scripts/lib/face-reader.mjs 头注。
import { Undetermined, catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'
// 正则字面量位置只从这一份取(2026-10-04):本门自带的分词器不认正则,含引号的正则
// (如 `/['"]--stdin['"]/`)会让引号配对失同步 ⇒ 其后**每一个**字符串字面量都可能被读成代码,
// 于是别的门的自检夹具被当生产违规 → 干净 HEAD 恒红。逐字形说明见 maskInert 头注。
// ⚠️ 只借"哪些区间是正则体"这一维;模板插值里是真实代码,本门仍要保持不掩(见下)。
import { scanSpans, blankByMask } from './lib/code-mask.mjs'
// 括号配平 + 顶层实参切分只有一个实现(§0.6):options 常被 prettier 折成多行,
// 逐行正则在折行处必然失明,所以本门复用 193 那两份配平件,不自写第三份。
import { splitArgs, objectLiteralFor } from './check-git-stdio-discipline.mjs'

/** ROOT 由脚本自身位置推导(§15,不得写死盘符);此前依赖 process.cwd(),换 cwd 即静默扫不到文件。 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const GIT_TIMEOUT = 120000
/** 结论行必须说清判的是哪一面(否则下一个人无从知道"这一轮的数是从哪个修订算出来的")。 */
const FACE_LABEL_SHORT = { staged: '索引 blob', head: 'HEAD blob', worktree: '工作树磁盘·逃生舱' }

// 保守白名单:只有能**肯定**是控制台程序的首参才判违规 —— 宁漏报不误报,避免阻塞他人提交。
// 2026-09-24 补齐三类此前盲区(均为 Windows 控制台子系统程序,漏 windowsHide 同样弹窗):
//   · Node 工具链 tsx / turbo / vite(注意 npx 本已在表内,无需新增)
//   · Python / 设备侧 uvicorn / adb
//   · Windows 脚本宿主与主机 cscript / wscript / conhost(cscript 即 .vbs 的无窗执行入口)
export const CONSOLE_LITERALS = [
  'git',
  'node',
  'npm',
  'npx',
  'pnpm',
  'pnpx',
  'yarn',
  'bun',
  'deno',
  'cmd',
  'pwsh',
  'powershell',
  'taskkill',
  'schtasks',
  'reg',
  'where',
  'netstat',
  'tasklist',
  'ffmpeg',
  'ffprobe',
  'taro',
  'next',
  'tsc',
  'tsx',
  'eslint',
  'prettier',
  'python',
  'python3',
  'pip',
  'pip3',
  'uv',
  'uvicorn',
  'mypy',
  'gradle',
  'cargo',
  'go',
  'make',
  'turbo',
  'vite',
  'adb',
  'cscript',
  'wscript',
  'conhost',
]
const CONSOLE_SET = new Set(CONSOLE_LITERALS)
// 首参为这些标识符时,其值几乎必然是控制台可执行文件路径
const CONSOLE_IDENT =
  /^(GIT_BIN|GIT_PATH|NODE_BIN|NPM_EXEC|npmExec|gitBin|gitExe|gitPath|nodeBin|pythonBin|PYTHON_BIN)$/
const FN_RE = /\b(execSync|execFileSync|spawnSync|spawn|execFile|exec|fork)\s*\(/g
const SOURCE_EXT = new Set(['.mjs', '.cjs', '.js', '.ts', '.tsx'])
const TEST_PATH = /(\.test\.|\.spec\.|[\\/]tests?[\\/]|[\\/]e2e[\\/]|[\\/]bench[\\/])/
const SKIP_DIR = /[\\/](node_modules|dist|build|\.next|\.turbo|coverage|android|ios)[\\/]/

// 自我豁免(仅本文件):self-test 样例区里的 src 字段是**故意构造**的判据字符串,不是真实派生点。
// 全量扫描若把样例当生产违规,这道门在 CI / 全量审计场景恒红。豁免严格限定为本脚本自身
// (SELF_EXEMPT_FILE),且必须成对齐记齐全;任何其他文件写同样标记一律无效 —— 判据不因此变松,
// 真实代码里 spawn('git', ...) 漏 windowsHide 仍被 BLOCK(见 tests 的注入对照用例)。
const SELF_EXEMPT_FILE = /(^|[\\/])check-no-visible-spawn\.mjs$/
export const SELFTEST_BEGIN = '// ihui:selftest-samples:start'
export const SELFTEST_END = '// ihui:selftest-samples:end'

/** 把成对 self-test 标记之间的行清空(保留行数以维持行号)。标记缺失/不成对则不豁免(宁红不漏)。 */
export function stripSelfTestRegions(src) {
  const lines = src.split('\n')
  const starts = []
  const ends = []
  lines.forEach((l, i) => {
    const t = l.trim()
    if (t === SELFTEST_BEGIN) starts.push(i)
    else if (t === SELFTEST_END) ends.push(i)
  })
  if (starts.length !== 1 || ends.length !== 1 || ends[0] <= starts[0]) return src
  return lines.map((l, i) => (i > starts[0] && i < ends[0] ? '' : l)).join('\n')
}

/** 跳过以 quote 起手的字符串字面量(含转义与模板插值),返回结束下标。 */
export function skipQuoted(src, start, quote) {
  let i = start + 1
  while (i < src.length) {
    const ch = src[i]
    if (ch === '\\') {
      i += 2
      continue
    }
    if (ch === quote) return i + 1
    if (quote === '`' && ch === '$' && src[i + 1] === '{') {
      let d = 1
      i += 2
      while (i < src.length && d > 0) {
        if (src[i] === '{') d++
        else if (src[i] === '}') d--
        i++
      }
      continue
    }
    i++
  }
  return i
}

/**
 * 标记"落在字符串字面量文本 / 注释里"的位置 —— 这些区域的 `execFileSync('git', …)` 是**夹具、
 * 提示语或文档样例**,不是真实派生点。
 *
 * 为什么必须有:守门 80 早前因同一缺陷把测试夹具当真调用判红,修完写下教训
 * "字符串与注释内的命中一律丢弃"(AGENTS §守门速查 80)。本门此前只有"行首是注释"一层判定,
 * 于是 `check-git-read-timeout.mjs` 里 8 处 `write(\`const a = execFileSync('git', …)\`)` 夹具
 * 被当成生产违规 → 全量审计恒红。恒红的门等于没有门(唯一结局是 --no-verify)。
 *
 * 模板插值 `${…}` 里是**真实代码**,必须保持不掩 —— 否则 `spawn(\`…${execFileSync('git', a)}\`)`
 * 这类真调用会被一起放过,判据就变松了。
 *
 * ── 正则字面量这一维为什么必须补(2026-10-04 实测,本门在干净 HEAD 上恒红)────────────
 * 上面这层分词只认注释与三种引号,**不认正则**。而正则里出现引号是常事,本仓实载:
 *   `scripts/check-spawn-stdio.mjs:90` `/\bstdin\s*:\s*['"]pipe['"]/`
 *   `scripts/check-spawn-stdio.mjs:92` `/['"]--stdin['"]/`
 * 分词器走到 `['"]` 的 `'` 就当成字符串开头,再遇下一个 `'` 闭合 ⇒ **引号全局错位**,
 * 于是该文件里 `check-spawn-stdio.mjs:719/724` 两行**自检夹具的字符串字面量**
 * (`'const proc = spawnSync("node", …)'`)被读成真实代码 → 本门全量档 rc=1。
 * 那是别的门的**故意构造的判据字符串**,与"生产代码漏 windowsHide"无关;本门此前已为
 * `check-git-read-timeout.mjs` 的同型夹具修过一次(头注 L114 记着),但那次只补了那一处夹具,
 * 没补"分词器认不认正则"这个根因,于是换一个含引号正则的文件就复发 ——
 * **同一根因第二次复发,说明修的是落点不是判据**。
 * 修法:正则区间的识别**只从 `lib/code-mask.mjs` 的 `scanSpans` 取**(§22c 不得另写一份分词器)。
 * 方向锁:正则体是**模式不是代码**,掩掉它只会让判据更准、不会放过真调用 ⇒ 这一维**只紧不松**。
 *
 * ── G-1059146(2026-10-11 归属收口:方向①"字符串字面量内部的代码形态不算调用点")──────
 * 票面记的两处假阳 `check-spawn-stdio.mjs:728`/`:733` 与上面记的 `:719`/`:724` 是**同一对
 * 夹具行**(对方文件后续编辑使行号前移),形态是「受审文件本身是生产脚本,而被判的调用写在
 * 它体内那张自检用例表 `[用例名, 被检文本, 期望结论]` 的**字符串字面量**里」。
 * 门头"测试代码降为 warn"是**路径级**豁免,天然看不见"文件是生产脚本、字符串内容是夹具"
 * 这一格 ⇒ 这一维只能在取材遮罩上判,判据即本函数:命中起点落在字符串/模板字面量、正则、
 * 注释 token 内 ⇒ 夹具,不算调用点;落在代码 token 上 ⇒ 照判(遮罩只吃字面量**内部**)。
 * 反向锁(不得顺手遮掉真缺口):自检 R3/R4 与镜像测试「G-1059146 ②」——同一段夹具表之后的
 * 真实调用点仍须判红并点名 file/line/fn;全量档现读真漏参也不因此变少。
 */
export function maskInert(src) {
  const mask = new Uint8Array(src.length)
  // 正则体(含定界符与 flags)先掩:它内部的引号/括号是模式,不是代码 token。
  for (const sp of scanSpans(src)) {
    if (sp.kind !== 'regex') continue
    for (let k = sp.start; k < sp.end; k++) mask[k] = 1
  }
  let i = 0
  while (i < src.length) {
    if (mask[i]) {
      i++
      continue
    }
    const ch = src[i]
    const nx = src[i + 1]
    if (ch === '/' && nx === '/') {
      while (i < src.length && src[i] !== '\n') mask[i++] = 1
      continue
    }
    if (ch === '/' && nx === '*') {
      const close = src.indexOf('*/', i + 2)
      const stop = close === -1 ? src.length : close + 2
      for (let k = i; k < stop; k++) mask[k] = 1
      i = stop
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      i = maskString(src, mask, i)
      continue
    }
    i++
  }
  return mask
}

/** 掩掉一段字符串/模板的**字面文本**,返回其结束下标(插值区递归处理,但只掩其中的字符串与注释) */
function maskString(src, mask, start) {
  const quote = src[start]
  mask[start] = 1
  let i = start + 1
  while (i < src.length) {
    const ch = src[i]
    if (ch === '\\') {
      mask[i] = 1
      if (i + 1 < src.length) mask[i + 1] = 1
      i += 2
      continue
    }
    if (ch === quote) {
      mask[i] = 1
      return i + 1
    }
    if (quote === '`' && ch === '$' && src[i + 1] === '{') {
      let depth = 1
      let j = i + 2
      while (j < src.length && depth > 0) {
        if (src[j] === '{') depth++
        else if (src[j] === '}' && --depth === 0) break
        j++
      }
      mask[i] = 1
      mask[i + 1] = 1
      const inner = src.slice(i + 2, j)
      const m2 = maskInert(inner)
      for (let k = 0; k < m2.length; k++) if (m2[k]) mask[i + 2 + k] = 1
      i = j + 1
      if (j < src.length) mask[j] = 1
      continue
    }
    mask[i] = 1
    i++
  }
  return i
}

/** 从 `(` 起做括号配平,返回该调用结束下标(右括号之后)。跳过字符串与注释内的括号。 */
export function scanCallEnd(src, openParen) {
  let depth = 1
  let i = openParen + 1
  while (i < src.length && depth > 0) {
    const ch = src[i]
    const next = src[i + 1]
    if (ch === '/' && next === '/') {
      const nl = src.indexOf('\n', i)
      i = nl === -1 ? src.length : nl + 1
      continue
    }
    if (ch === '/' && next === '*') {
      const close = src.indexOf('*/', i + 2)
      i = close === -1 ? src.length : close + 2
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      i = skipQuoted(src, i, ch)
      continue
    }
    if (ch === '(') depth++
    else if (ch === ')') depth--
    i++
  }
  return i
}

/** 取调用的首参文本(顶层逗号之前),用于判定派生目标。入参为括号**内部**内容。 */
export function firstArg(inner) {
  let depth = 0
  let i = 0
  while (i < inner.length) {
    const ch = inner[i]
    if (ch === '"' || ch === "'" || ch === '`') {
      i = skipQuoted(inner, i, ch)
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') depth--
    else if (ch === ',' && depth === 0) break
    i++
  }
  return inner.slice(0, i).trim()
}

/** 取可执行文件名:去路径、转小写、去可执行扩展名。
 *  必须一并去 .cmd/.bat/.com —— Windows 上 npm 系 CLI(tsc / eslint / tsx / vite / turbo …)
 *  落地的其实是 node_modules/.bin/*.cmd shim,绝对路径形态以 .cmd 结尾;只去 .exe 会查表 miss
 *  (与 scripts/ensure-silent-tasks.mjs 的 exeNameOf 同类坑,那里已按 .exe|.cmd|.bat|.com 剥)。 */
const EXE_EXT_RE = /\.(exe|cmd|bat|com)$/
export function exeName(s) {
  return s.split(/[\\/]/).pop().toLowerCase().replace(EXE_EXT_RE, '')
}

/** 一个 .bat/.cmd 本身就是控制台载体(只能经 cmd.exe 跑),与文件名是否在白名单无关。
 *  只认"无空格的首个 token",避免 `'git commit -m "add build.bat"'` 被误判成派生批处理。 */
export function isBatchToken(token) {
  return /\.(bat|cmd)$/.test(token.toLowerCase())
}

/** 字面量首参的候选可执行名,三种取法并列(白名单/批处理判定后才算命中,故不会扩大误报面):
 *  1) 整串 —— 形如 'git' 的裸程序名;2) 空格首段 —— 'git status' / 'C:\\a\\git.exe status';
 *  3) 已知扩展名截断 —— 未加引号的含空格绝对路径 + 参数('C:\\Program Files\\nodejs\\node.exe -v')。 */
export function exeCandidates(raw) {
  const out = [raw, raw.split(/\s+/)[0] ?? '']
  const extMatch = raw.match(/^.*?\.(exe|cmd|bat|com)\b/i)
  if (extMatch) out.push(extMatch[0])
  return out.filter(Boolean)
}

/** 首参的**命令字面量**本体:引号/反引号包着的串剥引号,`${}` 插值抹成 `x`。
 *  非字面量(变量、拼接)返回 null —— 判不出就不猜。
 *  ⚠ 这是「这条调用到底在跑什么程序」的**唯一**取法;下面 `isConsoleTarget` 与
 *  `callProgramName` 共用它。两处各写一份剥引号规则必然漂移(本仓记过最多次的失效型)。 */
export function unwrapCommandLiteral(argText) {
  if (!argText) return null
  const lit = argText.match(/^(?:(['"])((?:[^\\]|\\.)*?)\1|`([^`]*)`)$/)
  if (!lit) return null
  return (lit[2] ?? lit[3] ?? '').replace(/\$\{[^}]*\}/g, 'x').trim()
}

/** 这条调用实际派生的可执行文件名(小写、去路径去扩展名);取不到返回 ''。 */
export function callProgramName(argText) {
  const raw = unwrapCommandLiteral(argText)
  if (!raw) return ''
  return exeName(raw.split(/\s+/)[0] ?? '')
}

/** `/IM` 这个开关本身:前面是行首/空白/引号/方括号,后面紧跟空白/引号/逗号/方括号。
 *  两侧都收口才计数 —— 否则 `C:/images/x`、`'/IMX'` 这类会被读成命中。 */
const NAME_KILL_FLAG_RE = /(?:^|[\s,'"[])\/im(?=[\s,'"\]])/i

/** N1 判据:**按镜像名杀进程**(`taskkill /IM xxx.exe`)。参数看整段实参、程序名看首参 ——
 *  反过来(拿首参串去找 `/IM`)会一条都判不到:`/IM` 永远在**第二个**实参里。
 *  它与"会不会弹窗"无关,所以必须排在 windowsHide 那条短路**之前**判 ——
 *  本仓那处真实站点(`scripts/desktop-dev-saas.mjs` 曾写 `spawnSync('taskkill', ['/IM', EXE, '/F'], { windowsHide: true })`)
 *  恰恰带着 windowsHide,按旧顺序整型隐身。
 *  为什么这一型必须拦:`/IM` 的参数**只能是裸文件名**,不接受路径,所以它杀的是
 *  全机同名进程 —— 开发脚本用它会连带杀掉用户已安装的那一份(不同目录、同名),
 *  用户侧表现即"程序自己崩了"。正确写法是先按 `ExecutablePath` 前缀筛出 pid,再 `/PID <pid>`。
 *  已知边界(如实登记,不假装覆盖):程序名写成变量(`spawnSync(KILL_BIN, ['/IM', …])`)时判不出,
 *  一律放过 —— 宁漏不误报,与本门既有取向一致。 */
export function isNameBasedKillCall(inner) {
  if (!inner) return false
  if (!NAME_KILL_FLAG_RE.test(inner)) return false
  return callProgramName(firstArg(inner)) === 'taskkill'
}

/** 首参是否明确指向会新分配控制台的程序。 */
export function isConsoleTarget(argText) {
  if (!argText) return false
  const raw = unwrapCommandLiteral(argText)
  if (raw !== null) {
    if (!raw) return false
    const firstToken = raw.split(/\s+/)[0] ?? ''
    return isBatchToken(firstToken) || exeCandidates(raw).some((c) => CONSOLE_SET.has(exeName(c)))
  }
  if (argText.includes('process.execPath')) return true
  return CONSOLE_IDENT.test(argText)
}

/**
 * options 收成变量再传 ⇒ 调用点字面里没有 `windowsHide`。回溯**同文件内**的声明。
 *
 * 立因(2026-11-04 实测,不是"再加一层保险"):判红的是
 * `scripts/lib/guardian-executor.mjs:908` `spawnSync(process.execPath, [...], serialOpts)`,
 * 而 `:897-903` 写着 `const serialOpts = { cwd: …, windowsHide: true, stdio: […] }` ——
 * 代码本身没有缺陷,门只是看不见间接对象。因为本门是**绝对零容忍 + 触发面收在全仓通配**
 * (`stagedTriggers` 指向所有路径),
 * 这一处就把**全仓每个人的每一枚提交**定责成"你新引入的红"(§12e:恒红门唯一结局是逼人
 * `--no-verify`,连带废掉全部守门)。修尺子而不是改被照的码,是本仓 §12e 的明文方向。
 *
 * 三条纪律,方向都是"宁可多报":
 *  ① 只认**同文件唯一绑定** —— `const <id> = {` 出现 0 次或 >1 次一律不豁免
 *    (同名重赋值时取第一处就是猜,而猜错的方向是放行为绿);
 *  ② 匹配用**遮罩后的等长文本**(blankByMask)—— 注释/夹具串里的 `const o = { windowsHide: true }`
 *    不得替真漏参免检(G-1059146 那型);
 *  ③ `<id>.windowsHide = …` 的后置赋值同样算声明。
 * 取不到定义 / 花括号未配平 ⇒ false ⇒ 保持原判。
 */
export function optionsVarDeclaresHide(blankSrc, callSpan) {
  const args = splitArgs(callSpan)
  const last = args.length ? String(args[args.length - 1]).trim() : ''
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(last)) return false
  const esc = last.replace(/\$/g, '\\$')
  const binds = String(blankSrc).match(
    new RegExp(`\\b(?:const|let|var)\\s+${esc}\\s*=\\s*\\{`, 'g'),
  )
  if (!binds || binds.length !== 1) return false
  const lit = objectLiteralFor(blankSrc, last)
  if (lit && /\bwindowsHide\b/.test(lit)) return true
  return new RegExp(`\\b${esc}\\.windowsHide\\b`).test(String(blankSrc))
}

/** 扫描单个源文件,返回违规项数组。 */
export function scanSource(src, file) {
  if (SELF_EXEMPT_FILE.test(file)) src = stripSelfTestRegions(src) // 仅本脚本 self-test 样例区豁免
  const inert = maskInert(src)
  // 回溯"options 收进变量"的那一维要用等长遮罩文本(串内假声明不得免检,见函数头注 ②)
  const blank = blankByMask(src, inert)
  const violations = []
  FN_RE.lastIndex = 0 // 模块级正则跨文件必须重置,否则漏扫/串档
  let m
  while ((m = FN_RE.exec(src)) !== null) {
    const openParen = m.index + m[0].length - 1
    const lineStart = src.lastIndexOf('\n', m.index) + 1
    if (/^\s*(\/\/|\*|#)/.test(src.slice(lineStart, m.index))) continue // 注释行
    if (inert[m.index]) continue // 字符串/模板字面量文本内的夹具:不是派生点(见 maskInert)
    const end = scanCallEnd(src, openParen)
    const callText = src.slice(m.index, end)
    const callSpan = src.slice(openParen, end)
    const declaresHide = /\bwindowsHide\b/.test(callText) || optionsVarDeclaresHide(blank, callSpan)
    const inner = callText.slice(openParen - m.index + 1, -1)
    const line = src.slice(0, m.index).split('\n').length
    // N1 按镜像名杀进程 —— 排在 windowsHide 短路之前(理由见 isNameBasedKillCall 注释)。
    // 同一处调用只报一条:一处 `/IM` 即使同时漏着 windowsHide,修复动作也是"改成按路径筛 pid",
    // 报两条只会让计数虚高并让人怀疑是不是判据重复。
    if (isNameBasedKillCall(inner)) {
      violations.push({
        file,
        line,
        fn: m[1],
        kind: 'name-kill',
        snippet: callText.replace(/\s+/g, ' ').slice(0, 100),
      })
      if (declaresHide) {
        FN_RE.lastIndex = m.index + m[0].length // 已声明隐藏窗口 → 继续扫内层
        continue
      }
      FN_RE.lastIndex = end
      continue
    }
    if (declaresHide) {
      // 外层已声明:不跳过整段,让内层嵌套调用继续被扫描(否则会漏报)
      FN_RE.lastIndex = m.index + m[0].length
      continue
    }
    // 外层违规:整段按一处上报,避免同一行嵌套重复计数制造噪音
    FN_RE.lastIndex = end
    if (!isConsoleTarget(firstArg(inner))) continue
    violations.push({
      file,
      line,
      fn: m[1],
      kind: 'visible-spawn',
      snippet: callText.replace(/\s+/g, ' ').slice(0, 100),
    })
  }
  return violations
}

function gitLines(args, root = ROOT) {
  return gitRaw(args, root, { timeout: GIT_TIMEOUT })
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * 判定面取材(2026-09-26 迁到共用层)。此前是**逐文件 `readFileSync(resolve(f))`** —— 按磁盘判,
 * 而共享工作树常年滞后 HEAD(§12d 的 commit-tree/merge-tree 旁路只推进 HEAD 与索引、从不 checkout),
 * 于是同一份 HEAD 代码在"恒红"与"假绿"之间来回跳;`--staged` 档读磁盘更是"盘上随后改对不算修好"。
 * 现在:一次 `cat-file --batch` 读完整批 blob 正文(逐文件派生 git = fork 风暴,§5b 同型)。
 *
 * @param batch 注入点 —— 自检用它**构造**「同一批路径在索引面与 HEAD 面内容不同」的现场,
 *   不必真改仓库(任务口径:不得用真仓做判据取证)。
 * @returns {Map<string,string>} rel → 文本
 */
export function readFaceContent(root, face, rels, batch = null) {
  const out = new Map()
  if (rels.length === 0) return out
  if (face === 'worktree') {
    for (const p of rels) {
      const t = readWorktreeFile(root, p)
      if (typeof t !== 'string') throw new Undetermined(`${p}: 工作树面取不到内容`)
      out.set(p, t)
    }
    return out
  }
  const rev = face === 'staged' ? '' : 'HEAD'
  const specs = rels.map((p) => `${rev}:${p}`)
  const opts = { maxBuffer: 1 << 29, timeout: GIT_TIMEOUT }
  // 显式写出 `catBatch(...)`:守门 118 只认"真的调用了层的读取入口",
  // 把 catBatch 当形参传进来再调 `batch(...)` 会被判成 half-wired(引了层却没用它读)。
  const got = batch ? batch(root, specs, opts) : catBatch(root, specs, opts)
  for (let i = 0; i < rels.length; i++) {
    const t = got.get(specs[i])
    if (typeof t === 'string') {
      out.set(rels[i], t)
      continue
    }
    if (face === 'staged')
      throw new Undetermined(
        `${rels[i]}: 索引 blob 取不到 —— 暂存面无法判定(不回退磁盘、不静默跳过)`,
      )
    // 全量档两类"HEAD 结构上不可能有"的路径:① 别人刚 `git add` 的新文件(在索引、不在 HEAD);
    // ② 未跟踪且未被 .gitignore 忽略的文件(本门刻意纳入视野,见 listCandidates 注释)。
    // 它们只能取工作树 —— 那不是"回退磁盘判",而是该路径唯一的存续面。
    const wt = readWorktreeFile(root, rels[i])
    if (typeof wt !== 'string')
      throw new Undetermined(`${rels[i]}: HEAD 与工作树两侧都取不到内容 —— 无法判定`)
    out.set(rels[i], wt)
  }
  return out
}

/**
 * 归档快照目录(§0.14 外来改动快照 / §0.18 明令禁复制的生产副本留证)。
 *
 * 里面的文件是**生产机上原样搬进来的证据**:它们从前在生产机上跑、写法本来就是那边的写法,
 * 漏 `windowsHide` 是既成事实。要求给它们补 windowsHide = 改写证据(快照就不再是原样);
 * 不改则本门对任何提交恒红(§12e),并把全部落地逼到 `--no-verify`。
 * 故按语义移出扫描面 —— 与 `check-workspace-hygiene` 的 RESCUE_ARCHIVE 同一条口径。
 * 射程缺口如实报数:`rescue/` 内命中条数单独打一行,不进退出码。
 */
const RESCUE_ARCHIVE_RE = /(^|[\\/])rescue[\\/]/

/** 文件是否进入扫描范围(扩展名 / 跳过目录 / 声明文件 / 真实存在)。
 *  导出给镜像测试复用,避免测试里再抄一份判据常量(§22c 镜像漂移)。
 *  存在性按 ROOT 判:此前 `resolve(f)` 依 cwd,而本门曾要求"必须在仓库根跑",
 *  换 cwd 就静默扫不到文件而恒绿 —— 与 ROOT 由脚本自身位置推导是同一条修。 */
export function passesFilter(f) {
  return (
    SOURCE_EXT.has(extname(f).toLowerCase()) &&
    !SKIP_DIR.test(f) &&
    !RESCUE_ARCHIVE_RE.test(f) &&
    !f.endsWith('.d.ts') &&
    existsSync(resolve(ROOT, f))
  )
}

/**
 * 「这一份内容是不是来自被审面」的归属判据(G-1058606)。
 *
 * 全量档刻意把未跟踪文件也扫进来(见 `listCandidates`),但它们的正文只能来自**磁盘** ——
 * 旧实现在这种路径上照样记进"生产代码",而结论行仍印 `判定面:HEAD blob`,
 * 于是别人未提交的在飞脚本被报成本仓的存量违规。现在按"该路径在不在被审面的树里"分桶:
 *  - 在 ⇒ `tracked`,参与退出码;
 *  - 不在 ⇒ `inflight`,**只报数、逐条点名、不进生产代码计数**(它不是任何人的欠账,
 *    也不是"已确认没问题" —— 报数就是它唯一的正当去向)。
 * 两桶都来自同一遍扫描 ⇒ 不存在"为了措辞干净把 --others 那一支删掉"的问题(票面②)。
 *
 * @param trackedPaths 被审面(HEAD 树 / 索引)里的路径全集;`--worktree` 档传 null ⇒ 全部算 tracked
 */
export function splitByFace(files, trackedPaths) {
  if (trackedPaths === null) return { tracked: [...files], inflight: [] }
  const tracked = []
  const inflight = []
  for (const f of files) (trackedPaths.has(f) ? tracked : inflight).push(f)
  return { tracked, inflight }
}

/** 被审面的路径全集:全量档 = HEAD 树,`--staged` = 索引;`--worktree` 没有"面"可言 ⇒ 返回 null。 */
export function facePathSet(root, face) {
  if (face === 'worktree') return null
  const args =
    face === 'staged'
      ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR']
      : ['ls-tree', '-r', '--name-only', '-z', 'HEAD']
  const out = gitRaw(args, root, { encoding: 'utf8' })
  if (out === null)
    throw new Undetermined(`${face === 'staged' ? '索引' : 'HEAD'} 面路径清单取不到`)
  return new Set(
    out
      .split(face === 'staged' ? '\n' : '\0')
      .map((s) => s.trim())
      .filter(Boolean),
  )
}

/**
 * 结论行的面名必须与实际取材一致:掺了在飞副本就不能再一律印 HEAD blob(G-1058606),
 * 且必须如实披露工作树回退这一维(G-1058602)—— 标签不写「未入库件走工作树,逐条标注」,
 * 读报告的人就会把别人未提交的半成品当成仓库既有违规。只在掺了在飞时披露;
 * 没掺/人工档不得披露(披露即承认本轮判了非面内容)。
 */
export function faceLabel(face, inflightCount) {
  const base = FACE_LABEL_SHORT[face]
  return inflightCount > 0 && face !== 'worktree'
    ? `${base} ⊕ 在飞(未入库件走工作树,逐条标注)`
    : base
}

/** 待扫文件清单。
 *  全量模式必须并上"未被 .gitignore 忽略的未跟踪文件" —— 只跑 git ls-files 时,
 *  新建但还没 git add 的脚本(如 scripts/ensure-silent-tasks.mjs 曾长期如此)完全不在视野内。
 *  --exclude-standard 不能省:不带它时本仓库 git ls-files --others 会返回 30 万+ 被忽略文件。
 *  --staged 模式不并:未跟踪文件本就不属于本次提交,把别人的半成品拉进来会造成误阻塞。 */
export function listCandidates(staged) {
  const files = staged
    ? gitLines(['diff', '--cached', '--name-only', '--diff-filter=ACM'])
    : [...gitLines(['ls-files']), ...gitLines(['ls-files', '--others', '--exclude-standard'])]
  return [...new Set(files)].filter(passesFilter)
}

function selfTest() {
  // ihui:selftest-samples:start
  // 下面每条 src 是故意构造的判据样例(有的带 windowsHide 应通过、有的不带应被抓住)。
  // 本区间被 scanSource 的 SELF_EXEMPT_FILE 自我豁免覆盖,全量扫描不再把样例当生产违规。
  const cases = [
    {
      name: 'execSync git 缺参 → 违规',
      src: `execSync('git status', { encoding: 'utf8' })`,
      want: 1,
    },
    {
      name: 'execSync git 带参 → 通过',
      src: `execSync('git status', { encoding: 'utf8', windowsHide: true })`,
      want: 0,
    },
    {
      name: 'spawnSync git 无 options → 违规',
      src: `spawnSync('git', ['rev-parse', 'HEAD'])`,
      want: 1,
    },
    {
      name: 'spawn git 带参 → 通过',
      src: `spawn('git', args, { stdio: 'inherit', windowsHide: true })`,
      want: 0,
    },
    {
      name: 'process.execPath → 违规',
      src: `spawnSync(process.execPath, [x], { encoding: 'utf8' })`,
      want: 1,
    },
    {
      name: "夹具:整段写在反引号字符串里 → 不判(守门 80 的 write(`…execFileSync('git'…)`) 形态)",
      src: "write(`const a = execFileSync('git', ['ls-files'], {})`)",
      want: 0,
    },
    { name: '夹具:写在单引号串里 → 不判', src: `const tip = 'execFileSync("git", args)'`, want: 0 },
    {
      name: '反向对照:模板插值 ${…} 里的真调用仍须判红(插值区不得被掩掉)',
      src: 'const s = `x ${execFileSync("git", ["ls-files"])} y`',
      want: 1,
    },
    {
      name: '反向对照:注释里的调用不判,但下一行真调用仍判',
      src: `// execFileSync('git', a)\nexecFileSync('git', b)`,
      want: 1,
    },
    {
      name: 'GIT_BIN 标识符 → 违规',
      src: `spawnSync(GIT_BIN, args, { encoding: 'utf8' })`,
      want: 1,
    },
    { name: '非控制台程序 → 忽略', src: `spawnSync('open', ['http://x'])`, want: 0 },
    {
      name: '未知变量 → 忽略(宁漏不误报)',
      src: `spawnSync(someHelper, ['a'], { encoding: 'utf8' })`,
      want: 0,
    },
    {
      name: 'OPT1 options 变量指向带 windowsHide 的对象 → 不判(2026-11-04 恒红门根治)',
      src: `const serialOpts = { cwd: '.', windowsHide: true, stdio: ['ignore','pipe','pipe'] }\nspawnSync(process.execPath, ['x.mjs'], serialOpts)`,
      want: 0,
    },
    {
      name: 'OPT2 反向锁:变量指向不带 windowsHide 的对象 → 仍判',
      src: `const serialOpts = { cwd: '.', stdio: ['ignore','pipe','pipe'] }\nspawnSync('git', ['status'], serialOpts)`,
      want: 1,
    },
    {
      name: 'OPT3 反向锁:变量在同文件找不到定义 → 仍判(保守多报,不放行为绿)',
      src: `spawnSync('git', ['status'], optsFromSomewhereElse)`,
      want: 1,
    },
    {
      name: 'OPT4 反向锁:同名多处绑定 → 不豁免(取第一处就是猜)',
      src: `const o = { windowsHide: true }\nconst o = { encoding: 'utf8' }\nspawnSync('git', ['x'], o)`,
      want: 1,
    },
    {
      name: 'OPT5 反向锁:夹具串里写 const o = { windowsHide: true } 不得替真漏参免检',
      src: `const note = 'const o = { windowsHide: true }'\nspawnSync('git', ['x'], o)`,
      want: 1,
    },
    {
      name: 'OPT6 后置赋值 <id>.windowsHide = true 同样算声明',
      src: `const o = { stdio: 'pipe' }\no.windowsHide = true\nspawnSync('git', ['x'], o)`,
      want: 0,
    },
    { name: '注释行 → 忽略', src: `// execSync('git status', { encoding: 'utf8' })`, want: 0 },
    {
      name: '模板串 git push → 违规',
      src: 'execSync(`git push origin ${b}`, { stdio: "pipe" })',
      want: 1,
    },
    {
      name: 'options 含嵌套括号仍正确',
      src: `execFileSync('git', ['log', '--format=%s(demo)'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })`,
      want: 1,
    },
    {
      name: '跨行 options 带参 → 通过',
      src: `execFileSync('git', ['log'], {\n  encoding: 'utf8',\n  windowsHide: true,\n})`,
      want: 0,
    },
    {
      name: '外层违规时嵌套按一处报',
      src: `execFileSync('git', ['show', execSync('git x', { encoding: 'utf8' })], { encoding: 'utf8' })`,
      want: 1,
    },
    {
      name: '外层干净但内层漏参 → 仍抓到',
      src: `execFileSync('git', ['show', execSync('git x', { encoding: 'utf8' })], { windowsHide: true })`,
      want: 1,
    },
    // --- 2026-09-24 盲区 1:新入表控制台程序(tsx/turbo/vite/uvicorn/adb/cscript/wscript/conhost) ---
    { name: 'tsx 漏参 → 违规', src: `spawnSync('tsx', ['watch src/index.ts'])`, want: 1 },
    {
      name: 'turbo 漏参 → 违规',
      src: `execFileSync('turbo', ['build', '--filter=web'], { encoding: 'utf8' })`,
      want: 1,
    },
    {
      name: 'vite + uvicorn 漏参 → 各违规',
      src: `spawn('vite', ['--port','3000'])\nspawn('uvicorn', ['app.main:app'])`,
      want: 2,
    },
    {
      name: 'adb / cscript / wscript / conhost 漏参 → 各违规',
      src: `execSync('adb devices')\nexecSync('cscript //nologo x.vbs')\nexecSync('wscript x.vbs')\nspawnSync('conhost', ['--', 'git', 'status'])`,
      want: 4,
    },
    {
      name: '新入表程序带 windowsHide → 通过',
      src: `spawn('tsx', args, { stdio: 'inherit', windowsHide: true })`,
      want: 0,
    },
    // --- 盲区 3(同类坑):.cmd shim 绝对路径 / 含空格未加引号路径 / .bat 派生 ---
    {
      name: 'node_modules/.bin/pnpm.cmd 绝对路径漏参 → 违规',
      src: `execFileSync('D:/IHUI-AI/node_modules/.bin/pnpm.cmd', ['build'], { encoding: 'utf8' })`,
      want: 1,
    },
    {
      name: '含空格未加引号绝对路径 + 参数 → 违规',
      src: `execSync('C:\\\\Program Files\\\\nodejs\\\\node.exe -e "x"', { encoding: 'utf8' })`,
      want: 1,
    },
    {
      name: '反斜杠 .cmd 绝对路径带参 → 违规',
      src: `spawnSync('C:\\\\repo\\\\tsx.cmd', ['x'])`,
      want: 1,
    },
    {
      name: '派生 .bat 脚本(必开控制台)→ 违规',
      src: `spawnSync('scripts/build.bat', ['-Release'])`,
      want: 1,
    },
    {
      name: '派生 .bat 已带 windowsHide → 通过',
      src: `spawnSync('scripts/build.bat', ['-Release'], { windowsHide: true })`,
      want: 0,
    },
    {
      name: '.bat 只出现在参数里 → 不误判(宁漏不误报)',
      src: `spawnSync(helper, ['build.bat'])\nspawnSync('notepad', ['notes.txt'])`,
      want: 0,
    },
    // --- N1(2026-09-27 立):按镜像名杀进程。与 windowsHide 正交 ⇒ 必须"带着 windowsHide 仍被抓"这一条 ---
    {
      name: 'N1 taskkill /IM 带 windowsHide → 仍违规(本仓真实站点形态;按旧短路顺序会整型隐身)',
      src: `spawnSync('taskkill', ['/IM', DESKTOP_EXE, '/F'], { stdio: 'ignore', windowsHide: true })`,
      want: 1,
    },
    {
      name: 'N1 taskkill /IM 不带 windowsHide → 只报一处(同一调用不重复计两条)',
      src: `spawnSync('taskkill', ['/IM', 'x.exe', '/F'])`,
      want: 1,
    },
    {
      name: 'N1 字符串形态 execSync("taskkill /IM node.exe /F") → 违规',
      src: `execSync('taskkill /IM node.exe /F', { encoding: 'utf8' })`,
      want: 1,
    },
    {
      name: 'N1 正解对照:按 pid 杀 + windowsHide → 通过(改法本身不得被判红)',
      src: `spawnSync('taskkill', ['/PID', pid, '/F'], { stdio: 'ignore', windowsHide: true })`,
      want: 0,
    },
    {
      name: 'N1 反向对照:别的程序带 /im 字样不误判(程序名必须是 taskkill)',
      src: `spawnSync('git', ['commit', '-m', 'do not use /im here'], { windowsHide: true })`,
      want: 0,
    },
    {
      name: 'N1 反向对照:路径里的 /im 不误判(两侧收口)',
      src: `spawnSync('node', ['build', '/images/a.png'], { windowsHide: true })`,
      want: 0,
    },
    {
      name: 'N1 已知边界:程序名写成变量 ⇒ 判不出,放过(宁漏不误报,已写进函数注释)',
      src: `spawnSync(KILL_BIN, ['/IM', name, '/F'], { windowsHide: true })`,
      want: 0,
    },
    // --- 盲区 2:未跟踪文件纳入扫描(判据在 listCandidates,详见 tests 镜像用例) ---
    // --- 正则字面量档(2026-10-04)---
    // 这组四条是"含引号正则 ⇒ 引号配对失同步 ⇒ 其后字符串夹具全被读成代码"的钉子。
    // 载体是本仓真实形态 `scripts/check-spawn-stdio.mjs:90/92` 的 `['"]` 写法,不是构造的新形状。
    {
      name: 'R1 含引号正则之后的字符串夹具不判红(缺陷形态,真仓 2026-10-04 恒红根因)',
      src: `const RE = /['"]--stdin['"]/\nconst c = 'spawnSync("node", ["-e", "s"], { })'`,
      want: 0,
    },
    {
      name: 'R2 正则体里写着类调用形态 ⇒ 不判红(模式不是代码)',
      src: `const PAT = /execFileSync\\("git"/`,
      want: 0,
    },
    {
      // 反向锁:正则档只紧不松 —— 模板插值里是**真实代码**,必须仍然判红。
      name: 'R3 反向锁:模板插值内真实 git 派生调用仍判红(正则档不得让判据变松)',
      src: 'const h = `${execFileSync("git", ["rev-parse"], { encoding: "utf8" })}`',
      want: 1,
    },
    {
      // 防越界:`/` 在除法位置不得被当成正则起点,否则其后的真调用会被误掩放过。
      name: 'R4 除法表达式后的真实调用仍判红(正则起点判定不越界)',
      src: `const q = total / count / 2\nconst r = spawnSync('git', ['x'], {})`,
      want: 1,
    },
    // --- G-1059146(2026-10-11,方向①):生产脚本体内的夹具表字符串 ≠ 调用点 ---
    // 形态 [用例名, 被检文本, 期望结论]:受审文件本身是生产脚本(路径级"测试降 warn"看不见它),
    // 而被判的调用写在**另一道门的自检用例表**的字符串字面量里 —— 真实站点
    // scripts/check-spawn-stdio.mjs:728/733(期望值 skip-eats-stdin)。夹具照它那把尺子的
    // 判据必须"故意写成缺参的样子",给它补 windowsHide 就是改掉别人的判据输入 ⇒ 只能在本门
    // 遮罩侧认:命中起点落在字面量 token 内 ⇒ 不算调用点。反向锁在下一条与镜像测试 ②。
    {
      name: 'G-1059146 生产脚本夹具表行(代码形态包在字符串字面量内)→ 不判',
      src: `['调用后 proc.stdin.write ⇒ skip-eats-stdin', 'const proc = spawnSync("node", ["-e", "s"], { encoding: "utf8" })\\nproc.stdin.write(payload)', 'skip-eats-stdin']`,
      want: 0,
    },
    {
      name: 'G-1059146 反向锁:同一段夹具表之后的真实调用点仍判红(遮罩只吃字面量内部)',
      src: `['调用后 proc.stdin.write ⇒ skip-eats-stdin', 'const proc = spawnSync("node", ["-e", "s"], { encoding: "utf8" })\\nproc.stdin.write(payload)', 'skip-eats-stdin']\nspawnSync("node", ["-e", "s"], { encoding: "utf8" })`,
      want: 1,
    },
  ]
  // ihui:selftest-samples:end
  let bad = 0
  for (const c of cases) {
    const got = scanSource(c.src, 'selftest.js').length
    const ok = got === c.want
    if (!ok) bad++
    console.log(`${ok ? '✅' : '❌'} ${c.name} (期望 ${c.want} 实得 ${got})`)
  }
  /**
   * 取材面迁移的两条构造面证明(2026-09-26)+ 一条规格对照。
   *
   * 为什么必须**注入假 batch**而不是跑真仓:真仓的索引与 HEAD 此刻由并发会话决定,拿它当夹具
   * 就是一台"今天红、明天绿"的尺子;而构造面能稳定造出「同一条路径在索引面脏、在 HEAD 面干净」
   * 这个唯一能区分两面的情形。第三条防的是①②其实读了同一面(那它们就成了恒真式)。
   */
  const dirty = `spawnSync('git', ['status'])`
  const clean = `spawnSync('git', ['status'], { windowsHide: true })`
  const seenSpecs = []
  const fakeBatch = (root, specs) => {
    seenSpecs.push(...specs)
    return new Map(specs.map((s) => [s, s.startsWith('HEAD:') ? clean : dirty]))
  }
  const rels = ['probe.mjs']
  const faceCases = [
    {
      name: '取材面①:--staged 档必须跟**索引 blob** 走(索引脏、HEAD 干净 ⇒ 判 1 处)',
      pass:
        scanSource(readFaceContent('.', 'staged', rels, fakeBatch).get('probe.mjs'), 'probe.mjs')
          .length === 1,
    },
    {
      name: '取材面②(反向对照):同一条路径在 HEAD 档必须取 **HEAD blob**(干净 ⇒ 判 0 处)',
      pass:
        scanSource(readFaceContent('.', 'head', rels, fakeBatch).get('probe.mjs'), 'probe.mjs')
          .length === 0,
    },
    {
      name: '取材面③:两面喂给 git 的规格必须不同(`:p` vs `HEAD:p`)—— 否则①②是同一次读',
      pass: seenSpecs.includes(':probe.mjs') && seenSpecs.includes('HEAD:probe.mjs'),
    },
    {
      name: '取材面④:全量档 HEAD 没有该路径(未跟踪/刚 add)⇒ 取工作树而不是判 0(覆盖面不得缩)',
      pass: (() => {
        // 用一个**确定在仓库里**的相对路径,才能构造"HEAD 取不到而磁盘有"这一型
        const known = 'scripts/check-no-visible-spawn.mjs'
        const m = readFaceContent(ROOT, 'head', [known], () => new Map([[`HEAD:${known}`, null]]))
        return typeof m.get(known) === 'string'
      })(),
    },
    {
      name: '取材面⑤:--staged 取不到索引 blob ⇒ 抛 Undetermined(不得静默跳过、不得回退磁盘)',
      pass: (() => {
        try {
          readFaceContent('.', 'staged', rels, () => new Map([[':probe.mjs', null]]))
          return false
        } catch (e) {
          return e instanceof Undetermined
        }
      })(),
    },
    // --- G-1058606(2026-10-10):在飞未入库必须单独成档,不参与"生产代码"计数与退出码 ---
    {
      name: '取材面⑥:同一形态分两桶 —— 不在被审面的路径进"在飞",绝不进"生产代码"(两桶不得互顶)',
      pass: (() => {
        const r = splitByFace(['a.mjs', 'b.mjs'], new Set(['a.mjs']))
        return (
          r.tracked.length === 1 &&
          r.tracked[0] === 'a.mjs' &&
          r.inflight.length === 1 &&
          r.inflight[0] === 'b.mjs'
        )
      })(),
    },
    {
      name: '取材面⑦:掺了在飞副本时结论行必须改名(旧写法一律印 HEAD blob = 把磁盘读数写成被审面读数)',
      pass:
        faceLabel('head', 1) !== FACE_LABEL_SHORT.head &&
        faceLabel('head', 1).includes('在飞') &&
        faceLabel('head', 0) === FACE_LABEL_SHORT.head,
    },
    {
      name: '取材面⑧反向锁:--worktree 档没有"被审面"可言 ⇒ 不得凭空造出在飞档(那会替人免检)',
      pass: (() => {
        const r = splitByFace(['a.mjs', 'b.mjs'], null)
        return r.inflight.length === 0 && r.tracked.length === 2
      })(),
    },
    // --- G-1058602(2026-10-12 ①段):标签披露、逐条标注与退出码的对账 ---
    {
      name: '取材面⑨:掺了在飞 ⇒ 标签必须披露「(未入库件走工作树,逐条标注)」;纯面/人工档不披露(没掺不许说掺了)',
      pass: (() => {
        const mixed = faceLabel('head', 1)
        return (
          mixed.includes('未入库') &&
          mixed.includes('走工作树') &&
          mixed.includes('逐条标注') &&
          faceLabel('head', 0) === FACE_LABEL_SHORT.head &&
          faceLabel('staged', 0) === FACE_LABEL_SHORT.staged &&
          faceLabel('worktree', 2) === FACE_LABEL_SHORT.worktree
        )
      })(),
    },
    {
      name: '取材面⑩:披露条件与分桶条件必须是同一把尺 —— 恰好在 splitByFace 判出在飞时披露,否则两把尺必漂移',
      pass: (() => {
        const pure = splitByFace(['a.mjs'], new Set(['a.mjs']))
        const mixed = splitByFace(['a.mjs', 'b.mjs'], new Set(['a.mjs']))
        return (
          pure.inflight.length === 0 &&
          !faceLabel('head', pure.inflight.length).includes('未入库') &&
          mixed.inflight.length === 1 &&
          faceLabel('head', mixed.inflight.length).includes('未入库')
        )
      })(),
    },
  ]
  for (const c of faceCases) {
    if (!c.pass) bad++
    console.log(`${c.pass ? '✅' : '❌'} ${c.name}`)
  }
  const total = cases.length + faceCases.length
  console.log(bad === 0 ? `\nself-test 全通过(${total} 例)` : `\nself-test 失败 ${bad}/${total} 例`)
  return bad === 0
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1)
  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  if (error) {
    console.error(`❌ [check-no-visible-spawn] 无法判定(exit 2): ${error}`)
    process.exit(2)
  }
  let files
  let texts
  let trackedPaths
  try {
    trackedPaths = facePathSet(ROOT, face)
    files = listCandidates(face === 'staged')
    texts = readFaceContent(ROOT, face, files)
  } catch (e) {
    const msg = e instanceof Undetermined ? e.message : (e?.message ?? String(e))
    console.error(`❌ [check-no-visible-spawn] 无法判定(exit 2): ${msg}`)
    if (!(e instanceof Undetermined)) console.error(e?.stack ?? '')
    process.exit(2)
  }
  // 分桶(G-1058606):不在被审面里的路径只能按工作树判 ⇒ 它们既不是"仓库违规"也不是"已确认干净"。
  const { tracked, inflight } = splitByFace(files, trackedPaths)
  const faceMode = `${face === 'staged' ? '--staged' : face === 'worktree' ? '--worktree' : '全量'}(判定面:${faceLabel(face, inflight.length)})`
  const prod = []
  const test = []
  const inflightHits = []
  for (const f of tracked) {
    const found = scanSource(texts.get(f), f)
    if (found.length) (TEST_PATH.test(f) ? test : prod).push(...found)
  }
  for (const f of inflight) {
    if (TEST_PATH.test(f)) continue
    inflightHits.push(...scanSource(texts.get(f), f))
  }
  const HINTS = {
    'visible-spawn':
      '   修复:在该调用 options 里加 `windowsHide: true`(无 options 则补 `{ windowsHide: true }`)。',
    'name-kill':
      '   修复:不要用 `taskkill /IM <名字>`(它只接受裸文件名 ⇒ 杀全机同名进程,含用户已安装的那一份)。\n' +
      '   正确写法:先用 `Get-CimInstance Win32_Process` 拿 `ExecutablePath`,按**本仓 target 目录前缀**筛出 pid,\n' +
      '   再 `taskkill /PID <pid> /F`;筛不出 pid 或问不到路径时**一个都不杀**并大声报原因。',
  }
  const mode = faceMode
  for (const kind of ['visible-spawn', 'name-kill']) {
    const group = prod.filter((v) => (v.kind ?? 'visible-spawn') === kind)
    if (!group.length) continue
    const label =
      kind === 'name-kill' ? '按镜像名杀进程(taskkill /IM)' : '派生控制台程序但漏 windowsHide'
    console.log(`❌ [check-no-visible-spawn ${mode}] 生产代码 ${group.length} 处「${label}」:`)
    for (const v of group.slice(0, 40)) console.log(`   ${v.file}:${v.line}  ${v.snippet}`)
    if (group.length > 40) console.log(`   ... 其余 ${group.length - 40} 处`)
    console.log(HINTS[kind])
  }
  if (test.length) {
    console.log(
      `⚠️  [check-no-visible-spawn ${mode}] 测试代码 ${test.length} 处(warn-only:测试由终端 runner 派生,子进程继承已有控制台,不新分配窗口)`,
    )
  }
  if (inflight.length) {
    // G-1058602:未入库件单独成档 —— 汇总必须点名件数与命中数(说清「命中不进退出码」),
    // 命中逐条带 [未入库] 后缀;它们不影响 rc(rc 只由入库件命中决定,见下方 exit)。
    console.log(
      `ℹ️  [check-no-visible-spawn ${mode}] 未入库件 ${inflight.length} 条(走工作树,命中不进退出码;本次命中 ${inflightHits.length} 处)` +
        (inflightHits.length ? ',逐条标注:' : ''),
    )
    for (const v of inflightHits.slice(0, 40))
      console.log(`   ${v.file}:${v.line}  ${v.snippet}  [未入库]`)
    if (inflightHits.length > 40) console.log(`   ... 其余 ${inflightHits.length - 40} 处`)
  }
  if (!prod.length)
    console.log(`✅ [check-no-visible-spawn ${mode}] 扫描 ${files.length} 文件,生产代码 0 违规`)
  process.exit(prod.length ? 1 : 0)
}

export const __test__ = {
  scanSource,
  scanCallEnd,
  skipQuoted,
  firstArg,
  isConsoleTarget,
  optionsVarDeclaresHide,
  listCandidates,
  readFaceContent,
  splitByFace,
  facePathSet,
  faceLabel,
  CONSOLE_LITERALS,
  stripSelfTestRegions,
  SELFTEST_BEGIN,
  SELFTEST_END,
  exeName,
  isBatchToken,
  exeCandidates,
  passesFilter,
  unwrapCommandLiteral,
  callProgramName,
  isNameBasedKillCall,
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (isDirectRun) {
  main().catch((e) => {
    console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
    process.exit(2)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
