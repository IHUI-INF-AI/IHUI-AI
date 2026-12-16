// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Button } from '@ihui/ui-native'
import { useMemo, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

/**
 * 块 1:AI 聊天顶栏 / 折叠卡 / 压缩提示 —— 跨端共享(纯展示,零平台 API)
 *
 * 平台差异只走 props:图标节点由端侧注入(`icon` / `rightSlot`),组件自身不 import
 * 任何图标库、不读路由/存储/分享。RN 与小程序各自传自己的节点,视觉逐字不变。
 */

export interface ChatHeaderNavItem {
  key: string
  label: string
  /** 端侧图标节点(RN 传图标节点 / 小程序传 Image/LineIcon);不传只渲 label */
  icon?: ReactNode
  onPress?: () => void
}

export interface ChatHeaderProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  title: string
  /** 模型选择段;任一项缺失则整段不渲染 */
  modelLabel?: string
  modelName?: string
  onModelPress?: () => void
  navItems?: readonly ChatHeaderNavItem[]
  agentName?: string
  onAgentPress?: () => void
  onHelpPress?: () => void
  onHistoryPress?: () => void
  onClearPress?: () => void
  clearLabel?: string
  showClear?: boolean
  /** 端侧整栏覆盖(传则替代 navItems 区) */
  rightSlot?: ReactNode
}

export interface ChatCollapsibleCardProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  expanded: boolean
  onToggle: () => void
  /** 收起态文案 / 展开态文案 / 正文 */
  collapsedLabel: string
  expandedLabel: string
  title?: string
  body?: ReactNode
}

export interface ChatCompactionBannerProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  before: number
  after: number
  removed: number
}

export function ChatHeader({
  t,
  colorScheme = 'light',
  title,
  modelLabel,
  modelName,
  onModelPress,
  navItems,
  agentName,
  onAgentPress,
  onHelpPress,
  onHistoryPress,
  onClearPress,
  clearLabel,
  showClear = false,
  rightSlot,
}: ChatHeaderProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const hasModel = modelName !== undefined && modelName !== ''

  return (
    <View style={styles.header}>
      <View style={styles.left}>
        {hasModel ? (
          <Button
            variant="ghost"
            size="mini"
            onPress={onModelPress}
            disabled={onModelPress === undefined}
            style={styles.modelRow}
            hitSlop={{
              top: rnSpacing.sm,
              bottom: rnSpacing.sm,
              left: rnSpacing.xs,
              right: rnSpacing.xs,
            }}
          >
            {modelLabel ? <Text style={styles.modelLabel}>{modelLabel}:</Text> : null}
            <Text style={styles.modelName} numberOfLines={1}>
              {modelName}
            </Text>
            <Text style={styles.chevron}>{'\u2304'}</Text>
          </Button>
        ) : null}
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <View style={styles.right}>
        {rightSlot !== undefined && rightSlot !== null ? (
          rightSlot
        ) : (
          <>
            {navItems?.map((item) => (
              <Button
                key={item.key}
                variant="ghost"
                size="mini"
                onPress={item.onPress}
                disabled={item.onPress === undefined}
                hitSlop={{
                  top: rnSpacing.sm,
                  bottom: rnSpacing.sm,
                  left: rnSpacing.xs,
                  right: rnSpacing.xs,
                }}
                accessibilityLabel={item.label}
                style={styles.navItem}
              >
                {item.icon ?? null}
                <Text style={styles.navText} numberOfLines={1}>
                  {item.label}
                </Text>
              </Button>
            ))}
            {agentName ? (
              <Button
                variant="ghost"
                size="mini"
                onPress={onAgentPress}
                disabled={onAgentPress === undefined}
                hitSlop={{
                  top: rnSpacing.sm,
                  bottom: rnSpacing.sm,
                  left: rnSpacing.xs,
                  right: rnSpacing.xs,
                }}
              >
                <Text style={styles.agentText} numberOfLines={1}>
                  {agentName}
                </Text>
              </Button>
            ) : null}
            {onHelpPress ? (
              <Button
                variant="ghost"
                size="mini"
                onPress={onHelpPress}
                hitSlop={{
                  top: rnSpacing.sm,
                  bottom: rnSpacing.sm,
                  left: rnSpacing.xs,
                  right: rnSpacing.xs,
                }}
                accessibilityLabel={t('ai.chatMessageItem.thinkingProcess')}
              >
                <Text style={styles.helpText}>?</Text>
              </Button>
            ) : null}
            {onHistoryPress ? (
              <Button
                variant="ghost"
                size="mini"
                onPress={onHistoryPress}
                hitSlop={{
                  top: rnSpacing.sm,
                  bottom: rnSpacing.sm,
                  left: rnSpacing.xs,
                  right: rnSpacing.xs,
                }}
              >
                <Text style={styles.navText}>{t('ai.history.title')}</Text>
              </Button>
            ) : null}
            {showClear && onClearPress ? (
              <Button
                variant="ghost"
                size="mini"
                onPress={onClearPress}
                hitSlop={{
                  top: rnSpacing.sm,
                  bottom: rnSpacing.sm,
                  left: rnSpacing.xs,
                  right: rnSpacing.xs,
                }}
              >
                <Text style={styles.navText}>{clearLabel ?? t('ai.clear')}</Text>
              </Button>
            ) : null}
          </>
        )}
      </View>
    </View>
  )
}

