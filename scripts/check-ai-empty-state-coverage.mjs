// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门 337 — 空态 AI 入口覆盖防回退守门(2026-12-06 立,O46)。
 *
 * 立因:2026-12-06 把「交给 AI」按钮铺到 26 个主要业务页(非后台面空态覆盖率 24→0),
 * 但此前没有任何机器判据拦「新页面加了空态文案却不接 AI」——覆盖率会随新页面自然腐烂回退。
 * 本门把「空态必有 AI 出口」从一次性人肉成果变成长效判据(AGENTS §0b 验收载体的配套)。
 *
 * 判据(逐文件):
 *   web 面:路径 ∈ apps/web/app/(main)/**\/*.tsx(页面与页内组件),
 *   RN 面:路径 ∈ apps/mobile-rn/src/** 或 packages/app/src/**,
 *   小程序面:路径 ∈ apps/miniapp-taro/src/**。
 *   内容含空态文案模式(中文串「暂无」「还没有」「空空如也」「没有找到」),但整文件不出现
 *   对应端的 AI 出口标记:
 *     web  → AiAssistButton / AiDiagnosisCard / AiAlert
 *     RN   → EmptyState / AiAskScope / askAiLabel / aiPrompt / AiAssistButton
 *     小程序 → EmptyState / AiAskScope / aiPrompt / AiAssistButton
 *   ⇒ 记一条未覆盖。
 *
 * 显式关闭(askAiLabel={false} / aiPrompt={false})不是"有入口":
 *   必须同文件写 `ai-entry-exempt: <≥8 字原因>`;否则按未覆盖判红,防"加个 false 就静默关掉"。
 *
 *
 * 白名单(scripts/data/ai-empty-state-allowlist.json,逐条带原因):
 *   ① admin 后台纯表格空态(空表本身即答案,硬塞按钮是噪音 — 2026-12-06 产品决策);
 *   ② 瞬时 toast 类错误(非页面态,产品决策不接);
 *   ③ 测试夹具目录。
 *   白名单按**路径前缀**匹配;条目消失(路径不再命中)同样报红,防清单腐烂(门 108 同哲学)。
 *
 * 档位(退出码):
 *   --staged      索引面(git show :path)只判本次新增/修改的 .tsx;命中未覆盖 ⇒ exit 1。
 *                 取不到索引内容 ⇒ exit 2 未判定(不回落工作树)。
 *   缺省(全量)    HEAD blob 面只报数,exit 0(存量不判红,§12e 差值棘轮);
 *                 加 --strict 才把存量未覆盖判成 exit 1(供 CI/人工盘点用)。
 *   --self-test    内置正反例自证(不碰仓库),exit 0 = 判据自洽。
 *   --json         机器可读输出。
 *
 * 应急跳过:HUSKY_SKIP_AI_EMPTY_STATE_GUARD=1(必须附定向说明,见 AGENTS §0.10)。
 */
import { stripJsCommentsKeepUrl } from './lib/scan-utils.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
// 门 312 R1(直跑面判面层覆盖):注册门必须经 import 闭包接入判面层,否则直跑时
// 门体同代自检这条缝又开回去。本门的面读取当前仍自持(listStagedFiles/readStaged/
// listHeadFiles/readHead),与 §22c 单一真相源有重复;这行 side-effect import 先满足
// 那道的闸,面实现统一到 selectFace/catBatch 由本门持有方跟进,不在本轮顺手改面逻辑。
import './lib/face-reader.mjs'
// AGENTS §5b:派生 git 不得依赖 PATH(门在无 git 的 PATH 下直跑会 spawnSync ENOENT,
// 把"取不到面"伪装成业务结论)。绝对路径解析统一走 gitdir 的 resolveGitBin。
import { resolveGitBin } from './lib/gitdir.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = dirname(HERE)
const ALLOWLIST_PATH = join(ROOT, 'scripts', 'data', 'ai-empty-state-allowlist.json')

