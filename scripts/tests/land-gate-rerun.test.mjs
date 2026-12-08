// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像测试:scripts/lib/land-gate-rerun.mjs + object-space-land.mjs 的头注④接线(G-113)。
// 票面钉的两格:**判据真跑**(桩臂必须真被 spawn,用 marker 文件记账证明)、
// **失败臂变红**(stub rc=1 ⇒ verdict=1;e2e  ⇒ 落地器 exit 1 且 HEAD 已推进 = 不回滚)。
// 端到端一律 spawn CLI 打临时仓(§22c);git 写操作只发生在 scratch-dir 的临时仓内。

import { execFileSync, spawnSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  parseGateRegistry,
  extractEntryFields,
  selectAffectedGates,
  scanDuplicateDefinitions,
  rerunAffectedGates,
  countUntriggered,
  orderForRerunBudget,
  planRerunBudget,
} from '../lib/land-gate-rerun.mjs'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { resolveGitBin } from '../lib/gitdir.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const TOOL = join(HERE, '..', 'object-space-land.mjs')
const UNION_TOOL = join(HERE, '..', 'union-converge.mjs')
const GIT = resolveGitBin() || 'git'
// stdio 显式写在调用点(不进 runOpts 底座):门 193 第 3 条只认「该次调用 options 内的 stdio 属性名」,
// 而 `{ ...runOpts }` 这种 spread 形态读不出属性名 ⇒ 判「options 内无 stdio 属性名」(2026-10-25 实测存量红)。
// 值只有这一处(底座里已删),不产生第二份真相。
const runOpts = { encoding: 'utf8', windowsHide: true, timeout: 60_000, maxBuffer: 64 << 20 }
const runGit = (dir, args) =>
  execFileSync(GIT, ['-c', 'safe.directory=*', '-c', 'user.email=t@e2e.local', '-c', 'user.name=e2e', '-c', 'core.autocrlf=false', '-C', dir, ...args], { ...runOpts, stdio: ['ignore', 'pipe', 'pipe'] })

function makeRepo(t) {
  const dir = mkScratch('lgr-')
  t.after(() => rmScratch(dir))
  runGit(dir, ['init', '-q'])
  writeFileSync(join(dir, 'a.txt'), 'v1\n')
  runGit(dir, ['add', '-A'])
  runGit(dir, ['commit', '-q', '-m', 'init'])
  return dir
}

/** 桩门体:把收到的 argv 记进 marker,按 STUB_RC 退出(只仿传输,不仿判据,与门 98 桩契约同形)。 */
const STUB_SRC = `
import { writeFileSync } from 'node:fs'
if (process.env.STUB_MARKER) writeFileSync(process.env.STUB_MARKER, process.argv.slice(2).join(' '))
process.exit(Number(process.env.STUB_RC ?? '0'))
`
function writeStub(dir, name) {
  const p = join(dir, name)
  writeFileSync(p, STUB_SRC)
  return p
}

// ── T1 注册表解析:合成文本(多行条目/单行紧凑条目/双引号 id/注释里的花括号与引号) ──
test('T1 parseGateRegistry:三种书写形态都认,注释里的花括号不骗过扫描器', () => {
  const text = `
const checks = [
  // 注释里有 { 花括号 } 和 '引号',扫描器不得在这里失配
  {
    id: '35',
    label: '🐍 mypy 类型检查(防 ai-service Python 类型回退)',
    script: 'check-mypy.mjs',
    args: [],
    mode: 'blocking',
    onFailHint: ['', "  💡 hint with {braces} and 'quote'", ''].join('\\n'),
  },
  { id: '207', label: 'x', script: 'check-agents-doc-size.mjs', args: ['--foo'], mode: 'blocking', skipEnv: 'HUSKY_SKIP_AGENTS_DOC_SIZE', stagedTriggers: ['AGENTS.md'] },
  {
    id: "9",
    script: "check-dbl.mjs",
    mode: "warn",
    fullFaceArgs: ["--full-face"],
    stagedTriggers: ["apps/web/"],
  },
]
`
  const { entries, error } = parseGateRegistry(text)
  assert.equal(error, null)
  assert.equal(entries.length, 3)
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]))
  assert.equal(byId['35'].script, 'check-mypy.mjs')
  assert.deepEqual(byId['35'].stagedTriggers, [])
  assert.deepEqual(byId['207'].stagedTriggers, ['AGENTS.md'])
  assert.deepEqual(byId['207'].args, ['--foo'])
  assert.deepEqual(byId['9'].fullFaceArgs, ['--full-face'])
  assert.equal(byId['207'].skipEnv, 'HUSKY_SKIP_AGENTS_DOC_SIZE')
  assert.equal(byId['9'].mode, 'warn') // 双引号形态不得隐身(gate-registry-insert 头注②的教训)
})

