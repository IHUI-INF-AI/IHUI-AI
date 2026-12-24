// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 AI 输入卡结构契约（2026-12-18 立，Web 桌面形态为唯一基准）。
 *
 * 为什么要有它：Web 的 `MessageInput`（DOM/CSS）与 RN 的 `InputArea`（原生视图）
 * 曾经各写一套尺寸与结构，改了一端另一端不会跟，肉眼就能看出两张脸。
 * 本文件把两边必须同值的几何、槽位顺序和档位面板规格收成唯一一份：
 * - Web 侧源码类名由 `packages/shared/src/ui/__tests__/master-composer-wiring.test.ts` 钉住；
 * - RN 侧 `InputArea` 与共享 `MasterTierPicker` 直接消费这些数值；
 * - 档位选择器本身已收成唯一实现 `packages/app/src/components/MasterTierPicker.tsx`，
 *   Web 经 react-native-web 承载、RN 原生承载，两端渲染的是同一个组件。
 *
 * 只允许用户明确要求「某一端单独变化」时才在这里新增分叉；否则一律改本文件同时生效。
 */
import {
  GEOMETRY_PX,
  ICON_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnType,
  STROKE_WIDTH,
} from '@ihui/design-tokens'

export const MASTER_COMPOSER_TOOLBAR_SLOTS = {
  left: ['plus'],
  right: ['voice', 'model', 'send'],
} as const

/**
 * 流式态发送簇唯一顺序(对齐 Web message-input / RN InputArea,参照豆包/Trae/Qoder):
 * Send(草稿非空才出现,走既有 followUpMode 排队或插话) → Stop(恒常驻,独立终止)。
 * 不再有常驻 Steer / 打断并发送 按钮:跟进行为在输入框上方的队列条里处理。
 */
export const MASTER_COMPOSER_STREAM_SLOTS = ['send', 'stop'] as const

export const MASTER_COMPOSER_SPEC = {
  shell: {
    radius: rnRadiusFor.panel,
    borderWidth: STROKE_WIDTH.base,
  },
  /** 顶部居中拖拽手柄：对齐 web `h-1.5 w-14 rounded-md border`（6×56，压在卡片上沿）。 */
  handle: {
    width: 56,
    height: rnSpacing['xs-loose'],
    radius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    /** 命中盒高度（仅移动端放大触控面积，视觉仍按 6 高绘制）。 */
    hitHeight: 24,
    /** 拖拽/键盘每次调整的步长（Web ↑/↓ 每次 8px）。 */
    dragStep: 8,
  },
  /** 文本区：web 外层 `px-1 pt-2`，textarea `py-0 px-3`、`text-body leading-snug`、`height: 3lh`、`pr-3`；Web 内外横距合计 16px，与工具条首个图标/发送箭头同线；RN 左侧按原生首个图标可见左缘校准，右侧仍与清除钮/字符计数/发送钮同线。 */
  input: {
    defaultLines: 3,
    fontSize: rnType.body.size,
    /** web `leading-snug` = 1.375 × 14 = 19.25；三行高 = 57.75。 */
    lineHeight: rnType.body.size * 1.375,
    /** web 外层 `px-1`(4)；内层共享 Textarea 自带 `px-3`(12)，合起来与 16px 工具条图标对齐。 */
    wrapperPadX: rnSpacing.xs,
    wrapperPadTop: rnSpacing.sm,
    /**
     * RN 原生输入无自带横距：左侧取 `xs-loose`(6dp)，外层 `wrapperPadX`(4)+6+字形边距约 1=11dp，
     * 对齐 RN 首个 `icon-sm` 工具钮实际可见左缘（该钮实宽 16dp，加号左缘距输入卡内左约 11dp）；
     * 右侧仍取 `md`(12dp)，与外层合 16dp，与右侧清除钮/字符计数/发送钮同线（Web 仍为外层 4+Textarea 12=16px）。
     */
    padLeft: rnSpacing['xs-loose'],
    padRight: rnSpacing.md,
    /** 纵向由外层 `pt-2` 独占（web `py-0` 清零共享 Textarea 自身 py-2），首行与清除钮同线。 */
    padTop: 0,
    padBottom: 0,
    placeholderOpacity: 0.7,
    /** Web `MAX_HEIGHT_PX = 320`：拖拽上限，超出后内部滚动。 */
    maxHeight: 320,
    /** 清除钮：Web `right-3 top-1`（24px 钮中心与 32px 发送钮中心同竖线）。 */
    clearButton: 24,
    clearRight: rnSpacing.md,
    clearTop: 4,
    /** 计数：Web `right-3`、badge `px-1`、10px、60% 墨色，文字右缘落在正文右界。 */
    counterRight: rnSpacing.md,
    counterOpacity: 0.6,
  },
  /** 工具条：web `px-2 pt-1 pb-2 gap-1` + 32 高控件。 */
  toolbar: {
    padX: rnSpacing.sm,
    padTop: rnSpacing.xs,
    padBottom: rnSpacing.sm,
    gap: rnSpacing.xs,
    control: GEOMETRY_PX.controlBox,
    icon: ICON_SIZES.md,
    /** 流式态操作钮之间与普通控件同 gap（Web send cluster gap-1）。 */
    clusterGap: rnSpacing.xs,
  },
  /** 模型档位选择器：web 端与 RN 端共用 `MasterTierPicker` 的唯一规格。 */
  tierPicker: {
    trigger: {
      height: GEOMETRY_PX.controlBox,
      padX: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
      radius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      icon: ICON_SIZES.sm,
      chevron: ICON_SIZES.sm,
    },
    panel: {
      width: 260,
      radius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      pad: rnSpacing['xs-loose'],
      gap: rnSpacing.xs,
      offset: rnSpacing['xs-loose'],
      edge: rnSpacing.sm,
      shadow: '0 8px 24px rgba(0, 0, 0, 0.16)',
    },
    hint: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.caption.lineHeight,
      padX: rnSpacing.sm,
      padTop: rnSpacing['2xs'],
      padBottom: rnSpacing.xs,
    },
    option: {
      padX: rnSpacing.sm,
      padY: rnSpacing['xs-loose'],
      radius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      titleSize: rnType.label.size,
      titleLineHeight: rnType.label.lineHeight,
      hintSize: rnType.badge.size,
      hintLineHeight: rnType.caption.lineHeight,
      titleGap: rnSpacing['xs-loose'],
      check: ICON_SIZES.xs,
    },
  },
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
