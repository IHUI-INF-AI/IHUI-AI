#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-i18n-data-keys.mjs — 数据驱动键族 / 字面量键族的"渲染可达性"守门(2026-11-22 立)。
 *
 * 立因(实测事故):侧边栏把导航项抽成数据表,渲染侧统一 `t(item.labelKey)`。`check-i18n-keys.mjs`
 * 只认 `t('字面量')` 与 state 键流,这一族整族在射程外 —— 全量跑报 2006 条缺键、其中不含
 * `nav.hrGroup / nav.financeAi / nav.eduHubTitle / nav.contentHubTitle / nav.tradeHubTitle`,
 * 而 SSR HTML 里这五枚就是原样键名(页面上 10 个入口坏 5 个)。同型事故早有登记(G-1079148:
 * "UI 上真的显示了裸键名而门一路报绿"),所以本门不再做"某一族的补丁",而是把
 * 「源码引用 → 命名空间 → 词库解析」这条链收成一道判据(实现单一源 = scripts/lib/i18n-data-keys.mjs)。
 *
 * 判据(每一处引用都必须命中其一,否则红):
 *   ① 字段族  `xxxKey: 'value'` 且该字段进了某个 translator 的实参 → ns.value 必须可解析
 *   ② 字面量族 `t('value')` → ns.value 必须可解析
 *   ③ 数据模块 无 useTranslations 的纯数据表,按 scripts/data/i18n-data-key-namespaces.json 登记的 ns 判
 *
 * 存量与增量(AGENTS §12e 恒红门禁令):
 *   历史欠账(约 1800 处)已登记在 scripts/data/i18n-data-keys-baseline.json;
 *   **任何不在基线的缺失一律 exit 1** —— 新增一条就红,存量只报数。基线只许人工显式重建:
 *     node scripts/check-i18n-data-keys.mjs --update-baseline
 *   清偿一批后重建基线会把已修好的条目自动摘掉,不会留下"已修的还挂在豁免里"的腐烂清单。
 *
 * 用法:
 *   node scripts/check-i18n-data-keys.mjs                 # 全量(报数 + 拦基线外新增)
 *   node scripts/check-i18n-data-keys.mjs --staged        # 只审暂存区改动的源文件(pre-commit)
 *   node scripts/check-i18n-data-keys.mjs --update-baseline
 *   node scripts/check-i18n-data-keys.mjs --self-test     # 纯判据自检,不碰文件
 *
 * 退出码(三态,AGENTS §0.3):
 *   0 = 无基线外缺失(存量只报数)
 *   1 = 存在基线外缺失(新增裸键)
 *   2 = 未判定(语言包读不到 / 代码目录读不到 / 参数不识别)
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  extractKeyRefs,
  extractLiteralRefs,
  extractConstMapRefs,
  classifyRef,
  getMessageByPath,
} from './lib/i18n-data-keys.mjs'
// 判面层单一源(守门 312 要求:注册门必须接 face-reader,面名不得各写一份)
import { FACES, FACE_LABEL } from './lib/face-reader.mjs'
import { stagedFilesOf } from './lib/staged-files.mjs'
import { mergeMessages } from './lib/i18n-tree.mjs'
import { readJsonFile as readJson } from './lib/json-file.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '..')
const MESSAGES_DIR = path.join(REPO_ROOT, 'packages', 'i18n', 'messages')
const BASELINE_PATH = path.join(__dirname, 'data', 'i18n-data-keys-baseline.json')
const NS_MAP_PATH = path.join(__dirname, 'data', 'i18n-data-key-namespaces.json')
const SCAN_DIRS = ['apps/web/src', 'apps/web/app']

