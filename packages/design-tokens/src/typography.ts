// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
  size: number
  lineHeight: number
  weight: number
}

export const TYPE_STEPS = {
  /**
   * 计数徽章 / 缩略图角标 10:**不是新造一档** —— web 侧「数字计数徽章模板」(AGENTS §4)早就强制
   * `text-[10px] font-semibold leading-none tabular-nums`,而本表一直没有这一档,于是 RN 端内
   * 86 处裸写 `fontSize: 10`(没有地方落档),另有 11 处写得更小(9px,手机上已不可读)。
   * 把 web 既成事实的 10 落进表,端内的裸数字才有合法去处;**低于本档的字号三端一律不再合法**。
   * 取值:10(web 模板现值)/ 行高 12(size×1.2,徽章是单行贴边文字,套 1.4 会把徽章盒子撑高)/ 字重 600(web 模板 `font-semibold`)。
   */
  badge: { size: 10, lineHeight: 12, weight: 600 },
  /** 辅助说明 / 日期分组(对齐 geometry.textCaption=11) */
  caption: { size: 11, lineHeight: 16, weight: 400 },
  /** 标签 / 空态文案(对齐 geometry.textLabel=12) */
  label: { size: 12, lineHeight: 16, weight: 400 },
  /**
   * 小号正文 13(2026-11-02 Phase 3 补):web `text-[13px]` 21 处在用、RN 313 处,
   * 介于 label 12 与 body 14;行高按 size×1.4 取整 = 18,字重 400(与正文一致)。
   */
  bodySm: { size: 13, lineHeight: 18, weight: 400 },
  /** 正文(对齐 geometry.textBody=14) */
  body: { size: 14, lineHeight: 20, weight: 400 },
  /** 强调文字 / 昵称(对齐 geometry.textStrong=15) */
  strong: { size: 15, lineHeight: 22, weight: 500 },
  /** 卡片标题 / 区段标题 */
  title: { size: 16, lineHeight: 24, weight: 600 },
  /**
   * 17 / 大号数值(2026-11-13 产品定档 plan_a):小程序 commission-overview 4 处裸写
   * `text-[length:34rpx]`(=17px)落在 title 16 与 subtitle 18 之间的缝里,无档可落。
   * 行高按 size×1.4 取整 = 24,字重 600(与 title 同,数值强调用 semibold)。
   */
  titleLg: { size: 17, lineHeight: 24, weight: 600 },
  /** 次级标题 */
  subtitle: { size: 18, lineHeight: 26, weight: 600 },
  /**
   * 19 / 小号区块标题(2026-11-13 plan_a):ai/special 1 处裸写 38rpx(=19px),
   * 介于 subtitle 18 与 heading 20;行高 size×1.4 取整 = 28,字重 700(与 heading 同)。
   */
  headingSm: { size: 19, lineHeight: 28, weight: 700 },
  /** 区块标题 */
  heading: { size: 20, lineHeight: 28, weight: 700 },
  /**
   * 22 / 数据面板大数字(2026-11-13 plan_a):study / coupon-list / user 等 9 处裸写
   * 44rpx(=22px)用于统计大数字,介于 heading 20 与 display 24;行高 size×1.4 取整 = 30,
   * 字重 700(与 heading/display 同,大数字用 bold)。
   */
  headline: { size: 22, lineHeight: 30, weight: 700 },
  /** 页面主标题 */
  display: { size: 24, lineHeight: 32, weight: 700 },
  /**
   * 28 / 特大展示数字(2026-11-13 plan_a):about / developer-withdrawal 3 处裸写
   * 56rpx(=28px),介于 display 24 与 displayLg 30;行高 size×1.3 取整 = 36,字重 700。
   */
  displayXl: { size: 28, lineHeight: 36, weight: 700 },
  /** 特大展示标题 */
  displayLg: { size: 30, lineHeight: 38, weight: 700 },
  /**
   * 36 / 营销与文档页超大标题(2026-11-28 全站收口):Web `text-4xl` 67 处、
   * 文档/对比/关于页 hero 在用;行高按 size×1.22 取整 = 44,字重 700。
   */
  heroSm: { size: 36, lineHeight: 44, weight: 700 },
  /** 48 / 营销 hero 标题:Web `text-5xl` 59 处;行高 size×1.17 = 56,字重 700。 */
  hero: { size: 48, lineHeight: 56, weight: 700 },
  /** 60 / 营销首屏最大标题:Web `text-6xl` 6 处;行高 size×1.13 = 68,字重 700。 */
  heroLg: { size: 60, lineHeight: 68, weight: 700 },
} as const satisfies Record<string, TypeStep>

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
export const GLYPH_BOX_SIZES = {
  xs: 22,
  sm: 26,
  md: 32,
  lg: 36,
  xl: 40,
  '2xl': 48,
  '3xl': 56,
  '4xl': 60,
  hero: 64,
  decorSm: 120,
  decorLg: 160,
} as const satisfies Record<string, number>

