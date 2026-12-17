// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

import { INK_MOTIF, SKIN_PRESETS, type SkinPresetId } from './skins.js'

/**
 * 扩展语义色:用于 mobile-rn 端状态徽章 / 卡片背景的细分层级。
 * - success.lighter / lightest:更浅的成功绿背景(d1fae5 / f0fdf4)
 * - success.deepText:深绿色文字(065F46,用于 success 卡片标签)
 * - warning.amber / amberLight / amberText / orangeLight:amber 警告色变体
 *   （强调一律用 brandAccent.deep;浅蓝档 light/DEFAULT 已于 2026-12-09 退役,值中性化;已删除 warning.deep）
 * - danger.bright:亮红色(ef4444,职位薪资等强调红)
 */
export type RnSuccessTokens = {
  lightest: string
  lighter: string
  light: string
  DEFAULT: string
  deep: string
  deepText: string
  /** 绿底/绿徽章之上的文字·图标色(深绿 #065F46,明暗同值)。success.deep 压中性底仅 2.76(图形不达标),
   *  本档为「文字·图标在 success 色块上」专用,对 #22c55e/#EBEBEB/白底均 ≥4.5。 */
  onGreen: string
}

export type RnWarningTokens = {
  light: string
  amberLight: string
  orangeLight: string
  amber: string
  DEFAULT: string
  amberText: string
  /** amber 底色之上的文字·图标色(深棕 #7c2d12,明暗同值)。surface.light 白字压 #f59e0b 仅 2.12,
   *  本档为「文字·图标在 amber 色块上」专用,对 #f59e0b 均 ≥4.5。 */
  onAmber: string
}

export type RnDangerTokens = {
  light: string
  DEFAULT: string
  bright: string
  deepText: string
}

/** VIP 会员金色(对齐 miniapp-taro --color-vip-gold-start/end #ffd700/#ffaa00,明暗同值)。
 *  goldText 是同一金色系在白/浅底上的可读文字档:亮色 #7A5B00(≥6.3:1),暗色仍用金 #FFD700。 */
export type RnVipTokens = {
  gold: string
  goldEnd: string
  goldText: string
}

/**
 * 模型广场类型徽章三色(明暗同值)。
 * 键名按 `scripts/sync-rn-tokens.mjs` 的同名推导规则对位 tokens.css,不加第二张映射表:
 * `modelType.textBg` → `--color-model-type-text-bg`。改色值只能改 tokens.css 再跑派生器。
 */
export type RnAgentNameTokens = {
  DEFAULT: string
}

/**
 * 描边角色档(8 角色,2026-11-15 立;2026-11-19 补具名类型)。
 *
 * 立因:守门 323 的 R5「三端角色齐全」要求 tokens.css / tailwind-preset.js / rn-tokens.ts
 * **三张表都具名可查**;此前本表只有内联字面量,判据在 RN 侧看不见"表在不在",
 * 于是"三端同源"这条只能在 web 两张表上成立。类型名是本表的机器可查锚点,改名等于撤表。
 */
export type RnStrokeTokens = {
  subtle: string
  default: string
  strong: string
  inverse: string
  focus: string
  selected: string
  danger: string
  warning: string
  success: string
  info: string
  brandAi: string
  selectedSoft: string
  dangerSoft: string
  warningSoft: string
  successSoft: string
  infoSoft: string
  brandAiSoft: string
}

/**
 * AI 输入卡聚焦紫辉光(--color-ai-input-glow 三档)。
 * 明暗同值;形状必须是命名空间,顶层标量会被 active-tokens 的 clonePalette 摊成字符对象。
 */
export type RnAiInputGlowTokens = {
  DEFAULT: string
  soft: string
  strong: string
}

/**
 * AI 微光族(--color-glow-gold-soft / --color-glow-gold-strong,2026-12-12 品牌 AI 质感)。
 * 黑金微光:只做光晕/边缘发光,不做实底填充(实底走顶层 gold / goldMuted)。
 * 明暗两档不同值(暗档更亮,深底上光要透得出来),派生自 tokens.css,勿手改值。
 */
export type RnGlowTokens = {
  goldSoft: string
  goldStrong: string
}

export type RnModelTypeTokens = {
  text: string
  textBg: string
  image: string
  imageBg: string
  av: string
  avBg: string
}

/** RN 端基础 tokens(向后兼容 RootNavigator Tab Bar)
 *  2026-09-04 全量对齐 web 端 tokens.css(单一来源):中性色从 Tailwind 蓝灰阶
 *  (gray/slate)切换为 shadcn 中性灰;status DEFAULT 对齐 web 语义色。
 *  brand.DEFAULT = #000000 对齐 web 亮色 --color-primary(2026-07-24 用户要求消除绿色)。 */
