#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IHUI AI (智汇AI) 溯源水印工具
 *
 * 用途: 为仓库内所有文本源文件注入多层版权溯源水印, 用于识别与追责未授权商用。
 *
 * 三层水印:
 *   L1 可见版权声明 —— 文件顶部注释横幅 (含作者 李春川 / 智汇AI / IHUI AI)
 *   L2 零宽字符隐写 —— 嵌入在横幅注释内部的不可见标记 (ZWSP/ZWNJ/ZWJ 编码)
 *   L3 独立隐形标记 —— 一行仅含零宽字符的注释行, 删除可见横幅仍可检出
 *   (注入时它落在文件末尾;向末尾追加内容的正常编辑会把它顶到中部 —— 那是允许形态,
 *    它的判据是"独立成行且可解码",不是"恒为末行"。追加型生成器用 inject --reseat-tail 请它回位)
 *
 * 用法:
 *   node scripts/watermark.mjs inject [file...]   # 注入水印(幂等: 已注入且载荷完整则跳过; 残迹/载荷损坏先清洗再重注); 省略 file 则全树注入
 *   node scripts/watermark.mjs verify [file...]   # 校验覆盖率 + **载荷可解码性**(未覆盖/残迹/载荷损坏/仅隐写无横幅 均 exit 1)
 *   node scripts/watermark.mjs list-uncovered     # 列出 载荷损坏 + 仅隐写(无可见横幅) + 残迹 + 未覆盖(供批量修复管道消费)
 *   node scripts/watermark.mjs decode <file>      # 解码指定文件中的隐写内容
 *   node scripts/watermark.mjs clean <file>       # 移除指定文件的水印(仅限版权所有者自查用)
 *
 * **判定读哪一面(门 118 取材面纪律, 2026-10-15 换面)** —— 只作用于 verify / list-uncovered 的判定链:
 *   批量档(不给 file 参数) 默认判 **HEAD blob**(`git ls-tree -r --name-only HEAD` ∩ `cat-file --batch`);
 *   加 `--staged` 判**索引 blob**;加 `--worktree` 才读磁盘(人工逃生舱)。两面旗同给 ⇒ 未判定 exit 2;
 *   清单面与内容面**同面同轮**;那个面取不到 ⇒ 报「无法判定」exit 2,**绝不回落另一个面、绝不记绿**。
 *   给显式 file 参数 ⇒ 判的是你点名的**盘上那份**(工作树面)—— 与 --staged 冲突(那要判索引 blob,
 *   而你指的是磁盘),直接拒绝。inject / clean / decode 是**写盘/读盘子命令**,恒作用于磁盘,不涉面。
 *   `--files-from <清单>`(2026-11-03):批量 HEAD 面收窄到清单内路径(push scope;空清单 ⇒ 未判定 exit 2)。
 *
 * verify / list-uncovered 批量档的判定口径 = (面清单 ∩ --files-from 清单) ∩ 可注入类型(见 scanCoverage)
 *   面清单唯一实现:`scripts/lib/watermark-scope.mjs` 的 `coverageFileSetForFace`。
 *   **减去**来源台账已登记的第三方内容(`config/third-party-provenance/*.json` 的 roots,
 *   经 scripts/lib/third-party-roots.mjs 单点解析)。横幅是归属主张,不得打到第三方作品上;
 *   这些文件不是"没人管",而是改由 scripts/provenance-ledger.mjs 的 P8「归属反噬」审计。
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { createExclusionPredicate, LedgerUnavailable } from './lib/third-party-roots.mjs'
import {
  loadToolGeneratedEntries,
  judgeToolGenerated,
  ToolLedgerUnavailable,
} from './lib/tool-generated-roots.mjs'
import {
  loadDistScriptEntries,
  judgeDistScript,
  DistScriptLedgerUnavailable,
} from './lib/watermark-dist-scripts.mjs'
import { coverageFileSetForFace } from './lib/watermark-scope.mjs'
import { catBatch, selectFace, Undetermined, assertRepoRoot } from './lib/face-reader.mjs'
import {
  CANONICAL_BANNER_LINES,
  hasVisibleCopyright,
  isBannerLine,
  isInvisibleMarkLine,
} from './lib/watermark-lines.mjs'

const ROOT = join(fileURLToPath(import.meta.url), '..', '..')

/**
 * 已登记第三方内容的排除面(scripts/lib/third-party-roots.mjs 是唯一来源)。
 *
 * 惰性求值 + 缓存:一次 `git ls-files`,且 `decode` / `clean <file>` 这类不关心排除面的
 * 子命令不必派生 git。取不到时**大声失败**:排除面算不出来就按"没有第三方内容"继续跑,
 * 等于让自愈式门禁往 Apache-2.0 许可原文里插横幅 —— 那是本层存在的理由反过来的事故。
 */
let _excl
function exclusion() {
  if (!_excl) {
    try {
      _excl = createExclusionPredicate(ROOT)
    } catch (e) {
      const why = e instanceof LedgerUnavailable ? e.message : String(e?.message ?? e)
      console.error(`[watermark] 第三方排除面无法判定:${why.split('\n')[0]}`)
      console.error('  水印层拒绝在算不出"哪些是已登记第三方内容"时继续判定(既不冒绿也不冒红)。')
      console.error('  请先修 config/third-party-provenance/*.json 或 git 可用性,再重跑。')
      process.exit(1)
    }
  }
  return _excl
}

/**
 * 「上游工具生成物」豁免面(2026-10-16 立)。与第三方台账同为**懒取 + 取不到就拒绝判定**:
 * 算不出"哪些文件由上游工具再生"时继续判,就是把没量到写成量到了(§0.3)。
 * 台账缺文件 ⇒ 空清单(没有豁免,覆盖面照旧全量判),这是安全的默认,不是跳过判定。
 */
let _toolGen
function toolGeneratedEntries() {
  if (!_toolGen) {
    try {
      _toolGen = loadToolGeneratedEntries(ROOT)
    } catch (e) {
      const why = e instanceof ToolLedgerUnavailable ? e.message : String(e?.message ?? e)
      console.error(`[watermark] 工具生成物豁免面无法判定:${why.split('\n')[0]}`)
      console.error('  水印层拒绝在算不出「哪些是上游工具再生文件」时继续判定(既不冒绿也不冒红)。')
      console.error(
        '  请先修 scripts/data/watermark-tool-generated.json 或 git 可用性,再重跑本命令。',
      )
      process.exit(1)
    }
  }
  return _toolGen
}

/**
 * 「对外分发安装脚本」豁免面(2026-11-18 立)。与上面两档同一条纪律:懒取 + 取不到就拒绝判定。
 * 台账缺文件 ⇒ 空清单(没有豁免,覆盖面照旧全量判),这是安全的默认,不是跳过判定。
 */
let _distScripts
function distScriptEntries() {
  if (!_distScripts) {
    try {
      _distScripts = loadDistScriptEntries(ROOT)
    } catch (e) {
      const why = e instanceof DistScriptLedgerUnavailable ? e.message : String(e?.message ?? e)
      console.error(`[watermark] 分发脚本豁免面无法判定:${why.split('\n')[0]}`)
      console.error('  水印层拒绝在算不出「哪些是登记在册的对外分发安装脚本」时继续判定(既不冒绿也不冒红)。')
      console.error('  请先修 scripts/data/watermark-dist-scripts.json 或 git 可用性,再重跑本命令。')
      process.exit(1)
    }
  }
  return _distScripts
}