const argv = process.argv.slice(2)
const KNOWN = new Set(['--staged', '--worktree', '--update-baseline', '--self-test'])
for (const a of argv) {
  if (!KNOWN.has(a)) {
    console.error(
      `❌ 未识别的参数: ${JSON.stringify(a)}(可用: --staged / --worktree / --update-baseline / --self-test)`,
    )
    process.exit(2)
  }
}
const isStaged = argv.includes('--staged')
const FACE = isStaged ? 'staged' : 'worktree'
if (!FACES.includes(FACE)) {
  console.error(`❌ 判面不在 face-reader 的 FACES 内: ${FACE}`)
  process.exit(2)
}
const isUpdate = argv.includes('--update-baseline')

if (argv.includes('--self-test')) {
  // 纯判据自检:字段提取 / 命名空间归属 / 三档判定
  const src =
    "const t = useTranslations('nav')\nconst x = { labelKey: 'ghostKey', other: 1 }\n<span>{t(x.labelKey)}</span>\n"
  const { refs } = extractKeyRefs(src)
  const ok1 =
    refs.length === 1 &&
    refs[0].value === 'ghostKey' &&
    refs[0].namespaces[0] === 'nav' &&
    refs[0].decidable
  const ok2 = classifyRef(refs[0], { nav: {} }, []) === 'missing-global'
  const ok3 = classifyRef(refs[0], { nav: { ghostKey: 'x' } }, []) === 'ok'
  const lit = extractLiteralRefs("const t = useTranslations('nav')\nt('a')\nt('b.c')\n")
  const ok4 = lit.length === 2 && lit[0].ns === 'nav' && lit[0].key === 'a'
  const ok5 =
    classifyRef(
      { value: 'sub', namespaces: [null], decidable: false, field: 'labelKey' },
      { other: { sub: 'v' } },
      [],
    ) === 'undecidable'
  // 登记数据模块档(2026-11-22 修):纯数据模块本文件里没有 t() 调用,登记过 ns 也必须产出引用
  const regMod = extractKeyRefs("export const ITEMS = [{ href: '/x', labelKey: 'hrGroup' }]\n", {
    registeredNamespaces: ['nav'],
  })
  const ok6 =
    regMod.refs.length === 1 &&
    regMod.refs[0].value === 'hrGroup' &&
    regMod.refs[0].namespaces[0] === 'nav'
  // 未登记的数据模块不得被误收(否则每个 *Key 字段都会变成误报)
  const ok7 =
    extractKeyRefs("export const ITEMS = [{ href: '/x', labelKey: 'hrGroup' }]\n").refs.length === 0
  // 第三档 orphan(2026-11-22 实测补):门显式开门时,未登记数据表也产出引用,缺键必须能判红 ——
  // 这一档救的是"数据表住 A 文件、t() 消费在 B 文件"整族(appearance-presets 的 nameKey)。
  const orphan = extractKeyRefs("export const P = [{ nameKey: 'presetBuiltinDefault' }]\n", {
    orphanDataKeys: true,
  })
  const ok8 =
    orphan.refs.length === 1 &&
    orphan.refs[0].orphanData === true &&
    classifyRef(orphan.refs[0], { appearanceSettings: {} }, []) === 'missing-global'
  // 容器命中档:错误码表存的是子树键(apiDocs.errorCodes.c1000.{meaning,fix}),
  // 容器存在即算有词,不得当成裸键误红。
  const ok9 =
    classifyRef(
      { value: 'c1000', namespaces: ['apiDocs.errorCodes'], decidable: true },
      { apiDocs: { errorCodes: { c1000: { meaning: 'x', fix: 'y' } } } },
      [],
    ) === 'ok'
  // 第五形态:常量映射表 + t(OBJ[x]) 消费(accentDefault 那一族)
  const srcMap =
    "const t = useTranslations('appearanceSettings')\nconst ACCENT_LABEL_KEYS = { red: 'accentRed' }\n<span>{t(ACCENT_LABEL_KEYS.prop)}</span>\n"
  const mapRefs = extractConstMapRefs(srcMap)
  const ok10 =
    mapRefs.length === 1 &&
    mapRefs[0].value === 'accentRed' &&
    classifyRef(mapRefs[0], { appearanceSettings: { accentRed: '红' } }, []) === 'ok' &&
    classifyRef(mapRefs[0], { appearanceSettings: {} }, []) === 'missing-global'
  // 第六形态(2026-12-22 补):共享常量表用 valueKey 存完整路径(about.statUsers)时要收,
  // 但图表字段 valueKey:'items' 这类技术键不得误收。
  const valueRefs = extractKeyRefs(
    "export const STATS = [{ valueKey: 'about.statUsers' }, { valueKey: 'items' }]\n",
    { registeredNamespaces: ['about'] },
  )
  const ok11 =
    valueRefs.refs.length === 1 &&
    valueRefs.refs[0].value === 'about.statUsers' &&
    classifyRef(valueRefs.refs[0], { about: { statUsers: '用户' } }, ['about']) === 'ok'
  const ok12 =
    extractKeyRefs("export const CHART = { valueKey: 'items' }\n", { orphanDataKeys: true }).refs
      .length === 0
  // 同名翻译器多组件档(2026-12-25 实测):同一文件两个组件各自 const t = useTranslations('a'/'b'),
  // 字面量必须按调用位置归属到各自的命名空间,不能用后一个声明覆盖前一个造成整段误红。
  const multiNs = extractLiteralRefs(
    "export function A() { const t = useTranslations('nsA'); return t('onlyA') }\n" +
      "export function B() { const t = useTranslations('nsB'); return t('onlyB') }\n",
  )
  const ok13 =
    multiNs.length === 2 &&
    multiNs.find((x) => x.key === 'onlyA')?.ns === 'nsA' &&
    multiNs.find((x) => x.key === 'onlyB')?.ns === 'nsB'
  // 形参遮蔽档:辅助函数 `function helper(t: Translate)` 拿的是调用方传入的翻译器,
  // 文件里其它组件的 useTranslations 声明不得套到它头上造成误报。
  const helperShadow = extractLiteralRefs(
    "export function A() { const t = useTranslations('nsA'); return t('aKey') }\n" +
      'function helper(n: number, t: Translate) { return t("helperKey") }\n',
  )
  const ok14 = helperShadow.length === 1 && helperShadow[0].key === 'aKey'
  const cases = [
    ['字段提取', ok1],
    ['全局缺失档', ok2],
    ['命中档', ok3],
    ['字面量提取', ok4],
    ['未判定档', ok5],
    ['登记数据模块档', ok6],
    ['未登记不误收', ok7],
    ['未登记数据表开门档', ok8],
    ['容器命中档', ok9],
    ['常量映射表档', ok10],
    ['valueKey 完整路径档', ok11],
    ['valueKey 技术字段不误收', ok12],
    ['同名翻译器多组件档', ok13],
    ['形参遮蔽不误报档', ok14],
  ]
  for (const [name, ok] of cases) {
    console.log(`${ok ? '✓' : '✗'} ${name}`)
  }
  process.exit(cases.every(([, ok]) => ok) ? 0 : 1)
}

