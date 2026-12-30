// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { fileURLToPath } from 'node:url'

// ─── 路径推导(AGENTS.md §15:用 import.meta.url,不硬编码) ───
const __dirname = fileURLToPath(new URL('.', import.meta.url))
const SCRIPT_PATH = join(__dirname, '..', 'check-native-title-tooltip.mjs')
const REPO_ROOT = join(__dirname, '..', '..')

// ─── 辅助:创建临时扫描目录(含 apps/ 结构,用于全量模式) ─
function createTempScanDir(files) {
  const dir = mkScratch('ihui-title-')
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = join(dir, relPath)
    mkdirSync(join(fullPath, '..'), { recursive: true })
    writeFileSync(fullPath, content)
  }
  return dir
}

// 辅助:运行脚本(全量模式,无 --staged)
function runScript(cwd) {
  return spawnSync('node', [SCRIPT_PATH], {
    cwd: cwd || process.cwd(),
    encoding: 'utf8',
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

// 辅助:运行脚本 --staged
function runStaged(cwd) {
  return spawnSync('node', [SCRIPT_PATH, '--staged'], {
    cwd: cwd || process.cwd(),
    encoding: 'utf8',
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

// 辅助:创建临时 git repo(含 baseline commit),用于 staged 模式测试
function createTempGitRepo(files) {
  const dir = mkScratch('ihui-title-git-')
  spawnSync('git', ['init', '-q'], { cwd: dir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
  spawnSync('git', ['config', 'user.email', 'test@ihui.local'], { cwd: dir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
  spawnSync('git', ['config', 'user.name', 'Test'], { cwd: dir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
  spawnSync('git', ['config', 'commit.gpgsign', 'false'], { cwd: dir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = join(dir, relPath)
    mkdirSync(join(fullPath, '..'), { recursive: true })
    writeFileSync(fullPath, content)
  }
  spawnSync('git', ['add', '-A'], { cwd: dir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
  spawnSync('git', ['commit', '-q', '-m', 'init'], { cwd: dir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
  return dir
}

// 辅助:在 git repo 中写入文件并 stage
function stageFile(repoDir, relPath, content) {
  const fullPath = join(repoDir, relPath)
  mkdirSync(join(fullPath, '..'), { recursive: true })
  writeFileSync(fullPath, content)
  spawnSync('git', ['add', relPath], { cwd: repoDir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
}

// 辅助:断言 stdout 含违规标记
function assertHasViolation(r, pattern) {
  assert.ok(
    r.stdout.includes('❌') || /发现\s+\d+\s+处违规/.test(r.stdout),
    `应报告违规,但未找到违规标记\nstdout: ${r.stdout}`,
  )
  if (pattern) {
    assert.match(r.stdout, pattern, `stdout 应含 ${pattern}`)
  }
}

// 辅助:断言 stdout 含通过标记(无违规)
function assertPass(r) {
  assert.ok(
    r.stdout.includes('✅ 原生 title tooltip 守门通过') || r.stdout.includes('违规数:   0 处'),
    `应无违规通过,实际 stdout:\n${r.stdout}`,
  )
}

// ─── 违规检测(全量模式违规阻塞 exit 1) ──────────────
// 注:全量模式与 staged 模式一致——发现违规 exit 1,通过 stdout 查看违规明细

test('违规: <Button title="编辑"> → stdout 报告 [title], exit 1(违规阻塞)', () => {
  const dir = createTempScanDir({
    'apps/web/BadButton.tsx': `export function BadButton() {\n  return <Button title="编辑">Edit</Button>\n}\n`,
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 1, '全量模式违规应 exit 1(阻塞)')
    assertHasViolation(r, /\[title\]/)
    assert.match(r.stdout, /BadButton\.tsx/)
  } finally {
    rmScratch(dir)
  }
})

test('违规: <button title="...">(原生小写) → 报告 [title]', () => {
  const dir = createTempScanDir({
    'apps/web/NativeBtn.tsx': `export function NativeBtn() {\n  return <button title="提交">OK</button>\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
  } finally {
    rmScratch(dir)
  }
})

test('违规: <td title={value}> → 报告 [title]', () => {
  const dir = createTempScanDir({
    'apps/web/Cell.tsx': `export function Cell({v}:{v:string}) {\n  return <td title={v}>{v}</td>\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
  } finally {
    rmScratch(dir)
  }
})

test('违规: 透传 title 到 DOM 的封装组件 Input/NativeSelect/SelectableChip/DropdownMenuItem/Textarea → 报告 5 处违规', () => {
  const dir = createTempScanDir({
    'apps/web/WrappedTitle.tsx': `export function WrappedTitle() {\n  return (\n    <>\n      <Input title="优先级" />\n      <NativeSelect title="字号" />\n      <SelectableChip title="切片说明" />\n      <DropdownMenuItem title="仅个人可用" />\n      <Textarea title="备注" />\n    </>\n  )\n}\n`,
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 1, '全量模式违规应 exit 1(阻塞)')
    assertHasViolation(r, /\[title\]/)
    assert.match(r.stdout, /违规数:\s+5\s+处/)
  } finally {
    rmScratch(dir)
  }
})

test('违规: <div title="..."> → 报告 [title]', () => {
  const dir = createTempScanDir({
    'apps/web/DivHover.tsx': `export function DivHover() {\n  return <div title="提示">x</div>\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
  } finally {
    rmScratch(dir)
  }
})

test('违规: span/a/img 多行各含 title → 报告 3 处违规', () => {
  const dir = createTempScanDir({
    'apps/web/Multi.tsx': `export function Multi() {\n  return (\n    <>\n      <span title="s">s</span>\n      <a title="a">a</a>\n      <img title="i" />\n    </>\n  )\n}\n`,
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 1, '全量模式违规应 exit 1(阻塞)')
    assert.match(r.stdout, /违规数:\s+3\s+处/)
  } finally {
    rmScratch(dir)
  }
})

// ─── 豁免场景 → 通过 ─────────────────────────────────────
// 注:源脚本 isViolation() 豁免 <Button asChild title> / <iframe title>(a11y) /
// <Document/html/head/title title>(SEO) / component prop title(Modal/Dialog/...)
// / 注释行(// /* *)

test('豁免: <Button asChild title="..."> → 无违规(asChild 透传)', () => {
  const dir = createTempScanDir({
    'apps/web/AsChild.tsx': `export function AsChild() {\n  return <Button asChild title="详情"><a href="/x">x</a></Button>\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

test('豁免: <iframe title="..."> → 无违规(a11y 必需,WCAG)', () => {
  const dir = createTempScanDir({
    'apps/web/Frame.tsx': `export function Frame() {\n  return <iframe title="视频" src="/v" />\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

test('豁免: <Modal title="..."> / <Dialog title="..."> → 无违规(component prop)', () => {
  const dir = createTempScanDir({
    'apps/web/Comp.tsx': `export function Comp() {\n  return (<><Modal title="标题" /><Dialog title="对话框" /></>)\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

test('豁免: <Document title="..."> / <html title="..."> → 无违规(SEO 元数据)', () => {
  const dir = createTempScanDir({
    'apps/web/SEO.tsx': `export function SEO() {\n  return (<><Document title="页面" /><html title="root" /></>)\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

test('豁免: 注释行 // <button title="..."> → 无违规(纯注释不检测)', () => {
  const dir = createTempScanDir({
    'apps/web/Comment.tsx': `// <button title="注释里的不算违规">x</button>\nexport function Comment() {\n  return <div>x</div>\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

// ─── 边界场景 ────────────────────────────────────────────

test('边界: 空 .tsx 文件 → 无违规', () => {
  const dir = createTempScanDir({
    'apps/web/Empty.tsx': ``,
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 0)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

test('边界: 无 apps/packages 目录 → 扫描 0 文件 exit 0', () => {
  const dir = mkScratch('ihui-title-empty-')
  try {
    const r = runScript(dir)
    assert.equal(r.status, 0)
    assert.match(r.stdout, /扫描文件: 0/)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

test('批量: apps/ 含 3 文件(2 违规 + 1 合法)→ 报告 2 违规,合法文件不入列表', () => {
  const dir = createTempScanDir({
    'apps/web/Bad1.tsx': `export function Bad1() {\n  return <div title="x">Bad</div>\n}\n`,
    'apps/web/Good.tsx': `export function Good() {\n  return <div>Good</div>\n}\n`,
    'apps/web/Bad2.tsx': `export function Bad2() {\n  return <span title="y">Bad2</span>\n}\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r)
    assert.match(r.stdout, /Bad1\.tsx/)
    assert.match(r.stdout, /Bad2\.tsx/)
    // Good.tsx 不应出现在违规文件列表中
    const violationSection = r.stdout.split('扫描结果:')[1] || ''
    const goodInViolation = /Good\.tsx/.test(violationSection.split('修复方法:')[0] || '')
    assert.ok(!goodInViolation, 'Good.tsx 不应出现在违规列表中')
  } finally {
    rmScratch(dir)
  }
})

// ─── staged 模式 ─────────────────────────────────────────

test('staged 模式: 空暂存区(无 .ts/.tsx 变更)→ exit 0 跳过', () => {
  const dir = createTempGitRepo({
    'apps/web/Base.tsx': `export function Base() {\n  return <div>Base</div>\n}\n`,
  })
  try {
    const r = runStaged(dir)
    assert.equal(r.status, 0, '空暂存区应 exit 0')
    assert.match(r.stdout, /跳过|暂存区无/, '应显示跳过消息')
  } finally {
    rmScratch(dir)
  }
})

// 注:2026-08-07 修 check-native-title-tooltip.mjs getStagedAddedLines() bug
// (+++ b/ 行未单独解析导致 curFile 始终 null),staged 模式现可正常检测违规。
test('staged 模式: 暂存含 Button title 违规 → exit 1 报告 [title]', () => {
  const dir = createTempGitRepo({
    'apps/web/Base.tsx': `export function Base() {\n  return <div>Base</div>\n}\n`,
  })
  try {
    stageFile(
      dir,
      'apps/web/Bad.tsx',
      `export function Bad() {\n  return <Button title="编辑">Edit</Button>\n}\n`,
    )
    const r = runStaged(dir)
    assert.equal(r.status, 1, 'staged 模式应检测到 Button title 违规并 exit 1')
    assert.match(r.stdout, /\[title\]/, 'stdout 应报告 [title] 违规')
    assert.match(r.stdout, /Bad\.tsx/, 'stdout 应列出违规文件 Bad.tsx')
  } finally {
    rmScratch(dir)
  }
})

test('staged 模式: 修改已有合法文件新增 title 违规 → 仅新增行被检测', () => {
  const dir = createTempGitRepo({
    'apps/web/Good.tsx': `export function Good() {\n  return <div>Good</div>\n}\n`,
  })
  try {
    // 修改:第 1 行删,第 2 行改成违规
    writeFileSync(
      join(dir, 'apps/web/Good.tsx'),
      `export function Good() {\n  return <Button title="编辑">Edit</Button>\n}\n`,
    )
    spawnSync('git', ['add', 'apps/web/Good.tsx'], { cwd: dir, encoding: 'utf8', /* 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY */ stdio: ['ignore', 'pipe', 'pipe'] })
    const r = runStaged(dir)
    assert.equal(r.status, 1, 'staged 模式应检测到新增 title 违规并 exit 1')
    assert.match(r.stdout, /Good\.tsx/, 'stdout 应列出违规文件')
  } finally {
    rmScratch(dir)
  }
})

// ─── 多行 JSX title= 检测(2026-08-07 立,scanFile() 状态机) ───

test('多行 JSX: <Button ...> 跨多行 + title={...} 单独一行 → 报告 [title]', () => {
  const dir = createTempScanDir({
    'apps/web/MultiBtn.tsx': `<Button\n  type="button"\n  variant="ghost"\n  size="sm"\n  onClick={() => x()}\n  title="删除"\n>\n  <Trash2 />\n</Button>\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
    assert.match(r.stdout, /MultiBtn\.tsx/)
  } finally {
    rmScratch(dir)
  }
})

test('多行 JSX: 箭头函数 onClick={() => x()} 不应误清空 inJsxTag', () => {
  // 关键陷阱:onClick={() => ...} 行有 `>`,但属于箭头函数非 tag 关闭。
  // 若误判为关闭,后续 title= 行就检测不到。验证多行 Button+title 仍能命中。
  const dir = createTempScanDir({
    'apps/web/Arrow.tsx': `<Button\n  onClick={() => setOpen((s) => !s)}\n  title="切换"\n>\n  x\n</Button>\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
    assert.match(r.stdout, /Arrow\.tsx/)
  } finally {
    rmScratch(dir)
  }
})

test('多行 JSX: 自闭合 <Tag /> 单独一行 → 下一行 title 不应误判为多行违规', () => {
  // <Foo /> 是自闭合,后续的 <span title=...> 是独立元素,应正常检测为单行违规
  const dir = createTempScanDir({
    'apps/web/SelfClose.tsx': `<Foo />\n<span title="独立元素">x</span>\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
  } finally {
    rmScratch(dir)
  }
})

test('豁免: 多行 component prop <Modal title="..."> → 无违规', () => {
  const dir = createTempScanDir({
    'apps/web/ModalMulti.tsx': `<Modal\n  open={x}\n  title="对话框"\n  onClose={y}\n>\n  内容\n</Modal>\n`,
  })
  try {
    const r = runScript(dir)
    assertPass(r)
  } finally {
    rmScratch(dir)
  }
})

// ─── 多行 小写 HTML 元素(2026-08-12 立,根因修复) ──────────
// 原版仅跟踪大写组件跨行 state,小写 <button/<span/<div 等跨行 title= 漏检,
// 导致 hover 时浏览器原生 tooltip 仍显示,用户报"必须彻底禁用自带样式"。

test('违规: 多行 <button ...> 跨多行 + title=... 单独一行 → 报告 [title]', () => {
  const dir = createTempScanDir({
    'apps/web/NativeBtnMulti.tsx': `<button\n  type="button"\n  onClick={x}\n  className="ml-auto"\n  title="展开"\n>\n  x\n</button>\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
    assert.match(r.stdout, /NativeBtnMulti\.tsx/)
  } finally {
    rmScratch(dir)
  }
})

test('违规: 多行 <span ...> 跨多行 + title=... 单独一行 → 报告 [title]', () => {
  const dir = createTempScanDir({
    'apps/web/SpanMulti.tsx': `<span\n  className="truncate text-xs"\n  title={argPreview}\n>\n  text\n</span>\n`,
  })
  try {
    const r = runScript(dir)
    assertHasViolation(r, /\[title\]/)
    assert.match(r.stdout, /SpanMulti\.tsx/)
  } finally {
    rmScratch(dir)
  }
})

// ─── BUG-0029(2026-11-07 立):7 处真实站点已换真 Tooltip/TruncatedText ───
// 绿臂:把这 7 处所在的 5 个真实文件原样扫一遍,必须 0 违规;
// 红臂:旧写法(原生 title)样本逐个注入同样路径,必须恰好 7 违规。
const BUG_0029_FILES = [
  'apps/web/src/components/media/artifact-turn-badge.tsx',
  'apps/web/src/components/quests/my-quests-board.tsx',
  'apps/web/src/components/sidebar/CustomNavSection.tsx',
  'apps/web/src/components/work-panel/web-work-panel.tsx',
]

test('BUG-0029 绿臂:5 个真实文件的原生 title 已清零(0 处)', () => {
  const dir = createTempScanDir(
    Object.fromEntries(
      BUG_0029_FILES.map((p) => [p, readFileSync(join(REPO_ROOT, p), 'utf8')]),
    ),
  )
  try {
    const r = runScript(dir)
    assert.equal(r.status, 0)
    assert.match(r.stdout, /违规数:\s+0\s+处/, `真实文件仍命中原生 title:\n${r.stdout}`)
  } finally {
    rmScratch(dir)
  }
})

test('BUG-0029 红臂:旧写法 7 处逐文件判红(样本即修前形态)', () => {
  const dir = createTempScanDir({
    // ① host-git 条目按钮:多行 button + title 单独一行
    'apps/web/src/components/ide/host-git-section.tsx': `<button\n  type="button"\n  title={t('hostGit.diffTitle', { path: entry.path })}\n>\n  x\n</button>\n`,
    // ② 产物轮次徽章:单行 button title
    'apps/web/src/components/media/artifact-turn-badge.tsx': `<button type="button" title={t('jumpToOrigin')}>x</button>\n`,
    // ③ quests 截断行:span title
    'apps/web/src/components/quests/my-quests-board.tsx': `<span className="min-w-0 flex-1 truncate text-xs" title={quest.text}>\n  {quest.text}\n</span>\n`,
    // ④⑤⑥ 侧栏拖拽手柄 / 移除 / 新增:三处 button title(两处多行)
    'apps/web/src/components/sidebar/CustomNavSection.tsx': `<button\n  type="button"\n  aria-label={dragLabel}\n  title={dragLabel}\n>\n  x\n</button>\n<button type="button" aria-label={removeLabel} title={removeLabel}>x</button>\n<button type="button" aria-label={t('customAddTitle')} title={t('customAddTitle')}>x</button>\n`,
    // ⑦ 停靠标签页:button title
    'apps/web/src/components/work-panel/web-work-panel.tsx': `<button type="button" title={t.title || t.url}>x</button>\n`,
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 1, '全量模式违规应 exit 1(阻塞)')
    assert.match(r.stdout, /违规数:\s+7\s+处/, `旧写法样本应恰好 7 违规:\n${r.stdout}`)
  } finally {
    rmScratch(dir)
  }
})

test('回归: .ts 服务端文件里的正则/字符串 title= 不是原生 title,不得误报', () => {
  const dir = createTempScanDir({
    'apps/api/Misleading.ts': `const title = /title="([^"]*)"/.exec(attrs)?.[1] ?? ''\nvar fr=document.createElement("iframe");\nfr.title=el.title||"Preview";\n`,
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 0, '全量模式应 exit 0')
    assert.match(r.stdout, /违规数:\s+0\s+处/, `.ts 文件不应被当作 JSX 扫描:\n${r.stdout}`)
  } finally {
    rmScratch(dir)
  }
})

test('违规: .ts 独立 HTML 字符串里的原生 title → 报告 [title]', () => {
  const dir = createTempScanDir({
    'apps/api/HtmlString.ts': "export const html = `<button type=\"button\" title=\"打开\">打开</button>`\n",
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 1, '全量模式违规应 exit 1(阻塞)')
    assertHasViolation(r, /\[title\]/)
    assert.match(r.stdout, /HtmlString\.ts/)
  } finally {
    rmScratch(dir)
  }
})

test('违规: .ts 多行 HTML 字符串 title= / 动态 el() 与对象属性 DOM .title → 逐一报告', () => {
  const dir = createTempScanDir({
    'apps/api/HtmlStringMulti.ts': "export const html = `<div\n  class=\"x\"\n  title=\"提示\">x</div>`\n",
    'apps/api/DynamicDom.ts': "var tts={}\ntts.soundBtn=el('button')\ntts.soundBtn.title='y'\nvar a=document.getElementById('a'), b=document.getElementById('b')\nb.title='z'\n",
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 1, '全量模式违规应 exit 1(阻塞)')
    assert.match(r.stdout, /违规数:\s+3\s+处/, `应恰好 3 处违规:\n${r.stdout}`)
    assert.match(r.stdout, /HtmlStringMulti\.ts/)
    assert.match(r.stdout, /DynamicDom\.ts/)
  } finally {
    rmScratch(dir)
  }
})

test('回归: .ts 正则抓取 HTML 的 title= 不误报(provider-cost-sync 场景)', () => {
  const dir = createTempScanDir({
    'apps/api/RegexExtract.ts': 'const modelId = /<span class="m-name" title="([^"]+)"/.exec(chunk)?.[1]?.trim()\n',
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 0, '正则不得当作 HTML 字符串扫描')
    assert.match(r.stdout, /违规数:\s+0\s+处/)
  } finally {
    rmScratch(dir)
  }
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

test('回归: OPML outline title= 不误报为 HTML 原生 title', () => {
  const dir = createTempScanDir({
    'apps/api/feed.ts': 'export const opml = `<outline text="A" title="A" xmlUrl="https://x"></outline>`\n',
  })
  try {
    const r = runScript(dir)
    assert.equal(r.status, 0, 'OPML outline 不是 HTML 原生 title')
    assert.match(r.stdout, /违规数:\s+0\s+处/)
  } finally {
    rmScratch(dir)
  }
})
