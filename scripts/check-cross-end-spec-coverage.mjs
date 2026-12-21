#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 跨端 spec 覆盖率守门 + 棘轮(阶段1/2 自动化执行半边)—— 扫描共享视觉原子,报告哪些已下沉 spec 且被 web/RN 双端消费。
//
// 用法:
//   node scripts/check-cross-end-spec-coverage.mjs            # 打印覆盖率表,永不退出非 0
//   node scripts/check-cross-end-spec-coverage.mjs --strict  # 任一"spec 已存在但某端未消费"即退出 1(回归)
//   node scripts/check-cross-end-spec-coverage.mjs --ratchet # 视觉原子覆盖率低于 scripts/data/cross-end-spec-baseline.json 即退出 1(退化棘轮)
//
// 判据(视觉原子 = 有盒模型几何、应单一源样式令牌的组件):
//   - NO-SPEC : 视觉原子还没有 *-spec.ts(可能是预存在设计选择,不计入回归)
//   - PARTIAL : spec 已存在,但 web / RN 有一端没 import 它(潜在回归 → --strict 计入)
//   - OK      : spec 存在且两端都消费
//   - EXEMPT  : 行为/布局型包裹组件(如 collapsible),无盒模型几何可单一源(仅共享 w-full,两端已同);
//               web 无箭头动画、RN 有箭头旋转动画,视觉对齐属功能对齐(阶段2),不在样式 spec 范畴
//               → 不计入缺口、不计入分母。
//   - 个别原子(button)的单一源是 @ihui/design-tokens 而非 *-spec.ts:按 SPEC_MODULE 登记模块名,
//     双端 import 该模块即算消费,同样纳入覆盖率(不另造一份 spec)。
//
// 棘轮口径:基线存于 scripts/data/cross-end-spec-baseline.json({ okAtoms, totalAtoms })。
//   totalAtoms = 视觉原子数(已排除 EXEMPT);okAtoms = 双端消费 spec 的视觉原子数。
//   本门**只读不写**基线 —— 覆盖率涨了不拦(收口),跌了才拦(退化)。
//   修改基线须显式编辑该 JSON(附 note 与 setAt),不允许门自改,杜绝假绿。
//   判据零复算:守门与棘轮共用 computeCoverage()(§0.6 单一真相源)。
import { readUtf8File as read } from './lib/script-utils.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { requireWorktreeFace } from './lib/face-reader.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SHARED_UI = resolve(ROOT, 'packages/shared/src/ui')
const UI_REACT = resolve(ROOT, 'packages/ui-react/src/components')
const UI_NATIVE = resolve(ROOT, 'packages/ui-native/src')
// 个别视觉原子的 web 实现不在 ui-react 壳里(历史路径),在此补登记,避免门误报 web 未消费。
const WEB_EXTRA = {
  avatar: resolve(ROOT, 'apps/web/src/components/data/Avatar.tsx'),
  // 空态:web 实现长期在 apps/web(组件资料夹),2026-12-15 起与 RN 共用 empty-state-spec。
  'empty-state': resolve(ROOT, 'apps/web/src/components/common/Empty.tsx'),
  // 骨架屏:web 实现在 apps/web/src/components/ui(ui-react 无第二份),2026-12-15 起消费 skeleton-spec。
  skeleton: resolve(ROOT, 'apps/web/src/components/ui/skeleton.tsx'),
  // 边缘渐变遮罩:web 唯一实现在 apps/web/src/components/common(ui-react 无对应组件),
  // 2026-12-15 起与 RN 共用 bottom-fade-spec(此前两端各写一套档位:24px/90px 散落两处)。
  'bottom-fade': resolve(ROOT, 'apps/web/src/components/common/ScrollEdgeFades.tsx'),
  // 错误态:不另立规格,复用空态几何(AGENTS §4「错误态同一份几何」)。web 唯一实现
  // apps/web/src/components/common/ErrorState.tsx,2026-12-15 起显式消费 empty-state-spec。
  'error-state': resolve(ROOT, 'apps/web/src/components/common/ErrorState.tsx'),
}
// RN 侧的对称登记:个别原子的唯一实现不在 ui-native 包,而在共享屏层(历史路径)。
const RN_EXTRA = {
  // 空态 RN 唯一实现 = 共享屏层 ScreenStates.tsx 的 EmptyState(2026-12-10 收口;端内
  // mobile-rn/components/common/Empty.tsx 只是历史 props 适配壳)。2026-12-15 起消费 empty-state-spec。
  'empty-state': resolve(ROOT, 'packages/app/src/components/ScreenStates.tsx'),
  // 骨架屏 RN 唯一实现 = 共享屏层的 ScreenSkeleton(无 ui-native 第二份),2026-12-15 起消费 skeleton-spec。
  skeleton: resolve(ROOT, 'packages/app/src/components/ScreenStates.tsx'),
  // 边缘渐变遮罩 RN 唯一承接 = mobile-rn 的 TabBar(底部停靠档 + ChatScrollFades 共用同一份档位),
  // 2026-12-15 起消费 bottom-fade-spec —— 此前 TabBar 在「占位式停靠」改造时把遮罩整条置空,正是两端没有共同源的后果。
  'bottom-fade': resolve(ROOT, 'apps/mobile-rn/src/components/TabBar.tsx'),
  // 错误态 RN 唯一实现 = ScreenStates.tsx 的 ErrorState(复用 stateWrap/stateGlyphCircle/stateTitle,
  // 与空态同一份几何),2026-12-15 起显式消费 empty-state-spec。
  'error-state': resolve(ROOT, 'packages/app/src/components/ScreenStates.tsx'),
}
const BASELINE_PATH = resolve(ROOT, 'scripts/data/cross-end-spec-baseline.json')