export const rnTokens = {
  /* rn-tokens:managed —— 本表凡能由 tokens.css 推出的档,值由 scripts/sync-rn-tokens.mjs 原位写回(勿手改这些值);推不到的档属 RN 专属或源里无同名变量,仍是手抄 */
  brand: {
    DEFAULT: '#000000',
    /** 品牌底(brand.DEFAULT)之上的前景色。深色下 brand.DEFAULT 翻成白,前景必须翻黑,
     *  不得用 surface.light 代替(它在两态都是 #FFFFFF → 白底白字)。 */
    foreground: '#FFFFFF',
    dark: '#34D399',
    cta: '#000000',
    ctaForeground: '#FFFFFF',
  },
  surface: {
    light: '#FFFFFF',
    muted: '#EBEBEB',
    card: '#FFFFFF',
    dark: '#262626',
    /**
     * 输入框背景。2026-09-04 曾对齐 web 中性灰 #F5F5F5;2026-12-15 真机实测改为白:
     * 亮档页底也是 #F5F5F5,输入框直接落在页底时与背景完全重合、只剩描边可见(资讯页搜索框即此症)。
     * 改白后:灰页底上是白块、白卡上靠描边区分,两处都读得出来。
     */
    inputBg: '#FFFFFF',
    onBrand: '#FFFFFF',
  },
  text: {
    primary: '#0A0A0A',
    secondary: '#666666',
    tertiary: '#686868',
    medium: '#404040',
    inverse: '#FAFAFA',
  },
  error: {
    bg: '#FFE5E5',
    text: '#ff3333',
    onBg: '#C0392B',
  },
  overlay: {
    modal: 'rgba(0,0,0,0.4)',
    /** 全屏 loading 遮罩:浅色下白纱,深色下黑纱(白纱压在深底上会整屏刺眼且让 secondary 文字不可读) */
    loading: 'rgba(255,255,255,0.8)',
  },
  /** 全项目统一强调色(高级灰蓝,2026-09-14 用户定稿),对齐 web --color-brand-accent。
   * DEFAULT=按钮/填充底色(浅灰蓝),foreground=其上的文字色(深蓝灰,浅底白字不可读),
   * deep=白/深底上的"文字/图标"变体(对比度足够)。 */
  brandAccent: {
    light: '#ebebeb',
    DEFAULT: '#456f88',
    deep: '#456f88',
    foreground: '#ffffff',
    gradFrom: '#5b7f97',
    gradTo: '#456f88',
  },

  warning: {
    light: '#fffbeb',
    amberLight: '#fef3c7',
    orangeLight: '#fff7ed',
    amber: '#f59e0b',
    DEFAULT: '#f59e0b',
    amberText: '#92400e',
    onAmber: '#5c230e',
  } satisfies RnWarningTokens,
  success: {
    lightest: '#f0fdf4',
    lighter: '#d1fae5',
    light: '#ecfdf5',
    DEFAULT: '#22c55e',
    deep: '#166534',
    deepText: '#065F46',
    onGreen: '#052E16',
  } satisfies RnSuccessTokens,
  danger: {
    light: '#fee2e2',
    DEFAULT: '#dc2626',
    bright: '#f87171',
    deepText: '#b91c1c',
  } satisfies RnDangerTokens,
  vip: {
    gold: '#FFD700',
    goldEnd: '#FFAA00',
    goldText: '#7A5B00',
  } satisfies RnVipTokens,
  /* 模型广场类型徽章(明暗同值)—— 值由 scripts/sync-rn-tokens.mjs 从 tokens.css 派生,勿手改 */
  modelType: {
    text: '#0B63B0',
    textBg: '#e8f4fd',
    image: '#c41e7a',
    imageBg: '#fde8f5',
    av: '#2e7d32',
    avBg: '#e8f5e9',
  } satisfies RnModelTypeTokens,
  /* 智能体卡片名称链接色(对齐 --color-agent-name,明暗同值)—— 同上,派生态。
     必须是「命名空间 + DEFAULT」而不是顶层标量:mobile-rn 的 theme/active-tokens.ts 按命名空间
     浅拷与就地覆写(clonePalette / apply),顶层字符串会被摊成字符对象 ⇒ 运行时是不合法颜色。 */
  agentName: { DEFAULT: '#517bff' } satisfies RnAgentNameTokens,
  /* AI 微光族亮档(2026-12-12 品牌 AI 质感):只做光晕/边缘发光,不做实底;派生自 tokens.css */
  glow: { goldSoft: 'rgba(212, 175, 106, 0.1)', goldStrong: 'rgba(212, 175, 106, 0.26)' },
  /* 描边角色档:值与 rnCssLight.stroke* 同源,由 sync-rn-tokens.mjs 派生 */
  stroke: {
    subtle: 'rgba(0, 0, 0, 0.06)',
    default: 'rgba(0,0,0,0.12)',
    strong: 'rgba(0,0,0,0.2)',
    inverse: 'rgba(255, 255, 255, 0.2)',
    focus: '#000000',
    selected: '#456f88',
    danger: '#dc2626',
    warning: '#f59f0a',
    success: '#21c45d',
    info: '#0da2e7',
    brandAi: '#7c3aed',
    selectedSoft: 'rgba(69, 111, 136, 0.35)',
    dangerSoft: 'rgba(220, 38, 38, 0.35)',
    warningSoft: 'rgba(245, 159, 10, 0.35)',
    successSoft: 'rgba(33, 196, 93, 0.35)',
    infoSoft: 'rgba(13, 162, 231, 0.35)',
    brandAiSoft: 'rgba(124, 58, 237, 0.35)',
  },
  /* AI 输入卡聚焦紫辉光:唯一效果源 --color-ai-input-glow-*;明暗同值 */
  aiInputGlow: {
    DEFAULT: '#8b5cf6',
    soft: 'rgba(139, 92, 246, 0.1)',
    strong: 'rgba(139, 92, 246, 0.18)',
  },
  gray: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
    black: '#000000',
  },
} as const

export type RnTokens = typeof rnTokens

/** 已解析主题(无 'system') */
export type RnThemeMode = 'light' | 'dark'

/** 动态主题 token 集。相比 base tokens 增加 surface.bg(主背景),其余字段对齐。 */
export type RnThemeTokens = {
  brand: {
    DEFAULT: string
    foreground: string
    dark: string
    /* CTA 实底档(2026-09-26 用户定稿,回翻):亮=纯黑底/纯白字,暗=纯白底/纯黑字,
     * 与 brand.DEFAULT 同一明暗行为(tokens.css 同步覆盖,.dark 显式翻面)。
     * 2026-09-24 的"明暗同值 #4A7A96"设计已废。
     * 对应 tokens.css @theme/.dark --color-cta / --color-cta-foreground(守门 93 已登记映射)。 */
    cta: string
    ctaForeground: string
  }
  /* 选中态档(2026-09-30 用户定稿,登录页分段控件三端收口):DEFAULT=被选中胶囊的底色,
   * foreground=其上的文字。亮=纯白底/近黑字,暗=纯黑底/近白字 —— 对应 tokens.css
   * @theme/.dark 的 --color-selection / --color-selection-foreground(值由
   * scripts/sync-rn-tokens.mjs 派生,勿手改)。
   * 必须是「命名空间 + DEFAULT/foreground」而不是两个顶层标量:mobile-rn 的
   * theme/active-tokens.ts 用 clonePalette 逐命名空间浅拷(`{ ...src[ns] }`),
   * 顶层字符串会被摊成字符对象 ⇒ 运行时是不合法颜色(与 agentName 同一条理由)。 */
  selection: { DEFAULT: string; foreground: string }
  /**
   * surface 四层契约(2026-12-09 用户定案,RN 端唯一底色写法):
   *   L0 页面底 = bg(导航器 sceneStyle 已画,页面根容器只允许这一个)
   *   L1 区域容器 = 不画底(透明,靠页底;分组用间距/标题,不堆色块)
   *   L2 卡片/面板/弹层/表单块 = card
   *   L3 卡片内次级条/输入框 = inputBg;小块标签/头像底 = muted
   * light 不是容器档:它是「品牌底上的对比白字」(两态恒白/深色近白),
   * 拿它当容器底会在深色下与页底只差 2 阶、卡片融进背景 —— 守门 check-rn-surface-layers。
   */
  surface: {
    bg: string
    light: string
    muted: string
    card: string
    dark: string
    inputBg: string
    chrome: string
    onBrand: string
  }
  text: { primary: string; secondary: string; tertiary: string; medium: string; inverse: string }
  error: { bg: string; text: string; onBg: string }
  overlay: { modal: string; loading: string }
  /* brandAccent:高级灰蓝(2026-09-14 定稿;2026-12-09 浅蓝档退役)。light/DEFAULT 值已中性化
   * (light=muted 灰,DEFAULT=deep 深蓝),仅为旧引用兼容;新代码一律 deep 做文字/描边、surface 做容器、
   * brand.cta 做主按钮;foreground 随浅底退役,gradFrom/gradTo 无消费者。 */
  brandAccent: {
    light: string
    DEFAULT: string
    deep: string
    foreground: string
    gradFrom: string
    gradTo: string
  }

  warning: RnWarningTokens
  success: RnSuccessTokens
  danger: RnDangerTokens
  vip: RnVipTokens
  /* 模型广场类型徽章三色(--color-model-type-*;明暗同值,派生自 tokens.css) */
  modelType: RnModelTypeTokens
  /* 智能体卡片名称链接色(--color-agent-name;明暗同值,派生自 tokens.css)。
     形状取 { DEFAULT } 而非裸字符串,原因见 rnTokens 内同档注释(active-tokens 逐命名空间覆写)。 */
  agentName: RnAgentNameTokens
  /* 描边角色档(2026-11-15 立)。聚焦档是全项目唯一允许取墨的描边角色。 */
  stroke: RnStrokeTokens
  /* AI 输入卡聚焦紫辉光(--color-ai-input-glow-*;明暗同值,派生自 tokens.css) */
  aiInputGlow: RnAiInputGlowTokens
  /* AI 微光族(--color-glow-gold-*;明暗两档,派生自 tokens.css;黑金微光只做光晕不做实底) */
  glow: RnGlowTokens
  gray: {
    50: string
    100: string
    200: string
    300: string
    400: string
    500: string
    600: string
    700: string
    800: string
    900: string
    black: string
  }
}

