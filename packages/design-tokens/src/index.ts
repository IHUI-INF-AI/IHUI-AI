// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export { cn } from './cn.js'
export { REMOTE_HUD_COLORS, type RemoteHudColors } from './remote-hud.js'
export { OFFICE_PREVIEW_COLORS, type OfficePreviewColors } from './office-preview-colors.js'

// 更新提示卡的跨端视觉契约（桌面 DOM / 移动 RN 共用几何与辉光，不复制样式数字）。
export { UPDATE_PROMPT, type UpdatePromptSpec } from './update-prompt.js'
// 更新卡数值格式化：两端共用一套 KB/MB/GB、速率和剩余时间口径。
export {
  formatUpdateBytes,
  formatUpdateTransfer,
  formatUpdateSpeed,
  formatUpdateEta,
} from './update-format.js'

// Token 注册表(P3-1.1 立,2026-08-01)— 名称 + 类型 + 默认值的单一真相源元数据层。
// 与 styles/tokens.css 互为校验:tokens.css 是值的真相源,本模块是名称 + 类型的真相源。
export {
  TOKEN_REGISTRY,
  TOKEN_NAMES,
  TOKEN_COUNT,
  validateTokenConsistency,
  listMissingTokens,
  extractCssVars,
  type TokenType,
  type TokenEntry,
  type ConsistencyResult,
} from './token-registry.js'

// RN 专用 tokens(mobile-rn / packages/app 共享,HEX 表达,与 web HSL 并存)
// 注:web HSL token 集曾由 ./tokens.ts 提供,因 0 引用且与 tokens.css 严重漂移
// (colors.primary=绿色 vs --color-primary=黑色)已于 2026-07-28 删除。
// web 端 token 单一来源 = ./styles/tokens.css(@theme + .dark 覆盖)。
export {
  rnTokens,
  rnLightTokens,
  rnDarkTokens,
  getRnTokens,
  applyRnSkinToTokens,
  rnSkinCssVars,
  setActiveRnSkin,
  getActiveRnSkin,
  rnCssLight,
  rnCssDark,
  rnCssColor,
  rnMediaWhite,
  type RnTokens,
  type RnThemeMode,
  type RnThemeTokens,
} from './rn-tokens.js'

// JS 侧图表/品牌色唯一真相源(web ECharts / api Swagger 消费,与 tokens.css --chart-N 互镜像)。
export {
  CHART_PALETTE,
  CHART_BLUE,
  CHART_GREEN,
  CHART_AMBER,
  CHART_RED,
  CHART_VIOLET,
  CHART_PINK,
  CHART_CYAN,
  CHART_LIME,
  CHART_TEXT_LIGHT,
  CHART_TEXT_DARK,
  CHART_AXIS_LIGHT,
  CHART_AXIS_DARK,
  CHART_SUCCESS_LIGHT,
  CHART_SUCCESS_DARK,
  CHART_INDIGO_RAMP,
  CHART_INDIGO,
  CHART_PURPLE,
  CHART_ORANGE,
  CHART_TEAL,
  CHART_ROSE,
  CHART_BG_DARK,
  CHART_BG_LIGHT,
  BRAND_PRIMARY,
  BRAND_PRIMARY_DARK,
  BRAND_BG,
  SWARM_ROLE_FILL,
  SWARM_ROLE_STROKE,
  SWARM_ROLE_TEXT,
  DESIGN_OVERLAY_BG_LIGHT,
  DESIGN_OVERLAY_BG_DARK,
  DESIGN_OVERLAY_FG_LIGHT,
  DESIGN_OVERLAY_FG_DARK,
  SHELL_BG_DARK,
  COLOR_BLACK,
  withAlpha,
  chartText,
  chartAxis,
  chartBg,
} from './chart-colors.js'

// D46(2026-09-23):受控图表模板注册表(白名单唯一真源,色值同源 chart-colors)。
export {
  CHART_TEMPLATES,
  isChartTemplateId,
  chartTemplateMeta,
  parseChartTemplatePayload,
  parseChartTemplateJson,
} from './chart-templates.js'
export type {
  ChartTemplateId,
  ChartTemplateScene,
  ChartTemplateMeta,
  ChartTemplatePayload,
} from './chart-templates.js'

// 第三方 OAuth 平台品牌色唯一真相源(mobile-rn 登录页第三方按钮消费,明暗恒定)。
export { OAUTH_BRAND_COLORS, OAUTH_BUTTON_FOREGROUND } from './oauth-colors.js'

// 关闭按钮统一样式 token(2026-09-16 立)— 弹窗/抽屉/浮层关闭按钮单一真相源,
// ui-react CloseButton 组件 + 各端散装 Radix Close 全部引用,禁止手写散装样式。
export {
  CLOSE_BUTTON_POSITION,
  CLOSE_BUTTON_SIZE,
  CLOSE_BUTTON_ICON,
  CLOSE_BUTTON_BASE,
  CLOSE_BUTTON_ON_DARK,
  closeButtonBaseClass,
  closeButtonIconClass,
} from './close-button.js'
export type { CloseButtonSize } from './close-button.js'

