// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 侧栏布局偏好(宽度 + 折叠态)跨设备同步的纯解析层(2026-12-30 立)。
 *
 * 2026-12-31 升级为分字段合并:服务端写入边界与 UI 共享设计令牌 160..220,
 * 请求只携带本次真正变化的字段,避免两台设备同时改宽度/折叠态时整包互相覆盖。
 */

export interface SidebarLayoutSnapshot {
  width: number
  collapsed: boolean
}

/** 一次局部写入只带变化字段；undefined 表示该字段未改。 */
export type SidebarLayoutPatch = Partial<SidebarLayoutSnapshot>

/** 把两批待同步字段合并，后到的值覆盖同名字段。 */
export function mergeSidebarLayoutPatch(
  base: SidebarLayoutPatch | null | undefined,
  next: SidebarLayoutPatch,
): SidebarLayoutPatch | null {
  const merged: SidebarLayoutPatch = {}
  if (base?.width !== undefined) merged.width = base.width
  if (base?.collapsed !== undefined) merged.collapsed = base.collapsed
  if (next.width !== undefined) merged.width = next.width
  if (next.collapsed !== undefined) merged.collapsed = next.collapsed
  return hasSidebarLayoutPatch(merged) ? merged : null
}

/** 是否至少带了一个字段。 */
export function hasSidebarLayoutPatch(
  patch: SidebarLayoutPatch | null | undefined,
): patch is SidebarLayoutPatch {
  return (
    patch !== null &&
    patch !== undefined &&
    (patch.width !== undefined || patch.collapsed !== undefined)
  )
}

/** 只提取 next 相对 base 真正变化的字段；base 为空时返回完整快照。 */
export function diffSidebarLayout(
  base: SidebarLayoutSnapshot | null | undefined,
  next: SidebarLayoutSnapshot,
): SidebarLayoutPatch {
  if (!base) return { width: next.width, collapsed: next.collapsed }
  const patch: SidebarLayoutPatch = {}
  if (next.width !== base.width) patch.width = next.width
  if (next.collapsed !== base.collapsed) patch.collapsed = next.collapsed
  return patch
}

/** 把局部补丁覆盖到快照上（缺字段保留原值）。 */
export function applySidebarLayoutPatch(
  base: SidebarLayoutSnapshot,
  patch: SidebarLayoutPatch,
): SidebarLayoutSnapshot {
  return {
    width: patch.width ?? base.width,
    collapsed: patch.collapsed ?? base.collapsed,
  }
}

/** 解析并归一化远端布局偏好；形状不合法返回 null(保持本机状态,不把脏值写进 UI)。 */
export function parseSidebarLayoutPreference(
  raw: unknown,
  minWidth: number,
  maxWidth: number,
): SidebarLayoutSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  if (typeof record.width !== 'number' || !Number.isFinite(record.width)) return null
  if (typeof record.collapsed !== 'boolean') return null
  const width = Math.min(maxWidth, Math.max(minWidth, Math.round(record.width)))
  return { width, collapsed: record.collapsed }
}

/**
 * 云端原始宽度是否需要归一后回写。
 * 服务端只做 100..400 安全校验，旧客户端/脏数据可能存了 UI 档位之外或带小数的值；
 * 前端应用前会夹紧/取整，但若不回写，云端会一直保留越界值，每台新设备都重复夹一次。
 */
export function sidebarLayoutPreferenceNeedsNormalization(
  raw: unknown,
  normalized: SidebarLayoutSnapshot,
): boolean {
  if (!raw || typeof raw !== 'object') return false
  const width = (raw as Record<string, unknown>).width
  return typeof width === 'number' && width !== normalized.width
}

/** 布局偏好比较键:用于跨设备上行去重,避免把刚应用下来的远端值回声写回。 */
export function sidebarLayoutKey(snapshot: SidebarLayoutSnapshot): string {
  return `${snapshot.width}:${snapshot.collapsed ? '1' : '0'}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