// ── T2 形状锁:真注册表(本仓 HEAD 面取材由调用方给文本)能解析出门 35/207 ──
test('T2 parseGateRegistry:真 guardian-runner 的门 35/207 条目按字段解析出来', () => {
  const text = readFileSync(join(HERE, '..', 'guardian-runner.mjs'), 'utf8')
  const { entries, error } = parseGateRegistry(text)
  assert.equal(error, null)
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]))
  assert.ok(byId['35'], '门 35(mypy)必须在解析结果里')
  assert.equal(byId['35'].script, 'check-mypy.mjs')
  assert.ok(byId['207'], '门 207(AGENTS.md 体积)必须在解析结果里')
  assert.deepEqual(byId['207'].stagedTriggers, ['AGENTS.md'])
  assert.equal(byId['207'].mode, 'blocking')
  assert.ok(byId['47'], '门 47(水印覆盖)必须在解析结果里')
  assert.deepEqual(
    byId['47'].fullFaceArgs,
    ['--full-face'],
    '门 47 声明了"无隐式面"⇒ 复跑通道必须把它读出来并补面旗,否则原地复跑只能 rc=2 未判定',
  )
  assert.ok(entries.length > 100, `条目数应覆盖全注册表(实测 ${entries.length})`)
})

// ── T3 路径→门映射 ──
test('T3 selectAffectedGates:触发前缀/glob 命中入选;恒跑门与 info 门不入列', () => {
  const entries = [
    { id: '35', script: 'check-mypy.mjs', mode: 'blocking', args: [], stagedTriggers: [] },
    { id: '207', script: 'check-agents-doc-size.mjs', mode: 'blocking', args: [], stagedTriggers: ['AGENTS.md'] },
    { id: '9', script: 'a.mjs', mode: 'warn', args: [], stagedTriggers: ['apps/web/'] },
    { id: '97', script: 'g.mjs', mode: 'blocking', args: [], stagedTriggers: ['apps/**/status*.tsx'] },
    { id: '100', script: 'i.mjs', mode: 'info', args: [], stagedTriggers: ['apps/'] },
  ]
  const sel = (paths) => selectAffectedGates(paths, entries).map((e) => e.id)
  assert.deepEqual(sel(['apps/web/src/x.ts']), ['9'])
  assert.deepEqual(sel(['AGENTS.md']), ['207'])
  assert.deepEqual(sel(['apps/mobile-rn/src/statusbar.tsx']), ['97']) // glob 档
  assert.ok(!sel(['apps/web/a.ts']).includes('100')) // info 门不入选
  assert.ok(!sel(['apps/ai-service/app/x.py']).includes('35')) // 恒跑门不是"路径受影响"
})