// ---------- 水印配置 ----------
const WATERMARK_TEXT = 'IHUI-AI·智汇AI·李春川·LC·aizhs.top·PROVENANCE-2026'
const BANNER_ID = 'IHUI-AI-PROVENANCE'
const BANNER_LINES = CANONICAL_BANNER_LINES // 文案唯一实现住在 lib(两处抄必漂移)

// ---------- 零宽字符编解码 ----------
const ZWSP = '\u200b' // 0
const ZWNJ = '\u200c' // 1
const ZWJ = '\u200d' // 字符分隔
const SENTINEL = '\u2060' // 起止哨兵 (Word Joiner, 不可见)

function encodePayload(text) {
  const chars = [...text].map((ch) => {
    const cp = ch.codePointAt(0)
    // 用 UTF-16 码元逐个编码, 兼容任意字符
    return String.fromCharCode(cp)
      .split('')
      .map((c) =>
        c
          .charCodeAt(0)
          .toString(2)
          .padStart(8, '0')
          .split('')
          .map((b) => (b === '0' ? ZWSP : ZWNJ))
          .join(''),
      )
      .join(ZWJ)
  })
  return SENTINEL + chars.join(ZWJ + ZWJ) + SENTINEL
}

function decodePayload(zwString) {
  const body = zwString.replace(new RegExp(SENTINEL, 'g'), '')
  const charUnits = body.split(ZWJ + ZWJ)
  return charUnits
    .map((unit) => {
      const codeUnits = unit.split(ZWJ)
      const codes = codeUnits.map((cu) =>
        String.fromCharCode(parseInt([...cu].map((b) => (b === ZWNJ ? '1' : '0')).join(''), 2)),
      )
      return codes.join('')
    })
    .join('')
}

const INVISIBLE_MARK = encodePayload(WATERMARK_TEXT)
const INVISIBLE_RE = new RegExp(`${SENTINEL}[${ZWSP}${ZWNJ}${ZWJ}]+${SENTINEL}`)

// ---------- 文件类型 → 注释风格 ----------
const STYLES = {
  slash: { line: '//' },
  hash: { line: '#' },
  block: { open: '/*', close: '*/' },
  html: { open: '<!--', close: '-->' },
  sql: { line: '--' },
}

const EXT_MAP = {
  '.ts': 'slash',
  '.tsx': 'slash',
  '.js': 'slash',
  '.jsx': 'slash',
  '.mjs': 'slash',
  '.cjs': 'slash',
  '.mts': 'slash',
  '.cts': 'slash',
  '.go': 'slash',
  '.java': 'slash',
  '.rs': 'slash',
  '.kt': 'slash',
  '.kts': 'slash',
  '.swift': 'slash',
  '.c': 'slash',
  '.h': 'slash',
  '.cpp': 'slash',
  '.hpp': 'slash',
  '.cc': 'slash',
  '.scala': 'slash',
  '.dart': 'slash',
  '.scss': 'slash',
  '.sass': 'slash',
  '.less': 'slash',
  // 注意:.vue/.svelte/.astro 首行是 <template>/<script>,插 // 行注释会被编译器当模板文本,故不映射(跳过)
  '.py': 'hash',
  '.sh': 'hash',
  '.bash': 'hash',
  '.zsh': 'hash',
  '.fish': 'hash',
  '.yml': 'hash',
  '.yaml': 'hash',
  '.toml': 'hash',
  '.rb': 'hash',
  '.ini': 'hash',
  '.conf': 'hash',
  '.cfg': 'hash',
  '.env': 'hash',
  '.properties': 'hash',
  '.ps1': 'hash',
  '.psm1': 'hash',
  '.pl': 'hash',
  '.r': 'hash',
  '.lua': 'hash',
  '.css': 'block',
  '.jsonc': 'block',
  '.html': 'html',
  '.htm': 'html',
  '.xml': 'html',
  '.md': 'html',
  '.markdown': 'html',
  '.sql': 'sql',
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.turbo',
  'dist',
  'build',
  '.next',
  'out',
  'coverage',
  '.pnpm',
  'target',
  '.cache',
  '.vercel',
  'storybook-static',
  '_.husky',
  '_husky',
  '.husky/_',
  '.nyc_output',
  '.gradle',
  '.idea',
  '__pycache__',
  '.pytest_cache',
  '.venv',
  'venv',
  // ⚠️ `'vendor'` 是**目录名巧合**,不是第三方排除机制:它只是让
  // apps/desktop/src-tauri/vendor/tray-icon-0.24.2/ 碰巧幸免。第三方排除的唯一出口是台账 roots
  // (见 exclusion() / scripts/lib/third-party-roots.mjs),与本条无关,摘掉本条也不得改变
  // 已登记第三方路径的排除结论。留着是因为未登记的 vendor/** 仍属"拿了没登记"(P2 的地盘)。
  'vendor',
  'expo/dist',
  '.expo',
  // 与 check-watermark-syntax.mjs SKIP_DIRS 对齐: 构建/本地产物不纳入水印覆盖
  'tmp',
  'playwright-report',
  'test-results',
  'vs',
  '.next-static',
  // WXT 扩展框架的生成目录(.gitignore 已忽略, 无源码, 否则本地 verify 假阳性)
  '.wxt',
  '.cxx',
  'CMakeFiles',
  '.externalNativeBuild',
  '.cmake',
])

const SKIP_FILES = new Set([
  'pnpm-lock.yaml',
  'uv.lock',
  'yarn.lock',
  'package-lock.json',
  'bun.lockb',
  'Cargo.lock',
  'poetry.lock',
  'go.sum',
  '.gitignore',
  '.dockerignore',
  '.npmignore',
  '.prettierignore',
  '.gitattributes',
  '.editorconfig',
  '.actrc',
  '.prettierrc',
  '.eslintignore',
  '.env',
  '.env.local',
  '.env.production',
])

const BINARY_EXT = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.ico',
  '.webp',
  '.bmp',
  '.avif',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.pdf',
  '.zip',
  '.gz',
  '.tar',
  '.7z',
  '.rar',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.wasm',
  '.mp4',
  '.mp3',
  '.wav',
  '.ogg',
  '.mov',
  '.webm',
  '.db',
  '.sqlite',
  '.sqlite3',
  '.lock',
])

function styleFor(absPath) {
  const name = basename(absPath)
  if (name === 'Dockerfile' || name.startsWith('Dockerfile.')) return STYLES.hash
  if (name === 'Makefile' || name.startsWith('Makefile.')) return STYLES.hash
  if (name === 'go.mod') return STYLES.slash
  if (name.startsWith('.env.') || name === '.env.example' || name === '.env.production.example') {
    return STYLES.hash
  }
  if (name === 'next-env.d.ts') return null // Next.js 自动生成, 不动
  const styleKey = EXT_MAP[extname(absPath).toLowerCase()]
  return styleKey ? STYLES[styleKey] : null
}

