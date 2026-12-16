// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { formatNotificationTime } from '@ihui/shared/utils/date-utils'
import type { AppThemeTokens } from '../theme/tokens'

import { cardSurfaceRaised, Button, Tappable } from '@ihui/ui-native'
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
  /** 行首图标(Web 承载器传 lucide 图标;不传则显示类型文案,RN 端现状不变) */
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
    <View style={styles.card}>
      <View style={styles.cardHead}>
        {icon ?? (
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
    <Tappable
      onPress={() => onPress(item)}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      style={styles.rowMain}
      accessibilityRole="button"
      accessibilityLabel={item.title}
    >
      {inner}
    </Tappable>
  ) : (
    <View style={styles.rowMain}>{inner}</View>
  )
  return (
    <View key={item.id} style={[styles.rowWrap, !item.read && styles.unread]}>
      {body}
      {actionLabel ? (
        <Button
          variant="ghost"
          className="h-auto px-0"
          style={[styles.action, actionPending && styles.actionDisabled]}
          onPress={onAction}
          disabled={actionPending === true}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityLabel={actionLabel}
          accessibilityState={{ disabled: actionPending === true }}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Button>
      ) : null}
    </View>
  )
}

export function createCardStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      // 内容区不再自带卡片外观(底色/描边/圆角/内边距),统一由外层 rowWrap 承担 ——
      // 这样行尾操作按钮在视觉上落在卡片内部,而事件上仍是卡片的兄弟节点(不嵌套可点区)。
      flex: 1,
      minWidth: 0,
    },
    unread: {
      // 2026-12-15:未读此前铺 success(成功绿)浅底 + 绿描边,整屏四张全绿,
      // 读起来像"成功/已通过",与"未读"语义无关,也让卡片像禁用态。
      // 对齐 Web 通知流(NotificationFeed):整卡保持中性,未读只由红点 + 标题加粗识别,
      // 描边从 subtle 提一档到 default,与已读拉开极轻的一阶。
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    type: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
      backgroundColor: tk.surface.card,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      overflow: 'hidden',
    },
    typeSystem: {
      color: tk.success.deepText,
      backgroundColor: tk.success.light,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: rnRadiusFor.tiny,
      backgroundColor: tk.danger.DEFAULT,
    },
    meta: {
      marginLeft: 'auto',
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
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
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    rowWrap: {
      ...cardSurfaceRaised(tk, 'subtle'),
      // 卡片壳:外观(底色/描边/圆角/内边距/下间距)落在这里,内容与行尾操作都在壳内。
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.lg,
      marginBottom: rnSpacing.md,
    },
    rowMain: {
      flex: 1,
      minWidth: 0,
    },
    status: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    statusDestructive: {
      // D195 ⑧:失败态必须取 danger 主档,与在飞态的次要文字档拉开色阶。
      // 用 deepText 时两态在暗色主题下几乎同形,回显等于没有(判据锁 notification-list-archive ⑧)。
      color: tk.danger.deepText,
    },
    action: {
      // 已在卡片壳内,不再自带底色(此前铺 surface.card 是为了压过卡片外侧的页底,
      // 在壳内反而会盖掉未读态的 success.light 底色);只留内边距与圆角。
      alignSelf: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
    },
    actionDisabled: {
      opacity: 0.5,
    },
    actionText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