// ── T4 同名函数族简单判据(f57e0c9983 那一型) ──
test('T4 scanDuplicateDefinitions:顶层同名命中,嵌套/注释不算,ts 臂同形', () => {
  const py = [
    'def handle(x):',
    '    return x',
    'class Box:',
    '    def handle(self):',
    '        pass',
    "# def handle(: 注释行不算",
    'def handle(y):',
    '    return y',
  ].join('\n')
  const d = scanDuplicateDefinitions(py, '.py')
  assert.equal(d.length, 1)
  assert.equal(d[0].name, 'handle')
  assert.equal(d[0].lines.length, 2) // 只数顶层那两次;类内同名不算
  assert.deepEqual(scanDuplicateDefinitions('def one(x):\n    pass\n', '.py'), [])

  const ts = [
    'export function fmt(a) {',
    '  return a',
    '}',
    'export const tick = () => 1',
    'export function fmt(b) {',
    '  return b',
    '}',
    'export const tick = () => 2',
  ].join('\n')
  // 夹具里的同名声明不是定义(模板串/普通字符串):2026-10-25 实测过的假红型
  const fixtureTs = [
    "const SAMPLE = `import x from 'y'",
    'export function Dialog() {',
    '  return null',
    '}`',
    'const S2 = "export function Dialog() {"',
    'export function Dialog() { return 1 }',
  ].join('\n')
  assert.deepEqual(
    scanDuplicateDefinitions(fixtureTs, '.ts'),
    [],
    '字符串/模板串里的同名声明不得算第二份定义',
  )
  const names = scanDuplicateDefinitions(ts, '.ts').map((x) => x.name).sort()
  assert.deepEqual(names, ['fmt', 'tick'])

  // 2026-11-01 实测误伤面:TS 重载族(签名不带体、实现带体且排在最后)不是"重复定义"。
  // 真发现来自落地器自己的复跑:apps/miniapp-taro/src/rn-compat/primitives.tsx 的 View 族
  // 被这臂喊成三份 ⇒ 防御臂对合法语法狼来了,真双份反而没人信它。
  const overloads = [
    'export function View(props: RNBaseProps): ReactElement',
    'export function View(props: RNCompatProps): ReactElement',
    'export function View(props: RNCompatProps) {',
    '  return null',
    '}',
  ].join('\n')
  assert.deepEqual(
    scanDuplicateDefinitions(overloads, '.tsx'),
    [],
    '重载族(2 签名 + 1 实现)不得判成重复定义',
  )
  // 反向牙一:签名照旧,但混进第二份带体实现(旁路合并把两侧实现一起送进 HEAD 那一型)⇒ 必须翻红
  assert.equal(
    scanDuplicateDefinitions(
      `${overloads}\nexport function View(props: RNCompatProps) {\n  return null\n}`,
      '.tsx',
    ).length,
    1,
    '两份带体实现必须判重',
  )
  // 反向牙二:只有签名没有实现 ⇒ 不是合法重载族,照旧判重
  assert.equal(
    scanDuplicateDefinitions('export function Q(a): X\nexport function Q(b): X', '.ts').length,
    1,
  )
  // 反向牙三:实现排在签名之前 ⇒ 重载顺序非法,照旧判重
  assert.equal(
    scanDuplicateDefinitions('export function Z() {\n}\nexport function Z(): X', '.ts').length,
    1,
  )
  // 反向牙四:豁免只对 function 档开 —— const 同名两枚,哪怕一枚以 `{` 收尾也照旧判重
  assert.equal(scanDuplicateDefinitions('export const k = 5\nexport const k = {', '.ts').length, 1)
})

// ── T5 失败臂变红:落地面自带重复定义 ⇒ verdict=1(判 HEAD 面,不读工作树) ──
test('T5 rerunAffectedGates:落地面重复定义 ⇒ dupdef 臂红,verdict=1', (t) => {
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'bad.py'), 'def f(x):\n    return x\ndef f(y):\n    return y\n')
  runGit(dir, ['add', '-A'])
  runGit(dir, ['commit', '-q', '-m', 'landed dup family'])
  const res = rerunAffectedGates({ root: dir, paths: ['bad.py'], env: {} })
  assert.equal(res.verdict, 1)
  assert.equal(res.dupFindings.length, 1)
  assert.equal(res.dupFindings[0].name, 'f')
  assert.ok(res.failed.some((f) => f.kind === 'dupdef'))
})

// ── T6 判据真跑:桩臂真被 spawn(argv 记账),rc 三态分流 ──
test('T6 rerunAffectedGates:mypy 桩被真跑(argv 记账),rc=1/2/0 分别落 failed/undetermined/ran', (t) => {
  const dir = makeRepo(t)
  const stub = writeStub(dir, 'stub-mypy.mjs')
  const marker = join(dir, 'marker.txt')
  const run = (rc) =>
    rerunAffectedGates({
      root: dir,
      paths: ['x.py'],
      env: { LAND_GATE_RERUN_MYPY: stub, STUB_RC: String(rc), STUB_MARKER: marker },
    })
  const r1 = run(1)
  assert.ok(existsSync(marker), '桩没被 spawn ⇒ "判据真跑"这一格就是假的')
  assert.equal(r1.verdict, 1)
  assert.ok(r1.failed.some((f) => f.kind === 'mypy'))
  const r2 = run(2)
  assert.equal(r2.verdict, 2)
  assert.ok(r2.undetermined.some((f) => f.kind === 'mypy'))
  const r0 = run(0)
  assert.equal(r0.verdict, 0)
  assert.ok(r0.ran.some((f) => f.kind === 'mypy'))
})

