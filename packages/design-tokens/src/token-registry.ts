// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Token 注册表 — design-tokens 单一真相源的元数据层(P3-1.1 立,2026-08-01)。
 *
 * 作用:
 * - 枚举所有 design token 的名称 + 类型 + 默认值,供 TS 代码类型安全引用
 * - 提供 validateTokenConsistency / listMissingTokens 工具函数,供守门脚本 + CI 使用
 * - 与 tokens.css 互为校验:tokens.css 是值的真相源,本文件是名称 + 类型的真相源
 *
 * 修改 token 流程(强制):
 * 1. 改 packages/design-tokens/src/styles/tokens.css(值的真相源)
 * 2. 同步更新本文件 TOKEN_REGISTRY(名称 + 类型 + 默认值)
 * 3. 跑 pnpm check:design-tokens 验证三端一致
 *
 * Token 单一真相源 - 修改此处后跑 pnpm check:design-tokens 验证三端一致
 */

// ─── 类型定义 ──────────────────────────────────────────────────────────

/** Token 语义类别,对应 CSS 变量前缀族。 */
export type TokenType =
  | 'color'
  | 'radius'
  | 'font'
  | 'animation'
  | 'breakpoint'
  | 'z-index'
  | 'shadow'
  | 'chart'
  | 'opacity'
  | 'layout'
  | 'easing'
  | 'duration'
  | 'gradient'
  | 'vcenter'
  | 'semantic'

/** 单个 token 元数据条目。 */
export interface TokenEntry {
  /** CSS 变量名,如 '--color-primary' */
  readonly name: string
  /** token 类别 */
  readonly type: TokenType
  /** 默认值(亮色 / @theme 块中的值) */
  readonly defaultValue: string
  /** 可选说明 */
  readonly description?: string
}

/** token 一致性校验结果。 */
export interface ConsistencyResult {
  /** 是否完全一致(RN 是 CSS 的值匹配子集 + 无缺失) */
  readonly consistent: boolean
  /** RN 中存在但 CSS 真相源中缺失的 token 名(RN 超集 = 错误) */
  readonly missingInCss: ReadonlyArray<string>
  /** 双端都存在但值不一致的 token */
  readonly valueMismatches: ReadonlyArray<{
    readonly name: string
    readonly cssValue: string
    readonly rnValue: string
  }>
}

// ─── 注册表 ──────────────────────────────────────────────────────────

/** 语义色 token(亮色 shadcn/ui 色板,跨端共用)。 */
const SEMANTIC_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--color-background', type: 'color', defaultValue: 'hsl(0 0% 96.1%)' },
  { name: '--color-foreground', type: 'color', defaultValue: 'hsl(0 0% 3.9%)' },
  { name: '--color-card', type: 'color', defaultValue: 'hsl(0 0% 100%)' },
  { name: '--color-card-foreground', type: 'color', defaultValue: 'hsl(0 0% 3.9%)' },
  { name: '--color-popover', type: 'color', defaultValue: 'hsl(0 0% 100%)' },
  { name: '--color-popover-foreground', type: 'color', defaultValue: 'hsl(0 0% 3.9%)' },
  {
    name: '--color-primary',
    type: 'color',
    defaultValue: 'hsl(0 0% 0%)',
    description: '亮色纯黑底',
  },
  { name: '--color-primary-foreground', type: 'color', defaultValue: 'hsl(0 0% 100%)' },
  { name: '--color-secondary', type: 'color', defaultValue: 'hsl(0 0% 96.1%)' },
  { name: '--color-secondary-foreground', type: 'color', defaultValue: 'hsl(0 0% 9%)' },
  { name: '--color-muted', type: 'color', defaultValue: 'hsl(0 0% 92%)' },
  { name: '--color-muted-foreground', type: 'color', defaultValue: 'hsl(0 0% 40%)' },
  { name: '--color-muted-soft', type: 'color', defaultValue: 'hsl(0 0% 94%)' },
  { name: '--color-accent', type: 'color', defaultValue: 'hsl(0 0% 95%)' },
  { name: '--color-accent-foreground', type: 'color', defaultValue: 'hsl(0 0% 9%)' },
  { name: '--color-destructive', type: 'color', defaultValue: 'hsl(0 100% 60%)' },
  { name: '--color-destructive-foreground', type: 'color', defaultValue: 'hsl(0 0% 98%)' },
  { name: '--color-success', type: 'color', defaultValue: 'hsl(142 71% 45%)' },
  { name: '--color-success-foreground', type: 'color', defaultValue: 'hsl(0 0% 98%)' },
  { name: '--color-warning', type: 'color', defaultValue: 'hsl(38 92% 50%)' },
  { name: '--color-warning-foreground', type: 'color', defaultValue: 'hsl(0 0% 98%)' },
  { name: '--color-info', type: 'color', defaultValue: 'hsl(199 89% 48%)' },
  { name: '--color-info-foreground', type: 'color', defaultValue: 'hsl(0 0% 98%)' },
]

