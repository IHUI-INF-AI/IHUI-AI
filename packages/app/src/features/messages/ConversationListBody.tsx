// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '@ihui/types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'

import { badgeTextStyle, cardSurface, Refreshable, Avatar } from '@ihui/ui-native'
import { ErrorToast } from '../../components/ErrorToast'

/** 会话摘要的公共三字段:两个列表项类型(私信 / 群聊)语义相同、名字不同。 */
interface ConversationSummaryFields {
  lastMessage: string
  lastMessageTime: string
  unreadCount: number
}

interface ConversationListBodyProps<T extends ConversationSummaryFields> {
  t: TFunction
  items: T[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (item: T) => void
  colorScheme?: 'light' | 'dark'
  /** 空态文案词条键 */
  emptyKey: string
  /** 行唯一键取值 */
  keyOf: (item: T) => string
  /** 行主名取值(私信=昵称 / 群聊=群名) */
  nameOf: (item: T) => string
  /** 行头像地址取值(可选;无头像时只显示文字) */
  avatarOf?: (item: T) => string | undefined
}

/**
 * 会话列表正文(私信 / 群聊共用) — 错误条 + 骨架 + 列表 + 未读徽章。
 *
 * 立因(2026-12-13 第 40 笔):`MessageDirectScreen` 与 `MessageGroupScreen`
 * 行级相似 0.81,除四个取值点(行键 / 主名 / 两条词条键)外逐字相同;
 * 其中群聊版把 `<View style={styles.card}>` 又套在已带 card 的 PressableCard 里,
 * 卡片内距被叠加成两倍(padding 12px → 24px),与私信版视觉不一致。
 * 收成一份正文后两者共用同一套排布,双份内距随之消失。
 *
 * 页头与外层由调用方给(各自一条 PageShell),这样页面级入口仍归屏自己所有。
 */
export function ConversationListBody<T extends ConversationSummaryFields>({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  colorScheme = 'light',
  emptyKey,
  keyOf,
  nameOf,
  avatarOf,
}: ConversationListBodyProps<T>) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <>
      {error ? <ErrorToast message={error} /> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<T>
          data={items}
          keyExtractor={(item) => keyOf(item)}
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState title={t(emptyKey)} colorScheme={colorScheme} />}
          renderItem={({ item }) => {
            const avatarUrl = avatarOf?.(item)
            return (
              <PressableCard
                onPress={() => onPressItem(item)}
                colorScheme={colorScheme}
                style={[styles.card, { borderWidth: 0 }]}
              >
                <View style={styles.row}>
                  {avatarUrl ? (
                    <Avatar
                      size="md"
                      name={nameOf(item)}
                      source={{ uri: avatarUrl }}
                      backgroundColor={tk.brand.cta}
                      textColor={tk.brand.ctaForeground}
                    />
                  ) : null}
                  <View style={styles.content}>
                    <View style={styles.titleRow}>
                      <Text style={styles.cardName} numberOfLines={1}>
                        {nameOf(item)}
                      </Text>
                      {item.unreadCount > 0 ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>
                            {item.unreadCount > 99 ? '99+' : String(item.unreadCount)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.cardMessage} numberOfLines={2}>
                      {item.lastMessage}
                    </Text>
                    <Text style={styles.cardTime}>{item.lastMessageTime}</Text>
                  </View>
                </View>
              </PressableCard>
            )
          }}
        />
      )}
    </>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    listBody: {
      gap: rnSpacingFor.cardGap,
      padding: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    content: {
      flex: 1,
      minWidth: 0,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardName: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginRight: rnSpacing.sm,
    },
    badge: {
      minWidth: 18,
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip, // 数字计数徽章按 §4 模板取 chip 档 md(项目不允许胶囊)
      backgroundColor: tk.danger.DEFAULT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.surface.light,
    },
    cardMessage: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.body.lineHeight,
    },
    cardTime: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