/**
 * 浅色 token 集。2026-09-04 全量对齐 web tokens.css 亮色:
 * - surface.bg = #F5F5F5(web --color-background hsl 0 0% 96.1%):页面浅灰底 + 白卡片分层,
 *   与 web 分层体系一致(此前 RN 是白页面 + 灰卡片,层级倒置)。
 * - surface.card = #FFFFFF(web --color-card)。
 * - surface.light 保持 #FFFFFF:该字段在共享组件中用作「品牌色上的对比白字」
 *   (头像文字 / 主按钮文字),非主背景,明暗模式均保持白色。
 * - brand.DEFAULT = #000000 对齐 web 亮色 --color-primary(2026-07-24 消除绿色)。
 */
export const rnLightTokens: RnThemeTokens = {
  /* rn-tokens:managed —— 本表凡能由 tokens.css 推出的档,值由 scripts/sync-rn-tokens.mjs 原位写回(勿手改这些值);推不到的档属 RN 专属或源里无同名变量,仍是手抄 */
  brand: {
    DEFAULT: '#000000',
    foreground: '#FFFFFF',
    dark: '#34D399',
    cta: '#000000',
    ctaForeground: '#FFFFFF',
  },
  /* 选中态档(亮):纯白底 + 近黑字。值派生自 tokens.css @theme --color-selection(-foreground)。 */
  selection: { DEFAULT: '#FFFFFF', foreground: '#0A0A0A' },
  surface: {
    bg: '#F5F5F5',
    light: '#FFFFFF',
    muted: '#EBEBEB',
    card: '#FFFFFF',
    dark: '#262626',
    inputBg: '#FFFFFF',
    chrome: '#FFFFFF',
    onBrand: '#FFFFFF',
  },
  text: {
    primary: '#0A0A0A',
    secondary: '#666666',
    tertiary: '#686868',
    medium: '#404040',
    inverse: '#FAFAFA',
  },
  error: { bg: '#FFE5E5', text: '#ff3333', onBg: '#C0392B' },
  overlay: { modal: 'rgba(0,0,0,0.4)', loading: 'rgba(255,255,255,0.8)' },
  brandAccent: {
    light: '#ebebeb',
    DEFAULT: '#456f88',
    deep: '#456f88',
    foreground: '#ffffff',
    gradFrom: '#5b7f97',
    gradTo: '#456f88',
  },

  warning: {
    light: '#fffbeb',
    amberLight: '#fef3c7',
    orangeLight: '#fff7ed',
    amber: '#f59e0b',
    DEFAULT: '#f59e0b',
    amberText: '#92400e',
    onAmber: '#5c230e',
  },
  success: {
    lightest: '#f0fdf4',
    lighter: '#d1fae5',
    light: '#ecfdf5',
    DEFAULT: '#22c55e',
    deep: '#166534',
    deepText: '#065F46',
    onGreen: '#052E16',
  },
  danger: { light: '#fee2e2', DEFAULT: '#dc2626', bright: '#f87171', deepText: '#b91c1c' },
  vip: { gold: '#FFD700', goldEnd: '#FFAA00', goldText: '#7A5B00' },
  /* 值由 scripts/sync-rn-tokens.mjs 从 tokens.css 派生(--color-model-type-* / --color-agent-name),勿手改 */
  modelType: {
    text: '#0B63B0',
    textBg: '#e8f4fd',
    image: '#c41e7a',
    imageBg: '#fde8f5',
    av: '#2e7d32',
    avBg: '#e8f5e9',
  },
  agentName: { DEFAULT: '#517bff' },
  /* AI 微光族亮档(2026-12-12 品牌 AI 质感):只做光晕/边缘发光,不做实底;派生自 tokens.css */
  glow: { goldSoft: 'rgba(212, 175, 106, 0.1)', goldStrong: 'rgba(212, 175, 106, 0.26)' },
  /* 描边角色档:值与 rnCssLight.stroke* 同源,由 sync-rn-tokens.mjs 派生(--color-stroke-*),勿手改 */
  stroke: {
    subtle: 'rgba(0, 0, 0, 0.06)',
    default: 'rgba(0,0,0,0.12)',
    strong: 'rgba(0,0,0,0.2)',
    inverse: 'rgba(255, 255, 255, 0.2)',
    focus: '#000000',
    selected: '#456f88',
    danger: '#dc2626',
    warning: '#f59f0a',
    success: '#21c45d',
    info: '#0da2e7',
    brandAi: '#7c3aed',
    selectedSoft: 'rgba(69, 111, 136, 0.35)',
    dangerSoft: 'rgba(220, 38, 38, 0.35)',
    warningSoft: 'rgba(245, 159, 10, 0.35)',
    successSoft: 'rgba(33, 196, 93, 0.35)',
    infoSoft: 'rgba(13, 162, 231, 0.35)',
    brandAiSoft: 'rgba(124, 58, 237, 0.35)',
  },
  /* AI 输入卡聚焦紫辉光(明暗同值,派生自 tokens.css) */
  aiInputGlow: {
    DEFAULT: '#8b5cf6',
    soft: 'rgba(139, 92, 246, 0.1)',
    strong: 'rgba(139, 92, 246, 0.18)',
  },
  gray: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
    black: '#000000',
  },
}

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
/* CTA 独立档(2026-09-26 回翻):主按钮/选中胶囊一律 brand.cta + brand.ctaForeground 成对,
 * 即 web 的 --color-cta + --color-cta-foreground —— 暗色纯白底/黑字,与 brand.DEFAULT 同一明暗行为;
 * 要调观感就改 tokens.css 的 .dark --color-cta 一处,三端一起动。 */
