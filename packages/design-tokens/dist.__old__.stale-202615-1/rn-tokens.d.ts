/**
 * RN 专用设计令牌(mobile-rn / packages/app 共享)。
 *
 * 与 web 端 HSL shadcn 色板(packages/design-tokens/src/styles/tokens.css)并存,理由:
 * - RN NativeWind 4.x 仅支持 Tailwind v3,不兼容 v4 @theme HSL 语法
 * - RN 端用 HEX 表达,与 React Native StyleSheet 数字化颜色约定一致
 * - 单一源头:此文件为 RN tokens 唯一定义处,packages/app/theme/tokens.ts 仅 re-export
 *
 * 跨端颜色对齐策略(2026-07-28 更新,对齐 web tokens.css 2026-07-24 消除绿色改纯黑):
 * - brand.DEFAULT = #000000(rnLight/base)↔ web 亮色 --color-primary = #000000(纯黑)
 * - brand.DEFAULT = #FFFFFF(rnDark)↔ web 暗色 --color-primary = #ffffff(纯白)
 * - surface.dark = #1F2937 ↔ web darkColors.card = #1a1a1a(同深灰,保留 RN 端 Tab Bar 历史色)
 * 值漂移即 bug,修改时必须双向校对。
 */
/**
 * 扩展语义色:用于 mobile-rn 端状态徽章 / 卡片背景的细分层级。
 * - success.lighter / lightest:更浅的成功绿背景(d1fae5 / f0fdf4)
 * - success.deepText:深绿色文字(065F46,用于 success 卡片标签)
 * - warning.amber / amberLight / amberText / orangeLight:amber 警告色变体
 *   （强调天蓝统一用 brandAccent.DEFAULT,详见下方「全项目统一强调色」;已删除 warning.deep）
 * - danger.bright:亮红色(ef4444,职位薪资等强调红)
 */
export type RnSuccessTokens = {
    lightest: string;
    lighter: string;
    light: string;
    DEFAULT: string;
    deep: string;
    deepText: string;
    /** 绿底/绿徽章之上的文字·图标色(深绿 #065F46,明暗同值)。success.deep 压中性底仅 2.76(图形不达标),
     *  本档为「文字·图标在 success 色块上」专用,对 #22c55e/#EBEBEB/白底均 ≥4.5。 */
    onGreen: string;
};
export type RnWarningTokens = {
    light: string;
    amberLight: string;
    orangeLight: string;
    amber: string;
    DEFAULT: string;
    amberText: string;
    /** amber 底色之上的文字·图标色(深棕 #7c2d12,明暗同值)。surface.light 白字压 #f59e0b 仅 2.12,
     *  本档为「文字·图标在 amber 色块上」专用,对 #f59e0b 均 ≥4.5。 */
    onAmber: string;
};
export type RnDangerTokens = {
    light: string;
    DEFAULT: string;
    bright: string;
    deepText: string;
};
/** VIP 会员金色(对齐 miniapp-taro --color-vip-gold-start/end #ffd700/#ffaa00,明暗同值)。
 *  goldText 是同一金色系在白/浅底上的可读文字档:亮色 #7A5B00(≥6.3:1),暗色仍用金 #FFD700。 */
export type RnVipTokens = {
    gold: string;
    goldEnd: string;
    goldText: string;
};
/**
 * 通用玻璃底档(2026-10-16 立,底部菜单 TabBar 悬浮胶囊液态玻璃背景:半透明 + backdrop blur,
 * 下方内容若隐若现;明暗两档)。键名按 `scripts/sync-rn-tokens.mjs` 同名推导对位 tokens.css
 * `glass.bg` → `--color-glass-bg`。改值只能改 tokens.css。
 */
export type RnGlassTokens = {
    bg: string;
};
/**
 * 模型广场类型徽章三色(明暗同值)。
 * 键名按 `scripts/sync-rn-tokens.mjs` 的同名推导规则对位 tokens.css,不加第二张映射表:
 * `modelType.textBg` → `--color-model-type-text-bg`。改色值只能改 tokens.css 再跑派生器。
 */
export type RnAgentNameTokens = {
    DEFAULT: string;
};
/**
 * 描边角色档(8 角色,2026-11-15 立;2026-11-19 补具名类型)。
 *
 * 立因:守门 323 的 R5「三端角色齐全」要求 tokens.css / tailwind-preset.js / rn-tokens.ts
 * **三张表都具名可查**;此前本表只有内联字面量,判据在 RN 侧看不见"表在不在",
 * 于是"三端同源"这条只能在 web 两张表上成立。类型名是本表的机器可查锚点,改名等于撤表。
 */