// 图标按钮统一样式 token — 全项目图标按钮尺寸单一真相源,
// 四档定稿(2026-12-30):xs 28 / sm 32 / lg 36 / xl 40,
// <Button size="icon-*">、IconButton、CloseButton 与类名工具共用同一套四档规范名,不再保留旧别名。
// 主行动档(发送/停止/Steer)尺寸同源 sm 档(2026-10-08 收编)。
export {
  ICON_BUTTON_SIZES,
  ICON_BUTTON_BASE_CLASS,
  ICON_BUTTON_ACTION_BASE_CLASS,
  ICON_BUTTON_ACTION_DISABLED_CLASS,
  iconButtonClasses,
  iconButtonIconClasses,
} from './icon-button.js'
export type { IconButtonTierName } from './icon-button.js'

// 键盘焦点环唯一真相源(2026-12-11 立):同一串类此前硬编码在 button/icon-button/close-button
// 三处,并被 apps/web 的 280 行 / 209 个文件逐字手抄。新增可点层一律引用本常量,
// 或直接用 ui-react 的 TapTarget(无外观可点层)。
export { FOCUS_RING_CLASS } from './focus-ring.js'

// RN 动效档位唯一真相源(2026-12-14 立):此前 duration 十三种值散写(162/180/200/240/260/
// 280/300/350/360/400/600/800/900),同一件事在不同屏七个速度。取现有真实中位数归并成六档,
// 弹簧张力两档。web 侧仍走 tokens.css 的 --animate-* 与 transition 档,本表只服务 RN/共享包。
export { MOTION_STEPS, MOTION_SPRING, rnMotion, rnMotionSpring } from './motion.js'
export type { RnMotionStep } from './motion.js'

// 生成的文档(PDF/Email/落地页)配色唯一真相源。
export {
  DOC_BG,
  DOC_PAGE_BG,
  DOC_BG_CARD,
  DOC_BG_HOVER,
  DOC_TEXT_STRONG,
  DOC_TEXT_BODY,
  DOC_TEXT_MUTED,
  DOC_BORDER,
  DOC_BORDER_HARD,
  DOC_BRAND,
  DOC_BRAND_SOFT,
  DOC_BRAND_LIGHT,
  DOC_BRAND_HOVER,
  DOC_BG_DARK,
  DOC_BG_CARD_DARK,
  DOC_BG_HOVER_DARK,
  DOC_TEXT_DARK,
  DOC_BORDER_DARK,
  DOC_DANGER,
  DOC_ACCENT,
  PDF_WATERMARK_DEFAULT_COLOR,
} from './doc-colors.js'

// 跨端组件 props 接口统一层(ui-react + ui-native 共享)
export {
  type VipBadgeBaseProps,
  type BadgeVariant,
  type BadgeBaseProps,
  type ButtonBaseVariant,
  type ButtonBaseSize,
  type ButtonBaseProps,
} from './component-props.js'

// 跨端 Button cva 共享配置唯一源(ui-react + ui-native 共用):
// 共享档位(default/destructive/outline/ghost + sm/lg)的 class string 在此定义一次,
// 各端 cva 构建时 spread + 覆盖平台修饰(hover/shadow/rounded),详见 button-variants.ts 头注。
export {
  SHARED_BUTTON_BASE_CLASS,
  SHARED_BUTTON_VARIANT_CLASSES,
  SHARED_BUTTON_SIZE_CLASSES,
  SHARED_QUICK_ACTION_BORDER_CLASS,
} from './button-variants.js'