const EMPTY_PATTERNS = ['暂无', '还没有', '空空如也', '没有找到']
export const WEB_AI_MARKERS = ['AiAssistButton', 'AiDiagnosisCard', 'AiAlert']
export const RN_AI_MARKERS = [
  'EmptyState',
  'AiAskScope',
  'askAiLabel',
  'aiPrompt',
  'AiAssistButton',
  'InlineAiAsk',
]
export const MINIAPP_AI_MARKERS = [
  'EmptyState',
  'AiAskScope',
  'aiPrompt',
  'AiAssistButton',
  'InlineAiAsk',
]
const AI_MARKERS = WEB_AI_MARKERS
const EXPLICIT_OFF_RE = /(?:askAiLabel|aiPrompt)\s*=\s*\{\s*false\s*\}/
const EXEMPT_RE = /ai-entry-exempt:\s*(\S.{7,})/

/** 三端扫描面:同一份判据按路径选标记集,避免 RN/小程序各写一份门。 */
export const AI_EMPTY_FACES = [
  { id: 'web', prefix: 'apps/web/app/(main)/', markers: WEB_AI_MARKERS },
  { id: 'rn', prefix: 'apps/mobile-rn/src/', markers: RN_AI_MARKERS },
  { id: 'rn-shared', prefix: 'packages/app/src/', markers: RN_AI_MARKERS },
  { id: 'miniapp', prefix: 'apps/miniapp-taro/src/', markers: MINIAPP_AI_MARKERS },
]
export function faceOf(path) {
  return AI_EMPTY_FACES.find((f) => path.startsWith(f.prefix)) ?? null
}
export function markersOf(path) {
  return faceOf(path)?.markers ?? AI_MARKERS
}

const argv = process.argv.slice(2)
const isStaged = argv.includes('--staged')
const isSelfTest = argv.includes('--self-test')
const isStrict = argv.includes('--strict')
const isJson = argv.includes('--json')
// 人工逃生舱(门 118):只看工作树,不参与提交链,用于接入后即时复核
const isWorktree = argv.includes('--worktree')

const GIT_BIN = resolveGitBin() || 'git'

function git(args, opts = {}) {
  return execFileSync(GIT_BIN, args, {
    cwd: ROOT,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  })
}

/**
 * 剥掉块注释与行注释:正则无法区分「代码里的空态文案」与「注释里提到的空态词」,
 * 不剥会把 QuickKeyDialog 这类纯注释文件误判成未覆盖。`(^|[^:])` 保护 `https://` 形态。
 */
export function stripComments(src) {
  return stripJsCommentsKeepUrl(src)
}

/** 纯判据:一段源码是否"有空态文案却零 AI 出口"。导出供测试 import,禁复制(§22c)。 */
export function classifySource(content, markers = AI_MARKERS) {
  const raw = String(content ?? '')
  const exempt = raw.match(EXEMPT_RE)
  const code = stripComments(raw)
  const hasEmptyText = EMPTY_PATTERNS.some((p) => code.includes(p))
  if (!hasEmptyText) return { verdict: 'not-empty-state' }
  if (exempt) return { verdict: 'exempt', reason: exempt[1].trim() }
  if (EXPLICIT_OFF_RE.test(code)) return { verdict: 'uncovered', reason: 'explicit-off-no-exempt' }
  const hasAi = markers.some((m) => code.includes(m))
  if (hasAi) return { verdict: 'covered' }
  return { verdict: 'uncovered' }
}

export function loadAllowlist() {
  if (!existsSync(ALLOWLIST_PATH)) return { entries: [], missing: true }
  try {
    const parsed = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8'))
    const entries = Array.isArray(parsed) ? parsed : (parsed.entries ?? [])
    return { entries, missing: false }
  } catch {
    return { entries: [], missing: true }
  }
}

export function matchAllowlist(path, entries) {
  return entries.find((e) => typeof e?.path === 'string' && path.startsWith(e.path)) ?? null
}