export type RnStrokeTokens = {
    subtle: string;
    default: string;
    strong: string;
    inverse: string;
    field: string;
    focus: string;
    selected: string;
    danger: string;
};
/**
 * AI 输入卡聚焦紫辉光(--color-ai-input-glow 三档)。
 * 明暗同值;形状必须是命名空间,顶层标量会被 active-tokens 的 clonePalette 摊成字符对象。
 */
export type RnAiInputGlowTokens = {
    DEFAULT: string;
    soft: string;
    strong: string;
};
export type RnModelTypeTokens = {
    text: string;
    textBg: string;
    image: string;
    imageBg: string;
    av: string;
    avBg: string;
};
/** RN 端基础 tokens(向后兼容 RootNavigator Tab Bar)
 *  2026-09-04 全量对齐 web 端 tokens.css(单一来源):中性色从 Tailwind 蓝灰阶
 *  (gray/slate)切换为 shadcn 中性灰;status DEFAULT 对齐 web 语义色。
 *  brand.DEFAULT = #000000 对齐 web 亮色 --color-primary(2026-07-24 用户要求消除绿色)。 */
export declare const rnTokens: {
    readonly brand: {
        readonly DEFAULT: "#000000";
        /** 品牌底(brand.DEFAULT)之上的前景色。深色下 brand.DEFAULT 翻成白,前景必须翻黑,
         *  不得用 surface.light 代替(它在两态都是 #FFFFFF → 白底白字)。 */
        readonly foreground: "#FFFFFF";
        readonly dark: "#34D399";
        readonly cta: "#000000";
        readonly ctaForeground: "#FFFFFF";
    };
    readonly surface: {
        readonly light: "#FFFFFF";
        readonly muted: "#EBEBEB";
        readonly card: "#FFFFFF";
        readonly dark: "#262626";
        /** 输入框背景:2026-09-04 对齐 web 中性灰(原 #f0f7ff 对齐 miniapp,已切换)。 */
        readonly inputBg: "#F5F5F5";
        readonly onBrand: "#FFFFFF";
    };
    readonly text: {
        readonly primary: "#0A0A0A";
        readonly secondary: "#666666";
        readonly tertiary: "#A3A3A3";
        readonly medium: "#404040";
        readonly inverse: "#FAFAFA";
    };
    readonly border: {
        readonly light: "rgba(0,0,0,0.1)";
        readonly medium: "rgba(0,0,0,0.16)";
    };
    readonly error: {
        readonly bg: "#FFE5E5";
        readonly text: "#ff3333";
        readonly onBg: "#C0392B";
    };
    readonly overlay: {
        readonly modal: "rgba(0,0,0,0.4)";
        /** 全屏 loading 遮罩:浅色下白纱,深色下黑纱(白纱压在深底上会整屏刺眼且让 secondary 文字不可读) */
        readonly loading: "rgba(255,255,255,0.8)";
    };
    /** 全项目统一强调色(高级灰蓝,2026-09-14 用户定稿),对齐 web --color-brand-accent。
     * DEFAULT=按钮/填充底色(浅灰蓝),foreground=其上的文字色(深蓝灰,浅底白字不可读),
     * deep=白/深底上的"文字/图标"变体(对比度足够)。 */
    readonly brandAccent: {
        readonly light: "#eaf2f7";
        readonly DEFAULT: "#8fb8cc";
        readonly deep: "#456f88";
        readonly foreground: "#1e3a47";
        readonly gradFrom: "#b8d4e3";
        readonly gradTo: "#8fb8cc";
    };
    readonly glass: {
        bg: string;
    };
    readonly warning: {
        light: string;
        amberLight: string;
        orangeLight: string;
        amber: string;
        DEFAULT: string;
        amberText: string;
        onAmber: string;
    };
    readonly success: {
        lightest: string;
        lighter: string;
        light: string;
        DEFAULT: string;
        deep: string;
        deepText: string;
        onGreen: string;
    };
    readonly danger: {
        light: string;
        DEFAULT: string;
        bright: string;
        deepText: string;
    };
    readonly vip: {
        gold: string;
        goldEnd: string;
        goldText: string;
    };
    readonly modelType: {
        text: string;
        textBg: string;
        image: string;
        imageBg: string;
        av: string;
        avBg: string;
    };
    readonly agentName: {
        DEFAULT: string;
    };
    readonly stroke: {
        readonly subtle: "rgba(0, 0, 0, 0.06)";
        readonly default: "rgba(0, 0, 0, 0.1)";
        readonly strong: "rgba(0, 0, 0, 0.18)";
        readonly inverse: "rgba(255, 255, 255, 0.2)";
        readonly field: "rgba(0, 0, 0, 0.14)";
        readonly focus: "#000000";
        readonly selected: "#4a7a96";
        readonly danger: "#dc2626";
    };
    readonly aiInputGlow: {
        readonly DEFAULT: "#8b5cf6";
        readonly soft: "rgba(139, 92, 246, 0.1)";
        readonly strong: "rgba(139, 92, 246, 0.18)";
    };
    readonly gray: {
        readonly 50: "#fafafa";
        readonly 100: "#f5f5f5";
        readonly 200: "#e5e5e5";
        readonly 300: "#d4d4d4";
        readonly 400: "#a3a3a3";
        readonly 500: "#737373";
        readonly 600: "#525252";
        readonly 700: "#404040";
        readonly 800: "#262626";
        readonly 900: "#171717";
        readonly black: "#000000";
    };
};
export type RnTokens = typeof rnTokens;
/** 已解析主题(无 'system') */
export type RnThemeMode = 'light' | 'dark';
/** 动态主题 token 集。相比 base tokens 增加 surface.bg(主背景),其余字段对齐。 */
export type RnThemeTokens = {
    brand: {
        DEFAULT: string;
        foreground: string;
        dark: string;
        cta: string;
        ctaForeground: string;
    };
    selection: {
        DEFAULT: string;
        foreground: string;
    };
    surface: {
        bg: string;
        light: string;
        muted: string;
        card: string;
        dark: string;
        inputBg: string;
        chrome: string;
        onBrand: string;
    };
    text: {
        primary: string;
        secondary: string;
        tertiary: string;
        medium: string;
        inverse: string;
    };
    border: {
        light: string;
        medium: string;
    };
    error: {
        bg: string;
        text: string;
        onBg: string;
    };
    overlay: {
        modal: string;
        loading: string;
    };
    brandAccent: {
        light: string;
        DEFAULT: string;
        deep: string;
        foreground: string;
        gradFrom: string;
        gradTo: string;
    };
    glass: RnGlassTokens;
    warning: RnWarningTokens;
    success: RnSuccessTokens;
    danger: RnDangerTokens;
    vip: RnVipTokens;
    modelType: RnModelTypeTokens;
    agentName: RnAgentNameTokens;
    stroke: RnStrokeTokens;
    aiInputGlow: RnAiInputGlowTokens;
    gray: {
        50: string;
        100: string;
        200: string;
        300: string;
        400: string;
        500: string;
        600: string;
        700: string;
        800: string;
        900: string;
        black: string;
    };
};
/**
 * 浅色 token 集。2026-09-04 全量对齐 web tokens.css 亮色:
 * - surface.bg = #F5F5F5(web --color-background hsl 0 0% 96.1%):页面浅灰底 + 白卡片分层,
 *   与 web 分层体系一致(此前 RN 是白页面 + 灰卡片,层级倒置)。
 * - surface.card = #FFFFFF(web --color-card)。
 * - surface.light 保持 #FFFFFF:该字段在共享组件中用作「品牌色上的对比白字」
 *   (头像文字 / 主按钮文字),非主背景,明暗模式均保持白色。
 * - brand.DEFAULT = #000000 对齐 web 亮色 --color-primary(2026-07-24 消除绿色)。
 */
