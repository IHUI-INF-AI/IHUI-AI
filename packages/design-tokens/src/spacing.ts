// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 间距档位唯一真相源(全端共用:mobile-rn / miniapp-taro / web)。
 *
 * 立因:RN 屏大量写死裸数字(padding:16 / margin:8 / gap:12…),小程序写 rpx 字面量,
 * 两端同一处间距各取一个数,守门 128 对账时批量为「视觉不一致」。缺一个单一真相源的间距档,
 * 页面就不可能「一模一样」。
 *
 * 取值依据:
 *  - 以 4px 为基(对齐 Tailwind 默认 0.25rem 步进 + 本项目几何档的整档习惯)。
 *    2026-10-31 改判:原句"不新造 2/6/10 这类散档"的前提是"web 只用整数步进",实测不成立
 *    —— Tailwind 原生 `.5` 半档 web 大量在用(10/6/2px 三值 6682 处),RN 亦独立同值取用;
 *    表不开这几档,这 2231 处 RN 取值就永远落不了档,"web 调档 ⇒ RN 自动跟随"对它们不成立。
 *    新准入线由 `check-web-rn-style-tiers.mjs` 逐值现算:**两端各自 ≥100 处**同值才进表,
 *    单端散写(实测 RN 13px 313 处 / web 21 处;RN 14px 184 处 / web 3 处)归"落回某档",不进表。
 *  - 语义角色(SPACING_ROLES)只登记有真实取用差异的角色,不得为"看起来全"而虚构。
 *
 * 消费方式(不得自创写法):
 *  - RN / 共享包数值场景 → `rnSpacing.md`(dp 数值,直接喂 StyleSheet)
 *  - 小程序 rpx 场景     → `taroSpacing.md`(已折 2 倍,直接喂 `rpx()`)
 *  - web / Tailwind      → 走 Tailwind 默认间距档(本表步进与其对齐)
 *
 * 新增档位的正确顺序:先在本表落一档(带取值依据)→ 两端同枚提交取用 → 由守门 128 复核。
 * 禁止在端内再写 `const PADDING = 16` 当第二份真相。
 */

/** 档位 → 逻辑 px(与 web 端同一量纲;1 逻辑 px = 2 rpx = 1 dp) */
export const SPACING_STEPS = {
  none: 0,
  /**
   * 半步档 2/6/10(2026-10-31 补,新尺 `check-web-rn-style-tiers.mjs` 量出来的):
   * 原头注写"以 4px 为基、不新造 2/6/10 这类散档",前提是"web 走 Tailwind 0.25rem 整数步进"。
   * **实测前提不成立** —— Tailwind 的 `.5` 半档原生存在且 web 在用:
   *   py-2.5=10px 2353 处、py-0.5=2px 1193 处、gap-1.5=6px 1189 处(web 侧三值合计 6682 处);
   *   RN 侧同一批值也在独立写:paddingHorizontal:10 425 处、gap:6 190 处、paddingVertical:2 104 处。
   * 两端各自成规模取用同一表外值 ⇒ 这不是"某一端写歪",而是**档表缺位**;缺位的直接后果是
   * 这些位置永远落不了档,于是"web 调档 ⇒ RN 自动跟随"在 2231 处 RN 取用上根本不成立。
   * 准入线(由上面那把尺逐值现算):**默认仍要求两端各自 ≥100 处**同值取用才进表。
   * 2026-11-02 Phase 3 机主令的显式例外:先补 `spacing:14`(RN 299 处 / 11 类属性,web 3 处)
   * 与 `fontSize:13`(RN 313 处,web 21 处)—— 二者是 missingTier 里 RN 规模最大的两项,web 侧
   * 确有同值在用但未过旧线;这是**登记过的例外**,不是把"单端散写"整体合法化。
   * 剩余同族值(5 / 3 / 28 / 26 / 96 / 80)仍留在决策表,不得借本表顺手补入。
   */
  '2xs': 2,
  /** 极紧:图标与文字间距、分隔线两侧 */
  xs: 4,
  /** 半步档:介于 xs 与 sm(web `gap-1.5` / `px-1.5` 同值) */
  'xs-loose': 6,
  /** 默认组内间距:标签与控件、按钮内边距 */
  sm: 8,
  /** 半步档:介于 sm 与 md(web `py-2.5` / `px-2.5` 同值) */
  'sm-loose': 10,
  /** 相关元素间:卡片内行距、列表项内部 */
  md: 12,
  /** 半步档:介于 md 与 lg(web `p-[14px]` 同值;2026-11-02 Phase 3 补,RN 299 处 / 11 类属性) */
  'md-loose': 14,
  /** 区块外边距 / 屏幕水平留白 */
  lg: 16,
  /** 区块间距 / 段落分隔 */
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
} as const

/**
 * 语义角色 → 档位(**唯一一处**"这个位置该用哪档间距"的记录)。
 * 与 radius.js 的 RADIUS_ROLES 同构:档位值收口一份,角色映射再收口一份。
 */
