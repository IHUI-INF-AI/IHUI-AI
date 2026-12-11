// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * e2e-coverage-gap.mjs —— 「某源码模块没有任何对应测试文件」的**唯一判据**(纯函数层,2026-10-25 立)。
 *
 * 只回答一个问题:给定**同一判定面**上的全部文件与测试文件,射程目录内哪些源码模块
 * 找不到按命名约定映射过来的测试?它**不读盘、不派生 git、不生成测试**(骨架生成属
 * `scripts/e2e-autofill.mjs` 的后续格)。取材面由调用方(`check-e2e-coverage-gap.mjs`)
 * 按 AGENTS §0.4 三面负责,本层只吃已取到的文本。
 *
 * 命名约定映射(唯一实现,别的门/测试必须 import 这里,禁止各抄一份 —— §0.6 / §22c):
 *   ① 同目录同名:`dir/x.ts` ← `dir/x.test.ts` / `dir/x.spec.ts`(扩展名可跨 ts/tsx/js/jsx/mjs/cjs);
 *   ② 同目录测试目录:`dir/x.ts` ← `dir/__tests__/x*`(逐字前缀,**但必须落在词边界**
 *      `.` / `-` / `_`,否则 `user.ts` 会被 `users.test.ts` 冒充成绿 —— 失效方向必须指向
 *      "多要一次说明",绝不能"多放一次跳门" §0.10)。
 *   ③(2026-10-27 立)收集目录同名:`P/src` 或 `P/app` 下任意层的 `x.ts` ← `P/tests` 或 `P/test`
 *     下任意层的 `x.test.*`(`x` 精确同名,跨扩展名)。为什么必须认:这是补测配方
 *     (`e2e-autofill-map.json` 的 api-unit-other)与 vitest include(`apps/api/tests/` 与
 *     `test/` 递归的 `*.test.ts`)的**真落点** —— 门不认它,
 *      补测器写的测试门自己不收,"新模块缺测试才准入"就成了空话(2026-10-27 实测:存量缺口
 *      4042 枚里 239 枚是收集目录里已有同名测试的假缺口)。三条收紧,方向全是"多要一次说明":
 *      · 只认 `*.test.*`:`.spec.*` 是 playwright 族(`apps/web/tests/visual/*.spec.ts` 等,
 *        vitest 明确 exclude),认了就是假绿;
 *      · **精确同名**才认,不做 ② 的词边界前缀放宽 —— 收集目录里特征命名多
 *        (`admin-deep-p0-batch.test.ts` 这类),前缀会把 `admin-*.test.ts` 冒充成 `admin.ts` 的测试;
 *      · **同包同名唯一**才认(`findTestlessModules` 按被审面现算,包根 = 射程根的父目录):
 *        名字指认不了第二枚同名模块 —— 本仓同名撞车组实测 64 个(page×903 / PageClient×139 /
 *        _shared×7 / audit×3 …),同名多模块时 ③ 失效、落回缺口。非单调提示:新增同名兄弟会让
 *        原模块的 ③ 证据失效而落进新增缺口,这是"要一次说明",不是误报(§0.10)。
 *   ④(2026-10-28 立)**收集式** `__tests__`:`X/__tests__/x.test.*` 覆盖 `X/` **子树内**的 `x.*`。
 *      与 ② 的区别只在"谁的 __tests__":② 是模块**自己目录**下的 `__tests__`(局部),④ 是
 *      **祖先目录**下的 `__tests__`(收集式) —— 这就是 `apps/api/src/routes/__tests__/` 收
 *      `apps/api/src/routes/user/*.ts` 的那一族,存量 932 枚"任意层 __tests__ 有同名"里
 *      926 枚落在此形态。三条收紧,方向同样全是"多要一次说明":
 *      · **只认 `*.test.*`**:收集目录里的 `.spec.*` 是 playwright 族,认了就是假绿;
 *      · **子树锚定**:模块必须在 `X/` 之下。不收窄就会让 `routes/__tests__/x.test.ts` 去盖
 *        `services/x.ts`,一份路由测试冒充服务层测试;
 *      · **子树内同名唯一**:这维是 ④ 的**主收紧**。整包同名的 926 枚里 910 枚是撞车 ——
 *        `apps/web/app` 树下任意层的 `page.tsx` 一族(每个 Next 路由页都叫 `page`)、`routes/{user,other}/
 *        admin-routes.ts` 双份实现……一份 `page.test.tsx` 认下去就是几百枚页面同时"假绿"。
 *        计数范围取"该 `__tests__` 的父目录子树"而非整包:② 式的同目录 `__tests__` 天然
 *        唯一,跨子树同名不相关,按子树算才既不误收也不误挡。
 *   ⑤(2026-10-31 立)名字侧的**点限定词**:①③④ 认 `x.test.*`,也认 `x.<限定词>.test.*`
 *      (`billing-queries.real.test.ts` 实库回归 / `use-message-list-scroll.authority.test.tsx`
 *      单维回归 / `tool-calls-section.classification.test.ts` 分类回归)。为什么必须认:
 *      ② 的词边界前缀**本来就认** `.`(prefixHit 的边界集含 `.`),于是同一形态在
 *      `dir/x.real.test.ts` 与 `dir/__tests__/x.real.test.ts` 两处给出相反结论 —— 这是四条
 *      规则内部不自洽,不是"多要一次说明"。收紧两条,方向仍是"多要一次说明":
 *      · 只认**点**:`x-real.test.*` / `x_extra.test.*` 一律不认(带连字符的特征命名是
 *        补测配方的真实形态,认了就是 `admin-*.test.ts` 冒充 `admin.ts` 的假绿型);
 *      · 限定词必须非空(`x..test.ts` 不认);③④ 的同名唯一维**原样保留** ——
 *        限定词放宽只影响"名字这一维",位置锚定/子树唯一/整包唯一都不动。
 * 只认这五条:更宽的"同根目录任意 stem 相同"会让 `apps/web/e2e/*.spec.ts` 与业务模块
 * 意外相撞,是静默假绿的入口,故不设。
 *
 * 三档结论(§0.3「没判绝不写成判过」):
 *   · `module` —— 有**运行时导出**且没有任何约定测试命中 ⇒ `gaps`;
 *   · `skipped` —— 不计入缺口的**已知非模块形态**:测试/夹具目录、`.d.ts`、纯类型文件、
 *     空导出文件、纯转发桶(只有 import / `export … from`,无自有实现)、资源文件;
 *   · `undetermined` —— 判不了,逐条点名:`无扩展名` / `未知扩展名` / `生成物` / `取不到内容`。
 *     前三种"可能真是模块"的形态(`blocks: true`)由门折成 exit 2;**生成物**只点名
 *     (`blocks: false`),否则本仓 3 枚 `*.generated.ts` 会把门变成恒红门(§12e)。
 *
 * 棘轮口径(§0.5,锚点 = 该文件在被审面的对照面上的自身状态):
 *   缺口是**逐模块的 0/1 事实**,所以锚点就是"该模块在基底(HEAD)面是否已是缺口"。
 *   `diffGaps` 只把"基底不是缺口、被审面成了缺口"归 `newGaps`(新增);基底已是缺口的归
 *   `stock`(存量只报数)。测试被删 ⇒ 模块从"有测试"变成缺口 ⇒ 正确地落进新增。
 */

