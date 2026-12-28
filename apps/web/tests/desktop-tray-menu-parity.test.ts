// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

/**
 * 托盘菜单项「Rust 登记表 ↔ Web 封闭集」对账(2026-12-15 立)。
 *
 * 为什么必须有这条测试:两边是同一件事的两个投影 ——
 * `apps/desktop/src-tauri/src/desktop_prefs.rs` 的 `TRAY_MENU_ITEMS`(唯一真相源)
 * 与 `apps/web/src/lib/desktop-prefs-bridge.ts` 的 `DESKTOP_TRAY_MENU_ITEM_KEYS`。
 *
 * 漂移的代价不是"少一个开关":`normalizeDesktopPrefs` 会按 Web 这份集合过滤宿主回传的
 * `tray_menu_items`,于是 Web 少登记一项 ⇒ 用户在设置页保存任意一次菜单改动,那一项就会被
 * 从 `desktop-behavior.json` 里静默抹掉(托盘对应项随之消失,零报错)。2026-12-15 实测
 * 就少了 4 项(master / always_on_top / device_executor / relay_switch)。
 *
 * 读 Rust 源码而不是维护第二份手抄清单:对账的判据必须是"真相源本身",抄一份只是把
 * 漂移挪到第三个地方。
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  DESKTOP_TRAY_MENU_CUSTOMIZABLE_KEYS,
  DESKTOP_TRAY_MENU_ITEM_KEYS,
  DESKTOP_TRAY_MENU_LOCKED_KEY,
  defaultDesktopPrefs,
} from '@/lib/desktop-prefs-bridge'

const RUST_PREFS_PATH = fileURLToPath(
  new URL('../../desktop/src-tauri/src/desktop_prefs.rs', import.meta.url),
)

function rustRegistryIds(): { ids: string[]; operatorOnly: string[] } {
  const source = readFileSync(RUST_PREFS_PATH, 'utf8')
  const block = source.match(
    /pub const TRAY_MENU_ITEMS: \[TrayMenuItem; \d+\] = \[([\s\S]*?)\n\];/,
  )
  if (!block) throw new Error('没在 desktop_prefs.rs 里找到 TRAY_MENU_ITEMS 登记表')
  const ids = [...block[1].matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1])

  // 操作员专属项由 `is_operator_only_tray_item` 判定(Rust 侧唯一落点),这里只读它的返回值
  const operatorBlock = source.match(
    /pub fn is_operator_only_tray_item\(id: &str\) -> bool \{([\s\S]*?)\n\}/,
  )
  const operatorOnly = [...(operatorBlock?.[1] ?? '').matchAll(/id == ([A-Z_]+)/g)]
    .map((m) => m[1])
    .map((constName) => {
      const value = source.match(
        new RegExp(`pub const ${constName}: &str = "([^"]+)";`),
      )?.[1]
      return value ?? ''
    })
    .filter(Boolean)

  return { ids, operatorOnly }
}

describe('托盘菜单项:Web 封闭集必须与 Rust 登记表逐项同序', () => {
  it('id 序列完全一致(顺序即菜单顺序,少一项会被 normalize 静默抹掉)', () => {
    const { ids } = rustRegistryIds()
    expect(ids.length).toBeGreaterThan(0)
    expect(DESKTOP_TRAY_MENU_ITEM_KEYS).toEqual(ids)
  })

  it('设置页可勾选集 = 登记表去掉操作员专属项', () => {
    const { ids, operatorOnly } = rustRegistryIds()
    const expected = ids.filter((id) => !operatorOnly.includes(id))
    expect(DESKTOP_TRAY_MENU_CUSTOMIZABLE_KEYS).toEqual(expected)
  })

  it('「退出」恒在可勾选集里且是唯一锁定项(宿主不变量 TRAY_MENU_QUIT_ID)', () => {
    expect(DESKTOP_TRAY_MENU_CUSTOMIZABLE_KEYS).toContain(DESKTOP_TRAY_MENU_LOCKED_KEY)
    expect(DESKTOP_TRAY_MENU_LOCKED_KEY).toBe('quit')
    const { ids } = rustRegistryIds()
    expect(ids).toContain('quit')
  })

  it('前端默认菜单与 Rust 同档:只剩「退出」', () => {
    // Rust 侧同名断言在 desktop_prefs.rs 的 defaults_are_the_documented_values
    expect(defaultDesktopPrefs().trayMenuItems).toEqual(['quit'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