function isBinary(buf) {
  for (let i = 0; i < Math.min(buf.length, 4096); i++) {
    if (buf[i] === 0) return true
  }
  return false
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) {
      const rel = relative(ROOT, abs).replaceAll('\\', '/')
      if (SKIP_DIRS.has(entry.name) || rel.split('/').some((s) => SKIP_DIRS.has(s))) continue
      yield* walk(abs)
    } else if (entry.isFile()) {
      yield abs
    }
  }
}

function makeBanner(style, extra) {
  if (style.line) {
    const zw = extra ?? INVISIBLE_MARK
    const lines = BANNER_LINES.map((l) => `${style.line} ${l}`)
    lines.push(`${style.line} [${BANNER_ID}]:${zw}`)
    return lines.join('\n') + '\n'
  }
  // block / html
  const inner = BANNER_LINES.map((l) => `  ${l}`).join('\n')
  const zw = extra ?? INVISIBLE_MARK
  return `${style.open}\n${inner}\n  [${BANNER_ID}]:${zw}\n${style.close}\n`
}

/**
 * 文本级注入 —— **唯一构造处**(横幅 / L2 载荷 / L3 尾行三段只在这一处算一次)。
 *
 * 为什么必须抽出来(G-04,2026-10-25 立):旁路落地器按「HEAD blob → 内存改写 → commit-tree → CAS」
 * 产出,刻意**从不写工作树**(§1/§12 要求),于是 §5c 的「writeFileSync 后必须紧随注入」那条纪律
 * 在对象空间通道上结构上不可能触发 —— 新建的归档台账曾以"无水印"形态直接进 HEAD
 * (2026-10-15 实测 `plan-pointer-purge-2026-10-14-5.md`)。让落地器自己再拼一份横幅/载荷就是
 * §0.6 禁止的第二份真相(零宽编码只有 `encodePayload` 一份,拼第二次必漂移),所以抽取到本出口,
 * **`injectFile` 只是"读盘 → injectText → 写盘"**,两条通道共用同一段构造。
 *
 * 纯文本进出(不碰磁盘):落地器据此在**不写工作树**的前提下拿到带载荷的新版本。
 * 政策档(第三方台账 / 上游工具生成物 / 二进制)仍留在调用方:它们各自有唯一的判据出处,
 * 本出口只回答"这段文本的注释风格下,带水印的形态长什么样"。
 *
 * @param {string} text 原始正文
 * @param {{rel?: string, style?: object|null, reseatTail?: boolean}} [opts]
 *   - `rel`:仓库相对路径(按扩展名选注释风格);`style` 优先于它
 *   - `reseatTail`:`inject --reseat-tail` 同义(追加型产物把 L3 请回末行)
 * @returns {{text: string, action: 'injected'|'skip-done'|'skip-type'|'reseated'|'reseat-refused'}}
 *   `action !== 'injected' && action !== 'reseated'` 时 `text` 原样回传(调用方**不得**写盘)。
 */
export function injectText(text, { rel = '', style = null, reseatTail = false } = {}) {
  const src = String(text ?? '')
  const st = style ?? (rel ? styleFor(rel) : null)
  if (!st) return { text: src, action: 'skip-type' }
  const hadBom = src.startsWith('\uFEFF')
  // BOM 只在处理期剥掉(否则 shebang 检测失败),回写必须按原样补回:
  // .ps1 被 powershell.exe(5.1) 调起时按 ANSI 读无 BOM 文件 ⇒ 中文乱码/整条隧道断(AGENTS §27)。
  // 带 shebang 的文件不补(BOM 在 `#!` 前会让 `./x.mjs` 直接执行失败,那种形态本就该去掉 BOM)。
  const restoreBom = (t) => (hadBom && !t.startsWith('#!') ? `\uFEFF${t}` : t)
  let body = src.replace(/^\uFEFF/, '') // strip BOM, 避免 shebang 检测失败
  // 载荷存在**且可解码** → 通常就是"已完成"。但"在而不对"有两种,旧实现在这里直接返回,
  // 于是它们永远不会被修:
  //   ① 可见横幅整块不见了 —— 横幅是归属主张,它没了等于作品失去署名(2026-09-29 实测两份
  //      归档件即此型,而当时 verify 把它们算进"完好",L3 的用途被反过来用成了免检理由);
  //   ② 尾部隐写行被后来的追加内容顶离末行 —— 仅当调用方带 --reseat-tail(追加型生成器)。
  // ① 落到下面的"清洗重注"通道(必须整块重写才补得回横幅);
  // ② **不走清洗重注**:那条通道会跑 cleanText 的块注释状态机,而它删掉的行**不止**隐写行 ——
  //    实测一次带旗注入把紧随其后的条目标题一起吞了(13MB 归档件的第二轮追加)。归位只做一件事:
  //    把纯隐写行摘掉、在末尾补一条,其余行按序列原样送回;自证不过就拒写。
  if (INVISIBLE_RE.test(body) && payloadIntact(body) && hasVisibleCopyright(body)) {
    if (!reseatTail || tailIsSeated(body, st)) return { text: src, action: 'skip-done' }
    const seated = reseatText(body, st)
    return seated === null
      ? { text: src, action: 'reseat-refused' }
      : { text: restoreBom(seated), action: 'reseated' }
  }
  // 残迹态(只有横幅文本、载荷被剥离)与**载荷损坏**(存在但解码不符)统一走清洗重注。
  // 2026-09-22 补第三类触发:横幅文本存在但**从未有过载荷**(裸两行版权头)。旧实现只在
  // "见到 BANNER_ID 或零宽字符"时才清洗 ⇒ 这类文件被直接前置一条新横幅,留下**双横幅**,
  // 而此后载荷已完整 ⇒ 恒走 skip-done ⇒ 重复头永久冻结(实测 141 个已跟踪文件,119 个已入 main)。
  if (body.includes(BANNER_ID) || INVISIBLE_RE.test(body) || body.split('\n').some(isBannerLine)) {
    body = cleanText(body)
  }
  // XML 声明必须位于文档首位: 提取后置于横幅之前, 而不是跳过
  let xmlDecl = ''
  const xmlMatch = body.match(/^\s*<\?xml[\s\S]*?\?>\r?\n?/)
  if (xmlMatch) {
    xmlDecl = xmlMatch[0]
    body = body.slice(xmlMatch[0].length)
  }

  // 保留 shebang 行在最前
  let shebang = ''
  const nl = body.startsWith('#!') ? (body.indexOf('\n') >= 0 ? '\n' : '') : null
  if (nl !== null) {
    const idx = body.indexOf('\n')
    shebang = idx >= 0 ? body.slice(0, idx + 1) : body + '\n'
    body = idx >= 0 ? body.slice(idx + 1) : ''
  }

  const banner = makeBanner(st)
  // L3: 文件末尾独立隐形行(注释包裹, 避免裸零宽字符导致 JS/TS/CSS 等解析报错)
  const tail = tailFor(st)

  // 统一去末尾换行再追加,保证注入时 L3 恒为独立末行(绝不与末行内容拼接,也不落在中间空行)
  // **末尾必须自带换行**:少这个 \n,下一次 append 会把新内容直接粘到水印行后面 ——
  // 那行既不再是"独立隐写行",而清洗它时会连带把粘在后面的正文一起吃掉(实测把条目标题弄丢)。
  const sep = body.startsWith('\n') ? '' : '\n'
  const outBody = (shebang + xmlDecl + banner + sep + body).replace(/\r?\n$/, '')
  return { text: restoreBom(outBody + '\n' + tail + '\n'), action: 'injected' }
}