/** shared + web 合并的消息集(与 apps/web/src/providers/i18n-provider.tsx 的取数口径同源) */
function loadMessages(locale) {
  let m = {}
  for (const pk of ['shared', 'web']) {
    const p = path.join(MESSAGES_DIR, pk, `${locale}.json`)
    if (!fs.existsSync(p)) throw new Error(`语言包不存在: ${p}`)
    m = mergeMessages(m, readJson(p))
  }
  return m
}

const LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
const messagesByLocale = new Map()
try {
  for (const locale of LOCALES) messagesByLocale.set(locale, loadMessages(locale))
} catch (e) {
  console.error(`❌ 未判定:读不到五语语言包 — ${e.message}`)
  process.exit(2)
}

let nsMap = { modules: {} }
if (fs.existsSync(NS_MAP_PATH)) {
  try {
    nsMap = readJson(NS_MAP_PATH)
  } catch (e) {
    console.error(`❌ 未判定:数据模块登记表不可解析 — ${e.message}`)
    process.exit(2)
  }
}
const moduleNs = nsMap.modules ?? {}

function walk(dir, out) {
  if (!fs.existsSync(dir)) return
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (['node_modules', '.next', 'dist'].includes(e.name)) continue
      walk(p, out)
    } else if (/\.(ts|tsx)$/.test(e.name)) out.push(p)
  }
}
const allFiles = []
for (const d of SCAN_DIRS) walk(path.join(REPO_ROOT, d), allFiles)
// 登记表里指向 apps/web 之外的共享数据模块(如 packages/shared/src/constants/about-sections.ts)
// 也要纳入扫描面，否则共享常量里的动态键整族在射程外。
for (const relModule of Object.keys(moduleNs)) {
  if (relModule.startsWith('apps/web/')) continue
  const abs = path.join(REPO_ROOT, relModule)
  if (fs.existsSync(abs) && /\.(ts|tsx)$/.test(abs) && !allFiles.includes(abs)) allFiles.push(abs)
}
if (!allFiles.length) {
  console.error('❌ 未判定:代码目录读不到或有 0 个 ts/tsx')
  process.exit(2)
}

