// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 圆角档位唯一真相源(全端共用:web / miniapp-taro / mobile-rn / packages-app /
 * desktop / extension / cli / ui-react / ui-native)。
 *
 * 消费方式:
 *  - Tailwind v3 端(mobile-rn NativeWind / miniapp-taro)→ tailwind-preset.js 取 RADIUS_REM
 *  - RN/JS 组件样式 → 按元素角色取 `rnRadiusFor.<role>`(唯一允许的组件圆角写法)
 *  - token 内部 / 几何计算 / 生成式字符串 → 取 `rnRadius` / `RADIUS_CSS_PX`;不得用于组件
 *    `borderRadius`,那只是档位值,没有回答"这个元素该取哪一档"
 *  - web(Tailwind v4 @theme)/ CSS 端 → 写 var(--radius-*),其值由
 *    scripts/check-radius-single-source.mjs 与本表逐档对账(CSS 无法 import JS,故以守门保同源)
 *
 * 档位值与 web(Tailwind v4 + packages/design-tokens/src/styles/tokens.css 的 --radius-*)
 * 逐档同值。历史漂移已在本表收口:
 *  1. v3 preset 曾把 sm 定义成 2px(Tailwind v3 默认),而 web v4 的 sm=4px —— 同名不同值,
 *     即"同名类跨端圆角不一致"的根因;2px 由 xs 承载。
 *  2. web tokens.css 显式 --radius: 0.5rem(裸 rounded=8px,注释自述与 --radius-lg 同值),
 *     而 v3 端裸 rounded 走 Tailwind 默认 4px;现统一 DEFAULT=8px 与 web 对齐。
 *  3. 2026-11-26 机主定档:删除 4px 档(原 sm),全部并入 md=6px ——
 *     4px 控件圆角过小,项目最小控件圆角自此为 6px,不再保留 sm 档位名。
 *  4. 2026-11-27 消息筛选 tab 12px 事件:初始快照直接写 `rnRadius.xl`,有 token 无角色;
 *     自此组件样式只认 `rnRadiusFor.<role>`,step 出口降为 token 内部/几何计算。
 *
 * 改档位只需改本表的 RADIUS_STEPS 一处。
 */

/** 档位 → px 数值(RN StyleSheet / 内联 style 直接消费) */
export const RADIUS_STEPS = {
  xs: 2,
  /** 裸 rounded / rounded-none 之外的默认档,与 lg 同值(对齐 web --radius: 0.5rem) */
  DEFAULT: 8,
  /** 控件/导航/chip 的最小圆角档(2026-11-26 起 4px 档已删除,原 sm 全部并入本档) */
  md: 6,
  lg: 8,
  xl: 12,
  '2xl': 16,
}

/**
 * 元素角色 → 档位(**唯一一处**"这个元素该用哪档"的记录)。
 *
 * 为什么必须有它:上面的 RADIUS_STEPS 只把**档位值**收成一份,却从没规定**哪类元素取哪一档**,
 * 于是各端各人按直觉选 —— 实测同一张卡片小程序写 `rounded-lg`(8)、RN 写 `rnRadius.xl`(12),
 * FloatBox 一端 16 一端 8;而守门 77 只判"有没有绕档位表写死数字",两端都规矩引用 token 所以
 * 它一路报绿。跨端同名组件对账门(128)原本又以"圆角归 77 管"为由把圆角整族排除 ——
 * 两台尺子互相指认,这一格此前无人看守。
 *
 * 取值按**文档原意**而不是按档名:docs/UI_GUIDELINES.md §3.1 的角色是绑在 px 上的
 * (2026-11-26 定档:极小 2 / 控件·导航·chip 6 / 较大 8 / 大 12 / 特大 16)。
 * 2026-09-23 档位表收口把裸 rounded 从 4px 改成 8px,照档名抄文档会得到偏移一档的错值
 * —— 该行文档像素现已随本表更正。
 *
 * 只登记有真实取用差异的角色,不得为"看起来全"而虚构角色;新角色必须同时有消费方。
 */
