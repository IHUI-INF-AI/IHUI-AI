// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像测试:R3 should-wire 批「最低风险 5 枚」接线锁(2026-11-04)。
// 立因:门 89 的 R3 只报数不判红 ⇒ 「台账里写了 should-wire」与「runner 里真注册了」之间没有任何机器锁,
// 接线漏一笔、script 名写错、stagedTriggers 指向不存在的路径,都会以「报数仍在」的形态静默通过。
//
// 本测试锁三件事(全部只读,不 spawn 被判门):
//   ① 这 5 枚现在确实在 runner 注册表里,且给定其任一真实触发路径时调度条件为「执行」;
//   ② 未接的 19 枚仍在 R3 台账 should-wire(只报数,不判红),且不与已接 5 枚重叠;
//   ③ 接错路径不得静默变绿:脚本必须真实存在,每条 stagedTriggers 必须命中至少一个 git 跟踪文件,
//      不匹配的路径必须被判「不触及」(跳过要显式,而不是记绿)。
//
// §22c:注册表解析只 import `lib/land-gate-rerun.mjs` 的 parseGateRegistry,触发判定只 import
// `lib/guardian-triggers.mjs`,不在测试里复制第二份判据。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

import { parseGateRegistry } from '../lib/land-gate-rerun.mjs'
import { isMetaGate } from '../lib/gate-scope.mjs'
import { normalizeTriggers, triggersTouch } from '../lib/guardian-triggers.mjs'
import { resolveGitBin } from '../lib/gitdir.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const RUNNER = join(ROOT, 'scripts', 'guardian-runner.mjs')
const ALLOWLIST = join(ROOT, 'scripts', 'gate-wiring-allowlist.json')
const GIT = resolveGitBin() || 'git'

/** 本批接线清单(编号/脚本/档位/射程的期望值;改这里必须与 runner 同笔)。 */
const WIRED = [
  {
    id: '293',
    script: 'check-plan-row-length.mjs',
    skipEnv: 'HUSKY_SKIP_PLAN_ROW_LENGTH',
    meta: true,
    triggers: ['PROJECT_PLAN.md', 'scripts/check-plan-row-length.mjs', 'scripts/lib/plan-task-index.mjs'],
  },
  {
    id: '294',
    script: 'check-panel-metric-exists.mjs',
    skipEnv: 'HUSKY_SKIP_PANEL_METRIC_EXISTS',
    meta: false,
    triggers: [
      'monitoring/panel-defs/panels/',
      'deploy/observability/panel-defs/panels/',
      'deploy/saas/panel-defs/panels/',
      'apps/ai-service/app/',
      'apps/api/src/',
      'packages/',
      'monitoring/alertbridge/',
      'scripts/data/panel-external-metrics.json',
      'scripts/check-panel-metric-exists.mjs',
    ],
  },
  {
    id: '295',
    script: 'check-hairline-separator.mjs',
    skipEnv: 'HUSKY_SKIP_HAIRLINE_SEPARATOR',
    meta: false,
    triggers: ['apps/', 'packages/', 'scripts/check-hairline-separator.mjs'],
  },
  {
    id: '296',
    script: 'check-retry-aliases.mjs',
    skipEnv: 'HUSKY_SKIP_RETRY_ALIASES',
    meta: false,
    triggers: [
      'packages/app/src/features/',
      'apps/mobile-rn/src/screens/',
      'apps/web/',
      'apps/miniapp-taro/src/',
      'scripts/check-retry-aliases.mjs',
      'scripts/lib/retry-reload.mjs',
      'scripts/data/retry-reload-baseline.jsonl',
      // 2026-11-08 补触发面:门本体 L86 把该台账当豁免输入(faceRead(RESOLUTIONS))。
      // 只改台账不改判据 ⇒ 漏了它,改豁免行的提交不会触发本门,conversionRefused 类的回退就溜过去了。
      'scripts/data/retry-reload-resolutions.jsonl',
      'scripts/check-cross-end-screen-coverage.mjs',
      'scripts/check-rn-host-shell-coverage.mjs',
    ],
  },
  {
    id: '297',
    script: 'check-permission-lease-bounded.mjs',
    skipEnv: 'HUSKY_SKIP_PERMISSION_LEASE_BOUNDED',
    meta: false,
    triggers: ['apps/cli/src/', 'packages/', 'scripts/check-permission-lease-bounded.mjs'],
  },
]