// ── T7 注册表映射端到端:桩注册表选门、桩门体 rc=1 ⇒ 红;warn 门红不改 verdict ──
test('T7 注册表臂:stagedTriggers 命中的门真被复跑;blocking rc=1 ⇒ verdict=1,warn ⇒ 只点名', (t) => {
  const dir = makeRepo(t)
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  const stubGate = join(dir, 'scripts', 'stub-gate.mjs')
  writeFileSync(stubGate, STUB_SRC)
  const reg = join(dir, 'stub-registry.txt')
  writeFileSync(
    reg,
    `const checks = [
  { id: '900', label: 'stub blocking', script: 'stub-gate.mjs', args: ['--keep'], mode: 'blocking', stagedTriggers: ['pkg/'] },
  { id: '901', label: 'stub warn', script: 'stub-gate.mjs', args: [], mode: 'warn', stagedTriggers: ['pkg/'] },
  { id: '902', label: 'not affected', script: 'stub-gate.mjs', args: [], mode: 'blocking', stagedTriggers: ['other/'] },
]\n`,
  )
  const marker = join(dir, 'marker.txt')
  const res = rerunAffectedGates({
    root: dir,
    paths: ['pkg/readme.md'],
    env: { LAND_GATE_RERUN_REGISTRY: reg, STUB_RC: '1', STUB_MARKER: marker },
  })
  assert.equal(res.verdict, 1)
  assert.ok(res.failed.some((f) => f.kind === 'registry' && f.id === '900'))
  assert.ok(res.warnFailures.some((f) => f.id === '901'))
  assert.ok(!res.failed.some((f) => f.id === '902'))
  assert.ok(existsSync(marker), '注册表门没被 spawn ⇒ 映射就是纸上的')
  // 全绿档:rc=0 ⇒ verdict=0
  const ok = rerunAffectedGates({
    root: dir,
    paths: ['pkg/readme.md'],
    env: { LAND_GATE_RERUN_REGISTRY: reg, STUB_RC: '0', STUB_MARKER: marker },
  })
  assert.equal(ok.verdict, 0)
  assert.equal(ok.ran.filter((f) => f.kind === 'registry').length, 2)
})

// ── T7b 无隐式面的门:注册条目声明 fullFaceArgs ⇒ 复跑 argv 必须显式补面旗 ──
test('T7b fullFaceArgs:复跑 argv 补整面旗(否则门体只能 rc=2 未判定)', (t) => {
  const dir = makeRepo(t)
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  const stubGate = join(dir, 'scripts', 'stub-gate.mjs')
  writeFileSync(stubGate, STUB_SRC)
  const reg = join(dir, 'stub-registry.txt')
  writeFileSync(
    reg,
    `const checks = [
  { id: '903', label: 'stub full-face', script: 'stub-gate.mjs', args: ['--keep'], fullFaceArgs: ['--full-face'], mode: 'blocking', stagedTriggers: ['pkg/'] },
]\n`,
  )
  const marker = join(dir, 'marker.txt')
  const res = rerunAffectedGates({
    root: dir,
    paths: ['pkg/readme.md'],
    env: { LAND_GATE_RERUN_REGISTRY: reg, STUB_RC: '0', STUB_MARKER: marker },
  })
  assert.equal(res.verdict, 0)
  const argv = readFileSync(marker, 'utf8')
  assert.match(argv, /--keep/)
  assert.match(argv, /--full-face/)
})

// ── T8 换仓通道守卫:根不是本仓且没给桩 ⇒ 内置臂点名"未跑",不得静默读成绿 ──
test('T8 换仓通道:mypy/tsc/注册表臂点名未跑,verdict 仍 0(不是"跑过且绿"而是"本轮无判据可跑且已出声")', (t) => {
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'clean.py'), 'def only(x):\n    return x\n')
  runGit(dir, ['add', '-A'])
  runGit(dir, ['commit', '-q', '-m', 'clean'])
  const res = rerunAffectedGates({ root: dir, paths: ['clean.py'], env: {} })
  assert.equal(res.verdict, 0)
  assert.ok(res.notes.some((n) => n.includes('mypy 臂') && n.includes('未跑')))
  assert.ok(res.notes.some((n) => n.includes('注册表臂') && n.includes('未跑')))
})

// ── T9 应急出口:跳过必打留痕,不判红也不判绿 ──
test('T9 IHUI_LAND_SKIP_AFFECTED_GATES=1 ⇒ skipped,verdict=0', (t) => {
  const dir = makeRepo(t)
  const res = rerunAffectedGates({ root: dir, paths: ['bad.py'], env: { IHUI_LAND_SKIP_AFFECTED_GATES: '1' } })
  assert.equal(res.skipped, true)
  assert.equal(res.verdict, 0)
})

