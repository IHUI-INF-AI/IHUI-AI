// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import type { ReactNode } from 'react'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { formatNotificationTime } from '@ihui/shared/utils/date-utils'
import type { AppThemeTokens } from '../theme/tokens'

/** 消息/通知卡片统一形状(MessageCenterItem 与 NotificationListItem 的公共字段)。 */
export interface CardItemLike {
  id: string
  title: string
  content: string
  createdAt: string
  read: boolean
  type: string
}

interface NotificationCardProps {
  item: CardItemLike
  /** 类型 → 展示文案(调用方注入 i18n) */
  typeLabel: (type: string) => string
  /**
   * 头部图标槽:Web 传 lucide 图标(该端只有图标没有类型文字)。
   * 给了 icon 就不再渲染类型标签,避免"图标 + 类型文字"重复表达同一件事。
   */
  icon?: ReactNode
  onPress?: (item: CardItemLike) => void
  styles: ReturnType<typeof createCardStyles>
  /** D195 行尾操作文案(隐藏/恢复);不传即整块操作区不渲染,MessageCenter 等调用方零影响。 */
  actionLabel?: string
  onAction?: () => void
  actionPending?: boolean
  /** D195 行级状态回显(正在隐藏… / 这条动态未隐藏,请重试。) */
  statusText?: string
  statusTone?: 'muted' | 'destructive'
}

/**
 * 消息卡片(2026-08-12 从 MessageCenterScreen / NotificationListScreen 抽取,
 * 两屏原各有 ~60L 完全相同的卡片渲染 + 样式)。
 */
export function NotificationCard({
  item,
  typeLabel,
  icon,
  onPress,
  styles,
  actionLabel,
  onAction,
  actionPending,
  statusText,
  statusTone,
}: NotificationCardProps) {
  const inner = (
    <View style={[styles.card, !item.read && styles.unread]}>
      <View style={styles.cardHead}>
        {icon ? (
          <View style={styles.iconBox}>{icon}</View>
        ) : (
          <Text style={[styles.type, item.type === 'system' && styles.typeSystem]}>
            {typeLabel(item.type)}
          </Text>
        )}
        {!item.read ? <View style={styles.dot} /> : null}
        <Text style={styles.meta}>{formatNotificationTime(item.createdAt)}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.cardContent} numberOfLines={2}>
        {item.content}
      </Text>
      {statusText ? (
        <Text style={[styles.status, statusTone === 'destructive' && styles.statusDestructive]}>
          {statusText}
        </Text>
      ) : null}
    </View>
  )
  // 操作区与卡片体是兄弟,不是嵌套 TouchableOpacity:嵌套可点在 RN 上内层吞事件、外层仍响应,
  // "点隐藏却把这条标成已读"就是这么来的。
  const body = onPress ? (
    <TouchableOpacity
      onPress={() => onPress(item)}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      style={styles.rowMain}
      accessibilityRole="button"
      accessibilityLabel={item.title}
    >
      {inner}
    </TouchableOpacity>
  ) : (
    <View style={styles.rowMain}>{inner}</View>
  )
  return (
    <View key={item.id} style={styles.rowWrap}>
      {body}
      {actionLabel ? (
        <TouchableOpacity
          style={[styles.action, actionPending && styles.actionDisabled]}
          onPress={onAction}
          disabled={actionPending === true}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          accessibilityState={{ disabled: actionPending === true }}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

export function createCardStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      padding: rnSpacing.lg,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      // 已读卡片也留一条极淡描边:Web 白底上 tk.surface.light 几乎看不见,
      // 没有描边时整行像"裸文字",与未读绿框并排时落差过大。
      borderColor: tk.border.light,
      backgroundColor: tk.surface.light,
      marginBottom: rnSpacing.md,
    },
    unread: {
      borderColor: tk.success.DEFAULT,
      backgroundColor: tk.success.light,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    iconBox: {
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    type: {
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
      backgroundColor: tk.surface.card,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      overflow: 'hidden',
    },
    typeSystem: {
      color: tk.success.deepText,
      backgroundColor: tk.success.light,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: rnRadius.xs,
      backgroundColor: tk.danger.DEFAULT,
    },
    meta: {
      marginLeft: 'auto',
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    cardTitle: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    cardContent: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.bodySm.size,
      color: tk.text.medium,
    },
    rowWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    rowMain: {
      flex: 1,
      minWidth: 0,
    },
    status: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    statusDestructive: {
      // D195 ⑧:失败态必须取 danger 主档,与在飞态的次要文字档拉开色阶。
      // 用 deepText 时两态在暗色主题下几乎同形,回显等于没有(判据锁 notification-list-archive ⑧)。
      color: tk.danger.deepText,
    },
    action: {
      alignSelf: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    actionDisabled: {
      opacity: 0.5,
    },
    actionText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