// 圆角档位唯一真相源(全端共用):Tailwind v3 preset 取 RADIUS_REM,JS 数值场景取 rnRadius。
// CSS 端(tokens.css / app.css)写 var(--radius-*),其值由 check-radius-single-source.mjs 与本表对账。
export {
  RADIUS_STEPS,
  RADIUS_ROLES,
  RADIUS_FULL,
  RADIUS_REM,
  RADIUS_CSS_PX,
  RADIUS_CSS_VAR,
  RADIUS_SCALE_PX,
  rnRadius,
  rnRadiusFor,
  rpxToStep,
  pxToStep,
  type RadiusStep,
  type RadiusRole,
} from './radius.js'
// 描边宽度唯一真相源(全端共用):只允许 hairline/base/emphasis 三档,
// 颜色取 tokens.css 的 --color-line-* 7 线型;守门 check-border-system 逐值复核。
export { STROKE_WIDTH, STROKE_WIDTH_RPX, type StrokeWidthToken } from './stroke.js'
// 描边 7 线型唯一真相源(2026-12-19 单层化定稿):页面/组件/RN/扩展统一只回答「线是什么用途」
// (border-line-* / --color-line-* / tokens.line.*),不再有第二套颜色角色命名。
// 守门 check-border-system 的 R1/R2/R5/R8 按本表对账。
export {
  LINE_ROLES,
  PAGE_LINE_ROLES,
  LINE_PURPOSES,
  lineClass,
  lineTokenPath,
  type LineRole,
} from './line-roles.js'
// 界面几何档唯一真相源(全端共用):RN 取 rnGeometry(dp 数值),小程序取 taroGeometry(已折 rpx)。
// 立因与取值依据写在 geometry.js 头注;跨端差异由守门 128 check-cross-end-ui-parity.mjs 复核。
export {
  GEOMETRY_PX,
  rnGeometry,
  taroGeometry,
  TARO_RPX_PER_PX,
  type GeometryStep,
} from './geometry.js'
// 控件高度唯一真相源(按钮/输入框/chip/分页器):RN 取 rnControlHeight(dp),
// 小程序取 taroControlHeight(已折 rpx)。立因与取值写在 control-height.ts 头注。
export {
  CONTROL_HEIGHT,
  BUTTON_HEIGHT,
  BUTTON_PADDING_X,
  BUTTON_GAP,
  type ButtonHeightStep,
  rnControlHeight,
  taroControlHeight,
  type ControlHeightStep,
} from './control-height.js'
// 色相族 tint 唯一真相源(共享屏/RN 按色相给业务分类配底色只此一张表)。
// 立因与取值规则写在 hue-tints.js 头注;同值关系由 scripts/tests/hue-tints.test.mjs 钉住。
export {
  rnHue,
  rnHueDark,
  rnHueTintOnly,
  rnHueTintOnlyDark,
  getRnHue,
  getRnHueTintOnly,
  hueFamilies,
  hueTintOnlyFamilies,
  hueTint,
  hueTintStrong,
  solidTintHex,
} from './hue-tints.js'

// 间距档位唯一真相源(全端共用):RN 取 rnSpacing(dp 数值),小程序取 taroSpacing(已折 rpx)。
// 立因与取值依据写在 spacing.ts 头注;跨端差异由守门 128 check-cross-end-ui-parity.mjs 复核。
export {
  SPACING_STEPS,
  SPACING_ROLES,
  rnSpacing,
  taroSpacing,
  rnSpacingFor,
  taroSpacingFor,
  type SpacingStep,
  type SpacingRole,
} from './spacing.js'
// 字号档位唯一真相源(全端共用):RN 取 rnType(数值三件套),小程序取 taroType(rpx 字符串)。
export {
  TYPE_STEPS,
  TYPE_ROLES,
  TYPE_TRACKING,
  GLYPH_BOX_SIZES,
  ICON_SIZES,
  DISPLAY_GLYPH_SIZES,
  FONT_WEIGHTS,
  FONT_STYLES,
  RN_FONT_FAMILIES,
  RN_TEXTAREA_LINE_HEIGHT,
  rnType,
  taroType,
  rnTypeFor,
  taroTypeFor,
  type TypeStep,
  type TypeStepName,
  type TypeRole,
  type IconSizeName,
  type DisplayGlyphSizeName,
  type FontWeightName,
} from './typography.js'
// 阴影 / 层级档位唯一真相源(全端共用):RN 取 ELEVATION_STEPS(ShadowStyle 四元组),
// 小程序 / web 取 ELEVATION_CSS / ELEVATION_CSS_VAR(box-shadow 字符串)。
export {
  ELEVATION_STEPS,
  FLOATING_BAR_ELEVATION,
  ELEVATION_CSS,
  ELEVATION_CSS_VAR,
  type RnElevation,
  type ElevationStep,
  type ElevationStepName,
  ELEVATION_STEP_NAMES,
} from './elevation.js'
// 整屏皮肤(主题预设)色板唯一真相源:web 走 customTheme 通道,RN/小程序/桌面离线壳读同一份数据。
// 立因、六键口径与对比度依据写在 skins.ts 头注;端内不得再手写第二份十六进制。
export {
  INK_MOTIF,
  INK_SKIN,
  INK_MAP_PATH,
  INK_MAP_VIEWBOX,
  SKIN_PRESETS,
  SKIN_PALETTE_KEYS,
  type SkinPalette,
  type SkinPreset,
  type SkinPresetId,
} from './skins.js'
// TabBar 选中态三色釉面图标色阶唯一真相源（2026-12-19 李总定稿）：
// RN 端只读本表，不再在端内手写十六进制。
export {
  TAB_BAR_ACCENT_COLORS,
  type TabBarAccentTone,
  type TabBarAccentPaletteEntry,
} from './tab-bar-accent.js'

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