import { basename, dirname } from 'node:path'

import { maskComments, maskCommentsAndStrings } from './code-mask.mjs'

/** 计入"可能是源码模块"的扩展名。之后新增语言必须同笔扩表,否则会落 undetermined。 */
export const SOURCE_EXTS = Object.freeze(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])

/** 测试命名约定(按长度降序无所谓:全部各自 endsWith 判定)。 */
export const TEST_SUFFIXES = Object.freeze([
  '.test.ts',
  '.test.tsx',
  '.test.js',
  '.test.jsx',
  '.test.mjs',
  '.test.cjs',
  '.spec.ts',
  '.spec.tsx',
  '.spec.js',
  '.spec.jsx',
  '.spec.mjs',
  '.spec.cjs',
])

/**
 * 规则③ 只认的单测族后缀(`*.test.*`)。收集目录里的 `.spec.*` 是 playwright 族
 * (`apps/web/tests/visual/*.spec.ts`,vitest exclude 明确不收),认了就是假绿。
 */
export const UNIT_TEST_SUFFIXES = Object.freeze(TEST_SUFFIXES.filter((s) => s.startsWith('.test.')))

/**
 * 已知**非源码**形态:静默跳过不是"没判",而是判过"这不是模块"(资源/样式/声明)。
 * 不在本表、也不在 SOURCE_EXTS 的扩展名一律落 undetermined —— 新语言(.vue/.svelte/.mts)
 * 出现时必须让人看见,而不是被当成资源悄悄放过。
 */
export const KNOWN_NON_SOURCE_EXTS = Object.freeze([
  '.css',
  '.scss',
  '.less',
  '.sass',
  '.json',
  '.jsonc',
  '.md',
  '.mdx',
  '.txt',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.avif',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.map',
  '.yaml',
  '.yml',
  '.html',
  '.snap',
  '.graphql',
  '.gql',
  '.wasm',
])

/** 测试/夹具目录段:里面的文件既不判模块,也不当"模块的测试"(由 isTestFile 单独判)。 */
export const NON_SOURCE_DIR_SEGMENTS = Object.freeze([
  '__tests__',
  '__mocks__',
  '__fixtures__',
  'tests',
  'test',
  'e2e',
  'fixtures',
])

/** 生成物自述标记。命中即 undetermined(`blocks:false`,只点名不判红,§12e)。 */
export const GENERATED_MARKERS = Object.freeze([
  { re: /@generated\b/i, label: '@generated' },
  { re: /\bDO NOT EDIT\b/i, label: 'DO NOT EDIT' },
  { re: /\bauto-?generated\b/i, label: 'auto-generated' },
  { re: /此文件[^\n]{0,30}生成/, label: '中文生成物声明' },
])

export function normalizePath(value) {
  return String(value ?? '')
    .replace(/\\/g, '/')
    .replace(/^(?:\.\/)+/, '')
    .replace(/\/{2,}/g, '/')
    .replace(/\/$/, '')
}

export function extOf(rel) {
  const base = basename(normalizePath(rel))
  const idx = base.lastIndexOf('.')
  return idx <= 0 ? '' : base.slice(idx).toLowerCase()
}

export function isTestFile(rel) {
  const p = normalizePath(rel)
  return TEST_SUFFIXES.some((suffix) => p.endsWith(suffix))
}

/** 规则③ 的单测族判定:测试文件且只落 `*.test.*`(不含 playwright 的 `*.spec.*`)。 */
export function isUnitTestFile(rel) {
  const p = normalizePath(rel)
  return UNIT_TEST_SUFFIXES.some((suffix) => p.endsWith(suffix))
}

/**
 * 收集目录包根:`P/tests/**` 或 `P/test/**`(取 `tests`/`test` 首段为界)⇒ `P`;
 * 不是收集目录形态(含源码里内嵌的 `src/lib/tests/` 这类)返回 null —— 锚定由
 * `collectionTestCovers` 再判,P 必须是模块的 `src|app` 兄弟层。
 */
export function collectionRootOf(rel) {
  const segs = normalizePath(rel).split('/')
  const idx = segs.findIndex((s) => s === 'tests' || s === 'test')
  return idx > 0 ? segs.slice(0, idx).join('/') : null
}

function isInNonSourceDir(rel) {
  const dir = dirname(normalizePath(rel))
  if (dir === '.' || dir === '') return false
  return dir.split('/').some((seg) => NON_SOURCE_DIR_SEGMENTS.includes(seg))
}