/** 容器描边角色层(2026-12-18 并档,11 基础角色 + 6 状态淡边档跨端共用语义名)。
 *  中性三档(subtle/default/strong)+ 表面适配一档(inverse)+ 交互两档(focus/selected)+ 状态四档 + 品牌 AI 一档;
 *  状态淡边档(-soft)固定 35% 透明度,只给带浅底的状态块/标签用,页面禁再写 /N。
 *  历史别名 --color-border / --color-input / --color-border-medium / --color-ring 与旧档 field 已全量清零,
 *  产品代码只允许引用 --color-stroke-*;守门 check-border-system 白名单强校验。 */
const STROKE_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  {
    name: '--color-stroke-subtle',
    type: 'color',
    defaultValue: 'rgba(0, 0, 0, 0.06)',
    description: '弱描边:嵌套内区/弱分区',
  },
  {
    name: '--color-stroke-default',
    type: 'color',
    defaultValue: 'rgba(0, 0, 0, 0.12)',
    description: '默认描边(合并原 field):容器/浮起卡片/弹层/输入框/表格;亮 12% / 暗 14%',
  },
  {
    name: '--color-stroke-strong',
    type: 'color',
    defaultValue: 'rgba(0, 0, 0, 0.2)',
    description: '强描边:悬停/强调/更强边界;亮 20% / 暗 24%',
  },
  {
    name: '--color-stroke-inverse',
    type: 'color',
    defaultValue: 'rgba(255, 255, 255, 0.2)',
    description: '反色描边:深色/反色表面上的线(不参与普通容器分层)',
  },
  {
    name: '--color-stroke-focus',
    type: 'color',
    defaultValue: '#000000',
    description: '聚焦描边(亮纯黑/暗纯白;唯一允许取墨档的描边角色)',
  },
  {
    name: '--color-stroke-selected',
    type: 'color',
    defaultValue: '#456f88',
    description: '选中/强调容器描边(亮#456f88/暗#a3c4d6,随 accent 主题覆盖)',
  },
  {
    name: '--color-stroke-danger',
    type: 'color',
    defaultValue: '#dc2626',
    description: '错误态容器描边(亮#dc2626/暗#ef4444)',
  },
  {
    name: '--color-stroke-warning',
    type: 'color',
    defaultValue: '#f59f0a',
    description: '警告态容器描边(亮#f59f0a/暗#eea62b)',
  },
  {
    name: '--color-stroke-success',
    type: 'color',
    defaultValue: '#21c45d',
    description: '成功态容器描边(亮#21c45d/暗#2dd269)',
  },
  {
    name: '--color-stroke-info',
    type: 'color',
    defaultValue: '#0da2e7',
    description: '信息态容器描边(亮#0da2e7/暗#30aee8)',
  },
  {
    name: '--color-stroke-brand-ai',
    type: 'color',
    defaultValue: '#7c3aed',
    description: 'AI 创作品牌强调描边(亮#7c3aed/暗#a78bfa)',
  },
  {
    name: '--color-stroke-selected-soft',
    type: 'color',
    defaultValue: 'rgba(69, 111, 136, 0.35)',
    description: '选中态淡边档(固定 35%):带浅底的选中块/标签',
  },
  {
    name: '--color-stroke-danger-soft',
    type: 'color',
    defaultValue: 'rgba(220, 38, 38, 0.35)',
    description: '错误态淡边档(固定 35%):带浅底的错误块/标签',
  },
  {
    name: '--color-stroke-warning-soft',
    type: 'color',
    defaultValue: 'rgba(245, 159, 10, 0.35)',
    description: '警告态淡边档(固定 35%):带浅底的警告块/标签',
  },
  {
    name: '--color-stroke-success-soft',
    type: 'color',
    defaultValue: 'rgba(33, 196, 93, 0.35)',
    description: '成功态淡边档(固定 35%):带浅底的成功块/标签',
  },
  {
    name: '--color-stroke-info-soft',
    type: 'color',
    defaultValue: 'rgba(13, 162, 231, 0.35)',
    description: '信息态淡边档(固定 35%):带浅底的信息块/标签',
  },
  {
    name: '--color-stroke-brand-ai-soft',
    type: 'color',
    defaultValue: 'rgba(124, 58, 237, 0.35)',
    description: 'AI 品牌淡边档(固定 35%):带浅底的 AI 块/标签',
  },
]

/**
 * AI 输入卡聚焦紫辉光(2026-11-23 立,跨端共用语义名)。
 * 近层/远层是同一紫色的两个透明度档,web / RN / 小程序都只引用这三枚 token。
 */
const AI_INPUT_GLOW_ENTRIES: ReadonlyArray<TokenEntry> = [
  {
    name: '--color-ai-input-glow',
    type: 'color',
    defaultValue: '#8b5cf6',
    description: 'AI 输入卡聚焦紫辉光基色(violet-500)',
  },
  {
    name: '--color-ai-input-glow-soft',
    type: 'color',
    defaultValue: 'rgba(139, 92, 246, 0.1)',
    description: 'AI 输入卡聚焦紫辉光近层(8px / 10%)',
  },
  {
    name: '--color-ai-input-glow-strong',
    type: 'color',
    defaultValue: 'rgba(139, 92, 246, 0.18)',
    description: 'AI 输入卡聚焦紫辉光远层(22px / 18%)',
  },
]