function injectFile(absPath, { reseatTail = false } = {}) {
  const style = styleFor(absPath)
  if (!style) return 'skip-type'
  // 已登记第三方内容一律不注入:横幅是**归属主张**,往 Mozilla/Cargo 分发的文件上打它
  // 等于把别人的作品声明成自己的(2026-09-25 实测 pdf.worker.min.mjs 的前 3 行即此事故)。
  // 放在 isBinary/styleFor 之后、任何写入之前;连"显式点名注入"也拒(见主流程 exit 1)。
  const relOfTarget = relative(ROOT, absPath).replaceAll('\\', '/')
  if (exclusion().isExcluded(relOfTarget)) return 'skip-third-party'
  const buf = readFileSync(absPath)
  if (isBinary(buf)) return 'skip-binary'
  // 判据与构造全部交给 injectText(唯一实现);本函数只负责策略档与读写。
  const r = injectText(buf.toString('utf8'), { style, reseatTail })
  // 注意: 本工具自身源码包含横幅常量定义, clean 会"自噬", 故跳过自身。
  // 只拦"会整块重写自身"的那一支('injected');skip-done 与归位(reseated)在旧实现里
  // 本来就走得到,这里一字不改地保留。
  if (r.action === 'injected' && absPath === fileURLToPath(import.meta.url)) return 'skip-self'
  if (r.action === 'injected' || r.action === 'reseated') {
    // 2026-10-31 写盘重试:Windows 实时扫描会短暂独占高频重写的生成物,gen 写完紧随的
    // inject 撞上即 UNKNOWN(实测全量 turbo 连续多轮稳定红在同一文件;单跑恒过 = 毫秒级
    // 瞬态锁)。重试 5 次退避 400ms;非锁类错误照旧即抛。
    let lastErr
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        writeFileSync(absPath, r.text, 'utf8')
        lastErr = null
        break
      } catch (err) {
        lastErr = err
        const code = err && typeof err === 'object' ? err.code : ''
        if (code !== 'UNKNOWN' && code !== 'EPERM' && code !== 'EBUSY') throw err
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400)
      }
    }
    if (lastErr) throw lastErr
  }
  return r.action
}

/**
 * 只做"把纯隐写行移到末行"这一件事,并**自证其它行一字未动**;不过就拒写。
 *
 * 为什么不能借道 cleanText:它是块注释状态机,删的是"横幅块 + 隐写行",而归档件里隐写行的
 * **下一行往往是正文**(追加时没有空行隔开),状态机把两者一起吞过一次(实测丢掉一个条目标题)。
 * 归位要的是最小动作:摘掉纯隐写行 → 末尾补一条 → 其余行按原序列原样写回。
 *
 * 文本级实现(与 injectText 共用;写盘由 `injectFile` 那一侧做 —— `--reseat-tail` 的调用方
 * 只有它,两条通道不再各自写一遍"算出文本 → 写盘")。
 *
 * @returns {string|null} null = 自证不过(调用方必须看见这个失败,不得静默)
 */
function reseatText(text, style) {
  const lines = String(text).split('\n')
  const kept = lines.filter((l) => !isInvisibleMarkLine(l))
  const moved = lines.length - kept.length
  if (moved > 1) {
    console.error(
      `[watermark:reseat] 拒绝归位:发现 ${moved} 行纯隐写行(只预期 1 行)⇒ 交人工看,不猜哪行该删`,
    )
    return null
  }
  const bodyText = kept.join('\n').replace(/\r?\n$/, '')
  const out = bodyText + '\n' + tailFor(style) + '\n'
  const sameExceptMarks = (a, b) => {
    const strip = (t) =>
      t
        .split('\n')
        .filter((l) => !isInvisibleMarkLine(l))
        .join('\n')
    return strip(a) === strip(b)
  }
  if (!sameExceptMarks(text, out)) {
    console.error('[watermark:reseat] 拒绝归位:重写后"非隐写行"与原文件不等值 ⇒ 一个字节都不写')
    return null
  }
  return out
}

/**
 * L3 尾部隐写行的**唯一**构造实现(注入与"归位"判据共用一份)。
 *
 * 为什么单列:归位判据问的是"这一行现在是不是末行",它必须知道末行该长什么样。
 * 两处各写一遍(`style.line + ' ' + INVISIBLE_MARK`)必然与注入侧漂移(本仓最高频失效型),
 * 而漂移的后果是判据对合法写法恒报"没归位"⇒ 每次注入都重写一遍文件。
 */
function tailFor(style) {
  if (style.line) return style.line + ' ' + INVISIBLE_MARK
  if (style === STYLES.sql) return '-- ' + INVISIBLE_MARK
  if (style === STYLES.html) return '<!-- ' + INVISIBLE_MARK + ' -->'
  return '/* ' + INVISIBLE_MARK + ' */'
}

/**
 * 尾部隐写行现在**是否**仍是文件的最后一行内容。
 *
 * 它只在"往已有内容尾部再追加东西"的生成器上有意义:注入器写完时它当然在末行,
 * 但下一次 append 会把新内容放到它后面,于是标记从"末行"退化成" buried 在中部"。
 * 归档件实测四份这样的孤儿标记躺在正文里,而那份文件通篇没有可见横幅 ——
 * 所以这一维必须**量得出来**,不能靠"注入时写在末尾"这句一次性事实。
 */
function tailIsSeated(text, style) {
  const body = String(text).replace(/\r?\n+$/, '')
  return body.endsWith(tailFor(style))
}

// `isBannerLine` / 横幅正则的**唯一**实现住在 scripts/lib/watermark-lines.mjs —— 归档生成器
// 搬运用正文时也要问同一句"这一行是不是水印",两处各写一遍必然漂移(本仓记过最多次的失效型),
// 而这里的判据还被清洗逻辑依赖:它认漏一行,那行就永久留在文件中部,让"载荷可解码"恒假。

/** 提取文本内全部零宽载荷片段 */
function extractMarks(text) {
  return text.match(new RegExp(`${SENTINEL}[${ZWSP}${ZWNJ}${ZWJ}]+${SENTINEL}`, 'g')) ?? []
}

/**
 * 载荷是否**完整可解码**(而非仅"存在")。
 *
 * 背景: U+200B / U+200C / U+200D / U+2060 属 Unicode Cf 类不可见字符, 会被
 * 文本级工具(reflow、空白归一、正则替换、sed -i、编辑器编码往返)改写 ——
 * 改写后 `INVISIBLE_RE` 仍能命中, 但解码结果是垃圾(如 `PROVENCE-2026`、
 * `IHUHU-AI`、`IIUIUIUI-AI`、混入控制字符)。
 * 旧版只验"存在性", 使 144 个已跟踪文件的载荷静默损坏而无人察觉。
 */