// ── T10 接线端到端:object-space-land 落地含重复定义族的 .py ⇒ exit 1、大声报数、**不回滚** ──
test('T10 e2e:落地器对 dupdef 失败臂 exit 1,而提交仍在 HEAD(不回滚,拒绝静默)', (t) => {
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'svc.py'), 'def handle(x):\n    return x\ndef handle(y):\n    return y\n')
  const before = runGit(dir, ['rev-parse', 'HEAD']).trim()
  const env = {
    ...process.env,
    LAND_ROOT: dir,
    LAND_PATHS: 'svc.py',
    LAND_MSG: 'test: 旁路落地一份带同名函数族的文件',
    IHUI_LAND_SKIP_WATERMARK: '1',
  }
  const r = spawnSync(process.execPath, [TOOL], { env, encoding: 'utf8', windowsHide: true, timeout: 180_000, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] })
  const after = runGit(dir, ['rev-parse', 'HEAD']).trim()
  assert.equal(r.status, 1, `期望 exit 1,实得 ${r.status}\n${r.stdout}\n${r.stderr}`)
  assert.notEqual(after, before, '落地是既成事实:失败臂不得回滚 HEAD')
  assert.match(`${r.stderr}${r.stdout}`, /重复定义/)
  assert.match(`${r.stderr}${r.stdout}`, /不回滚/)
})

// ── T11 接线端到端正向对照:干净落地面 ⇒ exit 0 且复跑臂出声 ──
test('T11 e2e:干净落地面 ⇒ exit 0,复跑段在 stdout 出声(失败臂变红由 T10 钉,两臂不同色才是有牙)', (t) => {
  const dir = makeRepo(t)
  writeFileSync(join(dir, 'svc.py'), 'def handle(x):\n    return x\n')
  const env = {
    ...process.env,
    LAND_ROOT: dir,
    LAND_PATHS: 'svc.py',
    LAND_MSG: 'test: 干净落地',
    IHUI_LAND_SKIP_WATERMARK: '1',
  }
  const r = spawnSync(process.execPath, [TOOL], { env, encoding: 'utf8', windowsHide: true, timeout: 180_000, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] })
  assert.equal(r.status, 0, `期望 exit 0,实得 ${r.status}\n${r.stdout}\n${r.stderr}`)
  assert.match(`${r.stdout}`, /✅ 落地后受影响判据复跑/)
})

// ── T12 形状锁:接线在位(§22c 的"接了没接"用源码面钉,防止 lib 装车而调用点漂开) ──
test('T12 形状锁:object-space-land 与 union-converge 两台旁路落地器的复跑档都在(2026-10-23 闭环)', () => {
  const src = readFileSync(TOOL, 'utf8')
  assert.match(src, /G-113,2026-10-23/)
  assert.match(src, /rerunAffectedGates\(\{ root, paths: paths\.concat\(removePaths\) \}\)/)
  assert.match(src, /IHUI_LAND_SKIP_AFFECTED_GATES/)
  const uc = readFileSync(UNION_TOOL, 'utf8')
  assert.match(uc, /import \{ rerunAffectedGates \} from '\.\/lib\/land-gate-rerun\.mjs'/)
  assert.match(uc, /rerunAffectedGates\(\{ root: ROOT, paths: \[\.\.\.new Set\(\[\.\.\.LIVE_DOCS, \.\.\.p\.tookTheirs\]\)\] \}\)/)
})