/** sidebar 色 token(web 独占,miniapp-taro / mobile-rn 不复制)。 */
const SIDEBAR_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--color-sidebar', type: 'color', defaultValue: 'hsl(0 0% 96.1%)' },
  { name: '--color-sidebar-foreground', type: 'color', defaultValue: 'hsl(0 0% 9%)' },
  { name: '--color-sidebar-hover', type: 'color', defaultValue: 'hsl(218 14% 92%)' },
  { name: '--color-sidebar-active', type: 'color', defaultValue: 'hsl(222 13% 91%)' },
  { name: '--color-sidebar-active-hover', type: 'color', defaultValue: 'hsl(222 13% 88%)' },
  { name: '--color-sidebar-item-hover-bg', type: 'color', defaultValue: 'hsl(0 0% 100%)' },
  { name: '--color-shell-panel', type: 'color', defaultValue: 'hsl(0 0% 100%)' },
]

/** brand 色阶 token(web 独占)。 */
const BRAND_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--color-brand-50', type: 'color', defaultValue: 'hsl(240 5% 96%)' },
  { name: '--color-brand-100', type: 'color', defaultValue: 'hsl(240 6% 90%)' },
  { name: '--color-brand-200', type: 'color', defaultValue: 'hsl(240 5% 84%)' },
  { name: '--color-brand-300', type: 'color', defaultValue: 'hsl(240 5% 65%)' },
  { name: '--color-brand-400', type: 'color', defaultValue: 'hsl(240 5% 46%)' },
  { name: '--color-brand-500', type: 'color', defaultValue: 'hsl(240 4% 36%)' },
  { name: '--color-brand-600', type: 'color', defaultValue: 'hsl(240 5% 26%)' },
  { name: '--color-brand-700', type: 'color', defaultValue: 'hsl(240 5% 21%)' },
  { name: '--color-brand-800', type: 'color', defaultValue: 'hsl(240 6% 16%)' },
  { name: '--color-brand-900', type: 'color', defaultValue: 'hsl(240 7% 11%)' },
]

/** 跨端扩展语义色(2026-07-29 上提自 miniapp-taro,8 端共享)。 */
const EXTENDED_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--color-link', type: 'color', defaultValue: '#1888ee' },
  { name: '--color-link-bg', type: 'color', defaultValue: '#f0f7ff' },
  { name: '--color-wechat-green', type: 'color', defaultValue: '#4cd964' },
  { name: '--color-chat-bubble-user', type: 'color', defaultValue: '#95ec69' },
  { name: '--color-brand-accent', type: 'color', defaultValue: '#456f88' },
  { name: '--color-brand-accent-foreground', type: 'color', defaultValue: '#ffffff' },
  { name: '--color-brand-accent-deep', type: 'color', defaultValue: '#456f88' },
  { name: '--color-brand', type: 'color', defaultValue: '#6366f1' },
  { name: '--color-notification-bg', type: 'color', defaultValue: '#fff8e1' },
  { name: '--color-notification-text', type: 'color', defaultValue: '#7c5e1e' },
  { name: '--color-gold', type: 'color', defaultValue: '#d4af6a' },
  { name: '--color-gold-muted', type: 'color', defaultValue: 'rgba(212, 175, 106, 0.12)' },
  { name: '--color-alipay-blue', type: 'color', defaultValue: '#1677ff' },
  { name: '--color-success-tag-bg', type: 'color', defaultValue: '#e8f5e9' },
  { name: '--color-scrim', type: 'color', defaultValue: 'rgba(0, 0, 0, 0.6)' },
  { name: '--color-scrim-foreground', type: 'color', defaultValue: 'rgba(255, 255, 255, 0.85)' },
]

/** 彩色语义 tint token(2026-09-06 立,统一小程序端彩色 rgba/rgb 硬编码色)。
 *  defaultValue 取 @theme 亮色值;dark 覆盖值见 tokens.css .dark 块。 */