/** `x.test.ts` / `x.spec.tsx` → `x`;非测试名退回"去掉最后一段扩展名"。 */
export function testCoreOf(rel) {
  const base = basename(normalizePath(rel))
  const hit = TEST_SUFFIXES.find((suffix) => base.endsWith(suffix))
  return hit ? base.slice(0, -hit.length) : base.replace(/\.[^.]*$/, '')
}

/**
 * `__tests__/x*` 的前缀命中必须落在词边界:`x` 命中 `x` / `x.foo` / `x-extra` / `x_extra`,
 * 但**不命中** `xylophone`、也不命中模块 `user.ts` 被 `users.test.ts` 冒充的那一格。
 */
export function prefixHit(name, stem) {
  if (!stem || !name) return false
  if (name === stem) return true
  if (!name.startsWith(stem)) return false
  return '.-_'.includes(name[stem.length])
}

/**
 * 规则⑤ 的名字判据(①③④ 共用):测试 core 与模块 stem **逐字相等**,或是 `stem.<限定词>`
 * (`billing-queries` ← `billing-queries.real`)。限定词只认**点**分隔且非空:
 * `-` / `_` 边界属特征命名族(§0.10 方向 = 多要一次说明),认了就会让 `admin-x.test.ts`
 * 冒充 `admin.ts`。空闲:任一为空 / 只有 `stem.` 无后续 ⇒ 不认。
 */
export function stemMatches(core, stem) {
  if (!core || !stem) return false
  if (core === stem) return true
  if (!core.startsWith(`${stem}.`)) return false
  return core.length > stem.length + 1
}

const IMPORT_SPEC_RE =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\(\s*|\bimport\s+)['"]([^'"]+)['"]/g
const APP_SRC_ROOT = Object.freeze({ web: 'apps/web/src', api: 'apps/api/src' })

/** 去掉源码扩展名,便于"带不带 .js 都算同一格"(api 走 ESM 后缀式导入)。 */
function stripSourceExt(rel) {
  return normalizePath(rel).replace(/\.(?:tsx?|jsx?|mjs|cjs)$/, '')
}

/** 测试文件里出现过的模块说明符(注释已遮,字符串保留)。 */
export function importSpecifiersOf(text) {
  if (typeof text !== 'string' || text === '') return []
  const masked = maskComments(text)
  const out = []
  for (const m of masked.matchAll(IMPORT_SPEC_RE)) {
    const spec = m[1]
    if (spec) out.push(spec)
  }
  return out
}

/**
 * 把说明符解析成仓库相对路径(未去扩展名);解析不了返回 null。
 * 只认两类:`./… ../…`(相对测试文件)与 `@/…`(→ 同包 `apps/{web,api}/src` 下)。
 */
export function resolveImportSpecifier(testRel, spec) {
  const t = normalizePath(testRel)
  const s = String(spec ?? '')
  if (!s) return null
  if (s.startsWith('.')) {
    const parts = []
    for (const seg of `${dirname(t)}/${s}`.split('/')) {
      if (seg === '..') parts.pop()
      else if (seg !== '.' && seg !== '') parts.push(seg)
    }
    return parts.join('/')
  }
  const alias = /^@\/(.+)$/.exec(s)
  if (alias) {
    const app = t.startsWith('apps/web/') ? 'web' : t.startsWith('apps/api/') ? 'api' : null
    if (!app) return null
    return `${APP_SRC_ROOT[app]}/${alias[1]}`
  }
  return null
}

/**
 * 规则⑤ 的**证据维**:测试正文里必须真的 import 了这个模块。
 * 为什么点限定词要比普通同名多要这一份证据:普通 `x.test.ts` 与限定式
 * `x.<限定词>.test.ts` 的差别只在名字,名字本身不携带"指向哪个模块"的证据
 * (`tool-calls-section.classification.test.ts` 独立实现了组件里的判定序,却一行都没 import
 * 组件 —— 组件改了它不会红)。方向仍是"多要一次说明":取不到正文 ⇒ 不认(落回缺口)。
 */
export function referencesModule(testText, moduleRel, testRel) {
  if (typeof testText !== 'string' || testText === '') return false
  const target = stripSourceExt(moduleRel)
  for (const spec of importSpecifiersOf(testText)) {
    const hit = resolveImportSpecifier(testRel, spec)
    if (hit && stripSourceExt(hit) === target) return true
  }
  return false
}

/** 名字维的完整判定:逐字同名 § 免证据;点限定词必须带 import 证据。 */
function nameCovers(core, stem, moduleRel, testRel, testText) {
  if (core === stem) return true
  if (!stemMatches(core, stem)) return false
  return referencesModule(testText, moduleRel, testRel)
}

const CJS_EXPORT_RE = /^[ \t]*(?:module\.exports|exports\.[A-Za-z_$][\w$]*)\s*=/m
const RUNTIME_DECL_RE =
  /^[ \t]*export\s+(?:default\s+)?(?:abstract\s+)?(?:async\s+)?(?:const|let|var|function|class|enum)\b/gm
const DEFAULT_EXPORT_RE = /^[ \t]*export\s+default\b(?!\s+(?:interface|type|declare)\b)/m
const TS_EXPORT_EQUALS_RE = /^[ \t]*export\s*=/m
const EXPORT_BLOCK_RE = /^[ \t]*export\s*\{([\s\S]*?)\}\s*(?:from\s*['"][^'"]*['"]\s*)?;?/gm
const STAR_EXPORT_RE = /^[ \t]*export\s+(type\s+)?\*(?:\s+as\s+[A-Za-z_$][\w$]*)?\s+from\s*['"][^'"]*['"]/gm