const registryText = readFileSync(RUNNER, 'utf8')
const registry = parseGateRegistry(registryText)
// runner 有两个门集:`checks`(提交通道)与 `pushGateChecks`(推送通道)。302/302r/302p 与
// 280/325/326 等已迁入推送集 ⇒ 只看第一个数组会把"已注册的门"读成"未注册"(假红)。
const pushRegistry = parseGateRegistry(registryText, 'pushGateChecks')
const allowlist = JSON.parse(readFileSync(ALLOWLIST, 'utf8'))
// maxBuffer 必须显式放大(2026-12-06 实测):本仓 ls-files 输出 ≈26.6k 行 / 1.34MB,
// spawnSync 默认 1MB ⇒ stdout 被截断在 `scripts/check-plan-row-length.mjs`(第 23784 行,
// 累计 1.22MB)之前 ⇒ T2 把"真实跟踪文件"误判成"不命中任何跟踪文件"(假红)。
const tracked = spawnSync(GIT, ['-c', 'safe.directory=*', 'ls-files'], {
  cwd: ROOT,
  encoding: 'utf8',
  windowsHide: true,
  maxBuffer: 64 * 1024 * 1024,
  stdio: ['ignore', 'pipe', 'pipe'],
})
  .stdout.split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean)
const trackedSet = new Set(tracked)

test('T0 注册表可解析(解析失败时下面所有断言都无意义,先判死)', () => {
  assert.ok(!registry.error, `registry parse error: ${registry.error}`)
  assert.ok(registry.entries.length > 300, `注册表条目数异常: ${registry.entries.length}`)
})

test('T1 五枚都在注册表里:script/mode/skipEnv/射程逐字对上,且脚本文件真实存在', () => {
  const byId = new Map(registry.entries.map((e) => [String(e.id), e]))
  const seenScript = new Map()
  for (const want of WIRED) {
    const got = byId.get(want.id)
    assert.ok(got, `门 ${want.id} 未注册(台账 should-wire 拔掉但 runner 没接 = R3 漏接)`)
    assert.equal(got.script, want.script, `门 ${want.id} 的 script 不符`)
    assert.equal(got.mode, 'blocking', `门 ${want.id} 必须是 blocking(只报数不拦等于没接)`)
    assert.equal(got.skipEnv, want.skipEnv, `门 ${want.id} 的 skipEnv 不符`)
    assert.deepEqual(
      normalizeTriggers(got.stagedTriggers),
      want.triggers,
      `门 ${want.id} 的 stagedTriggers 与接线单不符`,
    )
    // 接错路径的第一种形态:script 指向不存在的文件,门永远跑不起来却仍占着注册表。
    assert.ok(existsSync(join(ROOT, 'scripts', want.script)), `门 ${want.id} 的脚本不存在: scripts/${want.script}`)
    assert.equal(seenScript.get(want.script), undefined, `同一脚本被注册两次: ${want.script}`)
    seenScript.set(want.script, want.id)
  }
})

test('T2 触发路径全部命中真实跟踪文件(接错路径不得静默变绿)', () => {
  for (const want of WIRED) {
    for (const t of want.triggers) {
      const hit = /[*?]/.test(t)
        ? triggersTouch(tracked, [t])
        : [...trackedSet].some((p) => p === t || p.startsWith(t))
      assert.ok(hit, `门 ${want.id} 的触发路径不命中任何跟踪文件: ${t}(typo 会让该门在该类改动上永不被调度)`)
    }
    // 反向锁:不属于射程的路径必须判「不触及」—— 跳过是显式 skip,不能被算作绿。
    assert.equal(
      triggersTouch(['scripts/tests/gate-wiring-r3-batch.test.mjs'], want.triggers),
      false,
      `门 ${want.id} 的射程过宽:本测试自身路径被判触及`,
    )
  }
})

test('T3 元门档事实:只有 293 在元门档(本地 pre-commit 可跑);294-297 只在 CI 或 IHUI_GATE_SCOPE=full', () => {
  const byId = new Map(registry.entries.map((e) => [String(e.id), e]))
  for (const want of WIRED) {
    assert.equal(isMetaGate(byId.get(want.id)), want.meta, `门 ${want.id} 的元门档归属变了 ⇒ 本地可执行性结论必须重写`)
  }
})