const TINT_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--color-danger', type: 'color', defaultValue: '#dc2626' },
  { name: '--color-danger-foreground', type: 'color', defaultValue: '#ffffff' },
  { name: '--color-success-tint', type: 'color', defaultValue: 'rgba(22, 163, 74, 0.08)' },
  { name: '--color-success-tint-strong', type: 'color', defaultValue: 'rgba(22, 163, 74, 0.25)' },
  { name: '--color-warning-tint', type: 'color', defaultValue: 'rgba(245, 158, 11, 0.1)' },
  { name: '--color-warning-tint-strong', type: 'color', defaultValue: 'rgba(245, 158, 11, 0.25)' },
  { name: '--color-danger-tint', type: 'color', defaultValue: 'rgba(220, 38, 38, 0.08)' },
  { name: '--color-danger-tint-strong', type: 'color', defaultValue: 'rgba(220, 38, 38, 0.25)' },
  { name: '--color-info-tint', type: 'color', defaultValue: 'rgba(14, 165, 233, 0.08)' },
  { name: '--color-info-tint-strong', type: 'color', defaultValue: 'rgba(14, 165, 233, 0.25)' },
  { name: '--color-pink-tint', type: 'color', defaultValue: 'rgba(236, 72, 153, 0.3)' },
  { name: '--color-gold-tint', type: 'color', defaultValue: 'rgba(255, 215, 0, 0.3)' },
  { name: '--color-vip-gold-tint', type: 'color', defaultValue: 'rgba(255, 215, 0, 0.18)' },
  { name: '--color-brand-accent-tint', type: 'color', defaultValue: 'rgba(0, 0, 0, 0.18)' },
  {
    name: '--color-brand-accent-tint-strong',
    type: 'color',
    defaultValue: 'rgba(0, 0, 0, 0.4)',
  },
  { name: '--color-warm-bg', type: 'color', defaultValue: '#fff4e6' },
]

/** RN 端细分语义色 token(2026-09-08 立,对齐 tokens.css「RN 端细分语义色补齐」块 + rn-tokens.ts)。
 *  defaultValue 取 tokens.css 亮色值;dark 覆盖值见 tokens.css .dark 块(与 rnDarkTokens 一致)。 */
const RN_FINE_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  {
    name: '--color-text-tertiary',
    type: 'color',
    defaultValue: '#a3a3a3',
    description: '三级文字(RN text.tertiary,划线价/时间戳/占位文字)',
  },
  {
    name: '--color-text-medium',
    type: 'color',
    defaultValue: '#404040',
    description: '中档文字(RN text.medium)',
  },
  {
    name: '--color-brand-accent-light',
    type: 'color',
    defaultValue: '#ebebeb',
    description: '品牌浅蓝底已退役(2026-12-09):值中性化为 muted,仅为旧引用兼容;容器请用 surface',
  },
  {
    name: '--color-surface-dark',
    type: 'color',
    defaultValue: '#262626',
    description: '深色卡面(RN surface.dark,hero/深色卡片背景)',
  },
  {
    name: '--color-vip-card',
    type: 'color',
    defaultValue: '#262626',
    description: 'VIP 会员卡背景(RN gray.800,明暗同值)',
  },
  {
    name: '--color-success-deep-text',
    type: 'color',
    defaultValue: '#065f46',
    description: '成功徽章深绿文字(RN success.deepText)',
  },
  {
    name: '--color-success-light',
    type: 'color',
    defaultValue: '#ecfdf5',
    description: '成功浅底(RN success.light)',
  },
  {
    name: '--color-warning-amber-light',
    type: 'color',
    defaultValue: '#fef3c7',
    description: '待支付徽章浅底(RN warning.amberLight)',
  },
  {
    name: '--color-warning-amber-text',
    type: 'color',
    defaultValue: '#92400e',
    description: '待支付徽章深字(RN warning.amberText)',
  },
  {
    name: '--color-warning-light',
    type: 'color',
    defaultValue: '#fffbeb',
    description: '警告浅底(RN warning.light)',
  },
  {
    name: '--color-danger-light',
    type: 'color',
    defaultValue: '#fee2e2',
    description: '危险浅底(RN danger.light)',
  },
  {
    name: '--color-danger-bright',
    type: 'color',
    defaultValue: '#f87171',
    description: '强调红(RN danger.bright,购买/薪资 CTA)',
  },
  {
    name: '--color-info-text',
    type: 'color',
    defaultValue: 'hsl(199 89% 33%)',
    description: '状态色「文字」角色档 · info(暗档恒现值,亮档加深到 AA;填充仍用 --color-info)',
  },
  {
    name: '--color-success-text',
    type: 'color',
    defaultValue: 'hsl(142 71% 28%)',
    description:
      '状态色「文字」角色档 · success(暗档恒现值,亮档加深到 AA;填充仍用 --color-success)',
  },
  {
    name: '--color-warning-text',
    type: 'color',
    defaultValue: 'hsl(38 92% 30%)',
    description:
      '状态色「文字」角色档 · warning(暗档恒现值,亮档加深到 AA;填充仍用 --color-warning)',
  },
  {
    name: '--color-danger-text',
    type: 'color',
    defaultValue: '#b91c1c',
    description: '状态色「文字」角色档 · danger(暗档恒现值,亮档加深到 AA;填充仍用 --color-danger)',
  },
  {
    name: '--color-agent-name',
    type: 'color',
    defaultValue: '#517bff',
    description: '智能体卡片名称链接色(RN DevEnterScreen cardTitle,明暗同值)',
  },
  {
    name: '--color-track-active-bg',
    type: 'color',
    defaultValue: 'rgba(248, 249, 252, 0.65)',
    description: '分类弹层激活态底色(RN AgentScreen trackBtnActive,明暗同值)',
  },
  {
    name: '--color-surface-light',
    type: 'color',
    defaultValue: '#ffffff',
    description: '对比白字/白卡面(RN surface.light,明暗同值)',
  },
  {
    name: '--color-warning-amber',
    type: 'color',
    defaultValue: '#f59e0b',
    description: '警告琥珀(RN warning.amber,即将开始状态徽章底色)',
  },
  {
    name: '--color-model-type-text',
    type: 'color',
    defaultValue: '#1888ee',
    description: '模型类型徽章-文本字色(SharedModelPlazaScreen typeBadge,明暗同值)',
  },
  {
    name: '--color-model-type-text-bg',
    type: 'color',
    defaultValue: '#e8f4fd',
    description: '模型类型徽章-文本底色(明暗同值)',
  },
  {
    name: '--color-model-type-image',
    type: 'color',
    defaultValue: '#c41e7a',
    description: '模型类型徽章-图像字色(明暗同值)',
  },
  {
    name: '--color-model-type-image-bg',
    type: 'color',
    defaultValue: '#fde8f5',
    description: '模型类型徽章-图像底色(明暗同值)',
  },
  {
    name: '--color-model-type-av',
    type: 'color',
    defaultValue: '#2e7d32',
    description: '模型类型徽章-音视频字色(明暗同值)',
  },
  {
    name: '--color-model-type-av-bg',
    type: 'color',
    defaultValue: '#e8f5e9',
    description: '模型类型徽章-音视频底色(明暗同值实色浅绿,与 RN typeBadge 一致)',
  },
]