const IMPORT_STMT_RE = /^[ \t]*import\b[\s\S]*?from\s*['"][^'"]*['"]\s*;?/gm
const SIDE_EFFECT_IMPORT_RE = /^[ \t]*import\s*['"][^'"]*['"]\s*;?/gm
const RE_EXPORT_STMT_RE =
  /^[ \t]*export\s+(?:type\s+)?(?:\*|\{[\s\S]*?\})\s*(?:as\s+[A-Za-z_$][\w$]*\s*)?from\s*['"][^'"]*['"]\s*;?/gm
const DIRECTIVE_RE = /^[ \t]*['"]use (?:client|server|strict)['"];?[ \t]*$/gm

/**
 * 导出形态判定(纯字符串)。三件事:
 *   · `anyExport`   —— 文件里出现过 export(TS/ESM)或 CJS 导出赋值;
 *   · `runtime`     —— 至少一个**运行时**导出(`export type` / `interface` / `declare` 不算);
 *   · `reExportOnly`—— 去掉全部 import / `export … from` / 指令后没有剩余语句 ⇒ 纯转发桶。
 * 注释与字符串都遮(判代码结构的门,§速查区"横向口径"),避免注释里的 `export` 被当真。
 */
export function analyzeExports(text) {
  const src = String(text ?? '')
  const masked = maskCommentsAndStrings(src)
  const commented = maskComments(src)
  const anyExport = /^[ \t]*export\b/m.test(masked) || CJS_EXPORT_RE.test(masked)
  let runtime = false
  if (CJS_EXPORT_RE.test(masked)) runtime = true
  if (RUNTIME_DECL_RE.test(masked)) runtime = true
  RUNTIME_DECL_RE.lastIndex = 0
  if (DEFAULT_EXPORT_RE.test(masked)) runtime = true
  if (TS_EXPORT_EQUALS_RE.test(masked)) runtime = true
  for (const m of masked.matchAll(EXPORT_BLOCK_RE)) {
    // `export { type A, type B }` 是纯类型;混入一个值导出就是运行时导出。
    const specs = String(m[1] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const allType = specs.length > 0 && specs.every((s) => /^type\s+/.test(s))
    if (!allType) runtime = true
  }
  for (const m of masked.matchAll(STAR_EXPORT_RE)) {
    if (!m[1]) runtime = true
  }
  const reExportStmts = commented.match(RE_EXPORT_STMT_RE) ?? []
  let reExportOnly = false
  if (reExportStmts.length > 0 && runtime) {
    const residual = commented
      .replace(IMPORT_STMT_RE, '')
      .replace(SIDE_EFFECT_IMPORT_RE, '')
      .replace(RE_EXPORT_STMT_RE, '')
      .replace(DIRECTIVE_RE, '')
      .trim()
    reExportOnly = residual === ''
  }
  return { anyExport, runtime, reExportOnly }
}

/**
 * 单文件分类。入参 `{path, text}`:`text` 缺省(未提供内容)只对可能是模块的源码形态落
 * undetermined,资源文件在读到内容之前就已判过"不是模块"。
 * @returns {{path:string, kind:'module'|'test'|'skipped'|'undetermined', reason:string, blocks:boolean, runtime:boolean}}
 */
export function classifyFile(entry) {
  const rel = normalizePath(typeof entry === 'string' ? entry : entry?.path)
  const text = typeof entry === 'string' ? undefined : entry?.text
  const out = (kind, reason, blocks = false, runtime = false) => ({ path: rel, kind, reason, blocks, runtime })
  if (!rel) return out('undetermined', '空路径', true)
  if (isTestFile(rel)) return out('test', '测试文件')
  if (isInNonSourceDir(rel)) return out('skipped', '测试/夹具目录')
  // 2026-12-11:声明文件族不止 .d.ts —— `.d.mts` / `.d.cts` 同属纯类型声明,同样不该进缺口射程。
  // 此前只认 `.d.ts`,`free-token-claim-page.d.mts`(1 枚)落未知扩展名 blocks:true,把 warn 门逼成 rc=2 未判定。
  if (/\.d\.(ts|mts|cts)$/.test(rel)) return out('skipped', '类型声明(.d.ts/.d.mts/.d.cts)')
  const base = basename(rel)
  const nameMarker = GENERATED_MARKERS.find((m) => m.re.test(base) || /\.generated\./i.test(base))
  const ext = extOf(rel)
  if (ext === '') return out('undetermined', '无扩展名', true)
  if (!SOURCE_EXTS.includes(ext)) {
    if (KNOWN_NON_SOURCE_EXTS.includes(ext)) return out('skipped', `非源码资源(${ext})`)
    return out('undetermined', `未知扩展名(${ext})`, true)
  }
  if (nameMarker) return out('undetermined', `生成物(${nameMarker.label})`, false)
  if (typeof text !== 'string') return out('undetermined', '取不到文件内容', true)
  if (text.includes('\u0000')) return out('undetermined', '二进制内容', true)
  const src = String(text)
  // 生成物自述只认文件头(前 10 行):正文里"讨论 auto-generated"的注释不该把真模块放过。
  const head = src.split(/\r?\n/, 10).join('\n')
  for (const m of GENERATED_MARKERS) {
    if (m.re.test(head)) return out('undetermined', `生成物(${m.label})`, false)
  }
  const ex = analyzeExports(src)
  if (!ex.anyExport) return out('skipped', '无导出(空模块)')
  if (!ex.runtime) return out('skipped', '纯类型(无运行时导出)')
  if (ex.reExportOnly) return out('skipped', '纯转发桶(无自有实现)')
  return out('module', '有运行时导出', false, true)
}

/**
 * 规则③ 的位置与名判据(纯路径,不含"同名唯一"那一维 —— 那维要按被审面现算,
 * 由 `findTestlessModules` 传 `opts.stemUnique` 收口,见文件头注):
 * `P/src` 或 `P/app` 下任意层的 `x.ts` ← `P/tests` 或 `P/test` 下任意层的 `x.test.*`,
 * `x` 精确同名、跨扩展名。
 */
export function collectionTestCovers(moduleRel, testRel, testText) {
  const mod = normalizePath(moduleRel)
  const tst = normalizePath(testRel)
  if (!isUnitTestFile(tst)) return false
  const stem = basename(mod).replace(/\.[^.]*$/, '')
  if (!nameCovers(testCoreOf(tst), stem, mod, tst, testText)) return false
  const pkg = collectionRootOf(tst)
  if (!pkg) return false
  return mod.startsWith(`${pkg}/src/`) || mod.startsWith(`${pkg}/app/`)
}

/**
 * 包根:`<pkg>/src/**` 与 `<pkg>/app/**` 的 `<pkg>`(取**首个** `src`/`app` 段之前的部分)。
 * 与 `collectionRootOf` 的"收集目录切包根"是同一格语义的两条入口,`P` 必须两处一致 —— 否则
 * `apps/api/tests/*.test.ts` 与 `apps/api/src/**\/__tests__/*.test.ts` 会对同一模块给出相反结论。
 */
export function packageRootOf(rel) {
  const segs = normalizePath(rel).split('/')
  const idx = segs.findIndex((s) => s === 'src' || s === 'app')
  return idx > 0 ? segs.slice(0, idx).join('/') : null
}

/**
 * 规则④ 的收集式 `__tests__` 父目录(子树根):`X/__tests__/x.test.ts` ⇒ `X`。
 * 只认**紧邻文件名的** `__tests__`(`X/__tests__/sub/x.test.ts` 这类再嵌一层不认,从严)。
 * 非该形态返回 null。
 */
export function nestedTestsDirOf(rel) {
  const segs = normalizePath(rel).split('/')
  const idx = segs.lastIndexOf('__tests__')
  if (idx <= 0 || idx !== segs.length - 2) return null
  return segs.slice(0, idx).join('/')
}

/**
 * 规则④ 的位置与名判据(纯路径,不含"子树内同名唯一"那一维 —— 那维要按被审面现算,
 * 由 `findTestlessModules` 传 `opts.subtreeStemUnique` 收口):
 * `X/__tests__/x.test.*` 覆盖 `X/` 子树内的 `x.*`,stem 精确同名、跨扩展名、同包。
 * 匹配口径:`stem` 相等(不做前缀/词边界放宽) + 测试须落 `.test.{ts,tsx,js,jsx,mjs,cjs}`
 * (`UNIT_TEST_SUFFIXES`) + 模块扩展名族 `SOURCE_EXTS`(由上层分类器负责)。
 */
export function nestedTestsDirCovers(moduleRel, testRel, testText) {
  const mod = normalizePath(moduleRel)
  const tst = normalizePath(testRel)
  if (!isUnitTestFile(tst)) return false
  const base = nestedTestsDirOf(tst)
  if (base === null) return false
  if (!mod.startsWith(`${base}/`)) return false
  const mp = packageRootOf(mod)
  if (mp === null || mp !== packageRootOf(base)) return false
  return nameCovers(testCoreOf(tst), basename(mod).replace(/\.[^.]*$/, ''), mod, tst, testText)
}

/**
 * 单个模块是否被某测试文件按命名约定覆盖。五条规则见文件头注。
 * 对 `dir/x.ts`:①同目录 `x.test.*` / `x.spec.*`;②`dir/__tests__/` 下词边界前缀命中;
 * ③收集目录同名(还须 `opts.stemUnique === true`,同包同名唯一由调用方按面判);
 * ④收集式 `__tests__` 同名(还须 `opts.subtreeStemUnique === true`,子树内同名唯一
 * 同样由调用方按面判);⑤ ①③④ 的名字维一律经 `stemMatches`:认 `x.<限定词>.test.*`,
 * 但限定式必须自带 import 证据(`opts.testText`,取不到即不认 —— 见 `referencesModule`)。
 * `opts` 缺省时③④恒不成立 —— 失效方向是"多要一次说明"(§0.10),不是"多放一次跳门"。
 */
export function testCoversModule(moduleRel, testRel, opts = {}) {
  const mod = normalizePath(moduleRel)
  const tst = normalizePath(testRel)
  if (!isTestFile(tst)) return false
  const modDir = dirname(mod)
  const stem = basename(mod).replace(/\.[^.]*$/, '')
  const testDir = dirname(tst)
  if (testDir === modDir) return nameCovers(testCoreOf(tst), stem, mod, tst, opts.testText)
  if (testDir === `${modDir}/__tests__` || testDir === '__tests__') {
    if (getParentTestDir(tst) !== modDir) return false
    return prefixHit(testCoreOf(tst), stem)
  }
  if (nestedTestsDirCovers(mod, tst, opts.testText)) return opts.subtreeStemUnique === true
  if (!collectionTestCovers(mod, tst, opts.testText)) return false
  return opts.stemUnique === true
}

function getParentTestDir(rel) {
  const dir = dirname(rel)
  return dirname(dir)
}

export function normalizeRoots(roots) {
  if (!Array.isArray(roots)) throw new TypeError('roots 必须是数组')
  const seen = new Set()
  const list = []
  for (const raw of roots) {
    const value = typeof raw === 'string' ? raw : raw?.root
    const root = normalizePath(value)
    if (!root || seen.has(root)) continue
    seen.add(root)
    list.push(root)
  }
  return list
}

export function inRoot(rel, root) {
  const p = normalizePath(rel)
  return p === root || p.startsWith(`${root}/`)
}

/** `testTexts` 三种入参(Map / 数组 / 对象)归一到"路径 → 正文"查询函数;取不到给 undefined。 */
function normalizeTestTexts(input) {
  const map = new Map()
  if (input instanceof Map) {
    for (const [k, v] of input.entries()) map.set(normalizePath(k), typeof v === 'string' ? v : undefined)
  } else if (Array.isArray(input)) {
    for (const raw of input) {
      const entry = typeof raw === 'string' ? { path: raw } : (raw ?? {})
      const rel = normalizePath(entry.path)
      if (rel) map.set(rel, typeof entry.text === 'string' ? entry.text : undefined)
    }
  } else if (input && typeof input === 'object') {
    for (const [k, v] of Object.entries(input)) map.set(normalizePath(k), typeof v === 'string' ? v : undefined)
  }
  return (rel) => map.get(normalizePath(rel))
}

/**
 * 判据主函数:射程内哪些源码模块没有任何对应测试。
 *
 * `testTexts`(可选,Map/数组/对象皆可)是**规则⑤ 的证据来源**:只放限定式测试
 * (`x.<限定词>.test.*`)的正文即可 —— 普通同名测试不需要正文,故调用方不必把 3800 份
 * 测试全读进来。取不到某枚正文 ⇒ 该枚限定式不认(落回缺口,§0.10)。
 *
 * @param {{files:(string|{path:string,text?:string})[], testFiles:string[], roots:string[],
 *   testTexts?:(Map<string,string>|{path:string,text?:string}[]|Record<string,string>)}} input
 * @returns {{
 *   roots:string[], scanned:number, outOfScope:number, modules:number,
 *   gaps:{path:string,root:string}[], covered:{path:string,test:string}[],
 *   skipped:{path:string,reason:string}[], undetermined:{path:string,reason:string,blocks:boolean}[],
 *   emptyRoots:string[], gapCount:number
 * }}
 */
export function findTestlessModules({ files, testFiles, roots, testTexts } = {}) {
  if (!Array.isArray(files)) throw new TypeError('files 必须是数组(字符串路径或 {path,text})')
  if (!Array.isArray(testFiles)) throw new TypeError('testFiles 必须是数组')
  const rootList = normalizeRoots(roots)
  if (rootList.length === 0) throw new TypeError('roots 必须是非空数组')
  const textOfTest = normalizeTestTexts(testTexts)

  const tests = [...new Set(testFiles.map(normalizePath).filter(isTestFile))].sort()
  const inside = new Map()
  let outOfScope = 0
  for (const raw of files) {
    const entry = typeof raw === 'string' ? { path: raw } : (raw ?? {})
    const rel = normalizePath(entry.path)
    if (!rel) continue
    if (!rootList.some((r) => inRoot(rel, r))) {
      outOfScope += 1
      continue
    }
    const prev = inside.get(rel)
    if (prev === undefined || entry.text !== undefined) inside.set(rel, entry.text)
  }

  // 测试索引:同目录(含 __tests__)即可,不建全仓倒排 —— 规则①② 本身是路径局部的。
  // 规则③ 走"收集目录 + 精确同名"倒排(stem → 单测),规则④ 走同一张倒排(名匹配后再由
  // nestedTestsDirCovers 判子树锚定 + 调用方现算的子树唯一维)。
  const byDir = new Map()
  const byStemCore = new Map()
  for (const t of tests) {
    const dir = dirname(t)
    if (!byDir.has(dir)) byDir.set(dir, [])
    byDir.get(dir).push(t)
    if (!isUnitTestFile(t)) continue
    const core = testCoreOf(t)
    if (!byStemCore.has(core)) byStemCore.set(core, [])
    byStemCore.get(core).push(t)
    // 规则⑤:点限定词的核心名字也要能按 base stem 查到(`x.real` 挂进 `x` 桶)。
    // 这里只放宽**候选集**,命中与否仍由 testCoversModule 的名字+位置+唯一性三重合判。
    const base = core.split('.')[0]
    if (base && base !== core) {
      if (!byStemCore.has(base)) byStemCore.set(base, [])
      byStemCore.get(base).push(t)
    }
  }
  const coveringTests = (rel, stemUnique, subtreeStemCount) => {
    const dir = dirname(rel)
    const stem = basename(rel).replace(/\.[^.]*$/, '')
    const hits = []
    for (const t of byDir.get(dir) ?? []) {
      if (testCoversModule(rel, t, { testText: textOfTest(t) })) hits.push(t)
    }
    for (const t of byDir.get(`${dir}/__tests__`) ?? []) {
      if (testCoversModule(rel, t, { testText: textOfTest(t) })) hits.push(t)
    }
    for (const t of byStemCore.get(stem) ?? []) {
      const base = nestedTestsDirOf(t)
      const subtreeStemUnique = base !== null && subtreeStemCount.get(`${base}::${stem}`) === 1
      if (testCoversModule(rel, t, { stemUnique, subtreeStemUnique, testText: textOfTest(t) })) {
        hits.push(t)
      }
    }
    return hits.sort()
  }

  const gaps = []
  const covered = []
  const skipped = []
  const undetermined = []
  const moduleEntries = []
  for (const [rel, text] of [...inside.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const verdict = classifyFile({ path: rel, text })
    if (verdict.kind === 'test') continue
    if (verdict.kind === 'skipped') {
      skipped.push({ path: rel, reason: verdict.reason })
      continue
    }
    if (verdict.kind === 'undetermined') {
      undetermined.push({ path: rel, reason: verdict.reason, blocks: verdict.blocks })
      continue
    }
    const root = rootList.filter((r) => inRoot(rel, r)).sort((a, b) => b.length - a.length)[0]
    moduleEntries.push({ rel, root })
  }
  // 规则③ 的"同包同名唯一"维:包根 = 射程根的父目录(与收集目录 P 同一格)。
  // 同名 ≥2 枚 ⇒ 名字指认不了模块,③ 失效(落回缺口),失效方向 = 多要一次说明(§0.10)。
  const stemCount = new Map()
  for (const { rel, root } of moduleEntries) {
    const key = `${dirname(root)}::${basename(rel).replace(/\.[^.]*$/, '')}`
    stemCount.set(key, (stemCount.get(key) ?? 0) + 1)
  }
  // 规则④ 的"子树内同名唯一"维:每个收集式 `__tests__` 的父目录为一个计数域。
  // 与 ③ 的整包计数分开:③ 是"包里只有一枚叫这名",④ 是"这棵子树里只有一枚叫这名" ——
  // `apps/web/app` 树下任意层的 `page.tsx` 一族必须在 ④ 挡下(整包同名),而同目录 `__tests__` 的
  // 单例模块不该被别处的同名兄弟连坐(子树同名)。
  const subtreeStemCount = new Map()
  const subtreeBases = [...new Set(tests.map(nestedTestsDirOf).filter((b) => b !== null))]
  for (const base of subtreeBases) {
    const prefix = `${base}/`
    for (const { rel } of moduleEntries) {
      if (!rel.startsWith(prefix)) continue
      const key = `${base}::${basename(rel).replace(/\.[^.]*$/, '')}`
      subtreeStemCount.set(key, (subtreeStemCount.get(key) ?? 0) + 1)
    }
  }
  for (const { rel, root } of moduleEntries) {
    const stemUnique = stemCount.get(`${dirname(root)}::${basename(rel).replace(/\.[^.]*$/, '')}`) === 1
    const hits = coveringTests(rel, stemUnique, subtreeStemCount)
    if (hits.length) covered.push({ path: rel, test: hits[0] })
    else gaps.push({ path: rel, root })
  }
  const modules = moduleEntries.length
  const emptyRoots = rootList.filter((r) => ![...inside.keys()].some((p) => inRoot(p, r)))
  return {
    roots: rootList,
    scanned: inside.size,
    outOfScope,
    modules,
    gaps,
    covered,
    skipped,
    undetermined,
    emptyRoots,
    gapCount: gaps.length,
  }
}

/**
 * 差值棘轮:锚点 = 该模块在基底面的自身状态。基底缺失(`null`) ⇒ 全部算存量,新增 0
 * (默认档判 HEAD,HEAD 的基底就是它自己,这一档只报读数、不判新增)。
 */
export function diffGaps(face, base) {
  const faceGaps = Array.isArray(face?.gaps) ? face.gaps : []
  if (!base) return { newGaps: [], stock: faceGaps }
  const baseGap = new Set((base.gaps ?? []).map((g) => g.path))
  const newGaps = []
  const stock = []
  for (const g of faceGaps) (baseGap.has(g.path) ? stock : newGaps).push(g)
  return { newGaps, stock }
}

/**
 * 缺口分档(2026-11-01 立,S-E2E 席位)。**只报数,不改缺口判定** ——
 * `findTestlessModules` 的 gaps 一个都不动,rc 也不动;本层回答的是票面
 * 「存量缺口归零」这个前置该按什么口径量(见 `.ihui-agent/seats/S-E2E.md`)。
 *
 * 为什么只报数不改判:3852 枚缺口里能被"结构判定"洗掉的只有 34 枚(0.9%),
 * 而"被既有单测直接值导入"的 684 枚只是**证据**,不是覆盖 —— 导入了不等于断言了。
 * 把证据当覆盖是假绿(§12f),故本层只把它们分层报出来,免测仍须人判。
 *
 * 分档规则(全部只看代码结构,不看人工目测;方向统一"宁可留在 must-test"):
 *   · `data-only` —— 遮注释/字符串、去掉 import/指令/`export … from`/类型声明后,
 *     剩余顶层语句全是 `export const|let|var NAME = <无函数/无分支表达式>`。纯数据表没有行为可测;
 *     反向:带箭头函数、带 `if/?:`、带 JSX 的一律不是本档。
 *   · `framework-thin` —— Next App Router 约定文件名(`page/layout/route/...`)且
 *     **无 hook 调用、无控制流、无 await/fetch、无自有函数声明**的纯装配壳;
 *     反向:任一行为标记出现即落 `framework-behavior`(页面里带 state 的一大片都在那)。
 *   · `framework-behavior` —— 框架约定名但带行为。**不免测**,单列只是为了量清票面前置。
 *   · `must-test` —— 其余一律;这是"确实该补测试"的那一档。
 *   · `unknown` —— 取不到正文(与分类器的 undetermined 同向,不记绿)。
 */
export const FRAMEWORK_ENTRY_BASENAMES = Object.freeze([
  'page',
  'layout',
  'loading',
  'error',
  'global-error',
  'not-found',
  'route',
  'template',
  'default',
  'sitemap',
  'robots',
  'manifest',
  'icon',
  'apple-icon',
  'opengraph-image',
  'twitter-image',
  'instrumentation',
  'middleware',
  'head',
  'viewport',
])

export const GAP_TIERS = Object.freeze(['must-test', 'framework-behavior', 'framework-thin', 'data-only', 'unknown'])

const TIER_BEHAVIOR_RE =
  /\b(?:useState|useEffect|useReducer|useMemo|useCallback|useRef|useContext|useLayoutEffect|useSyncExternalStore|useQuery|useMutation|useSWR)\s*\(|\b(?:if|for|while|switch|catch|throw)\s*\(|\bawait\b|\bfetch\s*\(|\bnew\s+[A-Z]|\?[^:]*:/;
const TIER_DECL_RE = /^[ \t]*export\s+(?:default\s+)?(?:async\s+)?(?:function|class)\b/m;

/** 顶层语句骨架:去掉 import / 副作用 import / 指令 / `export … from`,只留自有实现。 */
function tierBodyOf(text) {
  return maskCommentsAndStrings(String(text ?? ''))
    .replace(RE_EXPORT_STMT_RE, '')
    .replace(IMPORT_STMT_RE, '')
    .replace(SIDE_EFFECT_IMPORT_RE, '')
    .replace(DIRECTIVE_RE, '')
    // 掩码层会把字符串连引号一起抹掉,上面几条"必须带 ['"]"的规则因此在掩码文本上失效;
    // 这里补按行剥离(单行形态)。多行 import/export-from 剥不净 ⇒ 后续解析判负 ⇒ 落 must-test,
    // 方向仍是"多要一次说明"。
    .replace(/^[ \t]*import\b[^\n]*$/gm, '')
    .replace(/^[ \t]*export\s+(?:type\s+)?(?:\*|\{[\s\S]*?\})\s*(?:as\s+[A-Za-z_$][\w$]*\s*)?from\b[^\n]*/gm, '')
    .trim()
}

/** 纯数据表:剩余语句全是 `export const|let|var NAME = <无函数/无分支的表达式>`。 */
export function isDataOnlyModule(text) {
  let rest = tierBodyOf(text)
  if (!rest) return false
  // 只按行剔掉类型/接口声明(单行;多行块留下缩进体会让下面的语句循环判负 ⇒ 落 must-test,
  // 方向是"多要一次说明",不会把带实现的文件误当数据表)。
  rest = rest
    .split(/\r?\n/)
    .filter((line) => !/^[ \t]*(?:export\s+)?(?:declare\s+)?(?:type|interface)\b/.test(line))
    .join('\n')
    .trim()
  if (!rest) return false
  let guard = 0
  while (rest.length > 0) {
    if (guard++ > 500) return false
    const m = /^export\s+(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*(?::[^=]+)?=\s*/.exec(rest)
    if (!m) return false
    let i = m[0].length
    let depth = 0
    let str = null
    for (; i < rest.length; i += 1) {
      const c = rest[i]
      if (str) {
        if (c === '\\') i += 1
        else if (c === str) str = null
        continue
      }
      if (c === '"' || c === "'" || c === '`') {
        str = c
        continue
      }
      if ('([{'.includes(c)) depth += 1
      else if (')]}'.includes(c)) {
        depth -= 1
        if (depth < 0) return false
      } else if (c === '\n' && depth === 0) {
        // 顶层换行即声明结束;下一行以续行符开头则还没完
        if (/^[.[(,?:+\-*/|&]/.test(rest.slice(i + 1).trimStart())) continue
        break
      }
    }
    const expr = rest.slice(m[0].length, i)
    // 表达式里出现函数/类/分支(三元)/JSX ⇒ 不是纯数据
    if (/=>/.test(expr) || /\bfunction\b/.test(expr) || /\bclass\b/.test(expr)) return false
    if (/\?[^:]*:/.test(expr)) return false
    if (TIER_BEHAVIOR_RE.test(expr)) return false
    if (/<[A-Za-z_$][\w$.]*[\s/>]/.test(expr)) return false
    rest = rest.slice(i).trim()
    if (rest.startsWith(';')) rest = rest.slice(1).trim()
  }
  return true
}

/** 框架约定入口:文件名命中 Next App Router 约定且位于 `…/app/` 之下。 */
export function isFrameworkEntry(rel) {
  const p = normalizePath(rel)
  const stem = basename(p).replace(/\.[^.]*$/, '')
  if (!FRAMEWORK_ENTRY_BASENAMES.includes(stem)) return false
  return /(?:^|\/)app\//.test(p)
}

/**
 * 单条缺口分档。返回 `GAP_TIERS` 之一。
 * 顺序有意义:数据档先判(纯数据不管叫不叫 page 都没有行为),再判框架名,最后 must-test。
 */
export function classifyGapTier(entry) {
  const rel = normalizePath(typeof entry === 'string' ? entry : entry?.path)
  const text = typeof entry === 'string' ? undefined : entry?.text
  if (!rel) return 'unknown'
  if (typeof text !== 'string') return 'unknown'
  if (isDataOnlyModule(text)) return 'data-only'
  if (!isFrameworkEntry(rel)) return 'must-test'
  const body = tierBodyOf(text)
  // 自有 function/class 声明 ⇒ 有实现体,装配壳这一档只留"没有自有函数"的
  if (TIER_DECL_RE.test(body)) return 'framework-behavior'
  if (TIER_BEHAVIOR_RE.test(body)) return 'framework-behavior'
  return 'framework-thin'
}

/** 按档聚合,给 `--tiers` 与席位读数用。 */
export function countByTier(list) {
  const map = new Map(GAP_TIERS.map((t) => [t, 0]))
  for (const item of list ?? []) {
    const raw = item?.tier
    // 非本表取值一律折进 unknown:分档合计必须恒等于输入长,否则读数会被悄悄吞掉。
    const t = GAP_TIERS.includes(raw) ? raw : 'unknown'
    map.set(t, (map.get(t) ?? 0) + 1)
  }
  return GAP_TIERS.map((t) => [t, map.get(t) ?? 0])
}

/** 按 reason 前缀聚合,给结论行与 JSON 一个稳定的读数口径。 */
export function countByReason(list) {
  const map = new Map()
  for (const item of list ?? []) {
    const key = String(item.reason ?? '未标注').replace(/\(.*$/, '')
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1])
}

export const __test__ = {
  analyzeExports,
  classifyFile,
  classifyGapTier,
  countByTier,
  isDataOnlyModule,
  isFrameworkEntry,
  FRAMEWORK_ENTRY_BASENAMES,
  GAP_TIERS,
  testCoversModule,
  collectionTestCovers,
  collectionRootOf,
  nestedTestsDirCovers,
  nestedTestsDirOf,
  packageRootOf,
  isUnitTestFile,
  prefixHit,
  stemMatches,
  importSpecifiersOf,
  resolveImportSpecifier,
  referencesModule,
  findTestlessModules,
  diffGaps,
  countByReason,
  normalizeRoots,
  inRoot,
  isTestFile,
  extOf,
  testCoreOf,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
