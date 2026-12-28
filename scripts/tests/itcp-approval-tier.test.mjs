// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// O23 的锁：按 effectScope 分级审批的判据必须被测试钉住，不能只写在文档里。
//
// 台账原话是"`effectScope=workspace` 的写档没有分级"——分级不是"给所有写都加审批"
// （那会让 Agent 每写一个文件都卡一次），而是**按可撤销性分**：
//   可撤销（新增产物 / 草稿 / 临时目录 / 有 undo 的批量改）→ 免审批
//   不可撤销（覆盖既有内容 / 删除 / 对外发布 / 回滚）        → 必须审批
// 本测试把这条判据落在数据上：任何一条 workspace 写档都必须能归到上面两类之一，
// 归不进去就是"没分级"，当场红。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const REGISTRY = resolve(ROOT, 'protocol/itcp-registry.json')

const reg = JSON.parse(readFileSync(REGISTRY, 'utf8'))
const tools = reg.tools

const perm = (t) => t.permission ?? {}

// dangerous 档的拦截**不在 requiresApproval 轴**：`tool_contract.py` 头注已写明
// `run_command` / `write_file` 的契约就是 `requiresApproval: false`，危险档靠
// `dangerLevel: 'dangerous'` + 宿主 danger-gate 拦。本测试只钉"声明自洽"：
//   alwaysAsk=true ⇒ requiresApproval 必须也是 true（更强的闸不能挂在不存在的闸上）。
test('alwaysAsk 必须与 requiresApproval 同真', () => {
  const alwaysAsk = tools.filter((t) => perm(t).alwaysAsk === true)
  assert.ok(alwaysAsk.length > 0, '一枚 alwaysAsk 都没有，判据空转')
  for (const t of alwaysAsk) {
    assert.equal(
      perm(t).requiresApproval,
      true,
      `${t.name} alwaysAsk=true 但 requiresApproval 不是 true，两个闸自相矛盾`,
    )
  }
})

test('dangerous 档必须被标记出来（不让它静默混进普通写档）', () => {
  const dangerous = tools.filter((t) => perm(t).riskLevel === 'dangerous')
  assert.ok(dangerous.length > 0, '一枚 dangerous 都没有，判据空转')
  for (const t of dangerous) {
    assert.equal(t.dangerLevel, 'dangerous', `${t.name} permission 是 dangerous 但 dangerLevel 没标`)
  }
})

// `system` 这个档混了两种语义，必须分开判：
//   ① 改**我们自己服务端状态**（财务/自动化/GenApp 记录）→ 必须审批；
//   ② 操作**本机或外部世界的设备**（浏览器/剪贴板/调试器/终端）→ 由宿主 danger-gate 管，
//      不在这条契约轴上强制审批（否则 Agent 每点一次网页都要人批，工作流直接瘫痪）。
// 判据取 permissionKey 前缀：本机工具面的前缀是封闭集合，新增必须同笔登记到这里。
const HOST_TOOL_PREFIXES = ['browser.', 'clipboard.', 'debug.', 'term.']

test('写我们自己服务端状态必须 requiresApproval', () => {
  const sysWrite = tools.filter(
    (t) =>
      perm(t).effectScope === 'system' &&
      perm(t).riskLevel === 'write' &&
      !HOST_TOOL_PREFIXES.some((p) => String(perm(t).permissionKey ?? '').startsWith(p)),
  )
  assert.ok(sysWrite.length > 0, '没有服务端 system+write 档，判据空转')
  for (const t of sysWrite) {
    assert.equal(
      perm(t).requiresApproval,
      true,
      `${t.name}(${perm(t).permissionKey}) 写服务端状态却未 requiresApproval`,
    )
  }
})