function payloadIntact(text) {
  const marks = extractMarks(text)
  return marks.length > 0 && marks.every((m) => decodePayload(m) === WATERMARK_TEXT)
}

function cleanFile(absPath) {
  writeFileSync(absPath, cleanText(readFileSync(absPath, 'utf8')), 'utf8')
}

/**
 * 清洗的**文本级**实现(injectText 复用;`cleanFile` 只是"读盘 → cleanText → 写盘")。
 * 判据一行未改,只是把"写盘"这一步从构造里摘出去 —— 对象空间通道拿不到盘,但需要同一把
 * 清洗尺子(残迹/载荷损坏/裸两行版权头三种触发都靠它)。
 */
function cleanText(input) {
  const text = String(input)
  const lines = text.split('\n')
  const keep = []
  let inBanner = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const next = lines[i + 1] ?? ''
    // 块横幅 opener(/* 或 <!-- 独占一行)且下一行是横幅文案 → 整块跳过
    if (!inBanner && /^\s*(\/\*|<!--)\s*$/.test(line) && isBannerLine(next)) {
      inBanner = true
      continue
    }
    // 命中横幅内容行(行首锚定:版权行 / 溯源声明 / [ID]: 载荷行)→ 整块跳过
    if (isBannerLine(line)) {
      inBanner = true
      continue
    }
    // 横幅块的关闭符(*/ 或 -->)紧随其后 → 一并吞掉,避免留下未闭合注释
    if (inBanner && /^\s*(\*\/|-->)\s*$/.test(line)) {
      inBanner = false
      continue
    }
    inBanner = false
    // 删除含隐写载荷的行。三种形态都必须命中:
    //   ① 标准载荷 INVISIBLE_MARK(精确匹配)
    //   ② 任意裸零宽行(无注释前缀)
    //   ③ **带注释前缀的裸载荷行**(如 `// <零宽串>`,文件尾水印的常见形态)。
    // ③ 是 2026-09-14 实测的漏网形态:尾部水印被文本工具改写为「载荷损坏」
    // (解码得 `PBOVENANCE` 等)后,既不等于 INVISIBLE_MARK,剥掉 `//` 后又匹配不上
    // BANNER_TEXT_RE,于是清洗后残留在文件中部 → payloadIntact 的 every() 恒假 →
    // 覆盖率守门自愈失败。此处按「剥注释前缀后仅剩零宽字符」统一识别。
    const bare = line
      .trim()
      .replace(/^(\/\/|#|--|\/\*|\*)\s*/, '')
      .replace(/(\*\/|-->)\s*$/, '')
      .trim()
    if (line.includes(INVISIBLE_MARK) || /^[\u200b\u200c\u200d\u2060]+$/.test(bare)) continue
    keep.push(line)
  }
  let out = keep.join('\n')
  // 清残余: 尾部悬挂注释标记 / 孤立 /* <!-- 行 / 首尾空行归一
  out = out
    .replace(/(\r?\n)(\/\/|#|--)\s*$/, '$1')
    .replace(/^\s*\/\*[^*]*$/, '')
    .replace(/^\s*<!--\s*$/, '')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '\n')
  return out
}

function findMarks(text) {
  return [...text.matchAll(new RegExp(INVISIBLE_RE, 'g'))].map((m) => decodePayload(m[0]))
}

/**
 * 水印判定口径的文件集合 = `scripts/lib/watermark-scope.mjs` 的那一份实现
 * (`coverageFileSetForFace`:head 档取 HEAD 树清单、staged 档取索引、worktree 档取
 * `ls-files ∪ --others`)。
 *
 * 换面史(2026-10-15):此前批量档用**索引面清单**(`ls-files`)去配**磁盘内容**,
 * 两把尺子不同面 —— "HEAD blob 缺载荷、盘上副本已被补好但没提交"的文件在两面各自都"没问题",
 * 悬留因此把红整个遮住(2026-10-14 实测三枚文件即此型)。现清单与内容同面同轮。
 */
const DEFAULT_BATCH_FACE = 'head' // 全量档默认判定面(W9 变异正控就是把这里改成 'worktree')

/**
 * 判定档的**面选择**(纯函数,镜像测试直接用这一份,不在测试里重写旗语解析)。
 * @param {string[]} argv verify / list-uncovered 旗与文件参数的混合体
 * @returns {{face:string|null, files:string[], error:string|null}}
 */
function pickFace(argv) {
  const files = argv.filter((a) => a !== '--staged' && a !== '--worktree')
  const pick = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: DEFAULT_BATCH_FACE,
  })
  if (pick.error) return { face: null, files, error: pick.error }
  if (files.length > 0 && pick.face === 'staged') {
    return {
      face: null,
      files,
      error: '显式点名文件判的是盘上那份(工作树面),与 --staged(索引 blob)冲突',
    }
  }
  return { face: files.length > 0 ? 'worktree' : pick.face, files, error: null }
}

/**
 * `--files-from <清单>`(2026-11-03,push scope 专用):把**批量面**收窄到清单内的路径。
 * 清单由 `.husky/pre-push` 的 PUSH_SCOPE_FILES 派生,门 47 只判本次推送涉及的文件。
 * 空清单/读不到 ⇒ 报错:空清单不是"全部通过",是"判不了本次推送"(§0.3)。
 * 只允许与默认 HEAD 面搭配 —— 显式点名文件判的是盘上那份,两个面混用必漂移。
 */
function parseFilesFrom(argv) {
  const idx = argv.indexOf('--files-from')
  if (idx < 0) return { args: argv, files: null, error: null }
  const file = argv[idx + 1]
  if (!file || file.startsWith('--')) return { args: [], files: null, error: '--files-from 后缺少清单路径' }
  const args = argv.filter((_, i) => i !== idx && i !== idx + 1)
  let raw
  try {
    raw = readFileSync(resolve(file), 'utf8')
  } catch (e) {
    return { args, files: null, error: `--files-from 清单读不到:${file}(${e.code || e.message})` }
  }
  if (raw.includes('\u0000')) {
    return { args, files: null, error: `--files-from 清单含 NUL 字节:${file}(不是文本清单)` }
  }
  const files = [...new Set(raw.split(/\r?\n/).map((s) => s.trim().replaceAll('\\', '/')).filter(Boolean))]
  if (files.length === 0) {
    return { args, files: null, error: `--files-from 清单为空:${file}(空清单 ≠ 全部通过,§0.3)` }
  }
  return { args, files, error: null }
}

// walk() 是按目录名剪枝的, 跟踪清单必须同样排除: 已跟踪的第三方目录
// (apps/desktop/src-tauri/vendor/**) 一旦不再排除就凭空多出假缺口。
function underSkipDir(rel) {
  const dirs = rel.split('/').slice(0, -1)
  return dirs.some((seg) => SKIP_DIRS.has(seg))
}

/** 路径级过滤(与面无关):类型可注入、非二进制、非锁定文件。 */
function injectableRel(rel) {
  if (SKIP_FILES.has(basename(rel))) return false
  if (BINARY_EXT.has(extname(rel).toLowerCase())) return false
  return Boolean(styleFor(join(ROOT, rel)))
}