// ── T13 锚点档:声明了 rerunAnchor 的门,复跑必须带 --rev/--anchor ──
// 病根(2026-10-27 实测,同一枚被咬两次):门 98 落地**前**那跑是带树+锚点的(只拦本枚新增),
// 落地**后**的复跑档不带锚点 ⇒ HEAD 上 16 条存量被算成本枚新增,每次旁路落地都判红一次。
// 恒红的复跑臂只会逼人设 IHUI_LAND_SKIP_AFFECTED_GATES=1(§12e),所以两跑的口径必须一致。
test('T13 rerunAnchor 门以锚点档复跑;未声明的门不得被塞锚点', (t) => {
  const dir = makeRepo(t)
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  writeFileSync(join(dir, 'scripts', 'stub-gate.mjs'), STUB_SRC)
  const marker = join(dir, 'argv.txt')
  const regAnchored = join(dir, 'reg-anchor.txt')
  writeFileSync(
    regAnchored,
    `const checks = [
  { id: '908', label: 'stub anchored', script: 'stub-gate.mjs', args: [], mode: 'blocking', rerunAnchor: true, stagedTriggers: ['pkg/'] },
]\n`,
  )
  const env = { LAND_GATE_RERUN_REGISTRY: regAnchored, STUB_RC: '0', STUB_MARKER: marker }
  const res = rerunAffectedGates({ root: dir, paths: ['pkg/readme.md'], env })
  assert.equal(res.verdict, 0)
  const argv = readFileSync(marker, 'utf8')
  assert.match(argv, /--rev HEAD/, `锚点档必须指定被审面(实收:${argv})`)
  assert.match(argv, /--anchor HEAD\^/, `锚点必须是本枚的父,否则棘轮无基准(实收:${argv})`)

  // 反向对照:没声明能力的门不得被塞锚点(否则等于给所有门改了口径)
  const regPlain = join(dir, 'reg-plain.txt')
  writeFileSync(
    regPlain,
    `const checks = [
  { id: '909', label: 'stub plain', script: 'stub-gate.mjs', args: [], mode: 'blocking', stagedTriggers: ['pkg/'] },
]\n`,
  )
  rerunAffectedGates({ root: dir, paths: ['pkg/readme.md'], env: { ...env, LAND_GATE_RERUN_REGISTRY: regPlain } })
  const argv2 = readFileSync(marker, 'utf8')
  assert.ok(!argv2.includes('--rev'), `未声明 rerunAnchor 的门被塞了锚点:${argv2}`)

  // 真仓接线锁:门 98 在注册表里确实带了这个能力(不然改了机制而存量红照旧)
  const runner = readFileSync(join(HERE, '..', 'guardian-runner.mjs'), 'utf8')
  const e98 = runner.slice(
    runner.indexOf("script: 'check-dangling-local-imports.mjs'"),
    runner.indexOf("script: 'check-dangling-local-imports.mjs'") + 900,
  )
  assert.match(e98, /rerunAnchor:\s*true/, '注册表里没声明能力 ⇒ 本枚只是写了机制没装车')

  // 解析面单测:能力必须被读出来(真/缺省两态),且不依赖字段在条目里的书写次序
  const on = extractEntryFields("{ id: '8', script: 'a.mjs', rerunAnchor: true, mode: 'blocking' }")
  assert.equal(on.rerunAnchor, true, '解析器没读出 rerunAnchor ⇒ 装了等于没装')
  const off = extractEntryFields("{ id: '9', script: 'a.mjs', mode: 'blocking' }")
  assert.equal(off.rerunAnchor, false, '未声明的门必须读成 false,不得默认带锚点')
  // 注释里出现同名字样不得被当成声明(取材遮注释是同族事故的既有口径)
  const commented = extractEntryFields(
    "{ id: '10', script: 'a.mjs', mode: 'blocking' }\n// rerunAnchor: true 这是散文,不算声明\n",
  )
  assert.equal(commented.rerunAnchor, false, '注释里的散文被当成了能力声明')
})

// ── T14 臂 5 冲突标记自证(2026-11-01,MARKERS 票):常备跑 + argv 记账 + rc 三态分流 ──
test('T14 冲突标记自证臂:桩真被 spawn 且 argv 是 --rev HEAD;rc=1⇒verdict=1 / rc=2⇒verdict=2 / rc=0⇒ran', (t) => {
  const dir = makeRepo(t)
  const stub = writeStub(dir, 'stub-markers.mjs')
  const marker = join(dir, 'marker-markers.txt')
  const run = (rc) =>
    rerunAffectedGates({
      root: dir,
      paths: ['AGENTS.md'],
      env: { LAND_GATE_RERUN_CONFLICT_MARKERS: stub, STUB_RC: String(rc), STUB_MARKER: marker },
    })
  const r1 = run(1)
  assert.equal(readFileSync(marker, 'utf8'), '--rev HEAD', '自证臂必须判落地面(HEAD 树),不是工作区副本')
  assert.equal(r1.verdict, 1, '落地面还带着成对齐记 ⇒ 拒绝报绿')
  assert.ok(r1.failed.some((f) => f.kind === 'conflict-markers'))
  const r2 = run(2)
  assert.equal(r2.verdict, 2, '未判定不得读成通过')
  assert.ok(r2.undetermined.some((f) => f.kind === 'conflict-markers'))
  const r0 = run(0)
  assert.equal(r0.verdict, 0)
  assert.ok(r0.ran.some((f) => f.kind === 'conflict-markers'))
})