export const RADIUS_ROLES = {
  /** 极小元素:标签内角、计数点 */
  tiny: 'xs',
  /** 小元素:按钮、输入框(2026-11-26 起与 chip 同取 md=6px,4px 档已删除) */
  control: 'md',
  /** 中等元素:导航项、chip、tab/筛选 pill(统一按 chip 取 md=6px,不另立 tab 角色) */
  chip: 'md',
  /** 较大元素:卡片、下拉(2026-09-27 用户定档:卡片一律此档,不取 xl) */
  card: 'lg',
  /** 大容器:面板、弹窗 */
  panel: 'xl',
  /** 特大容器:主卡片 */
  hero: '2xl',
  /**
   * 聊天气泡:等值 web 客服气泡 `rounded-2xl`(MessageBubble.tsx:79)。
   * 2026-11-22 补登:packages/app 与 apps/mobile-rn 已按此角色取值(rnRadiusFor.bubble),
   * 但单源表漏登记 ⇒ 4 个包 typecheck 报 TS2339「Property 'bubble' does not exist」。
   * 此处按调用方既有口径补齐,不改任何一处渲染取值。
   */
  bubble: '2xl',
  /**
   * 浮层(下拉/悬浮卡):等值 web `rounded-md`(6px)。
   * 2026-11-22 补登:SearchOverlay.tsx:13 注释已写明「= web rounded-md 档,唯一源 radius.js 角色表」,
   * 缺登记导致 rnRadiusFor.popover 两处 TS2339。
   */
  popover: 'md',
  /**
   * 几何全圆:正方形盒 / 胶囊容器上当短边一半用。
   * 2026-12-02 补登:社区首页 5 处(searchBtn 40×40/20、bannerRingLarge 88×88/44、
   * bannerRingSmall 46×46/23、cardAvatarLarge 64×64/32、cardInitial 64×64/32)写的
   * 都是"短边一半"的正圆精确值,被档表读成缺位分叉。999 在 RN 里与 width/2 渲染等价
   * (Yoga 把超过短边一半的圆角钳到真圆),因此换角色是零视觉变化的等价改写。
   * 不得用于非正方盒 —— 那会渲染成胶囊,项目明令禁止(见 check-radius-single-source B3)。
   */
  full: 'full',
}

/** 全圆哨兵值:RN 圆角超过短边一半即钳成真圆,999 足以覆盖所有盒尺寸 */
export const RADIUS_FULL = 999

/** 角色 → px 数值(RN StyleSheet / 内联 style 直接按角色取档) */
export const rnRadiusFor = Object.fromEntries(
  Object.entries(RADIUS_ROLES).map(([role, step]) => [
    role,
    step === 'full' ? RADIUS_FULL : RADIUS_STEPS[step],
  ]),
)

/** 档位 → rem 字符串(Tailwind theme.borderRadius 消费;1rem = 16px) */
export const RADIUS_REM = Object.fromEntries(
  Object.entries(RADIUS_STEPS).map(([step, px]) => [step, `${px / 16}rem`]),
)

/** 档位 → 该档对应的 CSS 变量名(CSS 端引用形式,守门与迁移脚本共用) */
export const RADIUS_CSS_VAR = {
  xs: '--radius-xs',
  DEFAULT: '--radius',
  md: '--radius-md',
  lg: '--radius-lg',
  xl: '--radius-xl',
  '2xl': '--radius-2xl',
}

/**
 * 档位值出口(px):仅 token 内部、几何计算、生成式字符串使用。
 * 组件样式禁止 `borderRadius: rnRadius.<step>` 借档;按元素角色取 `rnRadiusFor.<role>`。
 */
export const rnRadius = RADIUS_STEPS

/**
 * 生成「独立 HTML / 注入式 CSS 字符串」时用的档位表达式(cli 分享页、设计模板、扩展 content script
 * 这类拿不到应用 :root 的场合)。用法是模板字面量插值,值仍来自本表,不得再抄一份数字:
 *   `border-radius: ${RADIUS_CSS_PX.md};`
 */
export const RADIUS_CSS_PX = Object.fromEntries(
  Object.entries(RADIUS_STEPS).map(([step, px]) => [step, `${px}px`]),
)

/** 档位取值集合(px),供守门判定 */
export const RADIUS_SCALE_PX = [...new Set(Object.values(RADIUS_STEPS))].sort((a, b) => a - b)

/**
 * rpx(750 设计稿半单位)→ 档位名。历史代码大量写 rounded-[24rpx] / rpx(16),
 * 迁移时用它换算成档位,而不是继续保留换算表达式。
 */
export function rpxToStep(rpx) {
  const px = rpx / 2
  return Object.keys(RADIUS_STEPS).find((step) => RADIUS_STEPS[step] === px) || null
}

/** px → 档位名(唯一精确匹配才返回,不做就近吸附,避免静默改视觉) */
export function pxToStep(px) {
  return Object.keys(RADIUS_STEPS).find((step) => RADIUS_STEPS[step] === Number(px)) || null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