export const SPACING_ROLES = {
  /** 图标—文字极紧间距 */
  gapTight: 'xs',
  /** 默认组内间距 */
  gap: 'sm',
  /** 相关元素间宽松间距 */
  gapLoose: 'md',
  /** 纵向堆叠区块间距 */
  stack: 'lg',
  /** 大区块 / 段落间距 */
  section: 'xl',
  /** 屏幕水平留白 = 页面横线唯一源(2026-12-14 接线)。
   *
   * 这是「改一个数全站跟着动」的那一个数,消费方必须写 `rnSpacingFor.pagePadX` 或
   * `taroSpacingFor.pagePadX`,不得再引用**档**(`rnSpacing.md` / `rnSpacing.lg`)——
   * 引档只能改到一个数值,引角色才能改到「页面留白」这个位置。
   *
   * 已接线的五条腿(同一角色、同一值):
   *   ① 页容器        — PageShell/PageFrame 内容与各屏 container/root/content
   *   ② 页头          — PageHeader.host / NavBar 标题区
   *   ③ 导航栏侧边    — navbar-spec 的 NAVBAR_SIDE_PADDING_PX
   *   ④ 底部输入区    — input-area-spec 的 INPUT_AREA_CONTAINER_PADDING_X_PX
   *   ⑤ 悬浮 TabBar   — tab-bar-spec 的 TAB_BAR_MARGIN_H_PX → home-layout-spec 的 HOME_PAGE_GUTTER_X_PX
   *
   * 立因(2026-12-14 现读):接线前全仓 `rnSpacingFor.pagePadX` 消费 0 处,页容器取值分成
   * 10(31 处)/12(11)/16(6)/14(4) 四派,页头又是 16 ⇒ 每个页面标题与正文都差 6dp。
   * 改本值即整条横线全动;页面内卡片内距、列表项内距仍走各自角色,不受影响。
   * 2026-12-18 李总定档:页面左右留白由 16 改为左右各 8(`sm`),仍只改本角色一处。 */
  pagePadX: 'sm',
  /** 页面正文顶部呼吸 = 页头下沿到首块的唯一间距(2026-12-16 接线)。
   *
   * 立因(2026-12-16 现读):PageFrame 原来把这个位置硬编码成 `rnSpacing.xl`(引档),
   * 屏里又各写 paddingTop(12/16/24),骨架取 max(屏值, 20) ⇒ 同一套骨架在不同屏上
   * 给出 20/24 两种呼吸;底部更是完全没有归属(pageBottom 角色 0 消费)。
   * 现在顶部只认本角色:PageFrame 写 `rnSpacingFor.pagePadTop`,改这一处全站页面顶部呼吸同步。
   * 屏内自己的 paddingTop 只作为「屏内额外上边距」,不再决定页头呼吸。
   * 2026-12-19 李总定档:由 xl(20) 收紧为 md(12),全端页面顶部呼吸统一 12dp。 */
  pagePadTop: 'md',
  /** 卡片内边距(2026-11-25 收口):与 packages/shared/src/ui/card-spec.ts 的
   *  CARD_PADDING_PX=12(2026-11-23 用户定档 compact 较小档)同值。此前本角色是 lg(16),
   *  与 card-spec 的 12 构成两份真相源;`rnSpacingFor.cardPad` 全仓无生产消费方,故直接落定 12。 */
  cardPad: 'md',
  /** 紧凑卡片内边距 */
  cardPadSm: 'md',
  /** 卡片之间 / 卡片组内的间距(2026-11-25 补,唯一源收口):页面骨架 page-spec 的 CARD_GAP_PX 取本角色;2026-12-18 李总定档由 12 改为 8 */
  cardGap: 'sm',
  /** 列表项水平内边距 */
  listItemPadX: 'lg',
  /** 列表项垂直内边距 */
  listItemPadY: 'md',
  /** 页面底部留白(2026-11-25 补角色,2026-12-16 真正装车):滚动内容最后一卡到
   *  页面底/TabBar 的唯一间距。
   *
   *  立因:此前本角色定义了却 0 消费(注释指向的 page-spec 文件根本不存在),各屏自写
   *  paddingBottom —— 实测同一位置出现 32(HomeScreen)/96(CommunityHomeScreen,64+32)/
   *  32+14(ApiSettingsScreen) 等多派值。现在 PageFrame 给主滚动体统一兜底
   *  `max(屏内 paddingBottom, rnSpacingFor.pageBottom)`:屏内更大值保留(TabBar 遮挡预留
   *  仍由屏负责),没有自己写的一律取本角色。改这一处即全站页面底部留白同步。 */
  pageBottom: '3xl',
} as const

/** RN / 共享包侧消费入口:StyleSheet 里写 `padding: rnSpacing.lg` */
export const rnSpacing = SPACING_STEPS

/** 小程序侧消费入口:`rpx(taroSpacing.lg)`,2 倍换算只在这一处发生 */
export const taroSpacing = Object.fromEntries(
  Object.entries(SPACING_STEPS).map(([step, px]) => [step, px * 2]),
) as Record<keyof typeof SPACING_STEPS, number>

/** 角色 → dp 数值(RN 直接消费) */
export const rnSpacingFor = Object.fromEntries(
  Object.entries(SPACING_ROLES).map(([role, step]) => [role, SPACING_STEPS[step]]),
) as Record<keyof typeof SPACING_ROLES, number>

/** 角色 → rpx 数值(小程序直接消费) */
export const taroSpacingFor = Object.fromEntries(
  Object.entries(SPACING_ROLES).map(([role, step]) => [role, SPACING_STEPS[step] * 2]),
) as Record<keyof typeof SPACING_ROLES, number>

export type SpacingStep = keyof typeof SPACING_STEPS
export type SpacingRole = keyof typeof SPACING_ROLES
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