// ── T15 换仓通道下自证臂不得静默:没给桩 ⇒ 点名未跑,而不是跑过且绿 ──
test('T15 冲突标记自证臂:被审根不是本仓且未给桩 ⇒ 逐条点名未跑(与 mypy/tsc 同一保守向)', (t) => {
  const dir = makeRepo(t)
  const res = rerunAffectedGates({ root: dir, paths: ['AGENTS.md'], env: {} })
  assert.ok(res.notes.some((n) => n.includes('冲突标记自证臂') && n.includes('未跑')))
  assert.equal(res.ran.some((f) => f.kind === 'conflict-markers'), false, '没跑却记成 ran = 把没判写成判过')
})


// ── T16 覆盖面读数三档(第 68 项):"漏声明"与"结构性豁免"必须分开读 ──
test('T16 countUntriggered:漏声明 / 结构性豁免 / 两套声明并存 三档分离', () => {
  const entries = [
    { id: '1', script: 'a.mjs', mode: 'blocking', stagedTriggers: ['scripts/**'] },
    { id: '2', script: 'b.mjs', mode: 'warn', stagedTriggers: [] },
    { id: '3', script: 'c.mjs', mode: 'warn', stagedTriggers: [] },
    { id: '4', script: 'd.mjs', mode: 'info', stagedTriggers: [] },
    { id: '5', script: 'e.mjs', mode: 'warn', stagedTriggers: [], stagedTriggersOmitted: '判本机端口与时间窗口,提交内容无从触发' },
    { id: '6', script: 'f.mjs', mode: 'warn', stagedTriggers: [], stagedTriggersOmitted: '略' },
    { id: '7', script: 'g.mjs', mode: 'warn', stagedTriggers: ['scripts/**'], stagedTriggersOmitted: '判机器状态与提交内容无关的某个读数' },
  ]
  const u = countUntriggered(entries)
  assert.equal(u.judges, 6, 'info 门不入判据面')
  assert.equal(u.missing, 3, '空清单且无理由(2/3)/ 理由不足 10 字(6)⇒ 都算漏声明')
  assert.deepEqual(u.ids, ['2', '3', '6'])
  assert.equal(u.exempt, 1, '有 ≥10 字理由 ⇒ 结构性豁免单列')
  assert.deepEqual(u.exemptIds, ['5'])
  assert.match(u.exemptReasons[0], /^5:/)
  assert.equal(u.conflicting, 1, '同时声明 triggers 与 omitted 理由 ⇒ 两套声明并存')
})
test('T16b 真注册表:结构性豁免三枚都已写明理由,漏声明为 0', () => {
  const dir = dirname(fileURLToPath(import.meta.url))
  const text = readFileSync(join(dir, '..', 'guardian-runner.mjs'), 'utf8')
  // 2026-12-06 现读:runner 有两个门集 —— `checks`(提交通道)与 `pushGateChecks`(推送通道),
  // 280/325/326 三枚机器状态门已搬进推送集(推送档跑 warn)。只读 `checks` 会得到"豁免集为空"的假红。
  // 但两集合的漏声明口径不同:推送档射程由 pre-push 自带,不靠 stagedTriggers 声明 ⇒
  // "漏声明为 0"只对提交通道成立(推送集里的 T1/47p/IG 不声明 triggers 是对的)。
  const staged = parseGateRegistry(text)
  assert.equal(staged.error, null, '提交通道注册表必须可解析')
  const su = countUntriggered(staged.entries)
  assert.equal(su.missing, 0, `提交通道漏声明必须为 0,实得 ${JSON.stringify(su)}`)
  assert.deepEqual(su.exemptIds, [], '提交通道现有条目都显式声明了 stagedTriggers(结构性豁免只在推送通道)')
  const push = parseGateRegistry(text, 'pushGateChecks')
  assert.equal(push.error, null, '推送通道注册表必须可解析')
  const pu = countUntriggered(push.entries)
  assert.deepEqual(
    pu.exemptIds.sort(),
    ['280', '325', '326'],
    '三枚机器状态门必须带 stagedTriggersOmitted 理由(理由≥10 字才算交代)',
  )
  assert.ok(
    pu.exemptReasons.every((r) => r.length > 12),
    `理由不得写成"略":${JSON.stringify(pu.exemptReasons)}`,
  )
})