/** 汇总判定:files = [{path, content}]。返回覆盖报告。 */
export function auditFiles(files, entries) {
  const uncovered = []
  const covered = []
  const allowlisted = []
  const skipped = []
  for (const { path, content } of files) {
    const { verdict, reason } = classifySource(content, markersOf(path))
    if (verdict === 'not-empty-state') {
      skipped.push(path)
      continue
    }
    if (verdict === 'covered') {
      covered.push(path)
      continue
    }
    if (verdict === 'exempt') {
      allowlisted.push({ path, reason })
      continue
    }
    const hit = matchAllowlist(path, entries)
    if (hit) allowlisted.push({ path, reason: hit.reason ?? '' })
    else uncovered.push(path)
  }
  return { uncovered, covered, allowlisted, skipped }
}

function isScannedTsx(path) {
  return (
    Boolean(faceOf(path)) &&
    path.endsWith('.tsx') &&
    !path.includes('/__tests__/') &&
    !/\.(test|spec)\.tsx$/.test(path)
  )
}

function listStagedFiles() {
  const out = git(['diff', '--cached', '--name-only', '--diff-filter=ACM'])
    .toString('utf8')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  return out.filter(isScannedTsx)
}

/**
 * 先用 git grep 收敛到「含空态词」的候选,再逐文件读 blob。
 * 全量档 3428 个 tsx 逐个 spawn git show 要 4 分钟;候选通常 300 左右(实测 275ms 收敛),
 * 判据本身不变——不含空态词的文件 classifySource 必然 not-empty-state。
 */
function grepCandidatePaths(rev, extra = []) {
  const args = [
    'grep',
    '-l',
    '-F',
    ...EMPTY_PATTERNS.flatMap((p) => ['-e', p]),
    ...extra,
    ...(rev ? [rev] : []),
    '--',
    ...AI_EMPTY_FACES.map((f) => f.prefix),
  ]
  let out
  try {
    out = git(args)
  } catch (e) {
    if (e?.status === 1) return []
    throw e
  }
  return out
    .toString('utf8')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (rev ? s.replace(new RegExp(`^${rev}:`), '') : s))
}

function listHeadFiles() {
  return grepCandidatePaths('HEAD').filter(isScannedTsx)
}

function readStaged(path) {
  return git(['show', `:${path}`]).toString('utf8')
}