/** 显式传参时按参数收窄范围, 不留"传了参数却静默跑全局"的误导(参数恒为盘上那份 = 工作树面) */
function scopeFromArgs(args) {
  return args.map((a) => {
    const abs = [resolve(process.cwd(), a), resolve(ROOT, a)].find(
      (p) => existsSync(p) && statSync(p).isFile(),
    )
    if (!abs) {
      console.error(`[watermark] 找不到可校验的文件(需为已存在的普通文件): ${a}`)
      process.exit(1)
    }
    return relative(ROOT, abs).replaceAll('\\', '/')
  })
}

/**
 * head/staged 面:一次 `cat-file --batch` 读完一批 blob(逐文件派生在真仓是 fork 风暴)。
 * 派生失败由 face-reader 抛 Undetermined;单条 null = 该面自相矛盾,由调用方折成未判定。
 *
 * 装箱上限(2026-11-20 放大):本仓全量面 23048 枚 blob ≈ 577MB,层里默认的两条上限
 * (2500 条/48MB)会把这一趟切成 **9 块以上**,每块一条 `git cat-file --batch` —— 本机实测
 * 每次派生 ≈0.8s(几乎全是进程启动,不是读盘),整门 24.2s 里 23.1s 是 spawnSync。
 * 本函数返回的 Map 本来就常驻全量正文,单块放大不增加常驻峰值 ⇒ 这里给足上限把块数压到 2 块。
 * 判据一字未动:分块只是传输单位,`parseBatchBuffers` 的截断=未判定、missing=null 两条口径照旧。
 */
const FACE_BATCH_CHUNK = 12000
const FACE_BATCH_BYTES = 320 << 20

function readFaceContents(face, rels) {
  const prefix = face === 'head' ? 'HEAD:' : ':'
  const specs = rels.map((r) => prefix + r)
  const raw = catBatch(ROOT, specs, {
    chunkSize: FACE_BATCH_CHUNK,
    maxBytes: FACE_BATCH_BYTES,
    maxBuffer: FACE_BATCH_BYTES + (1 << 20),
  })
  const m = new Map()
  rels.forEach((r, i) => m.set(r, raw.get(specs[i]) ?? null))
  return m
}

/**
 * 「已跟踪但盘上无此文件」旧档记 skipped 不进分母 —— 那一格只在工作树面存在;
 * head/staged 面的内容来自对象库/索引,路径枚举到就必须判(这正是第二格逃逸的修法)。
 */
function scanCoverage(scope, opts = {}) {
  let total = 0,
    marked = 0,
    residue = 0,
    skipped = 0,
    thirdParty = 0,
    bannerless = 0
  const missing = []
  const residues = []
  const corrupted = []
  const bannerlessList = []
  const excluded = []
  const unreadable = []
  const toolGenExempt = []
  const toolGenIssues = []
  const distExempt = []
  const distIssues = []
  // opts.excl / opts.listed(2026-11-20):进程内调用方(守门 47p)已自行算出排除面、且已按同一面
  //   枚举过清单 ⇒ 直接复用,免得同一轮再派生两次 git(子进程 + 父进程各一遍 = 47p 4.2s 里的 2.4s)。
  //   两者都是**可选**,不传时行为与旧版逐字一致(子进程/CLI 路径一律走默认)。
  //   形状校验在这里做:给的排除面临界值不是函数、清单不是数组 ⇒ 按"没给"处理(失效方向安全)。
  const excl =
    typeof opts.excl?.isExcluded === 'function' ? opts.excl : exclusion()
  // 显式点名(scope 非空)= 工作树面(那份在盘上,用户指的是它);批量档按 opts.face。
  const face = scope ? 'worktree' : opts.face || DEFAULT_BATCH_FACE
  if (face !== 'worktree' && face !== 'head' && face !== 'staged') {
    throw new Undetermined(`未知判定面 "${String(face)}"(允许:head/staged/worktree)`)
  }
  let candidates
  if (scope) {
    candidates = scope
  } else {
    const listed = Array.isArray(opts.listed)
      ? { files: opts.listed, error: null }
      : coverageFileSetForFace({ root: ROOT, face })
    if (listed.error) throw new Undetermined(listed.error)
    // push-scope 等收窄档(2026-11-03):面内候选先与调用方点名清单求交,再进下面的既有判据。
    // 只收窄分母,不改任何单文件判定 —— 交集外的路径既不算通过也不算缺口,判据本体零改动。
    const restrict = opts.restrictTo
      ? new Set(opts.restrictTo.map((r) => String(r).replaceAll('\\', '/')))
      : null
    candidates = listed.files.filter((rel) => !underSkipDir(rel) && (!restrict || restrict.has(rel)))
  }
  let contents = null
  if (face !== 'worktree') {
    const wanted = candidates.filter((rel) => injectableRel(rel) && !excl.isExcluded(rel))
    contents = readFaceContents(face, wanted)
  }
  for (const rel of candidates) {
    if (!injectableRel(rel)) continue
    // 台账登记的第三方内容**从分母里移出**,但不是"看不见":它改由 provenance-ledger 的
    // P8「归属反噬」按同一份 roots 审计(有我方横幅 ⇒ 判红)。水印层与台账层在此交接,
    // 谁都不许既不管又不报数,故 excluded 原样回传并打印条数。
    // 显式传参(scope 非空)同样适用:否则 `verify <第三方文件>` 会凭空报一个假缺口,
    // 而自愈式门禁就会照着它去 inject —— 那正是本次要根除的动作。
    if (excl.isExcluded(rel)) {
      thirdParty++
      excluded.push(rel)
      continue
    }
    let text
    if (face === 'worktree') {
      const abs = join(ROOT, rel)
      // 已跟踪但工作区无此文件(并行会话删文件未提交 / 部分 checkout): 无从校验, 不计入分母
      if (!existsSync(abs)) {
        skipped++
        continue
      }
      text = readFileSync(abs, 'utf8')
    } else {
      text = contents.get(rel)
      if (text === null || text === undefined) {
        unreadable.push(rel)
        continue
      }
    }
    // 上游工具生成物档(2026-10-16):**在数分母之前**先问这一格 —— 与第三方台账同一层,
    // 免的是"该不该被要求带载荷"这一项,所以它连分母都不该进(进了就变成"99 个里 12 个有水印"
    // 这种读起来像覆盖率暴跌的假读数)。前提失效(不自述为工具产物 / 豁免到期)⇒ 照旧进分母、
    // 按缺载荷判红,并逐条点名原因,让人看得见"为什么这枚红了"。
    const tg = judgeToolGenerated({ rel, text, entries: toolGeneratedEntries() })
    if (tg.exempt) {
      toolGenExempt.push(rel)
      continue
    }
    if (tg.state === 'expired' || tg.state === 'premise-missing')
      toolGenIssues.push(`${rel}: ${tg.why}`)
    // 对外分发安装脚本档(2026-11-18):同样在数分母**之前**问 —— 免的只是「不可见载荷」这一项,
    // 前提(路径逐字登记 ∧ 正文仍命中锚点 ∧ 未到期)任一不成立 ⇒ 照旧进分母,按缺载荷判红并点名。
    const ds = judgeDistScript({ rel, text, entries: distScriptEntries() })
    if (ds.exempt) {
      distExempt.push(rel)
      continue
    }
    if (ds.state === 'expired' || ds.state === 'premise-missing')
      distIssues.push(`${rel}: ${ds.why}`)
    total++
    const hasPayload = INVISIBLE_RE.test(text)
    const hasBannerText = text.includes(BANNER_ID)
    if (hasPayload && payloadIntact(text)) {
      // 载荷存在而**可见横幅整块不见了**:这一维必须判(详见 verifyAll 的「仅隐写」分支)。
      const withBanner = hasVisibleCopyright(text)
      if (withBanner) marked++
      else {
        bannerless++
        bannerlessList.push(rel)
      }
    } else if (hasPayload) {
      corrupted.push(rel) // 载荷存在但已损坏
    } else if (hasBannerText) {
      residue++ // 残迹: 只有横幅文本、载荷已丢失,水印形同虚设
      residues.push(rel)
    } else missing.push(rel)
  }
  if (unreadable.length > 0) {
    // 清单(同轮枚举)说这 N 个路径在这个面上,内容却取不到 ⇒ 面自相矛盾 = 没判,
    // 不回落磁盘重读、不记绿、也不冒红(§0.3/§0.4)。
    throw new Undetermined(
      `${face} 面自相矛盾:清单枚举到而 blob 取不到的路径 ${unreadable.length} 个(${unreadable.slice(0, 5).join(', ')})⇒ 无法判定`,
    )
  }
  return {
    total,
    // 候选面大小(2026-11-20):进程内调用方靠它证明"我给的同面清单真的和 restrict 对上了" ——
    // 清单给错(空/别面/口径不同)时 candidates 会是 0,那时缺口语义不是"通过",必须折成未判定。
    candidates: candidates.length,
    marked,
    residue,
    skipped,
    missing,
    residues,
    corrupted,
    thirdParty,
    excluded,
    bannerless,
    bannerlessList,
    toolGenExempt,
    toolGenIssues,
    distExempt,
    distIssues,
    face,
  }
}