export const rnDarkTokens: RnThemeTokens = {
  /* rn-tokens:managed —— 本表凡能由 tokens.css 推出的档,值由 scripts/sync-rn-tokens.mjs 原位写回(勿手改这些值);推不到的档属 RN 专属或源里无同名变量,仍是手抄 */
  brand: {
    DEFAULT: '#FFFFFF',
    foreground: '#000000',
    dark: '#34D399',
    cta: '#ffffff',
    ctaForeground: '#000000',
  },
  /* 选中态档(暗):纯黑底 + 近白字(2026-09-30 用户定稿,登录页分段控件三端收口)。
     值派生自 tokens.css .dark --color-selection(-foreground),不得在此另取一档。 */
  selection: { DEFAULT: '#000000', foreground: '#FAFAFA' },
  surface: {
    bg: '#242424',
    light: '#262626',
    muted: '#262626',
    card: '#1A1A1A',
    dark: '#171717',
    inputBg: '#262626',
    chrome: '#262626',
    onBrand: '#000000',
  },
  text: {
    primary: '#FAFAFA',
    secondary: '#A3A3A3',
    tertiary: '#8E8E8E',
    medium: '#D4D4D4',
    inverse: '#0A0A0A',
  },
  error: { bg: '#7F1D1D', text: '#ff3333', onBg: '#FCA5A5' },
  overlay: { modal: 'rgba(0,0,0,0.6)', loading: 'rgba(0,0,0,0.6)' },
  brandAccent: {
    light: '#262626',
    DEFAULT: '#a3c4d6',
    deep: '#a3c4d6',
    foreground: '#0a0a0a',
    gradFrom: '#a3c4d6',
    gradTo: '#a3c4d6',
  },
  /* 暗档值同样由 scripts/sync-rn-tokens.mjs 派生(tokens.css .dark 里成对声明) */
  warning: {
    light: '#451a03',
    amberLight: '#78350f',
    orangeLight: '#431407',
    amber: '#fbbf24',
    DEFAULT: '#f59e0b',
    amberText: '#fbbf24',
    onAmber: '#5c230e',
  },
  success: {
    lightest: '#052e16',
    lighter: '#064e3b',
    light: '#052e16',
    DEFAULT: '#2dd269',
    deep: '#16a34a',
    deepText: '#86efac',
    onGreen: '#052E16',
  },
  danger: { light: '#7f1d1d', DEFAULT: '#ef4444', bright: '#fca5a5', deepText: '#ff9e9e' },
  vip: { gold: '#FFD700', goldEnd: '#FFAA00', goldText: '#FFD700' },
  /* 明暗同值档:暗档值同样由 scripts/sync-rn-tokens.mjs 派生(tokens.css .dark 里成对声明) */
  modelType: {
    text: '#0B63B0',
    textBg: '#e8f4fd',
    image: '#c41e7a',
    imageBg: '#fde8f5',
    av: '#2e7d32',
    avBg: '#e8f5e9',
  },
  agentName: { DEFAULT: '#517bff' },
  /* AI 微光族暗档(2026-12-12 品牌 AI 质感):深底上更亮,0.14 / 0.34;派生自 tokens.css */
  glow: { goldSoft: 'rgba(230, 201, 134, 0.14)', goldStrong: 'rgba(230, 201, 134, 0.34)' },
  /* 描边角色档:值与 rnCssDark.stroke* 同源,由 sync-rn-tokens.mjs 派生(--color-stroke-*),勿手改 */
  stroke: {
    subtle: 'rgba(255, 255, 255, 0.08)',
    default: 'rgba(255,255,255,0.14)',
    strong: 'rgba(255,255,255,0.24)',
    inverse: 'rgba(0, 0, 0, 0.3)',
    focus: '#FFFFFF',
    selected: '#a3c4d6',
    danger: '#ef4444',
    warning: '#eea62b',
    success: '#2dd269',
    info: '#30aee8',
    brandAi: '#a78bfa',
    selectedSoft: 'rgba(163, 196, 214, 0.35)',
    dangerSoft: 'rgba(239, 68, 68, 0.35)',
    warningSoft: 'rgba(238, 166, 43, 0.35)',
    successSoft: 'rgba(45, 210, 105, 0.35)',
    infoSoft: 'rgba(48, 174, 232, 0.35)',
    brandAiSoft: 'rgba(167, 139, 250, 0.35)',
  },
  /* AI 输入卡聚焦紫辉光(明暗同值,派生自 tokens.css) */
  aiInputGlow: {
    DEFAULT: '#8b5cf6',
    soft: 'rgba(139, 92, 246, 0.1)',
    strong: 'rgba(139, 92, 246, 0.18)',
  },
  gray: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
    black: '#000000',
  },
}

/**
 * 把皮肤(如「水墨山河」)的语义色叠到一份 RN token 集上 —— **就地改 target**。
 *
 * 2026-12-18 单一映射源:皮肤在 RN 端有三条取色通道,此前只有 mobile-rn 的可变 token 单例
 * 叠了皮肤(而且漏了页底 surface.bg),共享屏(`getTokens` → 基准色板)与 NativeWind
 * className(CSS 变量另一条通道)都没叠 ⇒ 水墨下水墨页底还是中性灰、卡片却是宣纸暖白,
 * 正是李总报的「区域容器底色跟页底冲突且不一致」。现在映射只住这一份:
 *   - mobile-rn 的 active-tokens 单例调它(内存单例)
 *   - `getRnTokens` 调它(共享屏,按皮肤缓存一份克隆)
 *   - App 根节点把同一张色板写进 NativeWind CSS 变量
 * 六键口径与 web `--custom-*` 通道一致:primary→brand.DEFAULT / background→surface.bg /
 * foreground→text.primary / card→surface.card / muted→surface.muted+inputBg / border→stroke.default。
 * 状态色(success/warning/danger)是语义色,不随皮肤染。
 */
export function applyRnSkinToTokens(
  target: RnThemeTokens,
  mode: RnThemeMode,
  skin: SkinPresetId,
): void {
  const palette = SKIN_PRESETS[skin][mode]
  const isLight = mode === 'light'
  target.brand.DEFAULT = palette.primary
  // 朱砂底上的前景是白字(亮档 primary #9E3B2E 对白字 ≥7:1;暗档 #C25A49 对白字 ≥4.6:1)
  target.brand.foreground = '#FFFFFF'
  // 页底必须跟着皮肤走:surface.bg 是四层契约的 L0(页面根/导航器场景底),漏了它
  // 页面底停在基准灰、卡面却是皮肤色,两块底色直接打架。chrome 同族一并染(亮=卡面,暗=次面)。
  target.surface.bg = palette.background
  target.surface.light = palette.background
  target.surface.card = palette.card
  target.surface.muted = palette.muted
  target.surface.inputBg = palette.muted
  target.surface.chrome = isLight ? palette.card : palette.muted
  target.text.primary = palette.foreground
  // 次要/三级文字按墨色降权,不用透明度(RN 的 opacity 会连带图标底一起变淡)
  target.text.secondary = isLight ? '#59625F' : '#B6B1A5'
  target.text.tertiary = isLight ? '#8A8578' : '#8F8A80'
  target.text.medium = isLight ? '#414A47' : '#CFCABE'
  target.stroke.default = palette.border
  target.stroke.strong = isLight ? '#A9A192' : '#4A5459'
  // 强调色取山水青绿(石青),与朱砂主色形成「印章 + 山色」的中国画对位
  target.brandAccent.DEFAULT = isLight ? INK_MOTIF.jade : '#5E8C79'
  target.brandAccent.light = isLight ? '#E7EFE9' : '#1F2B27'
  target.brandAccent.deep = isLight ? '#2F5A4A' : '#7FB09B'
}

/**
 * 皮肤 → NativeWind CSS 变量表(className 取色通道)。
 *
 * 与 `applyRnSkinToTokens` 同一张 SKIN_PRESETS 色板、同一口径;mobile-rn 的 App 根节点经
 * `vars()` 挂到根 View,让 Tailwind className(bg-background / bg-card / bg-muted /
 * text-foreground / text-muted-foreground / border-stroke-default / bg-brand)在皮肤下
 * 与 JS token 通道取到同一组颜色 —— 这是第三条取色通道(前两条:mobile-rn 内存单例、共享层 getRnTokens)。
 * 不返回 CTA / 状态色:CTA 保持基准档明暗反转,状态色是语义色不随皮肤染。
 */