/**
 * 图标实绘尺寸单一源(2026-12-15 立,「多端同步一致」批次)。
 *
 * 与 `GLYPH_BOX_SIZES` 的区别:`GLYPH_BOX_SIZES` 是「Text 里撑盒的字号」;本表是 lucide 图标的
 * `size` 实绘像素。两者不是同一件事,不许互相套用。
 *
 * 立因:RN 三根面此前散出 13 种裸 `size={N}`(12/13/14/15/16/18/20/22/24/26/28/32…),
 * 12/13/14/15/16 五种差异肉眼难辨却在同一屏里混用,是「图标大小不一」的直接来源。
 * 本表把档位压到 8 档,与 Web 的 Tailwind 图标类一一对应:
 *  xs 12 ↔ `h-3 w-3` / sm 14 ↔ `h-3.5 w-3.5` / md 16 ↔ `h-4 w-4` / lg 18(无对应类,密集工具栏档)/
 *  xl 20 ↔ `h-5 w-5` / 2xl 24 ↔ `h-6 w-6` / 3xl 28 / 4xl 32 ↔ `h-8 w-8`。
 *
 * 纪律:
 * - 交互控件/列表/输入区里的图标只取本表(写 `ICON_SIZES.md` 这类),禁再写字面量;
 * - 空态/结果页/二维码画布这类**非交互大号图形**走 `DISPLAY_GLYPH_SIZES`,不与本表混用;
 * - 顶栏动作图标统一 `ICON_SIZES['2xl']`(24);按钮内图标 mini→`ICON_SIZES.sm`(14)、其余→`ICON_SIZES.md`(16),
 *   顶栏纯图标动作例外 `ICON_SIZES['2xl']`;
 * - 全 RN/共享屏由 `scripts/check-rn-icon-sizes.mjs` 守门,新增未走 token 直接红。
 */
export const ICON_SIZES = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 32,
} as const satisfies Record<string, number>

export type IconSizeName = keyof typeof ICON_SIZES

/**
 * 非交互大号图形尺寸单一源(2026-12-17 立)。
 *
 * 与 `ICON_SIZES` 的分工:控件/列表/顶栏里的可交互图标一律进 `ICON_SIZES` 八档;
 * 空态、支付结果页、二维码占位这类**不承担点击含义的大号 lucide 图形**仍属 lucide 实绘,
 * 但视觉体量超出八档上限(32),此前散落 36/40/48/56/64/200/240 七种裸数字。
 * 本表把它们收成三档,新增展示型图形只许从这三档取,避免再退回裸 `size={64}`。
 *  - md 48:禁止页/广场空态/二维码小占位等中等展示图形
 *  - lg 64:支付成功/失败等结果页主图形
 *  - qrCanvas 180:二维码画布统一档(真实二维码与未生成占位共用;200 盒内留 10px 边距)
 */
export const DISPLAY_GLYPH_SIZES = {
  md: 48,
  lg: 64,
  qrCanvas: 180,
} as const satisfies Record<string, number>

export type DisplayGlyphSizeName = keyof typeof DISPLAY_GLYPH_SIZES