/** 暂存区改动文件(仅源码)；只改语言包时按全量数据键重扫，防止删词漏判 */
const stagedRaw = isStaged ? stagedFilesOf(REPO_ROOT) : null
const toRel = (f) => (path.isAbsolute(f) ? path.relative(REPO_ROOT, f) : f).replace(/\\/g, '/')
const messagesChanged = Boolean(
  stagedRaw?.some((f) => toRel(f).startsWith('packages/i18n/messages/')),
)
const files = isStaged ? (messagesChanged ? allFiles : stagedRaw) : allFiles
const isSkippable = (rel) =>
  (!rel.startsWith('apps/web/') && !Object.prototype.hasOwnProperty.call(moduleNs, rel)) ||
  rel.includes('__tests__') ||
  rel.includes('/tests/') ||
  rel.endsWith('.test.ts') ||
  rel.endsWith('.test.tsx') ||
  rel.endsWith('.d.ts')

function verdictsByLocale(r, extra) {
  const bad = []
  for (const locale of LOCALES) {
    const verdict = classifyRef(r, messagesByLocale.get(locale), extra)
    if (verdict !== 'ok' && verdict !== 'undecidable') bad.push({ locale, verdict })
  }
  return bad
}
function kindOf(bad, fallback) {
  return bad.some((x) => x.verdict === 'missing-global')
    ? 'missing-global'
    : (bad[0]?.verdict ?? fallback)
}
function missingLocalesOf(bad) {
  return bad.map((x) => x.locale).join(',')
}
function literalMissingLocales(ns, key) {
  const bad = []
  for (const locale of LOCALES) {
    if (typeof getMessageByPath(messagesByLocale.get(locale), `${ns}.${key}`) !== 'string') {
      bad.push(locale)
    }
  }
  return bad
}

