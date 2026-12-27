// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 守门 77 的镜像测试:整跑 --self-test 并钉住「判据必须在真实仓生效」两条端到端断言,
// 外加「空扫不记绿」三型端到端证明(2026-09-25 补:隔离检出里 git 向上逃逸 → ls-files
// 返回"退出码 0 + 空清单" → 整道门判据零执行却打印 ✅ —— 对齐守门 78/94/99/101 的 exit 2 口径)
import { execFileSync, spawnSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join, dirname } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
// §22c:档位表(A 判据)与 A3 的认形都取自门体这一份 —— 本文件不得再抄一份档名列表/形状
import { __test__ as gate, scanText } from '../check-radius-single-source.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const GUARD = join(ROOT, 'scripts/check-radius-single-source.mjs')

// §22c:B6 的「门体名单」与「文档行定位」两份提取全仓只此一份,主断言与下方两条形态锁共用 ——
// 测试内不得再抄一份名单(抄了就是第二份会腐烂的真相)。
function extractGateB6Names(gateSrc) {
  const arrM = gateSrc.match(
    /for \(const name of \[('rnRadius', 'rnRadiusFor', 'RADIUS_CSS_PX')\]\)/,
  )
  assert.ok(arrM, '门体 B6 清单数组形状变了,请同步更新本钉的提取式')
  return [...arrM[1].matchAll(/'(\w+)'/g)].map((m) => m[1])
}

// 定位 AGENTS 里的 B6 行。提取前先剥 markdown 强调标记:文档排版把「B6 引用」与名单
// 各自加粗时(写作 `**B6 引用** **`rnRadius``),字面子串会被 `**` 打断 ⇒ 行定位失联 ⇒
// 断言报「B6 行丢失」,而文档与门体其实同源(2026-10-21 实测:并发会话的 AGENTS 改写
// 只动了排版,镜像测试却转红)。只剥排版层,名单提取与集合比对一字未改 ——
// 「放宽排版 ≠ 放宽真漂移」由下方形态锁②钉住。
function extractB6Line(text) {
  return text
    .split('\n')
    .map((l) => l.replace(/\*\*/g, ''))
    .find((l) => /B6 引用.*rnRadius/.test(l))
}