export function rnSkinCssVars(mode: RnThemeMode, skin: SkinPresetId): Record<string, string> {
  const palette = SKIN_PRESETS[skin][mode]
  const isLight = mode === 'light'
  return {
    '--color-background': palette.background,
    '--color-foreground': palette.foreground,
    '--color-card': palette.card,
    '--color-card-foreground': palette.foreground,
    '--color-popover': palette.card,
    '--color-popover-foreground': palette.foreground,
    '--color-muted': palette.muted,
    '--color-muted-foreground': isLight ? '#59625F' : '#B6B1A5',
    '--color-secondary': palette.muted,
    '--color-accent': palette.muted,
    '--color-brand': palette.primary,
    '--color-stroke-default': palette.border,
    '--color-stroke-strong': isLight ? '#A9A192' : '#4A5459',
  }
}

/** 共享层当前生效的皮肤(null = 基准档)。由 mobile-rn 的 active-tokens 同步,默认 null。 */
let activeRnSkin: SkinPresetId | null = null
/** 皮肤态 token 集缓存(按皮肤×明暗各一份,对象身份稳定,消费方 useMemo 不抖动) */
let skinnedRnCache: {
  skin: SkinPresetId | null
  light: RnThemeTokens | null
  dark: RnThemeTokens | null
} = {
  skin: null,
  light: null,
  dark: null,
}

/**
 * 设置共享层(`getRnTokens` 消费方:共享屏 / 组件)当前生效的皮肤。
 * mobile-rn 的 active-tokens 在每次 `apply()` 后调用;web / 小程序不调用即基准档(行为不变)。
 */
export function setActiveRnSkin(skin: SkinPresetId | null): void {
  if (skin === activeRnSkin) return
  activeRnSkin = skin
  skinnedRnCache = { skin, light: null, dark: null }
}

export function getActiveRnSkin(): SkinPresetId | null {
  return activeRnSkin
}

/**
 * 按已解析主题返回对应 token 集。
 *
 * 皮肤生效时返回叠了皮肤的缓存副本(逐命名空间浅拷,不动 rnLightTokens/rnDarkTokens 源表);
 * 未设皮肤时原样返回基准表(与 2026-12-18 前逐位一致)。
 */
export function getRnTokens(theme: RnThemeMode): RnThemeTokens {
  const base = theme === 'dark' ? rnDarkTokens : rnLightTokens
  if (!activeRnSkin) return base
  if (skinnedRnCache.skin !== activeRnSkin) {
    skinnedRnCache = { skin: activeRnSkin, light: null, dark: null }
  }
  const cached = theme === 'dark' ? skinnedRnCache.dark : skinnedRnCache.light
  if (cached) return cached
  const source = base as unknown as Record<string, Record<string, string>>
  const copy: Record<string, Record<string, string>> = {}
  for (const ns of Object.keys(source)) copy[ns] = { ...source[ns] }
  const skinned = copy as unknown as RnThemeTokens
  applyRnSkinToTokens(skinned, theme, activeRnSkin)
  if (theme === 'dark') skinnedRnCache.dark = skinned
  else skinnedRnCache.light = skinned
  return skinned
}

/* rn-tokens:derived-palette:begin —— 由 scripts/sync-rn-tokens.mjs 从 tokens.css 全量派生(勿手改;源改一处这里自动跟上) */

/** 源侧全量色档·亮档(RN 表里没有同名档的那些;键 = `--color-x-y` 去前缀后 camel 化)
 *  刻意用 `satisfies` 而不是 `: Record<string,string>`:后者在 noUncheckedIndexedAccess 下会把每次取用
 *  变成 `string | undefined`(实测把 apps/mobile-rn 的一枚测试顶成 TS2345),而字面量推导既保住
 *  精确键类型,又让写错的档名在编译期就红。 */