/** 业务品牌色 token。 */
const BUSINESS_COLOR_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--color-vip-gold-start', type: 'color', defaultValue: '#ffd700' },
  { name: '--color-vip-gold-end', type: 'color', defaultValue: '#ffaa00' },
  { name: '--color-rank-gold', type: 'color', defaultValue: '#ffd700' },
  { name: '--color-rank-silver', type: 'color', defaultValue: '#c0c0c0' },
  { name: '--color-rank-bronze', type: 'color', defaultValue: '#cd7f32' },
  {
    name: '--color-miniapp-green',
    type: 'gradient',
    defaultValue: 'linear-gradient(135deg, #07c160, #06ad56)',
  },
  { name: '--color-miniapp-green-dark', type: 'color', defaultValue: '#06ad56' },
  { name: '--color-miniapp-green-darker', type: 'color', defaultValue: '#059a4c' },
  { name: '--color-miniapp-green-darkest', type: 'color', defaultValue: '#048040' },
  { name: '--color-rank-avatar-start', type: 'color', defaultValue: '#6366f1' },
  { name: '--color-rank-avatar-end', type: 'color', defaultValue: '#8b5cf6' },
  { name: '--color-rank-top1-bg', type: 'color', defaultValue: 'rgba(245, 158, 11, 0.04)' },
  { name: '--color-payment-purple-start', type: 'color', defaultValue: '#667eea' },
  { name: '--color-payment-purple-end', type: 'color', defaultValue: '#764ba2' },
]

/** 圆角 token(6 档,跨端共享,AGENTS.md §4 禁止 rounded-full;2026-11-26 删除 4px 档)。 */
const RADIUS_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--radius', type: 'radius', defaultValue: '0.5rem' },
  // xs=2px:Tailwind v4 的 rounded-xs 档。v3 端(miniapp-taro/mobile-rn preset)曾把 sm 定成 2px,
  // 与 web 的 sm=4px 同名不同值;2026-09-23 起 2px 统一由 xs 承载,单一真相源见 src/radius.js。
  // 2026-11-26 起 4px 档(sm)整体删除,所有控件统一并入 md=6px。
  { name: '--radius-xs', type: 'radius', defaultValue: '0.125rem' },
  { name: '--radius-md', type: 'radius', defaultValue: '0.375rem' },
  { name: '--radius-lg', type: 'radius', defaultValue: '0.5rem' },
  { name: '--radius-xl', type: 'radius', defaultValue: '0.75rem' },
  { name: '--radius-2xl', type: 'radius', defaultValue: '1rem' },
]

/** 字体 token(web 独占,miniapp-taro / mobile-rn 用系统字体)。 */
const FONT_ENTRIES: ReadonlyArray<TokenEntry> = [
  {
    name: '--font-sans',
    type: 'font',
    // 与 styles/tokens.css 的 --font-sans 逐字同源(§22c 单一真相源):本档原值停在旧的
    // 4 族版本,字体根治枚把 CSS 侧扩到 13 族(品牌自托管 + 中文现代黑体 + 拉丁族)后,
    // 注册表侧没跟上 ⇒ 两份真相源漂移。守门 check-design-tokens-sync 的 registry 档
    // 只比 token 名不比值,故这处漂移不会自己变红 —— 靠本注释锁住"改 CSS 必须同步这里"。
    defaultValue:
      "'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', 'Source Han Sans SC', " +
      "'Hiragino Sans GB', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', " +
      "Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji'",
  },
  {
    name: '--font-sans-sc',
    type: 'font',
    defaultValue:
      "'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', 'Source Han Sans SC', " +
      "'Hiragino Sans GB', system-ui, -apple-system, sans-serif",
  },
]