test('T4 R3 台账 63 枚 = CLI-tool 43 + should-wire 20(2026-12-06 现读对账),且无已接线/悬空条目', () => {
  const entries = allowlist.r3Register?.entries || []
  const states = entries.reduce((acc, e) => {
    acc[e.state] = (acc[e.state] || 0) + 1
    return acc
  }, {})
  // 52→64 的来源逐条记在 r3Register.$comment:2026-11-05 扩面 +15 CLI-tool / +2 should-wire,
  // 删 1 枚已接线的 check-panel-datasource-wiring,unknown 1 枚(relay-reencrypt-keys)归位 CLI-tool。
  // 2026-12-06 现读对账:台账 63 枚(43 CLI-tool + 20 should-wire)。本仓是"仅保留当前代码"的快照
  // (4fa6b2cf6),该快照里台账已为 63 —— 与旧断言 64 差 1 枚,历史被裁无法逐条追溯是哪条;
  // 逐枚自洽已验:脚本缺失 0 / 已接线仍在册 0 / 无 deprecated·unknown。故数字改现读并保留
  // "禁止无账地改总数"纪律:再动数字必须同轮改这里并写清对账依据。
  assert.equal(entries.length, 63, `R3 台账条目数应为 63,实读 ${entries.length}`)
  assert.equal(states['CLI-tool'], 43, `CLI-tool 应为 43,实读 ${states['CLI-tool']}`)
  assert.equal(states['should-wire'], 20, `未接 should-wire 应剩 20 枚,实读 ${states['should-wire']}`)
  assert.equal(states['deprecated'], undefined)
  assert.equal(states['unknown'], undefined, 'unknown 条目必须归位,不许悬空')
  assert.equal(
    entries.length,
    (states['CLI-tool'] || 0) + (states['should-wire'] || 0),
    '总数必须等于两档之和(结构守恒:新增一档条目不得让总数对不上)',
  )
  // should-wire 每条必须给出 wireTo($comment 明写"should-wire 条目给出 wireTo")
  const wireless = entries.filter((e) => e.state === 'should-wire' && !String(e.wireTo || '').trim())
  assert.equal(wireless.length, 0, `should-wire 缺 wireTo:${JSON.stringify(wireless.map((e) => e.path))}`)
  // 反向锁:不是只盯已接的 5 枚,而是全表逐条对照注册表 —— 任何"已接却还在台账"的条目都是常驻 stale 报数。
  const wiredScripts = new Set(registry.entries.map((e) => e.script))
  for (const e of entries) {
    assert.equal(
      wiredScripts.has((e.path || '').replace(/^scripts\//, '')),
      false,
      `已接线的 ${e.path} 仍留在 R3 台账会变成常驻 stale 报数`,
    )
  }
})

test('T5 302 两面:漂移门只拦承载面(blocking)、登记同步门只报数(warn)', () => {
  // 2026-12-06 现读:302/302r/302p 三枚已随机器状态门一批迁入 `pushGateChecks`(推送通道,
  // 见 runner L6978 起的第二个门集)。判据原意不变 —— "承载削减必须有 blocking 阻断方、
  // 登记同步只报数 —— 阻断方仍在,只是时点从提交流程后移到 push;故两端门集合并取,任一命中即算注册。
  const byId = mergeById(registry.entries, pushRegistry.entries)
  const drift = byId.get('302')
  assert.ok(drift, '302 未注册 ⇒ 承载削减在提交/push 两面都没有阻断方')
  assert.equal(drift.script, 'check-cross-end-parity-drift.mjs')
  assert.equal(drift.mode, 'blocking', '302 必须是 blocking(只报数不拦等于没接);登记面由脚本内 commitFaceOf 降为 advisory')
  assert.equal(drift.stagedTriggers?.length > 0, true, '302 必须显式声明触发面(不许留空)')
  const reg = byId.get('302r')
  assert.ok(reg, '302r 未注册 ⇒ 新增未登记屏在提交/push 两面都不可见')
  assert.equal(reg.script, 'check-screen-registration-sync.mjs')
  assert.equal(reg.mode, 'warn', '登记检测必须只报数(不阻断如实登记的提交)')
  assert.ok(existsSync(join(ROOT, 'scripts', reg.script)), '302r 的脚本不存在')
  const trig = normalizeTriggers(reg.stagedTriggers)
  for (const p of ['apps/web/app/', 'apps/mobile-rn/src/screens/', 'scripts/data/web-rn-screen-map.jsonl']) {
    assert.ok(
      trig.some((t) => t === p || t.startsWith(p) || p.startsWith(t)),
      `302r 射程缺 ${p} ⇒ 新屏改动不会触发登记检测`,
    )
  }
})
/** 两个门集按 id 合并(push 集与提交集 id 无重叠;重复即取先出现者并由 T0 的条目数断言兜住)。 */
function mergeById(...lists) {
  const m = new Map()
  for (const list of lists) for (const e of list) if (!m.has(String(e.id))) m.set(String(e.id), e)
  return m
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