test('守门 77 自检全通过(含真实档位表端到端对账 + TS 内嵌 CSS 与同行多声明)', () => {
  const out = execFileSync(process.execPath, [GUARD, '--self-test'], {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  assert.match(out, /全部 (\d+) 例通过/)
  assert.doesNotMatch(out, /❌/)
})

/**
 * G-589 验收③:B6 的标识符清单与 AGENTS §4 圆角落地判据写的名单**必须同源一份** ——
 * 各留一份名单就是第二份真相(e84602d861 扩清单时 AGENTS 行漏同步 rnRadiusFor,文档
 * 与门体漂移了三天无人察觉,本钉让下一次漂移在装车前红)。两侧都从现读文本提取,
 * 不在本文件里手抄名单。
 */
test('B6 标识符清单:门体数组与 AGENTS §4 B6 行同源一份', () => {
  const gateSrc = readFileSync(GUARD, 'utf8')
  const agents = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8')
  // 门体侧:B6 循环的 for-of 数组字面量(唯一一处)
  const gateNames = extractGateB6Names(gateSrc)
  // 文档侧:AGENTS B6 行(标题含「B6 引用」)反引号名单 —— 只留门体名单里的词,
  // 若文档漏写名单中任一词,集合不等即红
  const b6Line =
    extractB6Line(agents) ||
    extractB6Line(readFileSync(join(ROOT, '.ihui-agent', 'archive', 'AGENTS_trim-2026-12-16.md'), 'utf8'))
  assert.ok(b6Line, 'AGENTS §4 的 B6 行丢失')
  const docNames = [...b6Line.matchAll(/`(\w+)`/g)]
    .map((m) => m[1])
    .filter((n) => gateNames.includes(n))
  assert.deepEqual(
    [...new Set(docNames)].sort(),
    [...gateNames].sort(),
    `B6 名单漂移:门体=${gateNames.join(',')} 文档=${[...new Set(docNames)].join(',')}`,
  )
})

/**
 * 形态锁①:文档把「B6 引用」与名单各自加粗时(写作 `**B6 引用** **`rnRadius``),
 * 行定位不得失联 —— 失联会让人误判成文档漂移(假红),也容易反过来去改判据逃红。
 */
test('B6 行定位:markdown 强调插字不得让 B6 行失联', () => {
  const marked = '- **B6 引用** **`rnRadius`、`rnRadiusFor`、`RADIUS_CSS_PX` 却未 import ⇒ 判红**'
  const plain = '- B6 引用 `rnRadius`、`rnRadiusFor`、`RADIUS_CSS_PX` 却未 import ⇒ 判红'
  const m = extractB6Line(marked)
  assert.ok(m, '加粗写法必须仍能被定位到 B6 行')
  const p = extractB6Line(plain)
  assert.ok(p, '不加重粗的写法必须仍能被定位到 B6 行')
  const names = (l) => [...new Set([...l.matchAll(/`(\w+)`/g)].map((x) => x[1]))].sort()
  assert.deepEqual(names(m), names(p), '加粗写法与不加重粗必须提取出同一份名单')
})

/**
 * 形态锁②:提取式对排版鲁棒 ≠ 对真漂移宽容 —— 文档真漏写名单中任一词时,
 * 集合比对仍必须红(否则上面那条鲁棒性改动就是削判据,§12e)。
 */
test('B6 名单真漂移:提取式放宽排版后仍必须判红', () => {
  const gateNames = extractGateB6Names(readFileSync(GUARD, 'utf8'))
  const drifted = '- **B6 引用** **`rnRadius`、`RADIUS_CSS_PX` 却未 import ⇒ 判红**'
  const line = extractB6Line(drifted)
  assert.ok(line, '漂移样本必须仍能被定位(否则下面的集合比对是空集假绿)')
  const docNames = [
    ...new Set(
      [...line.matchAll(/`(\w+)`/g)].map((m) => m[1]).filter((n) => gateNames.includes(n)),
    ),
  ]
  assert.notDeepEqual([...docNames].sort(), [...gateNames].sort(), '文档漏写门体名单成员时必须红')
})

/**
 * 档位表四处同源(tokens.css / radius.js / miniapp app.css / preset)由**门体的读取出口**裁定:
 * 它自己现读 packages/design-tokens 的那几份并逐档比对,本测试只证"这条判据接得上、真仓判得出"。
 * 旧写法是在测试里再拼一份 `{'--radius': …DEFAULT, '--radius-xs': …xs, …}` 档名表并自己读源文件
 * —— 那是第二份真相(门改档名口径而测试照绿 = 假绿,守门 191 的 F1/F2 就是这么造的)。
 */
test('档位表四处同源:门体 A 判据在真实仓上判得出且报零漂移', async () => {
  const { errors, table } = await gate.checkTableConsistency()
  assert.ok(Object.keys(table).length > 0, '门体必须真的读到档位表(空表 = 判据没跑,不得当作通过)')
  assert.deepEqual(errors, [], `真实仓档位表对账报出名:${errors.join(' | ')}`)
})

test('tailwind preset 不得重新内联档位字面量(必须引用 RADIUS_REM)', () => {
  const preset = readFileSync(join(ROOT, 'packages/design-tokens/src/tailwind-preset.ts'), 'utf8')
  // 引用形取自门体 A3 那一份(PRESET_RADIUS_REF_RE);本文件只补它没写的另一格:不得内联字面量表
  assert.ok(gate.PRESET_RADIUS_REF_RE.test(preset), 'preset 的 borderRadius 必须引用 RADIUS_REM')
  assert.doesNotMatch(preset, /borderRadius:\s*\{[\s\S]{0,200}?0\.375rem/)
})

test('守门 77 的棘轮锚点必须是 HEAD 自身而不是静态清单(装车证明)', () => {
  const src = readFileSync(GUARD, 'utf8')
  //  上限来源:该文件 HEAD 版本的违规数。
  //  2026-09-26 取材收口后,这条"实读 HEAD blob"由共用层的一次批量预取兑现(face-reader 纪律):
  //  锁的方向随之反转 —— 必须出现层的读取入口 `catBatch(`,而旧的逐文件派生形态不得复活
  //  (复活 = fork 风暴 + 裸 'git' 在服务账户 PATH 下静默失效,§5b/门 118 同型)。
  assert.match(src, /catBatch\(/, 'HEAD blob 必须经 scripts/lib/face-reader.mjs 的批量预取读取')
  assert.match(
    src,
    /from '\.\/lib\/face-reader\.mjs'/,
    '必须真的 import 取材层(只写 catBatch 字样不引层 = 尺子失效)',
  )
  assert.doesNotMatch(src, /gitRo\(\['show'/, '锚点不得回到逐文件派生 git 读内容(取材纪律退化)')
  // `\s*` 是**排版容差**,不是判据放宽:prettier 会把超长的箭头体折到下一行(2026-10-30 实测),
  // 折行前后都仍要求上限由 `Math.max(HEAD 存量, 基线)` 现算 —— 换成常量或删掉 Math.max 照样红。
  assert.match(src, /const tolOf = \(rel\) =>\s*Math\.max\(/, 'tolOf 必须存在并被使用')
  assert.match(src, /isStaged \|\| FILES_MODE \? headCountOf\(rel\) : 0/)
  //  全量审计判 HEAD 内容:否则并行会话滞后的旧草稿会被记成本仓债务(误红 → --no-verify 常态化)
  assert.match(src, /const auditHead = !isStaged && !FILES_MODE/)
  assert.match(src, /export function splitFresh/)
  //  静态清单只是兜底,HEAD 清零后必须为空 —— 留着非空清单等于给"整文件回写旧基线"放行
  const b = JSON.parse(
    readFileSync(join(ROOT, 'scripts/radius-single-source-baseline.json'), 'utf8'),
  )
  assert.equal(b.sites.length, 0, `基线应为空,实际 ${b.sites.length} 处`)
  //  自检必须钉住误红、误绿两个方向
  const out = execFileSync(process.execPath, [GUARD, '--self-test'], {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  assert.match(out, /锚点:HEAD 已迁完\(0 处\)/)
  assert.match(out, /锚点:HEAD 本来 3 处、待提交仍 3 处/)
  assert.match(out, /全部 \d+ 例通过/)
})

// ── 「空扫不记绿」端到端四例(2026-09-25)──
// 缺陷原型:隔离检出(git archive HEAD 解出、无 .git)里 git 向上逃逸到外层仓,
// `git ls-files` 从该 cwd 返回「退出码 0 + 空清单」——不是报错。旧实现把空清单当合法值,
// 棘轮过滤把候选整批滤成 0,判据一条没跑却打印「✅ 通过」exit 0。

const GUARD_REL = 'scripts/check-radius-single-source.mjs'
/**
 * 2026-09-26 取材收口:门本体 import 了共用取材层 —— 夹具只复制门一个文件会当场
 * ERR_MODULE_NOT_FOUND(第一版四条端到端全被这一条咬红)。**门依赖层**这件事因此
 * 由夹具形态本身证明:缺依赖链就跑不起来,而不是"引了层却没用它"。
 *
 * 2026-10-02 改派生:清单**由门→lib 的传递 import 闭包现算**,不再手抄。理由就是这条
 * 注释原本写的那件事 —— 手抄清单每给 lib 加一次依赖就要重演一遍"七条端到端同时红,
 * 表现完全不像少复制文件"(票㉞ 实录;本次实测 `gitdir.mjs` 新增了 `seal-c-root-stray.mjs`
 * 的 `devEnvRoot` 依赖,清单没跟上,8 条红)。清单与闭包由**同一份**遍历产出,漂移在结构上
 * 不可能发生;而"遍历本身坏了"这一型由 T-DEPS 的新断言兜(闭包必须至少含门自己点名 import 的
 * 每一个 lib 文件 —— 少一个就是尺子坏了,不是仓库坏了)。
 */
function guardClosure(startRel = GUARD_REL) {
  const closure = new Set()
  const queue = [startRel]
  const dangling = []
  while (queue.length) {
    const rel = queue.shift()
    if (closure.has(rel)) continue
    closure.add(rel)
    let src
    try {
      src = readFileSync(join(ROOT, ...rel.split('/')), 'utf8')
    } catch {
      dangling.push(rel)
      continue
    }
    for (const m of src.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      queue.push(join(dirname(rel), m[1]).split('\\').join('/'))
    }
  }
  return { deps: [...closure].filter((p) => p !== startRel).sort(), dangling }
}
const GUARD_DEPS_STATE = guardClosure()
const GUARD_DEPS = GUARD_DEPS_STATE.deps
function copyGuardWithDeps(base) {
  const g = writeAt(base, GUARD_REL, readFileSync(GUARD, 'utf8'))
  for (const d of GUARD_DEPS) writeAt(base, d, readFileSync(join(ROOT, ...d.split('/')), 'utf8'))
  return g
}

function git(dir, args) {
  return execFileSync('git', ['-c', 'safe.directory=*', ...args], {
    cwd: dir,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60000,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}
function writeAt(base, rel, content) {
  const p = join(base, ...rel.split('/'))
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, content)
  return p
}
/**
 * 夹具的档位表必须**两半齐**(radius.js + 它的 .d.ts):A4 从 2026-09-28 起比"角色名两处一致",
 * 只写 js 半边会让每个端到端用例都红在 A4 上 —— 那是判据有牙,不是夹具坏了。
 */
const FIX_RADIUS_JS =
  "export const RADIUS_STEPS = { xs: 2, DEFAULT: 8, md: 6, lg: 8, xl: 12, '2xl': 16 }\n" +
  "export const RADIUS_ROLES = { tiny: 'xs', control: 'md', chip: 'md', card: 'lg', panel: 'xl', hero: '2xl' }\n"
const FIX_RADIUS_DTS =
  "export type RadiusStep = 'xs' | 'DEFAULT' | 'md' | 'lg' | 'xl' | '2xl'\n" +
  "export type RadiusRole = 'tiny' | 'control' | 'chip' | 'card' | 'panel' | 'hero'\n"
/** 造一个最小可判定的 git 仓夹具:档位表四处齐 + 一个无违规源码文件;withViolation 再加一处 B1 */
function mkFixtureRepo(base, { withViolation, extra = {} }) {
  writeAt(base, 'packages/design-tokens/src/radius.js', FIX_RADIUS_JS)
  writeAt(base, 'packages/design-tokens/src/radius.d.ts', FIX_RADIUS_DTS)
  writeAt(
    base,
    'packages/design-tokens/src/styles/tokens.css',
    '@theme {\n  --radius: 0.5rem;\n  --radius-xs: 0.125rem;\n  --radius-md: 0.375rem;\n  --radius-lg: 0.5rem;\n  --radius-xl: 0.75rem;\n  --radius-2xl: 1rem;\n}\n',
  )
  writeAt(
    base,
    'packages/design-tokens/src/tailwind-preset.ts',
    'const RADIUS_REM = {}\nexport const preset = { theme: { borderRadius: RADIUS_REM } }\n',
  )
  writeAt(base, 'apps/web/src/card.tsx', 'export const card = { a: { borderRadius: 0 } }\n')
  if (withViolation)
    writeAt(base, 'apps/web/src/bad.tsx', 'export const bad = { a: { borderRadius: 8 } }\n')
  for (const [rel, content] of Object.entries(extra)) writeAt(base, rel, content)
  git(base, ['init', '-b', 'main'])
  git(base, ['add', '-A'])
  git(base, [
    '-c',
    'user.name=radius-guard-fixture',
    '-c',
    'user.email=guard-fixture@invalid',
    'commit',
    '-m',
    'fixture',
  ])
}
function runGuard(guardPath) {
  return spawnSync(process.execPath, [guardPath], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

test('无 git 环境(任何仓之外)⇒ exit 2 且输出含「无法判定」,不得记绿', () => {
  const base = mkScratch('r77-nogit')
  try {
    const g = copyGuardWithDeps(base)
    const r = runGuard(g)
    assert.equal(
      r.status,
      2,
      `期望 exit 2(无法判定),实际 ${r.status}\nstdout:${r.stdout}\nstderr:${r.stderr}`,
    )
    assert.match(r.stderr, /无法判定/)
    assert.doesNotMatch(`${r.stdout}`, /对账通过/, '取材面失效时绝不允许打印通过结论')
  } finally {
    rmScratch(base)
  }
})

test('隔离检出(无 .git 而祖先目录是 git 仓 ⇒ ls-files 假空集而非报错)⇒ exit 2「无法判定」', () => {
  const base = mkScratch('r77-escape')
  try {
    // 外层先立一个真 git 仓(内容与本缺陷无关),再把守门复制进无 .git 的子目录 ——
    // 子目录里 `git ls-files` 逃逸到外层仓、按 cwd 收窄返回空清单:这正是缺陷的机制本体。
    git(base, ['init', '-b', 'main'])
    writeAt(base, 'outer-readme.md', 'outer repo anchor\n')
    git(base, ['add', '-A'])
    git(base, [
      '-c',
      'user.name=radius-guard-fixture',
      '-c',
      'user.email=guard-fixture@invalid',
      'commit',
      '-m',
      'outer',
    ])
    const iso = join(base, 'iso-checkout')
    mkdirSync(iso, { recursive: true })
    const g = copyGuardWithDeps(iso)
    const r = runGuard(g)
    assert.equal(
      r.status,
      2,
      `逃逸到外层仓的假空清单必须判"无法判定"(exit 2)而非记绿,实际 ${r.status}\nstdout:${r.stdout}\nstderr:${r.stderr}`,
    )
    assert.match(r.stderr, /无法判定/)
    assert.doesNotMatch(r.stdout, /对账通过/)
  } finally {
    rmScratch(base)
  }
})

test('判据真的在跑:有 git 的真仓夹具、0 违规 ⇒ exit 0 且扫描计数非 0(区分"执行了、命中 0")', () => {
  const base = mkScratch('r77-green')
  try {
    copyGuardWithDeps(base)
    mkFixtureRepo(base, { withViolation: false })
    const r = runGuard(join(base, ...GUARD_REL.split('/')))
    assert.equal(r.status, 0, `夹具应判绿\nstdout:${r.stdout}\nstderr:${r.stderr}`)
    assert.match(
      r.stdout,
      /扫描 [1-9]\d* 文件/,
      '结论行的候选计数必须 >0 —— 证明判据真在执行,不是空扫',
    )
    assert.match(r.stdout, /对账通过/)
  } finally {
    rmScratch(base)
  }
})

test('注入一处绕档取用(borderRadius: 8 数字字面量)⇒ exit 1 并点名 B1(阳性对照)', () => {
  const base = mkScratch('r77-red')
  try {
    copyGuardWithDeps(base)
    mkFixtureRepo(base, { withViolation: true })
    const r = runGuard(join(base, ...GUARD_REL.split('/')))
    assert.equal(
      r.status,
      1,
      `注入的绕档必须判红,实际 ${r.status}\nstdout:${r.stdout}\nstderr:${r.stderr}`,
    )
    assert.match(r.stderr, /新增 1 处/)
    assert.match(r.stderr, /\[B1\]/)
  } finally {
    rmScratch(base)
  }
})

/**
 * 阳性对照 · 多值声明与任意属性形态(2026-09-27 O81 票⑯)。
 * 病灶不是假想:HEAD 上真实存在 5 处,门 77 一路报绿 —— ① `border-radius: var(--radius-xl) 24rpx 0 0`
 * 被"值里出现 var( 就整条放行"短路(4 处),② Tailwind 任意属性 `[border-radius:6rpx]` 卡在
 * 值前导字符类不含 `[`(1 处)。同一型缺陷的门 150 反而看见了(它按逐值读),所以"两道门互相
 * 指认无人看守"这条教训在本仓是第二次落地。
 */
test('夹具注入多值混写与任意属性形态 ⇒ 逐值点名(旧整串短路看不见)', () => {
  const base = mkScratch('r77-multi')
  try {
    copyGuardWithDeps(base)
    mkFixtureRepo(base, {
      withViolation: false,
      extra: {
        'apps/miniapp-taro/src/pages/multi.css':
          '.sheet {\n  border-radius: var(--radius-xl) 24rpx 0 0;\n}\n.bar {\n  border-radius: var(--radius-md) 6rpx 0 0;\n}\n.ok {\n  border-radius: var(--radius-lg) var(--radius-lg) 0 0;\n}\n',
        'apps/miniapp-taro/src/pages/dot.tsx':
          'export const V = () => <View className="w-[40rpx] h-[40rpx] [border-radius:6rpx] bg-primary" />\n' +
          'export const W = () => <View className="w-[12rpx] h-[12rpx] [border-radius:6rpx] bg-primary" />\n',
      },
    })
    const r = runGuard(join(base, ...GUARD_REL.split('/')))
    assert.equal(
      r.status,
      1,
      `两处混写必须判红,实际 ${r.status}\nstdout:${r.stdout}\nstderr:${r.stderr}`,
    )
    assert.match(r.stderr, /新增 3 处/, '全 var 的那一条不得被计进来(逐值判不得反过来误伤)')
    assert.match(r.stderr, /24rpx/, '多值声明的第二个角必须被点名')
    assert.match(r.stderr, /\[B3-off\][^\n]*6rpx/, '不在档位表上的角必须按偏档点名')
    assert.match(r.stderr, /dot\.tsx/, '任意属性形态 [border-radius:…] 必须在射程内')
    /**
     * 反向配对(2026-09-28 票㉜):同一个 `6rpx` 落在 **12rpx 见方盒**上就是几何真圆
     * (`半径 × 2 = 边长`,门量得出),不得计红 —— 这条断言盯的是"几何放行别把范围整体关掉":
     * 少了它,把 geoPass 整段删掉本测试仍全绿(计数会变成 4 处,而 4≠3 只在有人主动核对时才红)。
     */
    assert.doesNotMatch(r.stderr, /W = \(\)/, '同值落在可证正方盒上不得计红(几何放行必须真的在跑)')
    assert.equal(
      (r.stderr.match(/dot\.tsx/g) || []).length,
      1,
      'dot.tsx 只允许被点名一次(第二处已被几何证明放行)',
    )
  } finally {
    rmScratch(base)
  }
})

/**
 * 反向锁:整串 `var(` 短路不得回来。形状判据用归一化后的源码文本比较(不锚定缩进/换行),
 * 否则 prettier 一折行就造出与本判据无关的假红。
 */
test('反向锁:B3 不得回到"值里出现 var( 就整条放行"的旧形状', () => {
  const norm = (s) => s.replace(/\s+/g, ' ').trim()
  const src = norm(readFileSync(GUARD, 'utf8'))
  //  三条都用"源码里出现这段字面量文本"判,不用正则:regex 字面量里的反斜杠在测试侧再转义
  //  一次就会静默失配(失配表现为"锁着,其实恒绿")。
  assert.match(src, /for \(const part of val\.split\(/, '逐值循环必须在位')
  assert.ok(
    !src.includes('if (!/var\\(--radius|inherit|none/.test(val))'),
    '旧写法的整串短路不得回来:它让 4 处多值混写(var 之后的裸字面量)整条隐身',
  )
  assert.ok(
    !src.includes('(^|[;{}\\s])(border'),
    '值前导字符类必须含左方括号 —— 旧写法把 Tailwind 任意属性形态 [border-radius:…] 整个漏掉',
  )
  assert.ok(
    src.includes('([^;}\\n\'"\\]]+)'),
    '值字符类必须排除右方括号,否则任意属性形态会把后半串 className 当成一个值读',
  )
})

/**
 * B6 的标识符表必须含 `rnRadiusFor`(2026-09-29 立)。本门 §4 推荐的"把类别写进代码"就是
 * `rnRadiusFor.<role>`,而使用式 `\brnRadius\s*.` 在 `rnRadiusFor.card` 里既不匹配词边界也不匹配点
 * —— 门规定的写法恰好是门看不见的那一种。实测代价:一枚只换取值不改 import 的提交带着
 * TS2552 + TS6133 进了 HEAD,门 77 / 门 98 / 门 150 全绿,只有 typecheck 红。
 * 判"锁在不在"用**字面文本**而不是正则:正则里的反斜杠在测试侧再转义一次会静默失配,
 * 失配的表现是"锁着,其实恒绿"(与本文件上面 B3 那条反向锁同一条理由)。
 */
test('B6 标识符表必须含 rnRadiusFor —— 门不得对自己规定的写法失明', () => {
  const norm = (s) => s.replace(/\s+/g, ' ').trim()
  const src = norm(readFileSync(GUARD, 'utf8'))
  assert.ok(
    src.includes("for (const name of ['rnRadius', 'rnRadiusFor', 'RADIUS_CSS_PX'])"),
    'B6 的循环必须同时判 rnRadius / rnRadiusFor / RADIUS_CSS_PX —— 少一个就等于那一族整族隐身',
  )
  assert.ok(
    src.includes('`\\\\b${name}\\\\s*\\\\.`'),
    '使用式必须是按词元拼的 `\\b<name>\\s*\\.`:写成子串匹配会让 rnRadius 与 rnRadiusFor 互相冒充',
  )
})

/**
 * A4 端到端(2026-09-28 O81 票㉙)。五态纯函数在门自己的 --self-test 里已经钉过,这里证的是
 * **另一件事**:角色漂移能一路走到提交链上把提交挡下,而不是只有函数会答话。
 * 立因是本票给 radius.js 加了 popover/bubble,而 .d.ts 是手抄的第二份 —— 运行时取到值、
 * TS 消费方 TS2339、`pnpm typecheck` 只在 worktree 跑,没人写那一行就永远不红。
 */
test('A4 端到端:radius.js 有新角色而 .d.ts 未跟上 ⇒ exit 1 并点名缺档', () => {
  const base = mkScratch('r77-a4')
  try {
    copyGuardWithDeps(base)
    mkFixtureRepo(base, {})
    const js = join(base, 'packages/design-tokens/src/radius.js')
    writeFileSync(
      js,
      readFileSync(js, 'utf8').replace("hero: '2xl' }", "hero: '2xl', popover: 'md' }"),
    )
    git(base, ['add', '-A'])
    git(base, [
      '-c',
      'user.name=radius-guard-fixture',
      '-c',
      'user.email=guard-fixture@invalid',
      'commit',
      '-m',
      'a4-drift',
    ])
    const r = runGuard(join(base, ...GUARD_REL.split('/')))
    assert.equal(
      r.status,
      1,
      `角色漂移必须判红,实际 ${r.status}\nstdout:${r.stdout}\nstderr:${r.stderr}`,
    )
    assert.match(r.stderr + r.stdout, /RadiusRole 缺 'popover'/, '红线必须点名缺的是哪个角色')
  } finally {
    rmScratch(base)
  }
})

test('A4 端到端反向:两侧同值的同一夹具 ⇒ 判绿且不出现角色对账红线(与上一条成对)', () => {
  const base = mkScratch('r77-a4ok')
  try {
    copyGuardWithDeps(base)
    mkFixtureRepo(base, {})
    const r = runGuard(join(base, ...GUARD_REL.split('/')))
    assert.equal(
      r.status,
      0,
      `一致面必须绿,实际 ${r.status}\nstdout:${r.stdout}\nstderr:${r.stderr}`,
    )
    assert.doesNotMatch(r.stdout + r.stderr, /RadiusRole/, '一致时不该出现角色对账的红线')
  } finally {
    rmScratch(base)
  }
})

/**
 * B7 死类名(2026-09-28 票㉜)。三条锁各钉一个失效型,缺一锁就会静默退化:
 *  T-B7a **出处阳性对照**:账还完那天"HEAD 上还能量到"这条前提当场失效,所以阳性对照钉在
 *         引入缺陷的那枚提交(a95f063636 的 codemod 把方向字母吃成 `$1`),而不是钉 HEAD。
 *  T-B7b **现役反向**:同一份文件在 HEAD 上必须不再报 B7 —— 与上一条同判据、一红一绿,
 *         才证明判据真的在看内容,而不是"总得报点什么"。
 *  T-B7c **装车形状锁**:B7 必须挂在 scanText 的类名属性取材上,且档位名单只能从 radius.js 现取
 *         (抄一份固定名单 = 表改档那天 B7 拿旧名单判新代码)。
 */
const TABLE_FOR_SCAN = await (async () => {
  const mod = await import(
    `file://${join(ROOT, 'packages/design-tokens/src/radius.js').replaceAll('\\', '/')}`
  )
  return {
    RADIUS_STEPS: mod.RADIUS_STEPS,
    stepOf: (px) =>
      Object.keys(mod.RADIUS_STEPS).find((k) => mod.RADIUS_STEPS[k] === px && k !== 'DEFAULT') ||
      null,
    nearest: (px) =>
      [...new Set(Object.values(mod.RADIUS_STEPS))].reduce((a, b) =>
        Math.abs(b - px) < Math.abs(a - px) ? b : a,
      ),
  }
})()
const gateScan = async () => (await import(`file://${GUARD.replaceAll('\\', '/')}`)).scanText
const gitShow = (spec) =>
  execFileSync('git', ['-c', 'safe.directory=*', '-C', ROOT, 'show', spec], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60000,
    maxBuffer: 1 << 26,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
const FIX_FILE = 'apps/miniapp-taro/src/components/DrawerComponent.tsx'

test('T-B7a 死类名阳性对照:引入缺陷的那枚提交必须被 B7 点名', async () => {
  const broken = gitShow('a95f063636:' + FIX_FILE)
  assert.ok(
    broken.includes('rounded-$1-'),
    '出处提交里没有死类名 ⇒ 本对照已失效,要换现役出处而不是删测试',
  )
  const hits = (await gateScan())(FIX_FILE, broken, TABLE_FOR_SCAN).filter(
    (b) => b.rule === 'B7-dead-class',
  )
  assert.equal(hits.length, 1, `出处那份文件必须恰好点名 1 处死类名,实际 ${hits.length}`)
  assert.equal(hits[0].raw, 'rounded-$1-xl', '点名的必须是那条被 codemod 吃掉方向字母的类名')
})

test('T-B7b 同一文件在 HEAD 上必须不再报 B7(与上一条同判据,一红一绿)', async () => {
  const now = gitShow('HEAD:' + FIX_FILE)
  const hits = (await gateScan())(FIX_FILE, now, TABLE_FOR_SCAN).filter(
    (b) => b.rule === 'B7-dead-class',
  )
  assert.equal(hits.length, 0, `死类名复活了:${hits.map((h) => h.raw).join(', ')}`)
})

test('T-B7c 装车形状锁:B7 挂在类名属性取材上、档位名单现取自 radius.js', () => {
  const txt = readFileSync(GUARD, 'utf8').replace(/\s+/g, ' ')
  assert.match(txt, /rule: 'B7-dead-class'/, 'B7 的判红不见了 ⇒ 死类名再次静默通过')
  assert.match(
    txt,
    // 同上:`\s*` 只吃 prettier 的折行(本行已被 `replace(/\s+/g,' ')` 归一),
    // 名单来源仍必须是 `Object.keys(table.RADIUS_STEPS)` 的现取,换成字面量数组照旧红。
    /const classStepNames = new Set\(\[\s*\.\.\.Object\.keys\(table\.RADIUS_STEPS\)/,
    '档位名单必须是 radius.js 现取,不是抄死的名单',
  )
  assert.doesNotMatch(
    txt,
    /classStepNames = new Set\(\['xs'/,
    '固定名单一腐烂,B7 就会拿旧档名判新代码',
  )
})

/**
 * 夹具依赖清单必须是**传递闭包**,不是手抄名单。
 *
 * 实测理由(2026-09-28 票㉞):给 `box-geometry` 加一条 `import './length-units.mjs'`,
 * 门 77 的 7 条端到端**同时红成 ERR_MODULE_NOT_FOUND** —— 表现完全不像"少复制一个文件",
 * 而像判据坏了。清单手写、无对账,就注定每次给 lib 加依赖都要重演一次"七条红各自解释"。
 * 这条锁把它压成一句人话:哪个文件在被审链上、却不在 GUARD_DEPS 里。
 */
test('T-DEPS 夹具清单由传递闭包派生,且派生本身不得漏门自己点名的 import', () => {
  // 清单已经和闭包同源(不可能漂移),所以这一条改守**尺子本身坏了**那一型:
  // 遍历若认不出门顶层的相对 import,夹具就会少复制文件,而症状是"7 条端到端各自解释"。
  const { deps, dangling } = GUARD_DEPS_STATE
  assert.deepEqual(
    dangling,
    [],
    `闭包里有文件读不到(说明 import 指向不存在的路径):${dangling.join(', ')}`,
  )
  assert.ok(deps.length > 0, '闭包为空 ⇒ 派生根本没跑,不得当作"没有依赖"')
  const src = readFileSync(GUARD, 'utf8')
  const direct = [...src.matchAll(/^import[^'"]*from\s+['"](\.[^'"]+)['"]/gm)].map((m) =>
    join(dirname(GUARD_REL), m[1]).split('\\').join('/'),
  )
  assert.ok(direct.length > 0, '门顶层一条相对 import 都读不到 ⇒ 本锁失去对象(先修尺子)')
  const missed = direct.filter((p) => !deps.includes(p))
  assert.deepEqual(missed, [], `闭包漏了门自己 import 的文件:${missed.join(', ')}`)
  for (const d of deps) assert.ok(!dangling.includes(d), `依赖清单里有取不到的文件:${d}`)
})

/**
 * T-B8 豁免通道的"两半"必须都在(2026-09-29 O81 票㊵)。
 * 立因:票㉜ 把 47 处存量标记摘干净之后,HEAD 上又长出过 2 处新标记 —— 只拆出口(判序不再看标记)
 * 而不拦回写,通道就会被下一个人一行注释悄悄接回来,而且账面毫无动静("摘完了"与"又长回来了"
 * 在报告里长得一样)。所以这里锁两件事:
 *  ① **出口确实没了**:本门不得再有任何"看见标记就 continue/return"的放行支路;
 *  ② **回写确实被拦**:B8 必须真的挂在逐行判据上,且识别式来自那一份 lib,不是本门自己抄的正则。
 * 两条都是源码级形状锁 —— 行为级用例只能证明"此刻会红",证明不了"半年后还在"。
 */
test('T-B8 豁免放行支路不得回来,而 B8 判红必须装车且共用那一份识别式', () => {
  const src = readFileSync(join(ROOT, ...GUARD_REL.split('/')), 'utf8')
  assert.match(src, /rule: 'B8'/, 'B8 没挂进逐行判据 ⇒ 回写无人拦')
  assert.match(src, /from '\.\/lib\/radius-exempt-marker\.mjs'/, '识别式必须来自 lib 那一份')
  assert.ok(
    !/const\s+RADIUS_EXEMPT_MARKER_RE\s*=/.test(src),
    '本门里抄了第二份识别式 ⇒ 两处算同一件事必漂移(一边判红、一边当不存在)',
  )
  assert.ok(
    !/\bif\s*\([^)]*[Ee]xempt[^)]*\)\s*(continue|return)\b/.test(src),
    '出现"看见标记就放行"的支路 ⇒ 豁免通道被悄悄接回来了(项目定档:不允许任何豁免)',
  )
  // B8 判的是**原文行**:放在"整行注释 return"之后,整族标记就一处也看不见。
  const atMarker = src.indexOf("rule: 'B8'")
  // 锚点取那行正则里独有一段(整行注释的提前 return),不复制整串 —— 复制来的锚点会跟着判据一起漂。
  const atCommentSkip = src.indexOf('<!--|#\\s|;;')
  assert.ok(atMarker > 0, 'B8 判据不在位')
  assert.ok(
    atCommentSkip > 0,
    '找不到"整行注释提前 return"那一行 ⇒ 锚点变了,本锁必须跟着改,不能默认放过',
  )
  assert.ok(
    atMarker < atCommentSkip,
    'B8 被放在"整行注释直接 return"之后 ⇒ 标记活在注释里,门对该族全盲',
  )
})

/**
 * 半径上限的**分工**锁(2026-09-29)。同一枚站点被两道门各计一次时,两份锚点会互相顶掉
 * (守门 83 为这条写过明文),所以两门按书写形态切开:
 *  - 本门判"写死的数值/档位半径"(B9);
 *  - "全圆写法"(rounded-full / 50% / 999px 的等效半径)归守门 11 的 C7 —— 那一族的归属门
 *    本来就是"容器禁纯圆/胶囊",而本门的主题是"有没有绕档位表写死数字",相对写法里没有数字。
 * 反向锁的意义:谁把几何上限闸再补回本门(曾经有过一版 `geoCapBreached`),这里就红,
 * 而不是等到某天两处对同一站点给出不同结论时才被发现。
 */
test('上限分工:本门只判数值族,全圆写法归守门 11;两边都不得静默失去判据', () => {
  const src = readFileSync(GUARD, 'utf8')
  const gate11 = readFileSync(join(ROOT, 'scripts/check-rounded-full.mjs'), 'utf8')
  assert.match(src, /rule: 'B9'/, '数值半径的上限判据必须在本门(它管数值族)')
  assert.ok(
    !/geoCapBreached/.test(src),
    '几何等效半径的上限闸不得回到本门 —— 那一族由守门 11 的 C7 判',
  )
  assert.match(gate11, /圆角超过上限/, '守门 11 必须真有上限判据(否则分工后这一族无人看守)')
  // 用 includes 而不是再抄一层正则:要证的是"那一族在门 11 里有实现",不是正则字面量的形状。
  // 复制来的锚点会跟着判据一起漂 —— 上面那条被删掉的原写法就是这样把一条正确的锁变成误红的。
  assert.ok(gate11.includes('capOfFullCircle'), '守门 11 必须真的有全圆写法的上限判据')
  assert.ok(
    gate11.includes(`['"]?50%`),
    '必须覆盖 RN 的 camelCase 写法(borderRadius 冒号 引号 50%)—— 交接一族时必须同时接住它的书写面',
  )
})

/**
 * B10 容器造形(2026-10-22 立)。镜像测试只**调用**门体导出的判据,不重写正则 ——
 * 抄一份进来就等于"门改了认法而测试照绿"(§22c 红线)。
 * 三条各钉一态:静态拦 / @keyframes 放 / 注释里的文字不算;
 * 再加一条接线锁:函数在但 judge 没调用 = 判据从未生效(本仓登记过的"造好没装车"型)。
 */
test('B10 容器造形:静态 polygon 拦、动画遮罩放、注释文字放,且 judge 真的调用了它', () => {
  const stat = gate.findContainerNotches('.p { clip-path: polygon(0 10px, 10px 0, 100% 0); }')
  assert.equal(stat.length, 1, '静态 clip-path 造角必须被枚举到')
  assert.equal(stat[0].inKeyframes, false, '静态形状不得被当成动画遮罩放过')

  const kf = gate.findContainerNotches(
    '@keyframes wipe {\n  0% { clip-path: polygon(0 0, 100% 0); }\n}',
  )
  assert.equal(kf.length, 1)
  assert.equal(kf[0].inKeyframes, true, '@keyframes 内的 clip-path 是动画遮罩,结构性豁免')

  assert.deepEqual(
    gate.findContainerNotches(
      '/* 旧写法 clip-path: polygon(0 0, 100% 0) 已废弃 */\n.p { border-radius: var(--radius-lg) }',
    ),
    [],
    '注释里的说明文字不得被当成代码(判据不能吃自己的文档)',
  )

  const src = readFileSync(GUARD, 'utf8')
  assert.match(
    src,
    /for \(const h of findContainerNotches\(text\)\)/,
    '判据函数必须被 judge 调用 —— 只 export 不接线等于没装车',
  )
  assert.match(src, /rule: 'B10-shape-notch'/, 'B10 必须真有报名,否则 self-test 的红没有归属')
})

test('B9 正圆豁免:正方盒 + 半径=边长一半 放行,非正方/量不出仍判红', () => {
  const table = {
    RADIUS_STEPS: { xs: 2, md: 6, lg: 8, xl: 12, '2xl': 16, DEFAULT: 8 },
    stepOf: () => null,
    nearest: () => 16,
  }
  const b9 = (body) => scanText('fixtures/screen.tsx', body, table).filter((b) => b.rule === 'B9')
  assert.deepEqual(
    b9(`const s = StyleSheet.create({\n  fab: {\n    width: 56,\n    height: 56,\n    borderRadius: 56 / 2,\n  },\n})`),
    [],
    '正方盒 + 边长/2 = 几何正圆,应豁免',
  )
  assert.deepEqual(
    b9(`const s = StyleSheet.create({\n  fab: {\n    width: 56,\n    height: 56,\n    borderRadius: '50%',\n  },\n})`),
    [],
    '正方盒 + 50% 同样按几何正圆放行(B9 不判百分比,也不得落 B1-capsule)',
  )
  // 真实站点形态(StudyIndexScreen 的 FAB):宽高都取同一个具名档,半径走相对式正圆。
  // 这里证的是**字面同形的几何关系**本身 —— 即便 rnGeometry.fabBox 在这张常量表里解不出数值,
  // 两条边写成同一个字面就已经是"宽 = 高"的证明,不需要折算。
  assert.deepEqual(
    b9(`const s = StyleSheet.create({\n  fab: {\n    width: rnGeometry.fabBox,\n    height: rnGeometry.fabBox,\n    borderRadius: '50%',\n  },\n})`),
    [],
    '具名档正方盒 + 50% ⇒ 字面同形即几何正圆,不依赖数值解析',
  )
  assert.deepEqual(
    b9(`const s = StyleSheet.create({\n  fab: {\n    width: rnGeometry.fabBox,\n    height: rnGeometry.fabBox,\n    borderRadius: rnGeometry.fabBox / 2,\n  },\n})`),
    [],
    '`<具名档> / 2` 是同一关系的另一种写法,同样不得判红',
  )
  assert.equal(
    b9(`const s = StyleSheet.create({\n  card: {\n    width: 320,\n    height: 120,\n    borderRadius: 28,\n  },\n})`).length,
    1,
    '非正方盒的 28 仍是 B9',
  )
  assert.equal(
    b9(`const s = StyleSheet.create({\n  card: {\n    width: 320,\n    height: 120,\n    borderRadius: 9999,\n  },\n})`).length,
    1,
    '非正方盒的 9999 仍是 B9',
  )
  assert.equal(
    b9(`const s = StyleSheet.create({\n  fab: {\n    width: WIDTH,\n    height: WIDTH,\n    borderRadius: 28,\n  },\n})`).length,
    1,
    '边长来自变量且无单源 ⇒ 解析不出等值关系,不豁免',
  )
})