function verifyAll(scope, opts = {}) {
  const {
    total,
    marked,
    residue,
    skipped,
    missing,
    residues,
    corrupted,
    thirdParty,
    excluded,
    bannerless,
    bannerlessList,
    toolGenExempt,
    toolGenIssues,
    distExempt,
    distIssues,
    face,
  } = scanCoverage(scope, opts)
  console.log(
    `[watermark:verify] 判定面=${face}${scope ? '(显式点名=工作树)' : ''} 覆盖 ${marked}/${total} 个${scope ? '指定' : '本面'}文件, 残迹(载荷丢失) ${residue} 个, 载荷损坏 ${corrupted.length} 个, 仅隐写(有载荷但可见横幅缺失或已损坏) ${bannerless} 个, 跳过 ${skipped} 个, 台账登记的第三方内容不计入 ${thirdParty} 个, 上游工具生成物不计入 ${toolGenExempt.length} 个`,
  )
  // 豁免面必须可见(与第三方台账同一条理由):静默少算 N 个文件与"根本没有工具生成物"在输出上分不开。
  if (toolGenExempt.length > 0) {
    console.log(
      `  工具生成物豁免(scripts/data/watermark-tool-generated.json;逐枚按被审面验过前提:落在登记 root 内且自述为工具再生):${toolGenExempt.length} 个,示例(前 5):`,
    )
    toolGenExempt.slice(0, 5).forEach((f) => console.log('  · ' + f))
    if (toolGenExempt.length > 5) console.log(`  · … 其余 ${toolGenExempt.length - 5} 个`)
  }
  if (distExempt.length > 0) {
    console.log(
      `  分发脚本豁免(scripts/data/watermark-dist-scripts.json;逐枚按被审面验过前提:路径逐字登记且正文仍命中锚点):${distExempt.length} 个,逐条列:` ,
    )
    distExempt.forEach((f) => console.log('  · ' + f))
  }
  if (distIssues.length > 0) {
    console.log(
      `❌ 分发脚本豁免**前提失效** ${distIssues.length} 处(这类文件照旧进覆盖面,下面的缺载荷/损坏判定就是它们的红):`,
    )
    distIssues.slice(0, 10).forEach((l) => console.log('  · ' + l))
  }
  if (toolGenIssues.length > 0) {
    console.log(
      `❌ 工具生成物豁免**前提失效** ${toolGenIssues.length} 处(这类文件照旧进覆盖面,下面的缺载荷/损坏判定就是它们的红):`,
    )
    toolGenIssues.slice(0, 10).forEach((l) => console.log('  · ' + l))
    if (toolGenIssues.length > 10) console.log(`  · … 其余 ${toolGenIssues.length - 10} 处`)
  }
  // 排除面必须可见:静默少算 N 个文件与"根本没有第三方内容"在输出上无法区分,
  // 而后者会让人以为门禁从未碰过第三方(它碰过,见 pdf.worker.min.mjs 事故)。
  if (thirdParty > 0) {
    console.log(`  已登记第三方(改由 provenance-ledger P8 审计归属反噬),示例(前 10):`)
    excluded.slice(0, 10).forEach((f) => console.log('  · ' + f))
    if (excluded.length > 10) console.log(`  · … 其余 ${excluded.length - 10} 个`)
  }
  if (residue) {
    console.log(`残迹文件 ${residue} 个(需 clean 后重新注入), 示例(前 15):`)
    residues.slice(0, 15).forEach((f) => console.log('  - ' + f))
    // 2026-11-03 补:usage 早就写着「残迹…均 exit 1」,但这里只打印没置红 ——
    // 而 object-space-land 的 blob 预检正是用本命令的退出码判"载荷损坏修复"是否成立。
    // 事故 0335facba1(既有文件横幅完好、零宽载荷丢失 24 码元)恰好落在这一格:
    // verify rc=0 ⇒ 预检假绿 ⇒ 坏 blob 进 HEAD。退出码必须与 list-uncovered 的缺口集合一致。
    process.exitCode = 1
  }
  if (corrupted.length) {
    console.log(`载荷损坏 ${corrupted.length} 个(存在但解码不符, 需重新 inject), 示例(前 15):`)
    corrupted.slice(0, 15).forEach((f) => console.log('  - ' + f))
    process.exitCode = 1
  }
  if (bannerless) {
    // 这一维必须**判红**:它是"可见署名整块不见了"的唯一检出手段。以前它被算进 marked,
    // 于是删掉横幅这个动作在 CI 上等价于"没问题" —— 而 L3 的设计理由正是"删除可见横幅仍可检出"。
    console.log(
      `仅隐写(有隐写载荷但可见横幅缺失或已损坏) ${bannerless} 个, 需 clean 后重新 inject, 示例(前 15):`,
    )
    bannerlessList.slice(0, 15).forEach((f) => console.log('  - ' + f))
    process.exitCode = 1
  }
  if (missing.length) {
    console.log(`未覆盖 ${missing.length} 个, 示例(前 30):`)
    missing.slice(0, 30).forEach((f) => console.log('  - ' + f))
    process.exitCode = 1
  } else if (!residue && !corrupted.length && !bannerless) {
    console.log('纳入口径的文件均已携带完整溯源水印。')
  }
}