/** 动画 token(web 独占)。 */
const ANIMATION_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--animate-ripple', type: 'animation', defaultValue: 'ripple 0.6s ease-out' },
  { name: '--animate-success-bounce', type: 'animation', defaultValue: 'success-bounce 0.4s ease' },
  { name: '--animate-error-shake', type: 'animation', defaultValue: 'error-shake 0.4s ease' },
  { name: '--animate-fade-in', type: 'animation', defaultValue: 'fade-in 0.3s ease' },
  { name: '--animate-slide-up', type: 'animation', defaultValue: 'slide-up 0.3s ease' },
  { name: '--animate-scale-in', type: 'animation', defaultValue: 'scale-in 0.2s ease' },
]

/** 响应式断点 token(web 独占,10 档)。 */
const BREAKPOINT_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--breakpoint-xs', type: 'breakpoint', defaultValue: '320px' },
  { name: '--breakpoint-sm', type: 'breakpoint', defaultValue: '375px' },
  { name: '--breakpoint-md', type: 'breakpoint', defaultValue: '428px' },
  { name: '--breakpoint-lg', type: 'breakpoint', defaultValue: '576px' },
  { name: '--breakpoint-tablet', type: 'breakpoint', defaultValue: '768px' },
  { name: '--breakpoint-tablet-lg', type: 'breakpoint', defaultValue: '1024px' },
  { name: '--breakpoint-laptop', type: 'breakpoint', defaultValue: '1280px' },
  { name: '--breakpoint-desktop', type: 'breakpoint', defaultValue: '1440px' },
  { name: '--breakpoint-xl', type: 'breakpoint', defaultValue: '1920px' },
  { name: '--breakpoint-2xl', type: 'breakpoint', defaultValue: '2560px' },
]

/** z-index 层级 token(跨端共享,防第三方 IDE 注入覆盖)。 */
const Z_INDEX_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--z-base', type: 'z-index', defaultValue: '1' },
  { name: '--z-0', type: 'z-index', defaultValue: '0' },
  { name: '--z-header', type: 'z-index', defaultValue: '100' },
  { name: '--z-sticky', type: 'z-index', defaultValue: '990' },
  { name: '--z-dropdown', type: 'z-index', defaultValue: '1000' },
  { name: '--z-overlay', type: 'z-index', defaultValue: '1000' },
  { name: '--z-modal', type: 'z-index', defaultValue: '2000' },
  { name: '--z-popover', type: 'z-index', defaultValue: '2001' },
  { name: '--z-notification', type: 'z-index', defaultValue: '9999' },
  { name: '--z-loading', type: 'z-index', defaultValue: '10000' },
  { name: '--z-max', type: 'z-index', defaultValue: '10003' },
]

/**
 * 投影 token(跨端共享)。
 * 2026-11-11 收口:旧 --global-box-shadow / --shadow-premium* 第二族已删除,
 * 投影只有一个族 --shadow-elevation-*(数值源见 elevation.ts,由 sync-css-tokens 派生)。
 */
const SHADOW_ENTRIES: ReadonlyArray<TokenEntry> = []

/** 图表色板 token(8 主色 + 文字/轴线/成功色,跨端共享)。 */
const CHART_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--chart-1', type: 'chart', defaultValue: '#3b82f6' },
  { name: '--chart-2', type: 'chart', defaultValue: '#10b981' },
  { name: '--chart-3', type: 'chart', defaultValue: '#f59e0b' },
  { name: '--chart-4', type: 'chart', defaultValue: '#ef4444' },
  { name: '--chart-5', type: 'chart', defaultValue: '#8b5cf6' },
  { name: '--chart-6', type: 'chart', defaultValue: '#ec4899' },
  { name: '--chart-7', type: 'chart', defaultValue: '#06b6d4' },
  { name: '--chart-8', type: 'chart', defaultValue: '#84cc16' },
  { name: '--chart-text', type: 'chart', defaultValue: '#94a3b8' },
  { name: '--chart-axis', type: 'chart', defaultValue: '#e5e7eb' },
  { name: '--chart-success', type: 'chart', defaultValue: '#16a34a' },
]

/** 中文字体垂直对齐偏移 token(AGENTS.md §4 硬约束)。 */
const VCENTER_ENTRIES: ReadonlyArray<TokenEntry> = [
  {
    name: '--text-vcenter-offset',
    type: 'vcenter',
    defaultValue: '0.3px',
    description: '14px 字号 icon+中文同行偏移',
  },
]