const findings = []
for (const f of files) {
  const rel = toRel(f)
  if (isSkippable(rel)) continue
  const src = fs.readFileSync(f, 'utf8')
  const extra = moduleNs[rel] ?? []

  const { refs } = extractKeyRefs(src, { registeredNamespaces: extra, orphanDataKeys: true })
  for (const r of refs) {
    const bad = verdictsByLocale(r, extra)
    if (!bad.length) continue
    findings.push({
      // 未登记数据表单列一档:它不是"命名空间写错",而是"这张表没进登记表,消费方在别的文件"
      sig: r.orphanData
        ? `${rel}|orphan|${r.field}|${r.value}`
        : `${rel}|field|${r.field}|${r.value}`,
      kind: r.orphanData ? 'unregistered-data-module' : kindOf(bad, 'missing-global'),
      file: rel,
      field: r.field,
      value: r.value,
      ns: r.namespaces.map((n) => n ?? '?').join('|'),
      missingLocales: missingLocalesOf(bad),
    })
  }

  for (const l of extractLiteralRefs(src)) {
    if (!l.ns) continue
    const missing = literalMissingLocales(l.ns, l.key)
    if (!missing.length) continue
    findings.push({
      sig: `${rel}|literal|${l.ns}|${l.key}`,
      kind: 'missing-literal',
      file: rel,
      ns: l.ns,
      value: l.key,
      missingLocales: missing.join(','),
    })
  }

  // 第五形态:常量映射表(t(OBJ[x]) 消费)。值不在实参里、字段名也不是 *Key,前两族都抓不到。
  for (const c of extractConstMapRefs(src)) {
    const bad = verdictsByLocale(c, extra)
    if (!bad.length) continue
    findings.push({
      sig: `${rel}|constmap|${c.obj}|${c.value}`,
      kind: kindOf(bad, 'missing-global'),
      file: rel,
      ns: c.namespaces.map((n) => n ?? '?').join('|'),
      value: c.value,
      missingLocales: missingLocalesOf(bad),
    })
  }
}

let baseline = { entries: [] }
if (fs.existsSync(BASELINE_PATH)) {
  try {
    baseline = readJson(BASELINE_PATH)
  } catch (e) {
    console.error(`❌ 未判定:基线不可解析 — ${e.message}`)
    process.exit(2)
  }
}
const baseSigs = new Set(Object.keys(baseline.entries ?? {}))

if (isUpdate) {
  // 按签名去重(同一文件内重复引用同一键只算一处);存成 sig→kind 映射,体积约为逐条对象的一半
  const entries = {}
  for (const x of [...findings].sort((a, b) => a.sig.localeCompare(b.sig))) entries[x.sig] = x.kind
  fs.writeFileSync(
    BASELINE_PATH,
    `${JSON.stringify({ updatedAt: new Date().toISOString(), count: Object.keys(entries).length, entries }, null, 2)}\n`,
    'utf8',
  )
  console.log(
    `[i18n-data-keys] 基线已重建:${Object.keys(entries).length} 条存量缺失 → ${path.relative(REPO_ROOT, BASELINE_PATH)}`,
  )
  process.exit(0)
}

const fresh = findings.filter((x) => !baseSigs.has(x.sig))
const stale = [...baseSigs].filter((sig) => !findings.some((x) => x.sig === sig))

console.log(
  `[i18n-data-keys] 面=${FACE_LABEL[FACE] ?? FACE} 文件=${files.length} 引用检出=${findings.length} 基线=${baseSigs.size}`,
)
console.log(`  基线外新增缺失: ${fresh.length}   基线内已不再命中(可摘): ${stale.length}`)

if (fresh.length) {
  console.log('\n== 基线外新增缺失(必须修,否则渲染处就是裸键) ==')
  for (const x of fresh.slice(0, 60)) {
    console.log(
      `  ${x.file}  [${x.kind}] ${x.ns}  ${x.value}${x.missingLocales ? `  (缺:${x.missingLocales})` : ''}`,
    )
  }
  if (fresh.length > 60) console.log(`  ... 其余 ${fresh.length - 60} 条`)
  console.log(
    '\n修法:向 packages/i18n/messages/web/{zh-CN,en,zh-TW,ja,ko}.json 补同名键(用 scripts/i18n-add-keys.mjs),',
  )
  console.log(
    '      或改引用。确属历史欠账请显式重建基线(--update-baseline),不得为了过门放宽判据。',
  )
  process.exit(1)
}

if (stale.length) {
  console.log(
    `\n  ⚠ 基线与当前面不一致:${stale.length} 条已修好仍挂在基线上(建议 --update-baseline 收缩)`,
  )
  for (const s of stale.slice(0, 10)) console.log(`    ${s}`)
}
console.log('\n✅ 无基线外新增缺失')
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
