// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentShopList AI 应用商店卡片列表 (mobile-rn 端)
 *
 * 对齐历史项目 pages/table/tools/components/Ai-list_b.vue(AI 应用商店主体):
 * - 卡片流:头像(上)+ 名称 + 描述 + 分类标签 + 统计 + 点赞/收藏操作行
 * - 卡片 borderRadius 12.5(原 25rpx),浅色优雅风,无霓虹/无渐变。
 * - 颜色走 theme/active-tokens 的主题 token。
 * - 类型零 any,精确标注。
 *
 * 平台特有:依赖 react-native FlatList/RefreshControl,不适合共享层。
 */
import { tokens } from '../theme/active-tokens'
import { Star, ThumbsUp } from 'lucide-react-native'
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ListRenderItem,
} from 'react-native'

import { FONT_WEIGHTS, ELEVATION_STEPS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { useI18n } from '../i18n'

/** 单个 Agent 条目(与 AgentList 弹出选择列表共用契约) */
export interface AgentShopItem {
  id: string
  name: string
  avatar?: string
  description?: string
  /** 分类标签(对齐 Uniapp agentMainCategory name 数组) */
  tags?: string[]
  type?: string
  source?: string
  isCollect?: boolean
  isThumbs?: boolean
  collectCount?: number
  likeCount?: number
  usageCount?: number
  isHot?: boolean
  isNew?: boolean
  userNickname?: string
  userAvatar?: string
  /** 会员专享(对齐 Agent.isVipExclusive,AiModelCard userType 映射用) */
  isVipExclusive?: boolean
}

interface AgentShopListProps {
  items: AgentShopItem[]
  onItemClick: (id: string) => void
  /** 点赞回调(对齐 Uniapp getAgentLike);不传则不渲染点赞按钮 */
  onItemLike?: (id: string) => void
  /** 收藏回调(对齐 Uniapp getAgentCollect);不传则不渲染收藏按钮 */
  onItemCollect?: (id: string) => void
  emptyText?: string
  /** 下拉刷新状态(可选,传入则启用 RefreshControl) */
  refreshing?: boolean
  /** 下拉刷新回调(可选) */
  onRefresh?: () => void
  /** 内部滚动开关(默认 true);嵌套外层 ScrollView 时传 false */
  scrollEnabled?: boolean
}

function keyExtractor(item: AgentShopItem, index: number): string {
  // index 兜底:后端个别条目 id 缺失时避免 FlatList cell 无 key(LogBox key 警告)
  return item.id || `shop-idx-${index}`
}

function ShopAvatar({ name, avatar }: { name: string; avatar?: string }): React.JSX.Element {
  if (avatar) {
    return <Image source={{ uri: avatar }} style={styles.avatar} />
  }
  const initial = name.trim().charAt(0).toUpperCase() || '?'
  return (
    <View style={[styles.avatar, styles.avatarFallback]}>
      <Text style={styles.avatarFallbackText}>{initial}</Text>
    </View>
  )
}

function ShopRow({
  item,
  onItemClick,
  onItemLike,
  onItemCollect,
}: {
  item: AgentShopItem
  onItemClick: (id: string) => void
  onItemLike?: (id: string) => void
  onItemCollect?: (id: string) => void
}): React.JSX.Element {
  const { t } = useI18n()
  const hasMeta =
    item.usageCount !== undefined || item.collectCount !== undefined || item.likeCount !== undefined

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.7} onPress={() => onItemClick(item.id)}>
      <View style={styles.cardTop}>
        <ShopAvatar name={item.name} avatar={item.avatar} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
          {item.isNew ? <Text style={styles.newBadge}>{' NEW'}</Text> : null}
        </Text>
        {item.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        {item.tags && item.tags.length > 0 ? (
          <View style={styles.tagRow}>
            {item.tags.slice(0, 3).map((tag) => (
              <Text key={tag} style={styles.tag}>
                {tag}
              </Text>
            ))}
          </View>
        ) : null}
        {hasMeta ? (
          <Text style={styles.meta} numberOfLines={1}>
            {item.usageCount !== undefined ? t('agentShop.use', { n: item.usageCount }) : ''}
            {item.usageCount !== undefined && item.collectCount !== undefined ? ' · ' : ''}
            {item.collectCount !== undefined
              ? t('agentShop.collect', { n: item.collectCount })
              : ''}
            {item.collectCount !== undefined && item.likeCount !== undefined ? ' · ' : ''}
            {item.likeCount !== undefined ? t('agentShop.like', { n: item.likeCount }) : ''}
          </Text>
        ) : null}
        {onItemLike || onItemCollect ? (
          <View style={styles.reactionRow}>
            {onItemLike ? (
              <TouchableOpacity
                style={styles.reactionBtn}
                activeOpacity={0.6}
                onPress={() => onItemLike(item.id)}
                accessibilityRole="button"
                accessibilityLabel={t('agentShop.likeA11y', { name: item.name })}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <ThumbsUp
                    size={12}
                    color={item.isThumbs ? tokens.brand.DEFAULT : tokens.text.secondary}
                  />
                  <Text
                    style={[styles.reactionText, item.isThumbs ? styles.reactionTextActive : null]}
                  >
                    {` ${item.likeCount ?? 0}`}
                  </Text>
                </View>
              </TouchableOpacity>
            ) : null}
            {onItemCollect ? (
              <TouchableOpacity
                style={styles.reactionBtn}
                activeOpacity={0.6}
                onPress={() => onItemCollect(item.id)}
                accessibilityRole="button"
                accessibilityLabel={t('agentShop.collectA11y', { name: item.name })}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Star
                    size={12}
                    color={item.isCollect ? tokens.brand.DEFAULT : tokens.text.secondary}
                  />
                  <Text
                    style={[styles.reactionText, item.isCollect ? styles.reactionTextActive : null]}
                  >
                    {` ${item.collectCount ?? 0}`}
                  </Text>
                </View>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  )
}

export default function AgentShopList({
  items,
  onItemClick,
  onItemLike,
  onItemCollect,
  emptyText: emptyTextProp,
  refreshing = false,
  onRefresh,
  scrollEnabled = true,
}: AgentShopListProps): React.JSX.Element {
  const { t } = useI18n()
  const emptyText = emptyTextProp ?? t('agentShop.catEmpty')
  const renderItem: ListRenderItem<AgentShopItem> = ({ item }) => (
    <ShopRow
      item={item}
      onItemClick={onItemClick}
      onItemLike={onItemLike}
      onItemCollect={onItemCollect}
    />
  )

  return (
    <View style={[styles.container, scrollEnabled ? null : styles.containerNested]}>
      <FlatList<AgentShopItem>
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.listBody}
        scrollEnabled={scrollEnabled}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{emptyText}</Text>
          </View>
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.surface.bg,
  },
  containerNested: {
    flex: 0,
    alignSelf: 'stretch',
  },
  listBody: {
    padding: rnSpacing.md,
    gap: rnSpacing.md,
  },
  card: {
    flexDirection: 'row',
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.card,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: rnSpacing.md,
    // 投影:列表卡片 → 档位 sm(原 1/.05/3 + elevation 2,视觉即 sm)
    ...ELEVATION_STEPS.sm,
  },
  cardTop: {
    alignItems: 'flex-start',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: rnRadius.xl,
    backgroundColor: tokens.surface.muted,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontSize: rnType.heading.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  cardBody: {
    flex: 1,
    marginLeft: rnSpacing.md,
  },
  name: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  newBadge: {
    fontSize: rnType.label.size,
    color: tokens.danger.deepText,
  },
  description: {
    marginTop: rnSpacing.xs,
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    lineHeight: rnType.bodySm.lineHeight,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing['xs-loose'],
    marginTop: rnSpacing['xs-loose'],
  },
  tag: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing['xs-loose'],
    paddingVertical: rnSpacing['2xs'],
    overflow: 'hidden',
  },
  meta: {
    marginTop: rnSpacing['xs-loose'],
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
  },
  reactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    marginTop: rnSpacing.sm,
  },
  reactionBtn: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
  },
  reactionText: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
  },
  reactionTextActive: {
    color: tokens.brand.DEFAULT,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  empty: {
    paddingVertical: rnSpacing['5xl'],
    alignItems: 'center',
  },
  emptyText: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
