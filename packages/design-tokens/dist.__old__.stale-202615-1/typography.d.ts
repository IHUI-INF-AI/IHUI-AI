/**
 * 字号档位唯一真相源(全端共用:mobile-rn / miniapp-taro / web)。
 *
 * 立因:RN 屏 `fontSize` 大量写死裸数字(11/12/13/14/15/16…),小程序写 rpx 字面量,
 * 同一语义文字两端字号差 1-2px,守门 128 对账为「视觉不一致」。缺单一真相源的字号档,
 * 「一模一样」在文字层就立不住。
 *
 * 取值依据(与 geometry.js 的文字档对齐,逐条可复核):
 *  - caption 11 / label 12 / body 14 / strong 15 直接复用 geometry 同名字段现值,不新造。
 *  - lineHeight = size × 1.4 取整(正文 14→20、标题 16→24、显示 24→32),符合中文行高习惯。
 *  - weight:正文 400、强调 500、标题 600/700,对齐本项目字体权重约定。
 *
 * 消费方式:
 *  - RN → `rnType.body` 得到 `{ fontSize:14, lineHeight:20, fontWeight:400 }`(直接喂 Text style)
 *  - 小程序 → `taroType.body` 得到 `{ fontSize:'28rpx', lineHeight:'40rpx', fontWeight:400 }`
 *
 * 新增档位:先落本表(带取值依据)→ 两端同枚提交取用 → 守门 128 复核。
 */