/**
 * 落档口径(2026-11-13 收口):以上 18 档在小程序端由 `app.css` 的 `@theme` 注册成 `text-*`
 * 工具类,Tailwind v4 会一并产出 font-size / line-height / font-weight 三连;源码里的
 * `text-[length:Nrpx]` 只剩图标字形盒(非文字排版,刻意不落档)。本表四枚 plan_a 档上方的
 * 处数是立项时快照、不是当前残留数,以 `git grep 'text-\\[length:'` 现读为准。
 * 唯一字重例外:`pages/study/ai-tutor/index.tsx` 的标题保留 `font-semibold`,把 headline
 * 档默认 700 显式覆盖回原稿 600(刻意零字重变化),勿按"冗余类"删除。
 */
/** 字重单一真相源（覆盖项目实际用到的 300–800，禁止再写字面量） */
export const FONT_WEIGHTS = {
  light: 300,
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  extrabold: 800,
} as const

/** 字形单一真相源（正常 / 斜体） */
export const FONT_STYLES = {
  normal: 'normal',
  italic: 'italic',
} as const

/**
 * RN 字体家族单一真相源。
 * `sans` 与 App.tsx 注入的全局默认字体逐字同源；`mono` 只用于代码/日志等等宽场景。
 * iOS 没有 `monospace` 通用族，需 `Platform.select` 落到 Menlo —— 平台名字也收在这里，
 * 屏里只许组合 `monoIos` / `mono`，不许再写 `'Menlo'` 字面量。
 */
export const RN_FONT_FAMILIES = {
  sans: 'AlimamaFangYuanTiVF-Thin',
  mono: 'monospace',
  monoIos: 'Menlo',
} as const

/**
 * RN / 共享屏多行输入框行高单一源。
 * 14px 正文按 1.5 倍行高取 21，连续输入中文比单行正文(20)略松；
 * 多行输入页面统一引用本常量，禁止再写 `lineHeight: 21` 字面量。
 */
export const RN_TEXTAREA_LINE_HEIGHT = 21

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
  fontSize: number
  lineHeight: number
  fontWeight: (typeof FONT_WEIGHTS)[keyof typeof FONT_WEIGHTS]
  readonly size: number
}

function toRnTypeStep(step: TypeStep): RnTypeStep {
  const value = {
    fontSize: step.size,
    lineHeight: step.lineHeight,
    fontWeight: step.weight as RnTypeStep['fontWeight'],
  } as RnTypeStep
  Object.defineProperty(value, 'size', {
    get: () => step.size,
    enumerable: false,
    configurable: false,
  })
  return value
}

export const rnType = Object.fromEntries(
  Object.entries(TYPE_STEPS).map(([step, value]) => [step, toRnTypeStep(value)]),
) as Record<keyof typeof TYPE_STEPS, RnTypeStep>

/** 小程序侧消费入口:rpx 字符串形式(字号 / 行高已折 2 倍) */
export const taroType = Object.fromEntries(
  Object.entries(TYPE_STEPS).map(([step, v]) => [
    step,
    { fontSize: `${v.size * 2}rpx`, lineHeight: `${v.lineHeight * 2}rpx`, fontWeight: v.weight },
  ]),
) as Record<keyof typeof TYPE_STEPS, { fontSize: string; lineHeight: string; fontWeight: number }>

/**
 * 语义角色 → 档位(2026-11-25 补,与 SPACING_ROLES / RADIUS_ROLES 同构):
 * **只映射本表已有档,不新造字号**(守门口径见 packages/shared/src/ui/__tests__/page-spec.test.ts
 * 「TYPE_ROLES 只映射现有档」)。角色的存在理由是让页面骨架按"这个位置是什么语义"取档,
 * 而不是让每个屏自己写死字号 —— 屏里写死 14/16 正是两端字号差 1-2px 的成因。
 */
export const TYPE_ROLES = {
  /** 计数徽章 / 缩略图角标 */
  badge: 'badge',
  /** 辅助说明 / 日期分组 */
  caption: 'caption',
  /** 标签 / 空态文案 */
  label: 'label',
  /** 小号正文 */
  bodySm: 'bodySm',
  /** 正文(页面默认文字) */
  body: 'body',
  /** 昵称 / 强调文字 */
  strong: 'strong',
  /** 卡片标题 */
  cardTitle: 'title',
  /** 页面内区段标题(小节标题,与卡片标题同档 16) */
  sectionTitle: 'title',
  /** 页面主标题 */
  pageTitle: 'display',
  /** 数据面板大数字 */
  statNumber: 'headline',
} as const