/** 布局 token(web 独占,sidebar / header / 全局尺寸)。 */
const LAYOUT_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--global-border-radius', type: 'layout', defaultValue: '8px' },
  { name: '--global-header-height', type: 'layout', defaultValue: '60px' },
  { name: '--sidebar-width', type: 'layout', defaultValue: '160px' },
  { name: '--sidebar-collapsed-width', type: 'layout', defaultValue: '60px' },
  { name: '--sidebar-menu-height', type: 'layout', defaultValue: '24px' },
  { name: '--sidebar-indent-1', type: 'layout', defaultValue: '20px' },
  { name: '--sidebar-indent-2', type: 'layout', defaultValue: '40px' },
  { name: '--sidebar-dark-bg', type: 'layout', defaultValue: '#2a2a2a' },
  { name: '--sidebar-light-bg', type: 'layout', defaultValue: '#ffffff' },
]

/** 缓动函数 token(跨端共享,Premium 动画)。 */
const EASING_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--ease-premium', type: 'easing', defaultValue: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  { name: '--ease-premium-in', type: 'easing', defaultValue: 'cubic-bezier(0.4, 0, 1, 1)' },
  { name: '--ease-premium-out', type: 'easing', defaultValue: 'cubic-bezier(0, 0, 0.2, 1)' },
  {
    name: '--ease-premium-bounce',
    type: 'easing',
    defaultValue: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
  /* 统一元素动效缓动(2026-09-09,用户强制全项目唯一速率):easeInOutCubic 零速起步/收尾 */
  { name: '--ease-unified', type: 'easing', defaultValue: 'cubic-bezier(0.65, 0, 0.35, 1)' },
]

/** 统一元素动效时长 token(2026-09-09,用户强制全项目唯一速率)。 */
const DURATION_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--duration-unified', type: 'duration', defaultValue: '1000ms' },
]

/** 装饰性渐变 token(web 独占)。 */
const GRADIENT_ENTRIES: ReadonlyArray<TokenEntry> = [
  {
    name: '--color-gradient-purple-yellow',
    type: 'gradient',
    defaultValue: 'linear-gradient(112deg, rgba(205,208,255,0.7) 0%, rgba(253,255,225,0.7) 100%)',
  },
  {
    name: '--color-gradient-purple-deep',
    type: 'gradient',
    defaultValue: 'linear-gradient(269deg, rgba(217,219,254,0.8) 219%, rgba(144,125,255,0.8) 219%)',
  },
  {
    name: '--color-gradient-white-blue',
    type: 'gradient',
    defaultValue: 'linear-gradient(0deg, rgba(255,255,255,1) 1%, rgba(77,180,232,1) 77%)',
  },
  {
    name: '--color-gradient-card-left',
    type: 'gradient',
    defaultValue: 'linear-gradient(116deg, rgba(217,219,255,0.8) 3%, rgba(253,255,220,0.8) 104%)',
  },
  {
    name: '--color-gradient-card-right',
    type: 'gradient',
    defaultValue: 'linear-gradient(116deg, rgba(0,0,0,0.8) 3%, rgba(0,109,11,0.8) 104%)',
  },
  {
    name: '--color-gradient-group',
    type: 'gradient',
    defaultValue: 'linear-gradient(106deg, rgba(228,229,255,0.25) 4%, rgba(254,255,236,0.25) 104%)',
  },
]

/** 智能圆角 token(web 独占,统一引用 --global-border-radius)。 */
const SMART_RADIUS_ENTRIES: ReadonlyArray<TokenEntry> = [
  { name: '--smart-radius-small', type: 'radius', defaultValue: 'var(--global-border-radius)' },
  { name: '--smart-radius-medium', type: 'radius', defaultValue: 'var(--global-border-radius)' },
  { name: '--smart-radius-large', type: 'radius', defaultValue: 'var(--global-border-radius)' },
  { name: '--smart-radius-xl', type: 'radius', defaultValue: 'var(--global-border-radius)' },
]

// ─── 透明度色板(50 档,程序化生成避免手抄) ──────────────────────────

/** 白色透明度档位(26 档,忠实保留源文件间隔)。 */
const WHITE_OPACITY_STEPS: ReadonlyArray<number> = [
  2, 3, 4, 5, 6, 8, 10, 12, 14, 15, 18, 20, 30, 35, 40, 45, 50, 60, 70, 72, 75, 80, 85, 90, 95, 98,
]

/** 黑色透明度档位(24 档,忠实保留源文件间隔)。 */
const BLACK_OPACITY_STEPS: ReadonlyArray<number> = [
  2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45, 50, 60, 70, 75, 80, 85, 87, 90, 95,
]

/** 从档位数组生成 opacity token 条目。 */
function buildOpacityEntries(
  steps: ReadonlyArray<number>,
  prefix: 'white' | 'black',
  rgb: readonly [number, number, number],
): ReadonlyArray<TokenEntry> {
  return steps.map((step) => {
    const alpha = (step / 100).toFixed(2)
    return {
      name: `--color-${prefix}-${step}`,
      type: 'opacity' as const,
      defaultValue: `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`,
    }
  })
}

const WHITE_OPACITY_ENTRIES: ReadonlyArray<TokenEntry> = buildOpacityEntries(
  WHITE_OPACITY_STEPS,
  'white',
  [255, 255, 255],
)

const BLACK_OPACITY_ENTRIES: ReadonlyArray<TokenEntry> = buildOpacityEntries(
  BLACK_OPACITY_STEPS,
  'black',
  [0, 0, 0],
)