export declare const rnLightTokens: RnThemeTokens;
/**
 * 深色 token 集。2026-09-04 全量对齐 web tokens.css .dark:
 * - brand.DEFAULT = #FFFFFF 对齐 web 暗色 --color-primary(2026-07-24 消除绿色,暗色用纯白底)。
 * - surface.bg = #242424(web --color-background hsl 0 0% 14%),替换原蓝灰 #1F2937。
 * - surface.card = #1A1A1A(web --color-card hsl 0 0% 10%),替换原 #374151 中灰(登录页"灰突突"根因)。
 * - surface.light 深色改为 #262626(= surface.muted):原值 #FFFFFF 在深色模式下无论做容器背景
 *   还是做品牌色上的文字色都会导致白底白字(全项目 790 处误用)。改为深灰后,做背景时融入主题,
 *   做品牌色(brand.DEFAULT 深色=白)上的文字色时深灰字在白底上可见。真正需要"品牌色上的白字"
 *   的场景应使用 brand.foreground(浅色=白,深色=黑)或直接用 #FFFFFF 常量。
 * - surface.muted = #262626(web --color-muted hsl 0 0% 14.9%),卡片/输入框微亮层级。
 * - text/border/error/status DEFAULT 对齐 web 暗色语义色。
 */
export declare const rnDarkTokens: RnThemeTokens;
/** 按已解析主题返回对应 token 集 */
export declare function getRnTokens(theme: RnThemeMode): RnThemeTokens;
/** 源侧全量色档·亮档(RN 表里没有同名档的那些;键 = `--color-x-y` 去前缀后 camel 化)
 *  刻意用 `satisfies` 而不是 `: Record<string,string>`:后者在 noUncheckedIndexedAccess 下会把每次取用
 *  变成 `string | undefined`(实测把 apps/mobile-rn 的一枚测试顶成 TS2345),而字面量推导既保住
 *  精确键类型,又让写错的档名在编译期就红。 */
