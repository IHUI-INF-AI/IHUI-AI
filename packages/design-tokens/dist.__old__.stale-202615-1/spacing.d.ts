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
export declare const SPACING_STEPS: {
    readonly none: 0;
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
    readonly '2xs': 2;
    /** 极紧:图标与文字间距、分隔线两侧 */
    readonly xs: 4;
    /** 半步档:介于 xs 与 sm(web `gap-1.5` / `px-1.5` 同值) */
    readonly 'xs-loose': 6;
    /** 默认组内间距:标签与控件、按钮内边距 */
    readonly sm: 8;
    /** 半步档:介于 sm 与 md(web `py-2.5` / `px-2.5` 同值) */
    readonly 'sm-loose': 10;
    /** 相关元素间:卡片内行距、列表项内部 */
    readonly md: 12;
    /** 半步档:介于 md 与 lg(web `p-[14px]` 同值;2026-11-02 Phase 3 补,RN 299 处 / 11 类属性) */
    readonly 'md-loose': 14;
    /** 区块外边距 / 屏幕水平留白 */
    readonly lg: 16;
    /** 区块间距 / 段落分隔 */
    readonly xl: 20;
    readonly '2xl': 24;
    readonly '3xl': 32;
    readonly '4xl': 40;
    readonly '5xl': 48;
    readonly '6xl': 64;
};
/**
 * 语义角色 → 档位(**唯一一处**"这个位置该用哪档间距"的记录)。
 * 与 radius.js 的 RADIUS_ROLES 同构:档位值收口一份,角色映射再收口一份。
 */
export declare const SPACING_ROLES: {
    /** 图标—文字极紧间距 */
    readonly gapTight: "xs";
    /** 默认组内间距 */
    readonly gap: "sm";
    /** 相关元素间宽松间距 */
    readonly gapLoose: "md";
    /** 纵向堆叠区块间距 */
    readonly stack: "lg";
    /** 大区块 / 段落间距 */
    readonly section: "xl";
    /** 屏幕水平留白 */
    readonly pagePadX: "lg";
    /** 卡片内边距(2026-11-25 收口):与 packages/shared/src/ui/card-spec.ts 的
     *  CARD_PADDING_PX=12(2026-11-23 用户定档 compact 较小档)同值。此前本角色是 lg(16),
     *  与 card-spec 的 12 构成两份真相源;`rnSpacingFor.cardPad` 全仓无生产消费方,故直接落定 12。 */
    readonly cardPad: "md";
    /** 紧凑卡片内边距 */
    readonly cardPadSm: "md";
    /** 卡片之间 / 卡片组内的间距(2026-11-25 补,唯一源收口):页面骨架 page-spec 的 CARD_GAP_PX 取本角色 */
    readonly cardGap: "md";
    /** 列表项水平内边距 */
    readonly listItemPadX: "lg";
    /** 列表项垂直内边距 */
    readonly listItemPadY: "md";
    /** 页面底部留白(2026-11-25 补,唯一源收口):压过悬浮 TabBar 的页面骨架底部预留,
     *  页面骨架 page-spec 的 PAGE_BOTTOM_PADDING_PX 取本角色(32 与 TabBar 62 叠加后仍留呼吸区) */
    readonly pageBottom: "3xl";
};
/** RN / 共享包侧消费入口:StyleSheet 里写 `padding: rnSpacing.lg` */
export declare const rnSpacing: {
    readonly none: 0;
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
    readonly '2xs': 2;
    /** 极紧:图标与文字间距、分隔线两侧 */
    readonly xs: 4;
    /** 半步档:介于 xs 与 sm(web `gap-1.5` / `px-1.5` 同值) */
    readonly 'xs-loose': 6;
    /** 默认组内间距:标签与控件、按钮内边距 */
    readonly sm: 8;
    /** 半步档:介于 sm 与 md(web `py-2.5` / `px-2.5` 同值) */
    readonly 'sm-loose': 10;
    /** 相关元素间:卡片内行距、列表项内部 */
    readonly md: 12;
    /** 半步档:介于 md 与 lg(web `p-[14px]` 同值;2026-11-02 Phase 3 补,RN 299 处 / 11 类属性) */
    readonly 'md-loose': 14;
    /** 区块外边距 / 屏幕水平留白 */
    readonly lg: 16;
    /** 区块间距 / 段落分隔 */
    readonly xl: 20;
    readonly '2xl': 24;
    readonly '3xl': 32;
    readonly '4xl': 40;
    readonly '5xl': 48;
    readonly '6xl': 64;
};
/** 小程序侧消费入口:`rpx(taroSpacing.lg)`,2 倍换算只在这一处发生 */
export declare const taroSpacing: Record<keyof typeof SPACING_STEPS, number>;
/** 角色 → dp 数值(RN 直接消费) */
export declare const rnSpacingFor: Record<keyof typeof SPACING_ROLES, number>;
/** 角色 → rpx 数值(小程序直接消费) */
export declare const taroSpacingFor: Record<keyof typeof SPACING_ROLES, number>;
export type SpacingStep = keyof typeof SPACING_STEPS;
export type SpacingRole = keyof typeof SPACING_ROLES;
//# sourceMappingURL=spacing.d.ts.map