// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 描边 7 线型唯一真相源(2026-12-18 立,2026-12-19 单层化定稿)。
 *
 * 全端只有这一套描边词汇:页面、组件、RN、扩展一律只回答「这条线是什么用途」,
 * 不再分「页面层线型 / 组件层颜色角色」两套名字(tokens.css 直接按本表住值,亮/暗各一份)。
 *   divider          最轻线(原 subtle 档):默认单边分隔(hairline 0.5px);小徽章/标签可 1px 轻边界;
 *                    禁止区域/卡片四边框(结构强制见 check-border-system R8)
 *   container        常规边界(浮层/控件/表格,1px)
 *   container-strong 边界强调变体(hover / 激活 / 前置浮层,1px)
 *   inverse          深色/反色表面上的线(随上下文选用,不参与普通容器分层)
 *   focus            聚焦环(2px outline,全项目唯一允许取墨:黑/白)
 *   selected         选中/强调边界(1px,随主题强调色覆盖;与 focus 叠加时以 focus 为准,不叠双圈)
 *   danger           错误控件态边界(1px,仅非法控件)
 *
 * 用途只有 5 个:divider / container / focus / selected / danger;
 * container-strong 是 container 的状态变体,inverse 是上下文,两者都不新增语义。
 * 封闭词表(2026-12-19 李总拍板):7 个线型是终态,不扩也不砍;禁止随手新增第 8 个线型。
 * 确需新增,必须先证明现有 7 个无法表达、列出真实消费面,并同批更新 tokens.css /
 * tailwind-preset / rn-tokens / token-registry / check-border-system 白名单与测试(R14 拒绝未知线型)。
 * 状态容器(warning / success / info)不画描边:浅底色 + 图标/文字色。
 * 宽度的唯一真相源是 stroke.ts 的 STROKE_WIDTH(默认 1px / focus 2px / 发丝分隔 0.5px),
 * 本表不再声明宽度与边数(那是守门与用法的职责,写在表里没人执行只会漂移)。
 */
export const LINE_ROLES = {
  divider: '--color-line-divider',
  container: '--color-line-container',
  'container-strong': '--color-line-container-strong',
  inverse: '--color-line-inverse',
  focus: '--color-line-focus',
  selected: '--color-line-selected',
  danger: '--color-line-danger',
} as const

export type LineRole = keyof typeof LINE_ROLES

/** 页面层可用的线型(container-strong / inverse 只在特定上下文出现,仍属同一集合)。 */
export const PAGE_LINE_ROLES = Object.keys(LINE_ROLES) as LineRole[]

/** 5 个真正的用途(用于文档与守门提示)。 */
export const LINE_PURPOSES = ['divider', 'container', 'focus', 'selected', 'danger'] as const

/** 线型 → CSS 类名(border-line-<role>);浅色/深色由 --color-line-<role> 自动切换。 */
export function lineClass(role: LineRole): string {
  return `border-line-${role}`
}

/** 线型 → RN token 路径(tokens.line.<role>;连字符角色转驼峰:container-strong → containerStrong)。 */
export function lineTokenPath(role: LineRole): string {
  return `line.${role.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