// ── T17 复跑预算排序(第 69 项):blocking 必须先占预算,不许被一串 warn 门挤掉 ──
test('T17 orderForRerunBudget:blocking 前置、同档保序、缺省 mode 按 blocking 算', () => {
  const l = (id, mode) => ({ id, script: `${id}.mjs`, ...(mode ? { mode } : {}) })
  const ordered = orderForRerunBudget([
    l('1', 'warn'),
    l('2', 'warn'),
    l('3', 'blocking'),
    l('4'),
    l('5', 'info'),
    l('6', 'blocking'),
  ])
  assert.deepEqual(
    ordered.map((x) => x.id),
    ['3', '4', '6', '1', '2', '5'],
    'blocking(含缺省)按注册表序在前,其余按注册表序在后;info 不在判据面但也不提前',
  )
  assert.equal(orderForRerunBudget([]).length, 0)
  assert.deepEqual(orderForRerunBudget(null), [])
})
// ── T18 道数预算分配(第 72 项):blocking 全跑,预算只压 warn ──
test('T18 planRerunBudget:blocking 超预算也全跑,延后集里不得出现 blocking', () => {
  const l = (id, mode) => ({ id, script: `${id}.mjs`, mode })
  const mk = (nb, nw) => [
    ...Array.from({ length: nb }, (_, i) => l(`b${i}`, 'blocking')),
    ...Array.from({ length: nw }, (_, i) => l(`w${i}`, 'warn')),
  ]
  // 现场形态(第 73 项):blocking 35 道 > cap 30 ⇒ 35 道全进批次,且 warn 仍拿到满额 30 个坑
  const many = planRerunBudget(mk(35, 45), 30)
  assert.equal(many.blockingCount, 35)
  assert.equal(many.warnSlots, 30, 'blocking 超 cap 时 warn 名额不得被压成 0(第 73 项立因)')
  assert.equal(many.run.length, 65, '批次 = blocking 全跑 + cap 个 warn 坑')
  assert.equal(many.run.filter((x) => x.mode === 'blocking').length, 35)
  assert.equal(many.deferred.length, 15)
  assert.equal(many.deferred.filter((x) => x.mode === 'blocking').length, 0, '延后集里出现 blocking = 不变量被破坏')

  // 极端档:blocking 84 道、cap 30 ⇒ warn 名额仍是 30 而不是 0(旧式 max(cap,blocking) 在这里把 warn 算成 0)
  const blast = planRerunBudget(mk(84, 12), 30)
  assert.equal(blast.warnSlots, 12)
  assert.equal(blast.run.length, 96, '12 道 warn 少于 cap ⇒ 一道都不延后')

  // 常态形态:blocking 10 + warn 25 ⇒ blocking 10 + warn 名额 30(只装得下 25),一道 warn 都不延后
  const few = planRerunBudget(mk(10, 25), 30)
  assert.equal(few.run.length, 35)
  assert.equal(few.run.filter((x) => x.mode === 'blocking').length, 10)
  assert.equal(few.deferred.length, 0, 'warn 总数小于名额 ⇒ 不许凭空延后')

  // 真正的延后档:blocking 10 + warn 40 ⇒ 30 个 warn 坑装不下,b 全跑、只延后 10 道 warn
  const over = planRerunBudget(mk(10, 40), 30)
  assert.equal(over.warnSlots, 30)
  assert.equal(over.run.length, 40)
  assert.equal(over.deferred.length, 10)
  assert.ok(over.deferred.every((x) => x.mode === 'warn'), '只许延后 warn')

  // cap=0 ⇒ warn 名额真为 0(此时打印的读数必须说 0,而不是说"不占坑")
  const zero = planRerunBudget(mk(2, 5), 0)
  assert.equal(zero.warnSlots, 0)
  assert.equal(zero.run.length, 2)
  assert.equal(zero.deferred.length, 5)

  // 缺省 mode 按 blocking 算(与注册表口径同一份)
  const dflt = planRerunBudget([{ id: 'x', script: 'x.mjs' }], 0)
  assert.equal(dflt.run.length, 1)
  assert.equal(dflt.blockingCount, 1)

  // 同档保序:blocking 内部、warn 内部都不得被重排
  assert.deepEqual(
    planRerunBudget([l('w1', 'warn'), l('b1', 'blocking'), l('b2', 'blocking'), l('w2', 'warn')], 4).run.map((x) => x.id),
    ['b1', 'b2', 'w1', 'w2'],
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