export function ChatCollapsibleCard({
  colorScheme = 'light',
  expanded,
  onToggle,
  collapsedLabel,
  expandedLabel,
  title,
  body,
}: ChatCollapsibleCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  return (
    <View style={styles.card}>
      <Button
        variant="tertiary"
        size="mini"
        onPress={onToggle}
        style={styles.cardButton}
        hitSlop={{
          top: rnSpacing.sm,
          bottom: rnSpacing.sm,
          left: rnSpacing.xs,
          right: rnSpacing.xs,
        }}
        accessibilityRole="button"
        accessibilityLabel={expanded ? expandedLabel : collapsedLabel}
      >
        <Text style={styles.cardButtonText} numberOfLines={1}>
          {(expanded ? expandedLabel : collapsedLabel) + (title ?? '')}
        </Text>
      </Button>
      {expanded && body !== undefined && body !== null ? (
        <View style={styles.cardBody}>{body}</View>
      ) : null}
    </View>
  )
}

export function ChatCompactionBanner({
  t,
  colorScheme = 'light',
  before,
  after,
  removed,
}: ChatCompactionBannerProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  return (
    <View style={styles.banner}>
      <Text style={styles.bannerTitle}>{t('chatAlert.compaction.title')}</Text>
      <Text style={styles.bannerMessage}>
        {t('chatAlert.compaction.message', { before, after, removed })}
      </Text>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      // 页面留白单一角色：与消息列表、输入框、模型条同一条左右边线
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingVertical: rnSpacing.sm,
    },
    left: { flexDirection: 'row', alignItems: 'center' },
    modelRow: { flexDirection: 'row', alignItems: 'center' },
    modelLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    modelName: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    chevron: {
      marginLeft: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    title: {
      flex: 1,
      textAlign: 'center',
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    right: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    navItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    navText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    agentText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
      maxWidth: 90,
    },
    helpText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    card: { paddingHorizontal: rnSpacing.md, paddingVertical: rnSpacing['2xs'] },
    // 2026-11-23 改:原实现是一行裸文字「关闭卡片/查看卡片」贴左 —— 既不像按钮也不说明在干什么,
    // 实测被读成"这行字是什么"。改成胶囊切换件(与上方上下文条同一族),文字仍是同一 i18n 键。
    // 左缘与上下文胶囊、消息气泡同一条竖线(容器内衬即可),卡片正文再往里缩 8dp 是卡片自身外边距。
    cardButton: {
      alignSelf: 'flex-start',
    },
    cardButtonText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    // 单层化:body 自己就是一张卡(IntelligentAssistant 的 welcomeCard),外层再铺一层灰底
    // 会形成"灰框套白卡"的双层圆角,且两侧缩进叠加后与气泡列不齐 ⇒ 外层不再给底与内边距。
    cardBody: {
      marginTop: rnSpacing.xs,
      backgroundColor: 'transparent',
    },
    banner: {
      marginHorizontal: rnSpacing.md,
      marginTop: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
    },
    bannerTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    bannerMessage: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
