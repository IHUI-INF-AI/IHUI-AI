// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 端内同名屏必须复用共享屏。
 *
 * 判据:`packages/app/src/features/<域>/<X>Screen.tsx` 存在的同名屏,若
 * `apps/mobile-rn/src/screens/<X>Screen.tsx` 也存在,则后者必须从 `@ihui/rn-app`
 * (根导出或子路径)取共享组件 —— 允许薄壳(传 t / colorScheme / onBack / 数据回调),
 * 但展示层不得自写第二份。
 *
 * 立因:2026-12-13 实测 `PatrolScreen` 端内 501 行自带列表/表单/历史渲染,而共享版
 * 早就有 908 行的同源实现(还多编辑/prompt/结构化 rrule/会话深链) —— 两份靠人肉对齐,
 * 端内那份只少不多,已收编为 170 行宿主壳。本测试把「同名屏不许再自写一份」钉住。
 *
 * 基线 = 0:同名屏对 274 个当前全部已接共享;新增同名屏却自写一份即失败。
 */

const REPO = fs.existsSync(path.join(process.cwd(), 'apps', 'mobile-rn'))
  ? process.cwd()
  : path.resolve(process.cwd(), '..', '..')

const SHARED_FEATURES = path.join(REPO, 'packages/app/src/features')
const RN_SCREENS = path.join(REPO, 'apps/mobile-rn/src/screens')

/** basename -> 共享侧相对路径(同名取第一个;`packages/app` 内同名属历史分域,不影响判据) */
function sharedScreens(): Map<string, string> {
  const out = new Map<string, string>()
  if (!fs.existsSync(SHARED_FEATURES)) return out
  for (const dir of fs.readdirSync(SHARED_FEATURES)) {
    const full = path.join(SHARED_FEATURES, dir)
    if (!fs.statSync(full).isDirectory()) continue
    for (const f of fs.readdirSync(full)) {
      if (!f.endsWith('Screen.tsx')) continue
      if (!out.has(f)) out.set(f, `features/${dir}/${f}`)
    }
  }
  return out
}

/** 根导出与任意子路径都算已接;不认相对路径与第三方同名包 */
const SHARED_IMPORT_RE = /from\s+'@ihui\/rn-app(\/[^']*)?'/

function unrouted(): { file: string; shared: string }[] {
  const bad: { file: string; shared: string }[] = []
  if (!fs.existsSync(RN_SCREENS)) return bad
  const shared = sharedScreens()
  for (const f of fs.readdirSync(RN_SCREENS)) {
    if (!f.endsWith('Screen.tsx')) continue
    const sharedPath = shared.get(f)
    if (!sharedPath) continue
    const src = fs.readFileSync(path.join(RN_SCREENS, f), 'utf8')
    if (!SHARED_IMPORT_RE.test(src)) bad.push({ file: `screens/${f}`, shared: sharedPath })
  }
  return bad
}

describe('端内同名屏必须复用共享屏(不要自写第二份)', () => {
  it('扫描面非空:共享屏与端内屏都取得到(判据没跑空)', () => {
    expect(sharedScreens().size).toBeGreaterThan(200)
    const rnCount = fs.readdirSync(RN_SCREENS).filter((f) => f.endsWith('Screen.tsx')).length
    expect(rnCount).toBeGreaterThan(300)
  })

  it('同名屏对全部 import 共享,未接基线为 0', () => {
    const bad = unrouted()
    const detail = bad.map((b) => `${b.file} 应复用 ${b.shared}`).join('\n')
    expect(bad, detail).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