/** 角色 → 档值(RN 直接消费):与 TYPE_STEPS 逐档同值,不另立数字 */
export const rnTypeFor = Object.fromEntries(
  Object.entries(TYPE_ROLES).map(([role, step]) => [role, toRnTypeStep(TYPE_STEPS[step])]),
) as Record<keyof typeof TYPE_ROLES, RnTypeStep>

/** 角色 → rpx 字符串(小程序直接消费):2 倍换算只发生在 taroType 这一处,本表复用其结果 */
export const taroTypeFor = Object.fromEntries(
  Object.entries(TYPE_ROLES).map(([role, step]) => [role, taroType[step]]),
) as Record<keyof typeof TYPE_ROLES, { fontSize: string; lineHeight: string; fontWeight: number }>

export type TypeRole = keyof typeof TYPE_ROLES

/**
 * 字距档位唯一真相源(2026-12-17 美化细化第一批,RN 共享组件先消费)。
 *
 * 立因:此前字距只散落在 25 处 `letterSpacing:` 裸数字(BrandHero 眉题 0.8、二维码页 2……),
 * 同一类语义(大字标题 / 品牌眉题)各处取值不一,是「同一层级文字气质不齐」的直接来源。
 * 中文大字号不需要西文式的负字距,但 0.2~0.3px 的轻微收紧能让 18~24px 标题的视觉重心更稳;
 * 全大写/数字眉题则要字距外放,行距才读得出「品牌印章感」。
 *
 * 取值(2026-12-17 第 5 批补档:把散落全仓的 22 处裸数字收编为同一把尺,数值原样保留、零观感变化):
 *  - 负值:大字标题轻收(display -0.3 / title -0.2),越大越收,单位 px(与 RN letterSpacing 同单位);
 *  - 正值(小字外放):group 0.3 → label 0.5 → tagline 0.6 → eyebrow 0.8 → stamp 1
 *    → wordmark 1.2 → signatureMeta 1.4 → signature 1.8 → code 2 → codeWide 8;
 *  - eyebrow 0.8:沿用 BrandHero 眉题既有定稿值,不发明新观感。
 *
 * 消费:RN Text style 里写 `letterSpacing: TYPE_TRACKING.title`;禁再写裸数字。
 */
export const TYPE_TRACKING = {
  /** 页面主标题 / 展示数字:18-24px 大标题轻收字距 */
  display: -0.3,
  /** 区段标题 / 卡片标题 / 页头标题:16-18px 轻收 */
  title: -0.2,
  /** 输入区底栏提示 / 关闭文字:小字号轻外放 */
  field: 0.2,
  /** 弱层级小标签(抽屉日期分组等):微外放 */
  group: 0.3,
  /** 西文全大写小标签 / 分区标签 / 序号 / 欢迎语:轻外放 */
  label: 0.5,
  /** 标语类短句:启动屏 tagline */
  tagline: 0.6,
  /** 品牌眉题(全大写英文/短标签):外放字距 */
  eyebrow: 0.8,
  /** 印章感短标签:强调提示 / 编号 / 星级 / 悬浮按钮文字 */
  stamp: 1,
  /** 品牌字标:衬线字标外放 */
  wordmark: 1.2,
  /** 落款副标:小字号落款 */
  signatureMeta: 1.4,
  /** 品牌落款:大字距落款 */
  signature: 1.8,
  /** 代码型字符:邀请码 / 占位字形 */
  code: 2,
  /** 逐位读的数字串:一次性验证码 / 设备配对码 */
  codeWide: 8,
} as const

export type TypeTrackingName = keyof typeof TYPE_TRACKING

export type TypeStepName = keyof typeof TYPE_STEPS
export type FontWeightName = keyof typeof FONT_WEIGHTS
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