// 视觉原子清单(应有盒模型几何、理想情况下应下沉 spec 的组件)
const ATOMS = [
  'card',
  'input',
  'badge',
  'dialog',
  'tooltip',
  'vip-badge',
  'switch',
  'sheet',
  'avatar',
  'button',
  // 2026-12-15 新增:空态(RN 端此前没有统一出口,「暂无…」散写 40+ 屏;本批建 empty-state-spec,
  // web Empty 与 RN EmptyState 共用同一份几何)。
  'empty-state',
  // 2026-12-15 新增:骨架屏(加载占位)。web Skeleton 与 RN ScreenSkeleton 此前各用一套底色
  // (web bg-muted #EBEBEB vs RN text.secondary 叠低透明度),本批建 skeleton-spec 统一底色与 list 档几何。
  'skeleton',
  // 2026-12-15 新增:边缘渐变遮罩。web ScrollEdgeFades 与 RN TabBar/ChatScrollFades 此前各存一份
  // 24px/90px 档位;本批建 bottom-fade-spec 收成一处(用户最初反馈的「RN 底部菜单后面没有柔和渐变」即此)。
  'bottom-fade',
  // 2026-12-15 新增:错误态。不另立规格,复用空态几何(AGENTS §4 已定「错误态同一份几何」);
  // 本原子只把「两端都必须真消费 empty-state-spec」这一条变成可判据,防第二套错误态回潮。
  'error-state',
]
// 行为/布局型包裹组件:无盒模型几何可单一源,仅共享极少 token(如 w-full),且视觉对齐需功能对齐 → 不计入 spec 覆盖率分母。
const EXEMPT = {
  collapsible:
    '行为/布局包裹组件:无盒模型几何可单一源(根节点仅 w-full,两端已同);web 无箭头动画、RN 有箭头旋转动画,视觉对齐属功能对齐(阶段2),不在样式 spec 范畴。',
  tabs:
    'RN 端第二实现 ui-native/tabs.tsx 已于 2026-12-09 退役(守门 341 S8);RN 页签唯一实现为 common/SegmentedTabs.tsx(恒高 control 档、brand.cta 黑白反转),几何档不接 tabs-spec。web 与小程序壳仍消费本 spec,仅 RN 腿不计入双端覆盖分母。',
}

// 个别原子的单一源不在 *-spec.ts,而在 @ihui/design-tokens(如 button 的 button-variants 表);
// 在此登记其模块名与物理文件,computeCoverage 据此判定"该原子是否已下沉单一源且双端消费"。
const SPEC_MODULE = {
  button: '@ihui/design-tokens',
  // 错误态不另立 *-spec:AGENTS §4 定它复用空态几何,所以单一源就是 empty-state-spec。
  'error-state': '@ihui/shared/ui/empty-state-spec',
}
const SPEC_PHYSICAL = {
  button: resolve(ROOT, 'packages/design-tokens/src/button-variants.ts'),
  'error-state': resolve(SHARED_UI, 'empty-state-spec.ts'),
}
function specModule(atom) {
  return SPEC_MODULE[atom] ?? `@ihui/shared/ui/${atom}-spec`
}
function hasSpecFile(atom) {
  if (SPEC_PHYSICAL[atom]) return has(SPEC_PHYSICAL[atom])
  return has(resolve(SHARED_UI, `${atom}-spec.ts`))
}