/** 单档字号:px 字号 + px 行高 + 字重 */
export type TypeStep = {
    size: number;
    lineHeight: number;
    weight: number;
};
export declare const TYPE_STEPS: {
    /**
     * 计数徽章 / 缩略图角标 10:**不是新造一档** —— web 侧「数字计数徽章模板」(AGENTS §4)早就强制
     * `text-[10px] font-semibold leading-none tabular-nums`,而本表一直没有这一档,于是 RN 端内
     * 86 处裸写 `fontSize: 10`(没有地方落档),另有 11 处写得更小(9px,手机上已不可读)。
     * 把 web 既成事实的 10 落进表,端内的裸数字才有合法去处;**低于本档的字号三端一律不再合法**。
     * 取值:10(web 模板现值)/ 行高 12(size×1.2,徽章是单行贴边文字,套 1.4 会把徽章盒子撑高)/ 字重 600(web 模板 `font-semibold`)。
     */
    readonly badge: {
        readonly size: 10;
        readonly lineHeight: 12;
        readonly weight: 600;
    };
    /** 辅助说明 / 日期分组(对齐 geometry.textCaption=11) */
    readonly caption: {
        readonly size: 11;
        readonly lineHeight: 16;
        readonly weight: 400;
    };
    /** 标签 / 空态文案(对齐 geometry.textLabel=12) */
    readonly label: {
        readonly size: 12;
        readonly lineHeight: 16;
        readonly weight: 400;
    };
    /**
     * 小号正文 13(2026-11-02 Phase 3 补):web `text-[13px]` 21 处在用、RN 313 处,
     * 介于 label 12 与 body 14;行高按 size×1.4 取整 = 18,字重 400(与正文一致)。
     */
    readonly bodySm: {
        readonly size: 13;
        readonly lineHeight: 18;
        readonly weight: 400;
    };
    /** 正文(对齐 geometry.textBody=14) */
    readonly body: {
        readonly size: 14;
        readonly lineHeight: 20;
        readonly weight: 400;
    };
    /** 强调文字 / 昵称(对齐 geometry.textStrong=15) */
    readonly strong: {
        readonly size: 15;
        readonly lineHeight: 22;
        readonly weight: 500;
    };
    /** 卡片标题 / 区段标题 */
    readonly title: {
        readonly size: 16;
        readonly lineHeight: 24;
        readonly weight: 600;
    };
    /**
     * 17 / 大号数值(2026-11-13 产品定档 plan_a):小程序 commission-overview 4 处裸写
     * `text-[length:34rpx]`(=17px)落在 title 16 与 subtitle 18 之间的缝里,无档可落。
     * 行高按 size×1.4 取整 = 24,字重 600(与 title 同,数值强调用 semibold)。
     */
    readonly titleLg: {
        readonly size: 17;
        readonly lineHeight: 24;
        readonly weight: 600;
    };
    /** 次级标题 */
    readonly subtitle: {
        readonly size: 18;
        readonly lineHeight: 26;
        readonly weight: 600;
    };
    /**
     * 19 / 小号区块标题(2026-11-13 plan_a):ai/special 1 处裸写 38rpx(=19px),
     * 介于 subtitle 18 与 heading 20;行高 size×1.4 取整 = 28,字重 700(与 heading 同)。
     */
    readonly headingSm: {
        readonly size: 19;
        readonly lineHeight: 28;
        readonly weight: 700;
    };
    /** 区块标题 */
    readonly heading: {
        readonly size: 20;
        readonly lineHeight: 28;
        readonly weight: 700;
    };
    /**
     * 22 / 数据面板大数字(2026-11-13 plan_a):study / coupon-list / user 等 9 处裸写
     * 44rpx(=22px)用于统计大数字,介于 heading 20 与 display 24;行高 size×1.4 取整 = 30,
     * 字重 700(与 heading/display 同,大数字用 bold)。
     */
    readonly headline: {
        readonly size: 22;
        readonly lineHeight: 30;
        readonly weight: 700;
    };
    /** 页面主标题 */
    readonly display: {
        readonly size: 24;
        readonly lineHeight: 32;
        readonly weight: 700;
    };
    /**
     * 28 / 特大展示数字(2026-11-13 plan_a):about / developer-withdrawal 3 处裸写
     * 56rpx(=28px),介于 display 24 与 displayLg 30;行高 size×1.3 取整 = 36,字重 700。
     */
    readonly displayXl: {
        readonly size: 28;
        readonly lineHeight: 36;
        readonly weight: 700;
    };
    /** 特大展示标题 */
    readonly displayLg: {
        readonly size: 30;
        readonly lineHeight: 38;
        readonly weight: 700;
    };
    /**
     * 36 / 营销与文档页超大标题(2026-11-28 全站收口):Web `text-4xl` 67 处、
     * 文档/对比/关于页 hero 在用;行高按 size×1.22 取整 = 44,字重 700。
     */
    readonly heroSm: {
        readonly size: 36;
        readonly lineHeight: 44;
        readonly weight: 700;
    };
    /** 48 / 营销 hero 标题:Web `text-5xl` 59 处;行高 size×1.17 = 56,字重 700。 */
    readonly hero: {
        readonly size: 48;
        readonly lineHeight: 56;
        readonly weight: 700;
    };
    /** 60 / 营销首屏最大标题:Web `text-6xl` 6 处;行高 size×1.13 = 68,字重 700。 */
    readonly heroLg: {
        readonly size: 60;
        readonly lineHeight: 68;
        readonly weight: 700;
    };
};
/**
 * 字形盒字号单一源(2026-11-28 边界收口):emoji / 图标 / 空态字形放在 `Text` 里撑盒时,
 * 字号只决定**图形占位**,不是页面文字排版号阶,因此不塞进 `TYPE_STEPS`(强行套档会改图标视觉)。
 *
 * 消费方式:
 *  - RN / 共享屏 → `GLYPH_BOX_SIZES.md` 数值,写 `fontSize: GLYPH_BOX_SIZES.md`;
 *  - 小程序 CSS → `var(--glyph-md)`(由 `sync-css-tokens` 从本表生成 px,`sync-miniapp-tokens`
 *    再按 1 逻辑 px = 2 rpx 同步到 `app.css`);
 *  - Web 装饰性超大序号 → `--glyph-decor-sm|lg`。
 *
 * 纪律:页面正文/标题禁止引用本表;字形盒仍按 style key 或 `@font-glyph` 审计。
 */
export declare const GLYPH_BOX_SIZES: {
    readonly xs: 22;
    readonly sm: 26;
    readonly md: 32;
    readonly lg: 36;
    readonly xl: 40;
    readonly '2xl': 48;
    readonly '3xl': 56;
    readonly '4xl': 60;
    readonly hero: 64;
    readonly decorSm: 120;
    readonly decorLg: 160;
};
/**
 * 落档口径(2026-11-13 收口):以上 18 档在小程序端由 `app.css` 的 `@theme` 注册成 `text-*`
 * 工具类,Tailwind v4 会一并产出 font-size / line-height / font-weight 三连;源码里的
 * `text-[length:Nrpx]` 只剩图标字形盒(非文字排版,刻意不落档)。本表四枚 plan_a 档上方的
 * 处数是立项时快照、不是当前残留数,以 `git grep 'text-\\[length:'` 现读为准。
 * 唯一字重例外:`pages/study/ai-tutor/index.tsx` 的标题保留 `font-semibold`,把 headline
 * 档默认 700 显式覆盖回原稿 600(刻意零字重变化),勿按"冗余类"删除。
 */
