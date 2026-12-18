// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 顶栏 / 底栏**共用的停靠面**(纯色模式)。
 *
 * 2026-12-14 李总「本项目彻底不用液态玻璃了,给我设置为纯色,别给我留任何残留」:
 * 本文件原有玻璃材质(半透明底 + `backdrop-filter` 模糊 + 玻璃 token)全部撤销,
 * 现在只剩一样东西:与 RN 端 `theme/bar-surface.ts` 同一套的不透明卡面 ——
 * 不透明 `surface.card` 底 + 中性 1px 描边 + panel 圆角。没有模糊、没有透光。
 *
 * 小程序自定义 tabBar 在页面树之外,内联 style 里的 `var(--color-*)` 实测不解析
 * (见 custom-tab-bar/index.tsx 头注),所以这里取 JS 派生态 `COLORS`;源头仍是 tokens.css。
 * 顶栏与底栏都只 spread 本函数返回值,要改观感只改本文件。
 */
import type { CSSProperties } from 'react'
import { getRnTokens, rnRadiusFor, TARO_RPX_PER_PX } from '@ihui/design-tokens'

export type BarTheme = 'light' | 'dark'

/**
 * 停靠面:不透明卡面 + 中性描边 + `rnRadiusFor.panel` 圆角(角色档,与 RN `BAR_SURFACE` 同源)。
 * 纯色方案里靠描边把面与页底分开(与 RN `BAR_SURFACE` 同档同色),不用投影。
 */
export function dockSurface(resolved: BarTheme): CSSProperties {
  const tk = getRnTokens(resolved)
  return {
    backgroundColor: tk.surface.card,
    border: `2rpx solid ${tk.line.container}`,
    borderRadius: `${rnRadiusFor.panel * TARO_RPX_PER_PX}rpx`,
    boxSizing: 'border-box',
    overflow: 'hidden',
  }
}

/**
 * 同一枚停靠面的「浮层档」(连通性提示浮层用)。
 *
 * 与 `dockSurface` 同底、同描边、同圆角 —— 唯一差别是不带 `overflow:hidden`
 * (浮层自带投影,裁了会把自家阴影切掉)。这里从 bar 档**派生**而不是重抄一份:
 * 要改观感仍只改 `dockSurface` 一处,两处消费位同时生效。
 */
export function chipSurface(resolved: BarTheme): CSSProperties {
  const { overflow: _clipped, ...surface } = dockSurface(resolved)
  return surface
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