test('本机工具面不得被误加 requiresApproval（否则每点一次网页都要人批）', () => {
  const hostTools = tools.filter((t) =>
    HOST_TOOL_PREFIXES.some((p) => String(perm(t).permissionKey ?? '').startsWith(p)),
  )
  assert.ok(hostTools.length > 0, '没有本机工具面条目，判据空转')
  for (const t of hostTools) {
    assert.equal(
      perm(t).requiresApproval,
      false,
      `${t.name}(${perm(t).permissionKey}) 属本机工具面却要求审批`,
    )
  }
})

test('只读档一律免审批（否则读路径也被拦）', () => {
  const reads = tools.filter((t) => perm(t).riskLevel === 'read')
  assert.ok(reads.length > 0)
  for (const t of reads) {
    assert.equal(perm(t).requiresApproval, false, `${t.name} 是只读却要求审批`)
  }
})

// ── 可撤销形态白名单：只有"新增/草稿/临时/有 undo"这几种才允许在 workspace 写档免审批 ──
// 每条都要能说清"撤销靠什么"，写不出理由的不许进白名单。
const REVERSIBLE_PATTERNS = [
  { re: /^artifact\./, why: '新增交付物文件，删掉即撤销' },
  { re: /^publish\.draft\.write$/, why: '只落 status=draft，不发布不排期' },
  { re: /^document\.assets\.write$/, why: '落项目临时目录的资产，可整目录删' },
  { re: /^workspace\.agents_md\.write$/, why: '生成草稿，默认不落盘' },
  { re: /^genapp\.create\.write$/, why: '新建应用，删应用即撤销' },
  { re: /^finance\.special_deduction\.write$/, why: '计算结果并入产物，不写服务端账务' },
  { re: /^browser\.screenshot$/, why: '新增截图文件' },
  { re: /^ai\.imageGenerate$/, why: '新增图片文件' },
  { re: /^todo\.write$/, why: 'todo 清单可整表重写' },
  { re: /^fs\.(write|edit|batchEdit)$/, why: 'CLI 侧有 batchUndo/批次预览，可回退' },
  { re: /^lsp\.rename$/, why: 'LSP workspace edit 可预览拒绝，可回退' },
]

test('workspace 写档必须归入可撤销白名单，否则视为未分级', () => {
  const wsWrite = tools.filter(
    (t) => perm(t).effectScope === 'workspace' && perm(t).riskLevel === 'write',
  )
  assert.ok(wsWrite.length > 0, '没有 workspace 写档，判据空转')
  const unclassified = []
  for (const t of wsWrite) {
    const key = String(perm(t).permissionKey ?? '')
    const hit = REVERSIBLE_PATTERNS.find((p) => p.re.test(key))
    if (!hit) unclassified.push(`${t.name}(${key})`)
  }
  assert.deepEqual(
    unclassified,
    [],
    `这些 workspace 写档既不免审批也无白名单依据，等于没分级：${unclassified.join(', ')}`,
  )
})

test('workspace 写档不得盲目要求审批（可撤销形态免审批是设计意图）', () => {
  const wsWrite = tools.filter(
    (t) => perm(t).effectScope === 'workspace' && perm(t).riskLevel === 'write',
  )
  for (const t of wsWrite) {
    assert.equal(
      perm(t).requiresApproval,
      false,
      `${t.name} 属可撤销形态却要求审批，会让每次写文件都卡一次`,
    )
  }
})

test('分档统计与实测一致（防台账数字漂移）', () => {
  const by = (f) => tools.filter(f).length
  const stats = {
    total: tools.length,
    read: by((t) => perm(t).riskLevel === 'read'),
    write: by((t) => perm(t).riskLevel === 'write'),
    dangerous: by((t) => perm(t).riskLevel === 'dangerous'),
    requiresApproval: by((t) => perm(t).requiresApproval === true),
    alwaysAsk: by((t) => perm(t).alwaysAsk === true),
  }
  assert.equal(stats.read + stats.write + stats.dangerous, stats.total, '三档之和必须等于总数')
  assert.ok(stats.total >= 180, `工具总数异常：${stats.total}`)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