export const rnCssLight = {
  background: '#f5f5f5',
  foreground: '#0a0a0a',
  card: '#ffffff',
  cardForeground: '#0a0a0a',
  popover: '#ffffff',
  popoverForeground: '#0a0a0a',
  selectionForeground: '#0a0a0a',
  primary: '#000000',
  primaryForeground: '#ffffff',
  cta: '#000000',
  ctaForeground: '#ffffff',
  secondary: '#f5f5f5',
  secondaryForeground: '#171717',
  muted: '#ebebeb',
  mutedForeground: '#666666',
  mutedSoft: '#f0f0f0',
  accent: '#f2f2f2',
  accentForeground: '#171717',
  destructive: '#ff3333',
  destructiveForeground: '#fafafa',
  masterCanvas: '#fbfaf7',
  masterSurface: '#ffffff',
  masterSoft: '#f2eee7',
  masterLine: '#ded8ce',
  masterInk: '#2c2823',
  masterInkMuted: '#6d665b',
  masterInkSubtle: '#8d8579',
  masterGold: '#8a6114',
  masterGoldSoft: '#fbf1d9',
  masterRed: '#a2483b',
  masterRedSoft: '#fbefed',
  masterGreen: '#3f7144',
  masterGreenSoft: '#eef5ec',
  masterSoft2: '#f7f4ef',
  masterSoft3: '#f1ede6',
  masterSoft4: '#eee9e1',
  masterLine2: '#e3ddd2',
  masterLine3: '#e7e2d8',
  masterInkFaint: '#a29a8e',
  masterAvatar: '#252b39',
  masterAvatarAccent: '#9fe3bd',
  masterGoldLine: '#e4d6bd',
  masterOrangeLine: '#e8c9b4',
  masterDrawerShadow: 'rgba(34, 28, 18, 0.12)',
  masterViolet: '#755186',
  masterVioletSoft: '#f0e8f4',
  masterBlue: '#4c6a91',
  masterBlueSoft: '#e8eef7',
  masterOrange: '#9a5b2c',
  masterOrangeSoft: '#f8eee2',
  masterInfo: '#4f8fd2',
  masterInkForeground: '#ffffff',
  masterGoldForeground: '#ffffff',
  masterRedForeground: '#ffffff',
  masterGreenForeground: '#ffffff',
  masterBlueForeground: '#ffffff',
  masterVioletForeground: '#ffffff',
  masterOrangeForeground: '#ffffff',
  aiInputGlowSoft: 'rgba(139, 92, 246, 0.1)',
  aiInputGlowStrong: 'rgba(139, 92, 246, 0.18)',
  strokeSubtle: 'rgba(0, 0, 0, 0.06)',
  strokeDefault: 'rgba(0, 0, 0, 0.12)',
  strokeStrong: 'rgba(0, 0, 0, 0.2)',
  strokeInverse: 'rgba(255, 255, 255, 0.2)',
  strokeFocus: '#000000',
  strokeSelected: '#456f88',
  strokeDanger: '#dc2626',
  strokeWarning: '#f59f0a',
  strokeSuccess: '#21c45d',
  strokeInfo: '#0da2e7',
  strokeBrandAi: '#7c3aed',
  strokeSelectedSoft: 'rgba(69, 111, 136, 0.35)',
  strokeDangerSoft: 'rgba(220, 38, 38, 0.35)',
  strokeWarningSoft: 'rgba(245, 159, 10, 0.35)',
  strokeSuccessSoft: 'rgba(33, 196, 93, 0.35)',
  strokeInfoSoft: 'rgba(13, 162, 231, 0.35)',
  strokeBrandAiSoft: 'rgba(124, 58, 237, 0.35)',
  successForeground: '#fafafa',
  warningForeground: '#fafafa',
  info: '#0da2e7',
  infoForeground: '#fafafa',
  brandAi: '#7c3aed',
  brandAiForeground: '#fafafa',
  brand50: '#f4f4f5',
  brand100: '#e4e4e7',
  brand200: '#d4d4d8',
  brand300: '#a1a1aa',
  brand400: '#6f6f7b',
  brand500: '#58585f',
  brand600: '#3f3f46',
  brand700: '#333338',
  brand800: '#26262b',
  brand900: '#1a1a1e',
  sidebar: '#f5f5f5',
  sidebarForeground: '#171717',
  sidebarHover: '#e8eaed',
  sidebarActive: '#e5e7eb',
  sidebarActiveHover: '#dcdfe4',
  sidebarItemHoverBg: '#ffffff',
  shellPanel: '#ffffff',
  tagInactiveBg: '#e0e0e0',
  pinnedTagBg: '#e0e0e0',
  streamedContainerBg: '#ebebeb',
  streamedContainerBgHover: '#e0e0e0',
  floatIndicatorBg: '#ffffff',
  vipGoldStart: '#ffd700',
  vipGoldEnd: '#ffaa00',
  rankGold: '#ffd700',
  rankSilver: '#c0c0c0',
  rankBronze: '#cd7f32',
  link: '#4a7a96',
  linkBg: 'rgba(0, 0, 0, 0.06)',
  wechatGreen: '#4cd964',
  chatBubbleUser: '#95ec69',
  brandAccentForeground: '#ffffff',
  brandAccentDeep: '#456f88',
  brandAccentGradFrom: '#5b7f97',
  brandAccentGradTo: '#456f88',
  notificationBg: '#fff8e1',
  notificationText: '#7c5e1e',
  toastSuccessBg: '#166534',
  toastErrorBg: '#b91c1c',
  toastWarningBg: '#b45309',
  toastInfoBg: '#1f2937',
  toastForeground: '#ffffff',
  gold: '#d4af6a',
  goldMuted: 'rgba(212, 175, 106, 0.12)',
  glowGoldSoft: 'rgba(212, 175, 106, 0.1)',
  glowGoldStrong: 'rgba(212, 175, 106, 0.26)',
  alipayBlue: '#1677ff',
  successTagBg: '#e8f5e9',
  scrim: 'rgba(0, 0, 0, 0.6)',
  scrimForeground: 'rgba(255, 255, 255, 0.85)',
  dangerForeground: '#ffffff',
  successTint: 'rgba(22, 163, 74, 0.08)',
  successTintStrong: 'rgba(22, 163, 74, 0.25)',
  warningTint: 'rgba(245, 158, 11, 0.1)',
  warningTintStrong: 'rgba(245, 158, 11, 0.25)',
  dangerTint: 'rgba(220, 38, 38, 0.08)',
  dangerTintStrong: 'rgba(220, 38, 38, 0.25)',
  infoTint: 'rgba(14, 165, 233, 0.08)',
  infoTintStrong: 'rgba(14, 165, 233, 0.25)',
  pinkTint: 'rgba(236, 72, 153, 0.3)',
  goldTint: 'rgba(255, 215, 0, 0.3)',
  vipGoldTint: 'rgba(255, 215, 0, 0.18)',
  brandAccentTint: 'rgba(0, 0, 0, 0.18)',
  brandAccentTintStrong: 'rgba(0, 0, 0, 0.4)',
  warmBg: '#fff4e6',
  textTertiary: '#686868',
  textMedium: '#404040',
  brandAccentLight: '#ebebeb',
  surfaceDark: '#262626',
  vipCard: '#262626',
  successDeepText: '#065f46',
  successLight: '#ecfdf5',
  warningAmberLight: '#fef3c7',
  warningAmberText: '#92400e',
  warningLight: '#fffbeb',
  dangerLight: '#fee2e2',
  dangerBright: '#f87171',
  successDeep: '#166534',
  successLighter: '#d1fae5',
  infoText: '#09709f',
  successText: '#157a3a',
  warningText: '#935f06',
  dangerText: '#b91c1c',
  black: '#000000',
  screenCanvas: '#171717',
  surfaceLight: '#ffffff',
  chrome: '#ffffff',
  warningAmber: '#f59e0b',
  trackActiveBg: 'rgba(248, 249, 252, 0.65)',
  modelTypeText: '#0b63b0',
  modelTypeTextBg: '#e8f4fd',
  modelTypeImage: '#c41e7a',
  modelTypeImageBg: '#fde8f5',
  modelTypeAv: '#2e7d32',
  modelTypeAvBg: '#e8f5e9',
  white2: 'rgba(255, 255, 255, 0.02)',
  white3: 'rgba(255, 255, 255, 0.03)',
  white4: 'rgba(255, 255, 255, 0.04)',
  white5: 'rgba(255, 255, 255, 0.05)',
  white6: 'rgba(255, 255, 255, 0.06)',
  white8: 'rgba(255, 255, 255, 0.08)',
  white10: 'rgba(255, 255, 255, 0.1)',
  white12: 'rgba(255, 255, 255, 0.12)',
  white14: 'rgba(255, 255, 255, 0.14)',
  white15: 'rgba(255, 255, 255, 0.15)',
  white18: 'rgba(255, 255, 255, 0.18)',
  white20: 'rgba(255, 255, 255, 0.2)',
  white30: 'rgba(255, 255, 255, 0.3)',
  white35: 'rgba(255, 255, 255, 0.35)',
  white40: 'rgba(255, 255, 255, 0.4)',
  white45: 'rgba(255, 255, 255, 0.45)',
  white50: 'rgba(255, 255, 255, 0.5)',
  white60: 'rgba(255, 255, 255, 0.6)',
  white70: 'rgba(255, 255, 255, 0.7)',
  white72: 'rgba(255, 255, 255, 0.72)',
  white75: 'rgba(255, 255, 255, 0.75)',
  white80: 'rgba(255, 255, 255, 0.8)',
  white85: 'rgba(255, 255, 255, 0.85)',
  white90: 'rgba(255, 255, 255, 0.9)',
  white95: 'rgba(255, 255, 255, 0.95)',
  white98: 'rgba(255, 255, 255, 0.98)',
  black2: 'rgba(0, 0, 0, 0.02)',
  black3: 'rgba(0, 0, 0, 0.03)',
  black4: 'rgba(0, 0, 0, 0.04)',
  black5: 'rgba(0, 0, 0, 0.05)',
  black6: 'rgba(0, 0, 0, 0.06)',
  black8: 'rgba(0, 0, 0, 0.08)',
  black10: 'rgba(0, 0, 0, 0.1)',
  black12: 'rgba(0, 0, 0, 0.12)',
  black15: 'rgba(0, 0, 0, 0.15)',
  black20: 'rgba(0, 0, 0, 0.2)',
  black25: 'rgba(0, 0, 0, 0.25)',
  black30: 'rgba(0, 0, 0, 0.3)',
  black35: 'rgba(0, 0, 0, 0.35)',
  black40: 'rgba(0, 0, 0, 0.4)',
  black45: 'rgba(0, 0, 0, 0.45)',
  black50: 'rgba(0, 0, 0, 0.5)',
  black60: 'rgba(0, 0, 0, 0.6)',
  black70: 'rgba(0, 0, 0, 0.7)',
  black75: 'rgba(0, 0, 0, 0.75)',
  black80: 'rgba(0, 0, 0, 0.8)',
  black85: 'rgba(0, 0, 0, 0.85)',
  black87: 'rgba(0, 0, 0, 0.87)',
  black90: 'rgba(0, 0, 0, 0.9)',
  black95: 'rgba(0, 0, 0, 0.95)',
  neutral50: '#fafafa',
  neutral100: '#f5f5f5',
  neutral200: '#e5e5e5',
  neutral300: '#d4d4d4',
  neutral400: '#a3a3a3',
  neutral500: '#737373',
  neutral600: '#525252',
  neutral700: '#404040',
  neutral800: '#262626',
  neutral900: '#171717',
  miniappGreenDark: '#06ad56',
  miniappGreenDarker: '#059a4c',
  miniappGreenDarkest: '#048040',
  miniappGreenForeground: '#ffffff',
  rankAvatarStart: '#6366f1',
  rankAvatarEnd: '#8b5cf6',
  rankTop1Bg: 'rgba(245, 158, 11, 0.04)',
  paymentPurpleStart: '#667eea',
  paymentPurpleEnd: '#764ba2',
} satisfies Record<string, string>