export declare const rnCssLight: {
    background: string;
    foreground: string;
    card: string;
    cardForeground: string;
    popover: string;
    popoverForeground: string;
    selectionForeground: string;
    primary: string;
    primaryForeground: string;
    cta: string;
    ctaForeground: string;
    secondary: string;
    secondaryForeground: string;
    muted: string;
    mutedForeground: string;
    mutedSoft: string;
    accent: string;
    accentForeground: string;
    destructive: string;
    destructiveForeground: string;
    input: string;
    ring: string;
    masterCanvas: string;
    masterSurface: string;
    masterSoft: string;
    masterLine: string;
    masterInk: string;
    masterInkMuted: string;
    masterInkSubtle: string;
    masterGold: string;
    masterGoldSoft: string;
    masterRed: string;
    masterRedSoft: string;
    masterGreen: string;
    masterGreenSoft: string;
    masterSoft2: string;
    masterSoft3: string;
    masterSoft4: string;
    masterLine2: string;
    masterLine3: string;
    masterInkFaint: string;
    masterViolet: string;
    masterVioletSoft: string;
    masterBlue: string;
    masterBlueSoft: string;
    masterOrange: string;
    masterOrangeSoft: string;
    masterInfo: string;
    aiInputGlowSoft: string;
    aiInputGlowStrong: string;
    strokeSubtle: string;
    strokeDefault: string;
    strokeStrong: string;
    strokeInverse: string;
    strokeField: string;
    strokeFocus: string;
    strokeSelected: string;
    strokeDanger: string;
    successForeground: string;
    warningForeground: string;
    info: string;
    infoForeground: string;
    brand50: string;
    brand100: string;
    brand200: string;
    brand300: string;
    brand400: string;
    brand500: string;
    brand600: string;
    brand700: string;
    brand800: string;
    brand900: string;
    sidebar: string;
    sidebarForeground: string;
    sidebarHover: string;
    sidebarActive: string;
    sidebarActiveHover: string;
    sidebarItemHoverBg: string;
    shellPanel: string;
    tagInactiveBg: string;
    pinnedTagBg: string;
    streamedContainerBg: string;
    streamedContainerBgHover: string;
    floatIndicatorBg: string;
    vipGoldStart: string;
    vipGoldEnd: string;
    rankGold: string;
    rankSilver: string;
    rankBronze: string;
    link: string;
    linkBg: string;
    wechatGreen: string;
    chatBubbleUser: string;
    brandAccentForeground: string;
    brandAccentDeep: string;
    brandAccentGradFrom: string;
    brandAccentGradTo: string;
    notificationBg: string;
    notificationText: string;
    toastSuccessBg: string;
    toastErrorBg: string;
    toastWarningBg: string;
    toastInfoBg: string;
    toastForeground: string;
    gold: string;
    goldMuted: string;
    alipayBlue: string;
    successTagBg: string;
    scrim: string;
    scrimForeground: string;
    dangerForeground: string;
    successTint: string;
    successTintStrong: string;
    warningTint: string;
    warningTintStrong: string;
    dangerTint: string;
    dangerTintStrong: string;
    infoTint: string;
    infoTintStrong: string;
    pinkTint: string;
    goldTint: string;
    vipGoldTint: string;
    brandAccentTint: string;
    brandAccentTintStrong: string;
    warmBg: string;
    textTertiary: string;
    textMedium: string;
    borderMedium: string;
    brandAccentLight: string;
    surfaceDark: string;
    vipCard: string;
    successDeepText: string;
    successLight: string;
    warningAmberLight: string;
    warningAmberText: string;
    warningLight: string;
    dangerLight: string;
    dangerBright: string;
    successDeep: string;
    successLighter: string;
    infoText: string;
    successText: string;
    warningText: string;
    dangerText: string;
    black: string;
    screenCanvas: string;
    surfaceLight: string;
    chrome: string;
    warningAmber: string;
    trackActiveBg: string;
    modelTypeText: string;
    modelTypeTextBg: string;
    modelTypeImage: string;
    modelTypeImageBg: string;
    modelTypeAv: string;
    modelTypeAvBg: string;
    glassBg: string;
    white2: string;
    white3: string;
    white4: string;
    white5: string;
    white6: string;
    white8: string;
    white10: string;
    white12: string;
    white14: string;
    white15: string;
    white18: string;
    white20: string;
    white30: string;
    white35: string;
    white40: string;
    white45: string;
    white50: string;
    white60: string;
    white70: string;
    white72: string;
    white75: string;
    white80: string;
    white85: string;
    white90: string;
    white95: string;
    white98: string;
    black2: string;
    black3: string;
    black4: string;
    black5: string;
    black6: string;
    black8: string;
    black10: string;
    black12: string;
    black15: string;
    black20: string;
    black25: string;
    black30: string;
    black35: string;
    black40: string;
    black45: string;
    black50: string;
    black60: string;
    black70: string;
    black75: string;
    black80: string;
    black85: string;
    black87: string;
    black90: string;
    black95: string;
    neutral50: string;
    neutral100: string;
    neutral200: string;
    neutral300: string;
    neutral400: string;
    neutral500: string;
    neutral600: string;
    neutral700: string;
    neutral800: string;
    neutral900: string;
    miniappGreenDark: string;
    miniappGreenDarker: string;
    miniappGreenDarkest: string;
    miniappGreenForeground: string;
    rankAvatarStart: string;
    rankAvatarEnd: string;
    rankTop1Bg: string;
    paymentPurpleStart: string;
    paymentPurpleEnd: string;
};
/** 源侧全量色档·暗档(.dark 未覆盖的档按 cascade 落回亮值,与守门 93 同一口径) */
export declare const rnCssDark: {
    background: string;
    foreground: string;
    card: string;
    cardForeground: string;
    popover: string;
    popoverForeground: string;
    selectionForeground: string;
    primary: string;
    primaryForeground: string;
    cta: string;
    ctaForeground: string;
    secondary: string;
    secondaryForeground: string;
    muted: string;
    mutedForeground: string;
    mutedSoft: string;
    accent: string;
    accentForeground: string;
    destructive: string;
    destructiveForeground: string;
    input: string;
    ring: string;
    masterCanvas: string;
    masterSurface: string;
    masterSoft: string;
    masterLine: string;
    masterInk: string;
    masterInkMuted: string;
    masterInkSubtle: string;
    masterGold: string;
    masterGoldSoft: string;
    masterRed: string;
    masterRedSoft: string;
    masterGreen: string;
    masterGreenSoft: string;
    masterSoft2: string;
    masterSoft3: string;
    masterSoft4: string;
    masterLine2: string;
    masterLine3: string;
    masterInkFaint: string;
    masterViolet: string;
    masterVioletSoft: string;
    masterBlue: string;
    masterBlueSoft: string;
    masterOrange: string;
    masterOrangeSoft: string;
    masterInfo: string;
    aiInputGlowSoft: string;
    aiInputGlowStrong: string;
    strokeSubtle: string;
    strokeDefault: string;
    strokeStrong: string;
    strokeInverse: string;
    strokeField: string;
    strokeFocus: string;
    strokeSelected: string;
    strokeDanger: string;
    successForeground: string;
    warningForeground: string;
    info: string;
    infoForeground: string;
    brand50: string;
    brand100: string;
    brand200: string;
    brand300: string;
    brand400: string;
    brand500: string;
    brand600: string;
    brand700: string;
    brand800: string;
    brand900: string;
    sidebar: string;
    sidebarForeground: string;
    sidebarHover: string;
    sidebarActive: string;
    sidebarActiveHover: string;
    sidebarItemHoverBg: string;
    shellPanel: string;
    tagInactiveBg: string;
    pinnedTagBg: string;
    streamedContainerBg: string;
    streamedContainerBgHover: string;
    floatIndicatorBg: string;
    vipGoldStart: string;
    vipGoldEnd: string;
    rankGold: string;
    rankSilver: string;
    rankBronze: string;
    link: string;
    linkBg: string;
    wechatGreen: string;
    chatBubbleUser: string;
    brandAccentForeground: string;
    brandAccentDeep: string;
    brandAccentGradFrom: string;
    brandAccentGradTo: string;
    notificationBg: string;
    notificationText: string;
    toastSuccessBg: string;
    toastErrorBg: string;
    toastWarningBg: string;
    toastInfoBg: string;
    toastForeground: string;
    gold: string;
    goldMuted: string;
    alipayBlue: string;
    successTagBg: string;
    scrim: string;
    scrimForeground: string;
    dangerForeground: string;
    successTint: string;
    successTintStrong: string;
    warningTint: string;
    warningTintStrong: string;
    dangerTint: string;
    dangerTintStrong: string;
    infoTint: string;
    infoTintStrong: string;
    pinkTint: string;
    goldTint: string;
    vipGoldTint: string;
    brandAccentTint: string;
    brandAccentTintStrong: string;
    warmBg: string;
    textTertiary: string;
    textMedium: string;
    borderMedium: string;
    brandAccentLight: string;
    surfaceDark: string;
    vipCard: string;
    successDeepText: string;
    successLight: string;
    warningAmberLight: string;
    warningAmberText: string;
    warningLight: string;
    dangerLight: string;
    dangerBright: string;
    successDeep: string;
    successLighter: string;
    infoText: string;
    successText: string;
    warningText: string;
    dangerText: string;
    black: string;
    screenCanvas: string;
    surfaceLight: string;
    chrome: string;
    warningAmber: string;
    trackActiveBg: string;
    modelTypeText: string;
    modelTypeTextBg: string;
    modelTypeImage: string;
    modelTypeImageBg: string;
    modelTypeAv: string;
    modelTypeAvBg: string;
    glassBg: string;
    white2: string;
    white3: string;
    white4: string;
    white5: string;
    white6: string;
    white8: string;
    white10: string;
    white12: string;
    white14: string;
    white15: string;
    white18: string;
    white20: string;
    white30: string;
    white35: string;
    white40: string;
    white45: string;
    white50: string;
    white60: string;
    white70: string;
    white72: string;
    white75: string;
    white80: string;
    white85: string;
    white90: string;
    white95: string;
    white98: string;
    black2: string;
    black3: string;
    black4: string;
    black5: string;
    black6: string;
    black8: string;
    black10: string;
    black12: string;
    black15: string;
    black20: string;
    black25: string;
    black30: string;
    black35: string;
    black40: string;
    black45: string;
    black50: string;
    black60: string;
    black70: string;
    black75: string;
    black80: string;
    black85: string;
    black87: string;
    black90: string;
    black95: string;
    neutral50: string;
    neutral100: string;
    neutral200: string;
    neutral300: string;
    neutral400: string;
    neutral500: string;
    neutral600: string;
    neutral700: string;
    neutral800: string;
    neutral900: string;
    miniappGreenDark: string;
    miniappGreenDarker: string;
    miniappGreenDarkest: string;
    miniappGreenForeground: string;
    rankAvatarStart: string;
    rankAvatarEnd: string;
    rankTop1Bg: string;
    paymentPurpleStart: string;
    paymentPurpleEnd: string;
};
/**
 * 按主题取源档。屏内取色的正确写法是 `rnCssColor(themeMode, 'black50')`,不是 `'rgba(0,0,0,0.5)'` ——
 * 后者在 tokens.css 改值后**不会**跟着变,而前者会(且明暗自动翻面)。
 */
export declare function rnCssColor(theme: RnThemeMode, key: keyof typeof rnCssLight): string;
//# sourceMappingURL=rn-tokens.d.ts.map