// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 线型语义唯一真相源(2026-12-18 立)。
 *
 * 页面/业务组件只回答「这条线是什么用途」,不再选「多深的灰」:
 *   divider          分割线,单边,hairline(0.5px)
 *   container        容器边(浮层/控件/浮层内分区),base(1px)
 *   container-strong 容器边的强调变体(hover / 激活 / 前置浮层)
 *   focus            聚焦环,emphasis(2px),全项目唯一允许取墨的描边
 *   selected         选中边(单选卡/多选行/当前项)
 *   danger           错误态边(仅非法控件)
 *   inverse          深色表面上的同一线型,由容器上下文选用,不是独立用途
 *
 * 用途只有 5 个:divider / container / focus / selected / danger;
 * container-strong 是 container 的状态变体,inverse 是上下文,两者都不新增语义。
 *
 * 状态容器(warning / success / info)不画描边:浅底色 + 图标/文字色。
 * 7 个颜色角色(--color-stroke-*)保留为组件内部实现细节,页面层不得直接引用
 * (守门 scripts/check-border-system.mjs 的 R12 按本表对账)。
 *
 * 宽度只有两档生效:base(1px)与 emphasis(2px);hairline(0.5px)只服务 divider。
 */
export const LINE_ROLES = {
  divider: { color: 'subtle', width: 'hairline', sides: 'single' },
  container: { color: 'default', width: 'base', sides: 'all' },
  'container-strong': { color: 'strong', width: 'base', sides: 'all' },
  inverse: { color: 'inverse', width: 'base', sides: 'all' },
  focus: { color: 'focus', width: 'emphasis', sides: 'all' },
  selected: { color: 'selected', width: 'base', sides: 'all' },
  danger: { color: 'danger', width: 'base', sides: 'all' },
} as const

export type LineRole = keyof typeof LINE_ROLES

/** 页面层可用的线型(container-strong / inverse 只在特定上下文出现,仍属同一集合)。 */
export const PAGE_LINE_ROLES = Object.keys(LINE_ROLES) as LineRole[]

/** 5 个真正的用途(用于文档与守门提示)。 */
export const LINE_PURPOSES = ['divider', 'container', 'focus', 'selected', 'danger'] as const

/** 线型 → CSS 类名(border-line-<role>);分隔线只取单边。 */
export function lineClass(role: LineRole): string {
  return `border-line-${role}`
}

/** 线型 → RN token 路径(tokens.line.<role>;连字符角色转驼峰:container-strong → containerStrong)。 */
export function lineTokenPath(role: LineRole): string {
  return `line.${role.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