/** 源侧全量色档·暗档(.dark 未覆盖的档按 cascade 落回亮值,与守门 93 同一口径) */
export const rnCssDark = {
  background: '#242424',
  foreground: '#fafafa',
  card: '#1a1a1a',
  cardForeground: '#fafafa',
  popover: '#1c1c1c',
  popoverForeground: '#fafafa',
  selectionForeground: '#fafafa',
  primary: '#ffffff',
  primaryForeground: '#000000',
  cta: '#ffffff',
  ctaForeground: '#000000',
  secondary: '#262626',
  secondaryForeground: '#fafafa',
  muted: '#262626',
  mutedForeground: '#a3a3a3',
  mutedSoft: '#262626',
  accent: '#303030',
  accentForeground: '#fafafa',
  destructive: '#ff3333',
  destructiveForeground: '#fafafa',
  masterCanvas: '#1a1815',
  masterSurface: '#22201c',
  masterSoft: '#2a2723',
  masterLine: '#3a352e',
  masterInk: '#f0eae0',
  masterInkMuted: '#b3aa9c',
  masterInkSubtle: '#857d70',
  masterGold: '#d9a441',
  masterGoldSoft: '#3a2f1a',
  masterRed: '#e08b7d',
  masterRedSoft: '#3a221f',
  masterGreen: '#86b389',
  masterGreenSoft: '#1f2e20',
  masterSoft2: '#2e2a26',
  masterSoft3: '#322e29',
  masterSoft4: '#36312b',
  masterLine2: '#443e36',
  masterLine3: '#4c453c',
  masterInkFaint: '#9d9488',
  masterAvatar: '#2e3646',
  masterAvatarAccent: '#9fe3bd',
  masterGoldLine: '#5a4a2a',
  masterOrangeLine: '#5b4530',
  masterDrawerShadow: 'rgba(0, 0, 0, 0.45)',
  masterViolet: '#c3a3d6',
  masterVioletSoft: '#2e2636',
  masterBlue: '#9db9db',
  masterBlueSoft: '#202a37',
  masterOrange: '#e0a878',
  masterOrangeSoft: '#33291d',
  masterInfo: '#7fb3ea',
  masterInkForeground: '#221f1a',
  masterGoldForeground: '#2e2410',
  masterRedForeground: '#3a1f1a',
  masterGreenForeground: '#1c2b1e',
  masterBlueForeground: '#1c2733',
  masterVioletForeground: '#2b2133',
  masterOrangeForeground: '#33241a',
  aiInputGlowSoft: 'rgba(139, 92, 246, 0.1)',
  aiInputGlowStrong: 'rgba(139, 92, 246, 0.18)',
  strokeSubtle: 'rgba(255, 255, 255, 0.08)',
  strokeDefault: 'rgba(255, 255, 255, 0.14)',
  strokeStrong: 'rgba(255, 255, 255, 0.24)',
  strokeInverse: 'rgba(0, 0, 0, 0.3)',
  strokeFocus: '#ffffff',
  strokeSelected: '#a3c4d6',
  strokeDanger: '#ef4444',
  strokeWarning: '#eea62b',
  strokeSuccess: '#2dd269',
  strokeInfo: '#30aee8',
  strokeBrandAi: '#a78bfa',
  strokeSelectedSoft: 'rgba(163, 196, 214, 0.35)',
  strokeDangerSoft: 'rgba(239, 68, 68, 0.35)',
  strokeWarningSoft: 'rgba(238, 166, 43, 0.35)',
  strokeSuccessSoft: 'rgba(45, 210, 105, 0.35)',
  strokeInfoSoft: 'rgba(48, 174, 232, 0.35)',
  strokeBrandAiSoft: 'rgba(167, 139, 250, 0.35)',
  successForeground: '#fafafa',
  warningForeground: '#fafafa',
  info: '#30aee8',
  infoForeground: '#fafafa',
  brandAi: '#7c3aed',
  brandAiForeground: '#fafafa',
  brand50: '#f4f4f5',
  brand100: '#e4e4e7',
  brand200: '#d4d4d8',
  brand300: '#a1a1aa',
  brand400: '#6f6f7b',
  brand500: '#58585f',
  brand600: '#3f3f46',
  brand700: '#333338',
  brand800: '#26262b',
  brand900: '#1a1a1e',
  sidebar: '#2a2d37',
  sidebarForeground: '#fafafa',
  sidebarHover: '#1f2229',
  sidebarActive: '#12141c',
  sidebarActiveHover: '#0c0d12',
  sidebarItemHoverBg: '#000000',
  shellPanel: '#0b0c0e',
  tagInactiveBg: '#3d3d3d',
  pinnedTagBg: '#3d3d3d',
  streamedContainerBg: '#2e2e2e',
  streamedContainerBgHover: '#383838',
  floatIndicatorBg: '#1c1c1c',
  vipGoldStart: '#ffd700',
  vipGoldEnd: '#ffaa00',
  rankGold: '#ffd700',
  rankSilver: '#c0c0c0',
  rankBronze: '#cd7f32',
  link: '#a3c4d6',
  linkBg: 'rgba(255, 255, 255, 0.1)',
  wechatGreen: '#4cd964',
  chatBubbleUser: '#4cd964',
  brandAccentForeground: '#0a0a0a',
  brandAccentDeep: '#a3c4d6',
  brandAccentGradFrom: '#a3c4d6',
  brandAccentGradTo: '#a3c4d6',
  notificationBg: 'rgba(245, 158, 11, 0.15)',
  notificationText: '#f4c471',
  toastSuccessBg: '#166534',
  toastErrorBg: '#b91c1c',
  toastWarningBg: '#b45309',
  toastInfoBg: '#1f2937',
  toastForeground: '#ffffff',
  gold: '#e6c986',
  goldMuted: 'rgba(230, 201, 134, 0.14)',
  glowGoldSoft: 'rgba(230, 201, 134, 0.14)',
  glowGoldStrong: 'rgba(230, 201, 134, 0.34)',
  alipayBlue: '#1677ff',
  successTagBg: 'rgba(22, 163, 74, 0.16)',
  scrim: 'rgba(0, 0, 0, 0.6)',
  scrimForeground: 'rgba(255, 255, 255, 0.85)',
  dangerForeground: '#ffffff',
  successTint: 'rgba(74, 222, 128, 0.14)',
  successTintStrong: 'rgba(74, 222, 128, 0.3)',
  warningTint: 'rgba(250, 204, 21, 0.14)',
  warningTintStrong: 'rgba(250, 204, 21, 0.3)',
  dangerTint: 'rgba(248, 113, 113, 0.14)',
  dangerTintStrong: 'rgba(248, 113, 113, 0.3)',
  infoTint: 'rgba(96, 165, 250, 0.14)',
  infoTintStrong: 'rgba(96, 165, 250, 0.3)',
  pinkTint: 'rgba(244, 114, 182, 0.34)',
  goldTint: 'rgba(230, 201, 134, 0.3)',
  vipGoldTint: 'rgba(255, 215, 0, 0.18)',
  brandAccentTint: 'rgba(255, 255, 255, 0.16)',
  brandAccentTintStrong: 'rgba(255, 255, 255, 0.32)',
  warmBg: 'rgba(250, 204, 21, 0.14)',
  textTertiary: '#8e8e8e',
  textMedium: '#d4d4d4',
  brandAccentLight: '#262626',
  surfaceDark: '#171717',
  vipCard: '#262626',
  successDeepText: '#86efac',
  successLight: '#052e16',
  warningAmberLight: '#78350f',
  warningAmberText: '#fbbf24',
  warningLight: '#451a03',
  dangerLight: '#7f1d1d',
  dangerBright: '#ef4444',
  successDeep: '#16a34a',
  successLighter: '#064e3b',
  infoText: '#30aee8',
  successText: '#2dd269',
  warningText: '#eea62b',
  dangerText: '#f87171',
  black: '#000000',
  screenCanvas: '#171717',
  surfaceLight: '#ffffff',
  chrome: '#262626',
  warningAmber: '#fbbf24',
  trackActiveBg: 'rgba(248, 249, 252, 0.65)',
  modelTypeText: '#0b63b0',
  modelTypeTextBg: '#e8f4fd',
  modelTypeImage: '#c41e7a',
  modelTypeImageBg: '#fde8f5',
  modelTypeAv: '#2e7d32',
  modelTypeAvBg: '#e8f5e9',
  white2: 'rgba(255, 255, 255, 0.02)',
  white3: 'rgba(255, 255, 255, 0.03)',
  white4: 'rgba(255, 255, 255, 0.04)',
  white5: 'rgba(255, 255, 255, 0.05)',
  white6: 'rgba(255, 255, 255, 0.06)',
  white8: 'rgba(255, 255, 255, 0.08)',
  white10: 'rgba(255, 255, 255, 0.1)',
  white12: 'rgba(255, 255, 255, 0.12)',
  white14: 'rgba(255, 255, 255, 0.14)',
  white15: 'rgba(255, 255, 255, 0.15)',
  white18: 'rgba(255, 255, 255, 0.18)',
  white20: 'rgba(255, 255, 255, 0.2)',
  white30: 'rgba(255, 255, 255, 0.3)',
  white35: 'rgba(255, 255, 255, 0.35)',
  white40: 'rgba(255, 255, 255, 0.4)',
  white45: 'rgba(255, 255, 255, 0.45)',
  white50: 'rgba(255, 255, 255, 0.5)',
  white60: 'rgba(255, 255, 255, 0.6)',
  white70: 'rgba(255, 255, 255, 0.7)',
  white72: 'rgba(255, 255, 255, 0.72)',
  white75: 'rgba(255, 255, 255, 0.75)',
  white80: 'rgba(255, 255, 255, 0.8)',
  white85: 'rgba(255, 255, 255, 0.85)',
  white90: 'rgba(255, 255, 255, 0.9)',
  white95: 'rgba(255, 255, 255, 0.95)',
  white98: 'rgba(255, 255, 255, 0.98)',
  black2: 'rgba(0, 0, 0, 0.02)',
  black3: 'rgba(0, 0, 0, 0.03)',
  black4: 'rgba(0, 0, 0, 0.04)',
  black5: 'rgba(0, 0, 0, 0.05)',
  black6: 'rgba(0, 0, 0, 0.06)',
  black8: 'rgba(0, 0, 0, 0.08)',
  black10: 'rgba(0, 0, 0, 0.1)',
  black12: 'rgba(0, 0, 0, 0.12)',
  black15: 'rgba(0, 0, 0, 0.15)',
  black20: 'rgba(0, 0, 0, 0.2)',
  black25: 'rgba(0, 0, 0, 0.25)',
  black30: 'rgba(0, 0, 0, 0.3)',
  black35: 'rgba(0, 0, 0, 0.35)',
  black40: 'rgba(0, 0, 0, 0.4)',
  black45: 'rgba(0, 0, 0, 0.45)',
  black50: 'rgba(0, 0, 0, 0.5)',
  black60: 'rgba(0, 0, 0, 0.6)',
  black70: 'rgba(0, 0, 0, 0.7)',
  black75: 'rgba(0, 0, 0, 0.75)',
  black80: 'rgba(0, 0, 0, 0.8)',
  black85: 'rgba(0, 0, 0, 0.85)',
  black87: 'rgba(0, 0, 0, 0.87)',
  black90: 'rgba(0, 0, 0, 0.9)',
  black95: 'rgba(0, 0, 0, 0.95)',
  neutral50: '#fafafa',
  neutral100: '#f5f5f5',
  neutral200: '#e5e5e5',
  neutral300: '#d4d4d4',
  neutral400: '#a3a3a3',
  neutral500: '#737373',
  neutral600: '#525252',
  neutral700: '#404040',
  neutral800: '#262626',
  neutral900: '#171717',
  miniappGreenDark: '#06ad56',
  miniappGreenDarker: '#059a4c',
  miniappGreenDarkest: '#048040',
  miniappGreenForeground: '#ffffff',
  rankAvatarStart: '#6366f1',
  rankAvatarEnd: '#8b5cf6',
  rankTop1Bg: 'rgba(245, 158, 11, 0.04)',
  paymentPurpleStart: '#667eea',
  paymentPurpleEnd: '#764ba2',
} satisfies Record<string, string>

/**
 * 按主题取源档。屏内取色的正确写法是 `rnCssColor(themeMode, 'black50')`,不是 `'rgba(0,0,0,0.5)'` ——
 * 后者在 tokens.css 改值后**不会**跟着变,而前者会(且明暗自动翻面)。
 */
export function rnCssColor(theme: RnThemeMode, key: keyof typeof rnCssLight): string {
  const table = (theme === 'dark' ? rnCssDark : rnCssLight) as Record<string, string>
  const value = table[key]
  if (value === undefined)
    throw new Error(`rnCssColor:源里没有 ${key} 档(派生块落后?跑 sync-rn-tokens)`)
  return value
}

/* rn-tokens:derived-palette:end */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