// ─── 合并注册表 ──────────────────────────────────────────────────────

/** 所有 token 类别数组,用于合并为最终注册表。 */
const ALL_TOKEN_GROUPS: ReadonlyArray<ReadonlyArray<TokenEntry>> = [
  SEMANTIC_COLOR_ENTRIES,
  STROKE_COLOR_ENTRIES,
  AI_INPUT_GLOW_ENTRIES,
  SIDEBAR_COLOR_ENTRIES,
  BRAND_COLOR_ENTRIES,
  EXTENDED_COLOR_ENTRIES,
  TINT_COLOR_ENTRIES,
  RN_FINE_COLOR_ENTRIES,
  BUSINESS_COLOR_ENTRIES,
  RADIUS_ENTRIES,
  FONT_ENTRIES,
  ANIMATION_ENTRIES,
  BREAKPOINT_ENTRIES,
  Z_INDEX_ENTRIES,
  SHADOW_ENTRIES,
  CHART_ENTRIES,
  VCENTER_ENTRIES,
  LAYOUT_ENTRIES,
  EASING_ENTRIES,
  DURATION_ENTRIES,
  GRADIENT_ENTRIES,
  SMART_RADIUS_ENTRIES,
  WHITE_OPACITY_ENTRIES,
  BLACK_OPACITY_ENTRIES,
]

/**
 * TOKEN_REGISTRY — design token 单一真相源注册表。
 *
 * 键 = CSS 变量名,值 = TokenEntry(类型 + 默认值)。
 * 默认值取自 tokens.css @theme 块(亮色),暗色覆盖值见 tokens.css .dark 块。
 */
export const TOKEN_REGISTRY: Readonly<Record<string, TokenEntry>> = Object.fromEntries(
  ALL_TOKEN_GROUPS.flat().map((entry) => [entry.name, entry]),
)

/** 注册表中所有 token 名称列表(按定义顺序)。 */
export const TOKEN_NAMES: ReadonlyArray<string> = ALL_TOKEN_GROUPS.flat().map((e) => e.name)

/** 注册表中 token 总数。 */
export const TOKEN_COUNT: number = TOKEN_NAMES.length

// ─── 工具函数 ──────────────────────────────────────────────────────────

/** CSS 变量声明正则(--xxx: value;)。 */
const CSS_VAR_RE = /(--[\w-]+)\s*:\s*([^;]+);/g

/**
 * 从 CSS 文本中提取所有变量声明(去注释)。
 * @param content CSS 文本
 * @returns Map<变量名, 值>
 */
export function extractCssVars(content: string): Map<string, string> {
  // 先剥离块注释,避免注释中的伪变量声明被误匹配
  const clean = content.replace(/\/\*[\s\S]*?\*\//g, '')
  const vars = new Map<string, string>()
  const re = new RegExp(CSS_VAR_RE.source, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(clean)) !== null) {
    // noUncheckedIndexedAccess: m[1]/m[2] 可能为 undefined,需显式守卫
    const name = m[1]
    const value = m[2]
    if (name !== undefined && value !== undefined) {
      vars.set(name, value.trim())
    }
  }
  return vars
}

/**
 * 列出 CSS 内容中缺失的注册表 token。
 *
 * 用途:守门脚本校验目标端 CSS 是否遗漏了应定义的 token。
 * 注意:部分 token(web 独占的 breakpoint / font / animation 等)在 RN / miniapp-taro
 * 中缺失是正常的,调用方应按端过滤结果。
 *
 * @param cssContent 目标端 CSS 文本
 * @returns 缺失的 token 名称列表(按注册表顺序)
 */
export function listMissingTokens(cssContent: string): string[] {
  const defined = extractCssVars(cssContent)
  return TOKEN_NAMES.filter((name) => !defined.has(name))
}

/**
 * 校验 web CSS 真相源与 RN CSS 副本的 token 一致性。
 *
 * 校验逻辑:
 * 1. RN 中存在的 token 必须在 CSS 真相源中也存在(RN 是子集)
 * 2. 双端都存在的 token 值必须严格一致
 *
 * @param cssContent web tokens.css 内容(真相源)
 * @param rnContent mobile-rn/global.css 内容(副本)
 * @returns 一致性校验结果
 */
export function validateTokenConsistency(cssContent: string, rnContent: string): ConsistencyResult {
  const cssVars = extractCssVars(cssContent)
  const rnVars = extractCssVars(rnContent)

  const missingInCss: string[] = []
  const valueMismatches: Array<{ name: string; cssValue: string; rnValue: string }> = []

  for (const [name, rnValue] of rnVars) {
    const cssValue = cssVars.get(name)
    if (cssValue === undefined) {
      missingInCss.push(name)
    } else if (cssValue !== rnValue) {
      valueMismatches.push({ name, cssValue, rnValue })
    }
  }

  return {
    consistent: missingInCss.length === 0 && valueMismatches.length === 0,
    missingInCss,
    valueMismatches,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
