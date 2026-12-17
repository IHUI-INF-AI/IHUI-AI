// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  FONT_STYLES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

/**
 * 「AI 总管」共享屏样式表(RN 端与小程序端同一份)。
 *
 * 口径与 about-styles 同源:圆角一律走 rnRadius 档(守门 77),
 * 卡片与输入框描边取中性档 border.light(守门 83 R8,不取墨档),
 * 发送按钮取 brand.cta + brand.ctaForeground 成对(§4 品牌 CTA 同源)。
 */
import { createMasterAgentStyles } from './master-styles-agents'
import { createMasterBarStyles } from './master-styles-bar'
import { createMasterDrawerStyles } from './master-styles-drawer'
import { createMasterEditorStyles } from './master-styles-editor'
import { createMasterMenuStyles } from './master-styles-menu'
import { createMasterReportStyles } from './master-styles-reports'
import { cardSurfaceRaised } from '@ihui/ui-native'

/**
 * 主体块（对话区 / 页头）：2026-12-10 O76 第二十九刀把后五块样式搬去
 * master-styles-{bar,menu,drawer,agents,editor} 各自成表，这里只做合并，
 * 调用方仍拿到同一个扁平样式对象，一行业务不用改。
 */
export function createMasterStyles(tk: AppThemeTokens) {
  return {
    ...StyleSheet.create({
      container: { flex: 1, backgroundColor: tk.surface.bg },
      header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rnSpacing.md,
        paddingHorizontal: rnSpacing['sm-loose'],
        paddingVertical: rnSpacing.md,
      },
      headerTitle: {
        flex: 1,
        fontSize: rnType.subtitle.size,
        lineHeight: rnType.subtitle.lineHeight,
        fontWeight: FONT_WEIGHTS.bold,
        color: tk.text.primary,
      },
      headerAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rnSpacing.xs,
        paddingHorizontal: rnSpacing.sm,
        paddingVertical: rnSpacing['xs-loose'],
        borderRadius: rnRadiusFor.control,
      },
      headerActionText: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.secondary,
      },
      // 2026-12-17 MasterScreen 顶栏纯图标钮:36×36 方形命中盒 + 24dp 图标(李总真机定规)
      headerIconAction: {
        width: rnControlHeight.regular,
        height: rnControlHeight.regular,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: rnRadiusFor.control,
      },
      // 水平留白只由 PageFrame 的 gutter 一条线给(2026-12-15 真机定谳):
      // 本屏在 PageFrame 里走「无滚动体」分支,外层已铺 rnSpacingFor.pagePadX=16dp;
      // 这里再写一份 paddingHorizontal 就是第二次缩进 ⇒ 正文比页头多 12dp、对不齐。
      list: { flex: 1 },
      // 空态占满正文剩余高度,输入条才会落到底部(原来空态只有卡片高,
      // 剩余空间留在最下面,输入框浮在屏幕中段)。
      /* 空态壳 2026-12-15 改名 emptyHost:它只负责 flex:1 撑满,空态本体由 MasterEmptyState 专用组件承载(欢迎语+恢复中状态) */
      emptyHost: { flex: 1 },
      // 空态卡片（欢迎语 + 开口示例 + 今日总账）在小屏/横屏/大字号下可滚动，不被输入条遮住。
      emptyScrollContent: { flexGrow: 1 },
      // 空态内容区：今日总账与欢迎卡各自成卡，中间留出统一卡片间距，不再把总账嵌进欢迎卡里。
      emptyStack: { paddingVertical: rnSpacing.md, gap: rnSpacing.md },
      listContent: { paddingVertical: rnSpacing.md, gap: rnSpacing.sm },
      bubbleRowUser: { flexDirection: 'row', justifyContent: 'flex-end' },
      bubbleRowAssistant: { flexDirection: 'row', justifyContent: 'flex-start' },
      // 总管回复改为竖排容器(2026-12-09):气泡下面要挂一颗朗读小喇叭;
      // 只给助手侧换成 column,用户气泡仍是单行靠右,视觉不变。
      assistantBlock: { alignItems: 'flex-start', gap: rnSpacing['2xs'] },
      // 朗读按钮刻意做得很轻:12px 图标、无底无边,不让它抢气泡本身的注意力;
      // 触摸区仍按 32×32 撑开,手指点得中。
      speakButton: {
        width: rnControlHeight.compact,
        height: rnControlHeight.compact,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: rnRadiusFor.control,
      },
      bubble: {
        maxWidth: '86%',
        paddingHorizontal: rnSpacing.md,
        paddingVertical: rnSpacing['sm-loose'],
        borderRadius: rnRadius['2xl'],
      },
      // 2026-12-10 抖化:iOS 消息气泡的"分侧圆角"语言 —— 用户气泡收右下角、
      // 助手气泡收左下角,两边的"尾巴"方向一眼可辨,不再是一对对称圆角。
      bubbleUser: {
        backgroundColor: tk.brand.cta,
        borderBottomRightRadius: rnRadius.md,
      },
      bubbleAssistant: {
        backgroundColor: tk.surface.card,
        borderWidth: STROKE_WIDTH.base,
        borderColor: tk.stroke.default,
        borderBottomLeftRadius: rnRadius.md,
      },
      bubbleUserText: {
        fontSize: rnType.strong.size,
        lineHeight: rnType.strong.lineHeight,
        color: tk.brand.ctaForeground,
      },
      bubbleAssistantText: {
        fontSize: rnType.strong.size,
        lineHeight: rnType.strong.lineHeight,
        color: tk.text.primary,
      },
      bubbleErrorText: { color: tk.text.secondary, fontStyle: FONT_STYLES.italic },
      welcome: {
        ...cardSurfaceRaised(tk),
        // 横纵留白全部交给 emptyStack / PageFrame：卡片不再自带外边距，避免层层叠加后贴边。
        padding: rnSpacing.md,
        gap: rnSpacing.sm,
      },
      welcomeLine: {
        fontSize: rnType.bodySm.size,
        lineHeight: rnType.body.lineHeight,
        color: tk.text.secondary,
      },
      welcomeHint: {
        fontSize: rnType.caption.size,
        fontWeight: FONT_WEIGHTS.bold,
        color: tk.text.primary,
        marginTop: rnSpacing.sm,
      },
      // 开口示例：点一下只填进输入框（不直发），虚线感用实线细描边更稳，不另铺底色。
      starterBox: { gap: rnSpacing.xs },
      starterHint: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.secondary,
      },
      starterItem: {
        paddingHorizontal: rnSpacing.sm,
        paddingVertical: rnSpacing.xs,
        borderRadius: rnRadiusFor.control,
        borderWidth: STROKE_WIDTH.base,
        borderColor: tk.stroke.default,
      },
      starterText: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.primary,
      },
      composer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: rnSpacing.sm,
        paddingTop: rnSpacing.sm,
        paddingBottom: rnSpacing.md,
        backgroundColor: tk.surface.bg,
      },
      // 接入统一输入卡（2026-12-17）：PageFrame 给整块非滚动正文加了 pagePadX，
      // 而 InputArea 自身已按 pagePadX 内缩；槽位反向抵消一层，卡片才和页头/BrandHero
      // 落在同一条 16dp 对齐线上，而不是缩成 32dp。
      // 顶部留出 12dp 呼吸：滚动区内容在槽位之前被裁切，没有这道缝，卡片会和「连续对话」贴在一起。
      composerSlot: {
        marginHorizontal: -rnSpacingFor.pagePadX,
        paddingTop: rnSpacing.md,
      },
      input: {
        flex: 1,
        maxHeight: 120,
        minHeight: 44,
        paddingHorizontal: rnSpacing.md,
        paddingVertical: rnSpacing['sm-loose'],
        borderRadius: rnRadiusFor.control,
        borderWidth: STROKE_WIDTH.base,
        borderColor: tk.stroke.default,
        backgroundColor: tk.surface.inputBg,
        fontSize: rnType.body.size,
        lineHeight: rnType.body.lineHeight,
        color: tk.text.primary,
      },
      // 聚焦态:裸 RN TextInput 必须给出可见聚焦反馈(G-978007 普查锁),
      // 与各端输入框统一的品牌色描边口径一致。
      inputFocused: {
        borderColor: tk.stroke.selected,
      },
      sendButton: { width: rnControlHeight.medium },
      sendButtonDisabled: { opacity: 0.4 },
      sendButtonText: {
        fontSize: rnType.bodySm.size,
        lineHeight: rnType.bodySm.lineHeight,
        fontWeight: FONT_WEIGHTS.bold,
        color: tk.brand.ctaForeground,
      },
      errorBar: {
        padding: rnSpacing.sm,
        borderRadius: rnRadiusFor.popover,
        backgroundColor: tk.surface.card,
        borderWidth: STROKE_WIDTH.base,
        borderColor: tk.stroke.default,
      },
      errorBarText: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.secondary,
      },
    }),
    ...createMasterBarStyles(tk),
    ...createMasterMenuStyles(tk),
    ...createMasterReportStyles(tk),
    ...createMasterDrawerStyles(tk),
    ...createMasterAgentStyles(tk),
    ...createMasterEditorStyles(tk),
  }
}