/** 字重单一真相源（覆盖项目实际用到的 300–800，禁止再写字面量） */
export declare const FONT_WEIGHTS: {
    readonly light: 300;
    readonly regular: 400;
    readonly medium: 500;
    readonly semibold: 600;
    readonly bold: 700;
    readonly extrabold: 800;
};
/** 字形单一真相源（正常 / 斜体） */
export declare const FONT_STYLES: {
    readonly normal: "normal";
    readonly italic: "italic";
};
/**
 * RN 字体家族单一真相源。
 * `sans` 与 App.tsx 注入的全局默认字体逐字同源；`mono` 只用于代码/日志等等宽场景。
 * iOS 没有 `monospace` 通用族，需 `Platform.select` 落到 Menlo —— 平台名字也收在这里，
 * 屏里只许组合 `monoIos` / `mono`，不许再写 `'Menlo'` 字面量。
 */
export declare const RN_FONT_FAMILIES: {
    readonly sans: "AlimamaFangYuanTiVF-Thin";
    readonly mono: "monospace";
    readonly monoIos: "Menlo";
};
/**
 * RN / 共享包侧消费入口:Text style 里写 `{ ...rnType.body }`。
 *
 * ⚠️ 形状纪律(2026-11-28 H5 实拍补):`rnType` 必须直接产出 RN style 键
 * `{ fontSize, lineHeight, fontWeight }` —— 不是内部表键 `{ size, lineHeight, weight }`。
 * 旧实现 `rnType = TYPE_STEPS` 把 `size`/`weight` 原样 spread 进 Text style,H5 内联样式变成
 * `size:14px`(非法 CSS),浏览器整条丢弃、全部文字退回根字号 20.8px ⇒ 字号层级全平。
 * `.size` 仍被大量屏当只读取值用,故以**不可枚举 getter** 保留别名:可读、但不参与 spread。
 */
export type RnTypeStep = {
    fontSize: number;
    lineHeight: number;
    fontWeight: (typeof FONT_WEIGHTS)[keyof typeof FONT_WEIGHTS];
    readonly size: number;
};
export declare const rnType: Record<keyof typeof TYPE_STEPS, RnTypeStep>;
/** 小程序侧消费入口:rpx 字符串形式(字号 / 行高已折 2 倍) */
export declare const taroType: Record<keyof typeof TYPE_STEPS, {
    fontSize: string;
    lineHeight: string;
    fontWeight: number;
}>;
/**
 * 语义角色 → 档位(2026-11-25 补,与 SPACING_ROLES / RADIUS_ROLES 同构):
 * **只映射本表已有档,不新造字号**(守门口径见 packages/shared/src/ui/__tests__/page-spec.test.ts
 * 「TYPE_ROLES 只映射现有档」)。角色的存在理由是让页面骨架按"这个位置是什么语义"取档,
 * 而不是让每个屏自己写死字号 —— 屏里写死 14/16 正是两端字号差 1-2px 的成因。
 */
export declare const TYPE_ROLES: {
    /** 计数徽章 / 缩略图角标 */
    readonly badge: "badge";
    /** 辅助说明 / 日期分组 */
    readonly caption: "caption";
    /** 标签 / 空态文案 */
    readonly label: "label";
    /** 小号正文 */
    readonly bodySm: "bodySm";
    /** 正文(页面默认文字) */
    readonly body: "body";
    /** 昵称 / 强调文字 */
    readonly strong: "strong";
    /** 卡片标题 */
    readonly cardTitle: "title";
    /** 页面内区段标题(小节标题,与卡片标题同档 16) */
    readonly sectionTitle: "title";
    /** 页面主标题 */
    readonly pageTitle: "display";
    /** 数据面板大数字 */
    readonly statNumber: "headline";
};
/** 角色 → 档值(RN 直接消费):与 TYPE_STEPS 逐档同值,不另立数字 */
export declare const rnTypeFor: Record<keyof typeof TYPE_ROLES, RnTypeStep>;
/** 角色 → rpx 字符串(小程序直接消费):2 倍换算只发生在 taroType 这一处,本表复用其结果 */
export declare const taroTypeFor: Record<keyof typeof TYPE_ROLES, {
    fontSize: string;
    lineHeight: string;
    fontWeight: number;
}>;
export type TypeRole = keyof typeof TYPE_ROLES;
export type TypeStepName = keyof typeof TYPE_STEPS;
export type FontWeightName = keyof typeof FONT_WEIGHTS;
//# sourceMappingURL=typography.d.ts.map