const has = (p) => existsSync(p)

function consumes(atom, dir) {
  const file = resolve(dir, `${atom}.tsx`)
  if (!has(file)) return false
  return read(file).includes(specModule(atom))
}

/** 单一真相源扫描:返回 { rows, ok, partials, exempt, total }。守门与棘轮共用,§0.6 零复算。 */
export function computeCoverage() {
  const rows = []
  let partials = 0
  for (const atom of ATOMS) {
    const hasSpec = hasSpecFile(atom)
    const react =
      consumes(atom, UI_REACT) ||
      (WEB_EXTRA[atom] && has(WEB_EXTRA[atom]) && read(WEB_EXTRA[atom]).includes(specModule(atom)))
    const native =
      consumes(atom, UI_NATIVE) ||
      (RN_EXTRA[atom] && has(RN_EXTRA[atom]) && read(RN_EXTRA[atom]).includes(specModule(atom)))
    let status = 'OK'
    if (!hasSpec) status = 'NO-SPEC'
    else if (!react || !native) {
      status = 'PARTIAL'
      partials++
    }
    rows.push({ atom, spec: hasSpec, react, native, status, exempt: false })
  }
  for (const atom of Object.keys(EXEMPT)) {
    rows.push({ atom, spec: false, react: false, native: false, status: 'EXEMPT', exempt: true, reason: EXEMPT[atom] })
  }
  const ok = rows.filter((r) => r.status === 'OK').length
  const exempt = rows.filter((r) => r.exempt).length
  return { rows, ok, partials, exempt, total: ATOMS.length }
}

function loadBaseline() {
  try {
    return JSON.parse(readFileSync(BASELINE_PATH, 'utf8'))
  } catch {
    return null
  }
}

const pad = (s, n) => String(s).padEnd(n)
function printCoverage(cov) {
  console.log(pad('atom', 14) + pad('spec', 6) + pad('web', 6) + pad('RN', 6) + 'status')
  console.log('-'.repeat(46))
  for (const r of cov.rows) {
    if (r.exempt) {
      console.log(`${pad(r.atom, 14)}${'—'.padEnd(6)}${'—'.padEnd(6)}${'—'.padEnd(6)}EXEMPT`)
      continue
    }
    console.log(
      pad(r.atom, 14) +
        pad(r.spec ? '✓' : '✗', 6) +
        pad(r.react ? '✓' : '✗', 6) +
        pad(r.native ? '✓' : '✗', 6) +
        r.status,
    )
  }
  console.log('-'.repeat(46))
  console.log(`视觉原子覆盖率 ${cov.ok}/${cov.total} OK · PARTIAL=${cov.partials} · EXEMPT(不计缺口)${cov.exempt}`)
}

const STRICT = process.argv.includes('--strict')
const RATCHET = process.argv.includes('--ratchet')

function run() {
  const cov = computeCoverage()
  printCoverage(cov)

  if (STRICT && cov.partials > 0) {
    const bad = cov.rows.filter((r) => r.status === 'PARTIAL').map((r) => r.atom)
    console.error(`[strict] 以下视觉原子 spec 已存在但消费不全: ${bad.join(', ')}`)
    process.exit(1)
  }

  if (RATCHET) {
    const base = loadBaseline()
    if (!base || typeof base.okAtoms !== 'number') {
      console.error('[ratchet] 取不到基线 scripts/data/cross-end-spec-baseline.json,未判定(§0.3)')
      process.exit(2)
    }
    if (cov.ok < base.okAtoms) {
      const dropped = cov.rows.filter((r) => !r.exempt && r.status !== 'OK').map((r) => r.atom)
      console.error(
        `[ratchet] 视觉原子覆盖率 ${cov.ok}/${cov.total} 低于基线 ${base.okAtoms}/${base.totalAtoms};未达标原子: ${dropped.join(', ')}`,
      )
      process.exit(1)
    }
    console.log(`[ratchet] 视觉原子覆盖率 ${cov.ok}/${cov.total} ≥ 基线 ${base.okAtoms}/${base.totalAtoms} ✓ 无退化`)
  }

  process.exit(0)
}

export const __test__ = { computeCoverage, ATOMS, EXEMPT, WEB_EXTRA, SPEC_MODULE, specModule, hasSpecFile, consumes, loadBaseline, BASELINE_PATH }

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) requireWorktreeFace()
if (isDirectRun) run()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