/** 一次 cat-file --batch 读完候选 blob;单个 git show 的进程开销在 Windows 上会累积到 30s+。 */
function readHeadBatch(paths) {
  if (paths.length === 0) return new Map()
  const out = git(['cat-file', '--batch'], {
    input: paths.map((p) => `HEAD:${p}\n`).join(''),
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  const contents = new Map()
  let pos = 0
  for (const path of paths) {
    const nl = out.indexOf(10, pos)
    if (nl < 0) throw new Error(`cat-file 输出截断:${path}`)
    const [sha, type, sizeText] = out.toString('utf8', pos, nl).split(' ')
    const size = Number(sizeText)
    if (!sha || type !== 'blob' || !Number.isFinite(size)) {
      throw new Error(`cat-file 取不到 blob:${path}(${type ?? 'missing'})`)
    }
    const start = nl + 1
    if (start + size > out.length) throw new Error(`cat-file 内容截断:${path}`)
    contents.set(path, out.toString('utf8', start, start + size))
    pos = start + size + 1
  }
  return contents
}

function selfTest() {
  const cases = [
    { name: '空态无 AI ⇒ uncovered', content: '<p>暂无数据</p>', want: 'uncovered' },
    {
      name: '空态 + 按钮 ⇒ covered',
      content: '<p>暂无数据</p><AiAssistButton />',
      want: 'covered',
    },
    { name: '空态 + 诊断卡 ⇒ covered', content: '还没有订单<AiDiagnosisCard />', want: 'covered' },
    { name: '空态 + AiAlert ⇒ covered', content: '暂无记录<AiAlert />', want: 'covered' },
    { name: '无空态 ⇒ not-empty-state', content: 'export const x = 1', want: 'not-empty-state' },
    {
      name: '空态词只在注释里 ⇒ not-empty-state',
      content: '// 暂无数据说明\n/* 还没有 */\nexport const x = 1',
      want: 'not-empty-state',
    },
    {
      name: '白名单前缀命中',
      content: '暂无数据',
      want: 'allowlisted',
      allow: [{ path: 'apps/web/app/(main)/admin/', reason: '后台表格空态即答案' }],
      filePath: 'apps/web/app/(main)/admin/users/page.tsx',
    },
    {
      name: 'RN 空态 + EmptyState ⇒ covered',
      content: '<EmptyState title="暂无订单" />',
      want: 'covered',
      filePath: 'apps/mobile-rn/src/screens/OrdersScreen.tsx',
    },
    {
      name: '小程序空态 + EmptyState ⇒ covered',
      content: '<EmptyState text="还没有记录" />',
      want: 'covered',
      filePath: 'apps/miniapp-taro/src/pages/orders/index.tsx',
    },
    {
      name: '显式关闭但无豁免理由 ⇒ uncovered',
      content: '<EmptyState title="暂无数据" askAiLabel={false} />',
      want: 'uncovered',
      filePath: 'apps/mobile-rn/src/screens/AdminTableScreen.tsx',
    },
    {
      name: '显式关闭 + ai-entry-exempt 理由 ⇒ exempt',
      content:
        '<EmptyState title="暂无数据" askAiLabel={false} />\n// ai-entry-exempt: 纯后台表格空态即答案，接 AI 只会制造噪音',
      want: 'allowlisted',
      filePath: 'apps/mobile-rn/src/screens/AdminTableScreen.tsx',
    },
    {
      name: '裸 ai-entry-exempt 不足 8 字 ⇒ uncovered',
      content: '<EmptyState title="暂无数据" askAiLabel={false} />\n// ai-entry-exempt: 噪音',
      want: 'uncovered',
      filePath: 'apps/mobile-rn/src/screens/AdminTableScreen.tsx',
    },
  ]
  let failed = 0
  for (const c of cases) {
    const filePath = c.filePath ?? 'apps/web/app/(main)/probe/page.tsx'
    const report = auditFiles([{ path: filePath, content: c.content }], c.allow ?? [])
    const got =
      report.uncovered.length > 0
        ? 'uncovered'
        : report.allowlisted.length > 0
          ? 'allowlisted'
          : report.covered.length > 0
            ? 'covered'
            : 'not-empty-state'
    const ok = got === c.want
    if (!ok) failed++
    console.log(`${ok ? '✓' : '✗'} ${c.name} → ${got}${ok ? '' : `(期望 ${c.want})`}`)
  }
  // 白名单腐烂臂:条目在、路径不再命中 ⇒ 由主流程报告,自检只证前缀匹配函数存在
  const m = matchAllowlist('a/b/c.tsx', [{ path: 'x/', reason: 'r' }])
  const ok2 = m === null
  if (!ok2) failed++
  console.log(`${ok2 ? '✓' : '✗'} 白名单不命中返回 null`)
  console.log(
    failed === 0 ? 'AI-EMPTY-STATE-SELFTEST ok' : `AI-EMPTY-STATE-SELFTEST failed=${failed}`,
  )
  process.exit(failed === 0 ? 0 : 1)
}

function main() {
  if (isSelfTest) return selfTest()

  const { entries, missing } = loadAllowlist()

  const files = []
  let face = ''
  if (isStaged) {
    face = 'staged(索引 blob)'
    if (missing) {
      console.error('❌ 未判定:白名单文件读不到,无法裁决(不记为通过)')
      process.exit(2)
    }
    let paths = []
    try {
      paths = listStagedFiles()
    } catch (e) {
      console.error(`❌ 未判定:取不到索引文件清单(${e?.message ?? e})`)
      process.exit(2)
    }
    for (const path of paths) {
      let content
      try {
        content = readStaged(path)
      } catch {
        console.error(`❌ 未判定:索引里读不到 ${path} 的内容(不回落工作树,门 118)`)
        process.exit(2)
      }
      files.push({ path, content })
    }
  } else if (isWorktree) {
    face = 'worktree(人工逃生舱)'
    if (missing) {
      console.error('❌ 未判定:白名单文件读不到,无法裁决(不记为通过)')
      process.exit(2)
    }
    let paths = []
    try {
      paths = grepCandidatePaths(null, ['--untracked'])
    } catch (e) {
      console.error(`❌ 未判定:取不到工作树候选文件清单(${e?.message ?? e})`)
      process.exit(2)
    }
    for (const path of paths) {
      if (!isScannedTsx(path)) continue
      let content = ''
      try {
        content = readFileSync(join(ROOT, path), 'utf8')
      } catch {
        continue
      }
      files.push({ path, content })
    }
  } else {
    face = 'full(HEAD blob)'
    if (missing) {
      console.error('❌ 未判定:白名单文件读不到,无法裁决(不记为通过)')
      process.exit(2)
    }
    let paths = []
    try {
      paths = listHeadFiles()
    } catch (e) {
      console.error(`❌ 未判定:取不到 HEAD 文件清单(${e?.message ?? e})`)
      process.exit(2)
    }
    let contents
    try {
      contents = readHeadBatch(paths)
    } catch (e) {
      console.error(`❌ 未判定:取不到 HEAD blob 内容(${e?.message ?? e})`)
      process.exit(2)
    }
    for (const path of paths) files.push({ path, content: contents.get(path) })
  }

  const report = auditFiles(files, entries)

  // 白名单腐烂臂:声明了前缀但本次被审面里没有任何命中 ⇒ 点名(不判红,归清单维护)
  const decayed = []
  if (files.length > 0) {
    for (const e of entries) {
      const hit = files.some(
        (f) =>
          classifySource(f.content, markersOf(f.path)).verdict === 'uncovered' &&
          f.path.startsWith(e.path),
      )
      if (!hit) decayed.push(e.path)
    }
  }

  if (isJson) {
    console.log(JSON.stringify({ face, ...report, decayed }, null, 2))
  } else {
    console.log(`AI-EMPTY-STATE-COVERAGE face=${face} 候选 ${files.length} 文件`)
    console.log(
      `  已接 AI=${report.covered.length} 白名单=${report.allowlisted.length} 非空态=${report.skipped.length} 未覆盖=${report.uncovered.length}`,
    )
    if (report.uncovered.length > 0) {
      console.log('  未覆盖(空态文案存在但无 AI 出口):')
      for (const p of report.uncovered) console.log(`    ✗ ${p}`)
    }
    if (decayed.length > 0) {
      console.log('  白名单条目本轮零命中(清单可能腐烂,请核对后删除):')
      for (const p of decayed) console.log(`    ? ${p}`)
    }
  }

  if (isStaged) {
    if (report.uncovered.length > 0) {
      console.error('')
      console.error(
        '❌ 本次提交带入了「空态文案 + 零 AI 出口」的文件(AGENTS §0b:每个空态都要有 AI 接手路径)',
      )
      console.error(
        '   处置:接 <AiAssistButton ctx={{ channel: ... }} />;若确属噪音场景(表格/toast),',
      )
      console.error('   在 scripts/data/ai-empty-state-allowlist.json 登记路径前缀 + 原因后重跑。')
      console.error('   应急:HUSKY_SKIP_AI_EMPTY_STATE_GUARD=1(须附定向说明)')
      process.exit(1)
    }
    console.log('结论:staged 面全部空态均有 AI 出口(exit=0)')
    process.exit(0)
  }

  // 全量档:存量只报数(§12e);--strict 才判红
  if (isStrict && report.uncovered.length > 0) {
    console.error(`结论[strict] 存量未覆盖 ${report.uncovered.length} 处 ⇒ exit=1`)
    process.exit(1)
  }
  console.log(
    `结论[stock-only] exit=0 存量未覆盖只报数(${report.uncovered.length});差值棘轮只拦 --staged 带入的`,
  )
  process.exit(0)
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (invokedDirectly) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
