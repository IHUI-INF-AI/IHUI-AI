// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工作区顶部「标签栏」唯一边界定义（2026-12-27 李总红框确认，永久口径）。
 *
 * 李总口径里的「标签栏」= 工作区顶部这一整行（GlobalTopBar 内层 36px flex）：
 * 左侧搜索按钮、统一返回键（有页面声明时）、加号（添加视图）、更多/关闭全部按钮，
 * 中间页面标签条（当前页签 + 关闭按钮），桌面端右侧置顶与窗口控制按钮同属这一行。
 *
 * 注意区分：
 * - WORKSPACE_TAG_BAR_* 才是「标签栏」整行边界，页面/测试/测量/验收都应以它为准；
 * - PAGE_TAB_STRIP_* 只是标签栏内部右侧的「页面标签条」（TagsView 的 [data-tagsview]），
 *   仅用于量已打开标签的右边界，不能再把它叫作整个标签栏。
 */
export const WORKSPACE_TAG_BAR_ATTR = 'data-workspace-tag-bar'
export const WORKSPACE_TAG_BAR_VALUE = 'true'
/** 用于 spread 到工作区标签栏整行根节点的 DOM 标记（单一来源）。 */
export const WORKSPACE_TAG_BAR_MARKER = {
  [WORKSPACE_TAG_BAR_ATTR]: WORKSPACE_TAG_BAR_VALUE,
} as const
export const WORKSPACE_TAG_BAR_SELECTOR = `[${WORKSPACE_TAG_BAR_ATTR}="${WORKSPACE_TAG_BAR_VALUE}"]`
/** 页面标签条（TagsView 内部列表区）的 DOM 标记；不是整行标签栏。 */
export const PAGE_TAB_STRIP_ATTR = 'data-tagsview'
export const PAGE_TAB_STRIP_MARKER = { [PAGE_TAB_STRIP_ATTR]: '' } as const
export const PAGE_TAB_STRIP_SELECTOR = `[${PAGE_TAB_STRIP_ATTR}]`