// ---------- 主流程(§22d:必须经 isDirectRun 守卫;判据本体住函数,镜像测试 import __test__) ----------
async function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  const target = rest[0]

  if (cmd === 'inject') {
    // `--reseat-tail`:除了"载荷在不在",还要求尾部隐写行**仍是末行**。
    // 给"往已有内容尾部追加"的生成器用(归档器就是):注入时它当然在末行,下一次 append
    // 就把新内容放到它后面,标记从此埋在正文中部 —— 实测一份归档件里攒了 4 行这样的孤儿。
    // 默认档**不带**这个旗:正常编辑会把标记顶离末行,那是允许形态(它的用途是"删掉可见横幅
    // 仍可检出",不依赖位置),要求全部回位会重写几百个文件而换来的只是形状。
    const reseatTail = rest.includes('--reseat-tail')
    const targets = rest.filter((a) => a !== '--reseat-tail')
    // 文件模式: inject [--reseat-tail] <file>...(与 usage 声明一致;残迹文件会先内部 clean 再注入)
    if (targets.length) {
      for (const t of targets) {
        const abs = resolve(t)
        if (!existsSync(abs)) {
          console.error(`文件不存在: ${t}`)
          process.exitCode = 1
          continue
        }
        const r = injectFile(abs, { reseatTail })
        console.log(`[watermark:inject] ${relative(ROOT, abs).replaceAll('\\', '/')} → ${r}`)
        // 'skip-third-party' 也计红:有人(或某个生成器)显式点名要把横幅打进已登记的
        // 第三方内容,这是一次需要被看见的拒绝,不是一次静默的"好的已经处理完了"。
        if (
          r === 'skip-type' ||
          r === 'skip-binary' ||
          r === 'skip-third-party' ||
          r === 'reseat-refused'
        )
          process.exitCode = 1
      }
    } else {
      let n = 0,
        done = 0,
        skip = 0,
        tp = 0
      for (const abs of walk(ROOT)) {
        if (SKIP_FILES.has(basename(abs))) continue
        if (BINARY_EXT.has(extname(abs).toLowerCase())) continue
        const r = injectFile(abs)
        if (r === 'injected') n++
        else if (r === 'skip-done') done++
        else if (r === 'skip-third-party') tp++
        else skip++
      }
      console.log(
        `[watermark:inject] 新注入 ${n} 个, 已有 ${done} 个, 跳过(类型/二进制) ${skip} 个, 台账登记的第三方内容未触碰 ${tp} 个`,
      )
    }
  } else if (cmd === 'verify') {
    const ff = parseFilesFrom(rest)
    const pick = ff.error ? null : pickFace(ff.args)
    if (ff.error || pick.error) {
      const why = ff.error || pick.error
      console.error(`[watermark] ❌ 无法判定:${why}`)
      process.exitCode = 2
    } else if (ff.files && (pick.files.length || pick.face !== 'head')) {
      console.error('[watermark] ❌ 无法判定:--files-from 只能与批量 HEAD 面搭配,不得再点名文件或换面')
      process.exitCode = 2
    } else {
      if (!pick.files.length) assertRepoRoot(ROOT, 'watermark 批量档')
      verifyAll(pick.files.length ? scopeFromArgs(pick.files) : null, {
        face: pick.face,
        restrictTo: ff.files,
      })
    }
  } else if (cmd === 'list-uncovered') {
    // 供批量修复管道消费: 先损坏后仅隐写再残迹最后未覆盖, 每行一个相对路径。
    // 「仅隐写」必须进这个清单:否则自愈式门禁看不见它,而 `inject` 现在会把它清洗重注 ——
    // 两边不在同一份集合上,门就只会喊红而给不出出路(§5e"失败必须响"的同一条要求:喊了还得能修)。
    const ff = parseFilesFrom(rest)
    const pick = ff.error ? null : pickFace(ff.args)
    if (ff.error || pick.error) {
      const why = ff.error || pick.error
      console.error(`[watermark] ❌ 无法判定:${why}`)
      process.exitCode = 2
    } else if (ff.files && (pick.files.length || pick.face !== 'head')) {
      console.error('[watermark] ❌ 无法判定:--files-from 只能与批量 HEAD 面搭配,不得再点名文件或换面')
      process.exitCode = 2
    } else {
      if (!pick.files.length) assertRepoRoot(ROOT, 'watermark 批量档')
      const cov = scanCoverage(pick.files.length ? scopeFromArgs(pick.files) : null, {
        face: pick.face,
        restrictTo: ff.files,
      })
      ;[...cov.corrupted, ...cov.bannerlessList, ...cov.residues, ...cov.missing].forEach((f) =>
        console.log(f),
      )
    }
  } else if (cmd === 'decode') {
    if (!target || !existsSync(target)) {
      console.error('用法: node scripts/watermark.mjs decode <file>')
      process.exit(1)
    }
    const marks = findMarks(readFileSync(target, 'utf8'))
    if (!marks.length) console.log('未发现隐写水印')
    else marks.forEach((m) => console.log('解码: ' + m))
  } else if (cmd === 'clean') {
    if (!target || !existsSync(target)) {
      console.error('用法: node scripts/watermark.mjs clean <file>')
      process.exit(1)
    }
    cleanFile(target)
    console.log('已移除该文件水印')
  } else if (cmd === 'clean-all') {
    let n = 0
    for (const abs of walk(ROOT)) {
      if (SKIP_FILES.has(basename(abs))) continue
      if (BINARY_EXT.has(extname(abs).toLowerCase())) continue
      const t = readFileSync(abs, 'utf8')
      if (!t.includes(BANNER_ID) && !INVISIBLE_RE.test(t)) continue
      cleanFile(abs)
      n++
    }
    console.log(`[watermark:clean-all] 已清理 ${n} 个文件的水印`)
  } else {
    console.log(
      '用法: node scripts/watermark.mjs <inject|verify|list-uncovered|decode|clean|clean-all> [--staged|--worktree] [file...]',
    )
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main()
    .then((code) => {
      // 显式传播退出码:异步 main() 自然返回时 Node 一律按 0 收工;main 内以 return 数字表态,
      // 未表态时保留分支里已写入的 process.exitCode。
      if (typeof code === 'number') process.exitCode = code
    })
    .catch((e) => {
      if (e instanceof Undetermined) {
        console.error(`[watermark] ❌ 无法判定(未判定 ≠ 通过,也不冒红):${e.message}`)
        process.exitCode = 2
      } else {
        console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
        process.exitCode = 2
      }
    })
}

export const __test__ = {
  scanCoverage,
  pickFace,
  payloadIntact,
  decodePayload,
  encodePayload,
  extractMarks,
  findMarks,
  styleFor,
  makeBanner,
  tailFor,
  tailIsSeated,
  injectableRel,
  underSkipDir,
  // G-04:文本级注入出口(对象空间落地器复用同一份构造;镜像测试直接用生产实现,不复制判据)
  injectText,
  WATERMARK_TEXT,
  BANNER_ID,
  INVISIBLE_MARK,
  INVISIBLE_RE,
  DEFAULT_BATCH_FACE,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
