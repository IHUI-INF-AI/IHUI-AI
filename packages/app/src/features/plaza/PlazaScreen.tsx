// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { scaleText } from '../../hooks/scaled-text'
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { SearchInput } from '../../components/SearchInput'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import type { CategoryItem } from '../../components/category/types'
import { Globe, User } from 'lucide-react-native'
import type { PlazaItem, PlazaScreenProps, StatusChip } from '@ihui/types'

export type { PlazaScreenProps } from '@ihui/types'

import {
  DISPLAY_GLYPH_SIZES,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { Avatar, cardSurface, AppImage, Button, Refreshable, Tappable } from '@ihui/ui-native'
import { PlazaIdentitySheet } from './PlazaIdentitySheet'
import { PlazaDetailModal } from './PlazaDetailModal'

const STATUS_CHIP_KEYS: ReadonlyArray<{ labelKey: string; value: StatusChip['value'] }> = [
  { labelKey: 'plazaScreen.statusWaiting', value: 'waiting' },
  { labelKey: 'plazaScreen.statusDeveloping', value: 'developing' },
  { labelKey: 'plazaScreen.statusCompleted', value: 'completed' },
  { labelKey: 'plazaScreen.statusMine', value: 'mine' },
] as const

const CYCLE_UNIT_KEYS: Readonly<Record<string, string>> = {
  '0': 'plazaScreen.unitDay',
  '1': 'plazaScreen.unitWeek',
  '2': 'plazaScreen.unitMonth',
  '3': 'plazaScreen.unitYear',
}

const PLACEHOLDER_AVATAR = User

/** 双列瀑布流:FlatList 只渲染一「行」(内含左右两列),用占位数据驱动滚动/分页/刷新 */
const COLUMN_ROW_DATA: readonly number[] = [0]

function formatPrice(
  price: string | number | undefined,
  t: PlazaScreenProps['t'],
): string {
  const n = Number(price)
  if (!Number.isFinite(n)) return '0'
  if (n >= 10000) return t('plazaScreen.tenThousandShort', { n: (n / 10000).toFixed(0) })
  if (n >= 1000) return `${(n / 1000).toFixed(0)}K`
  return String(n)
}

function formatDate(dateStr: string | undefined): string {
  if (!dateStr || dateStr === '-') return '-'
  const date = dateStr.split(' ')[0] ?? dateStr
  return date.replace(/-/g, '.')
}

function formatDateRange(start: string | undefined, end: string | undefined): string {
  return `${formatDate(start)}——${formatDate(end)}`
}

export function PlazaScreen({
  t,
  items,
  loading,
  refreshing,
  loadingMore,
  error,
  status,
  search,
  showSearch,
  onRefresh,
  onEndReached,
  onStatusChange,
  onSearchChange,
  onSubmitSearch,
  onPressItem,
  onChatPress,
  onPublish,
  onRetry,
  trackFilter,
  identitySheet,
  detail,
  colorScheme = 'light',
  contentBottomPadding = rnSpacingFor.pageBottom,
  contentTopPadding = 0,
}: PlazaScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const statusChipItems: readonly CategoryItem[] = useMemo(
    () => STATUS_CHIP_KEYS.map((c) => ({ id: c.value, label: t(c.labelKey) })),
    [t],
  )

  const initialLoading = loading && items.length === 0 && !refreshing

  /**
   * 双列瀑布流数据拆分(对齐原项目 pagesA/plaza/index.vue:leftList/rightList 两列独立渲染)。
   * 原项目按实际高度把下一项放入较矮列(getHeight→pushItem);RN 无 DOM 测量,
   * 用奇偶交替分配近似错落效果,卡片高度自适应(移除 flex:1 等高拉伸)。
   */
  const { leftItems, rightItems } = useMemo(() => {
    const left: PlazaItem[] = []
    const right: PlazaItem[] = []
    items.forEach((item, index) => {
      if (index % 2 === 0) {
        left.push(item)
      } else {
        right.push(item)
      }
    })
    return { leftItems: left, rightItems: right }
  }, [items])

  const renderColumns = () => (
    <View style={styles.columnsRow}>
      <View style={styles.column}>{leftItems.map((item) => renderCard({ item }))}</View>
      <View style={styles.column}>{rightItems.map((item) => renderCard({ item }))}</View>
    </View>
  )

  const renderCard = ({ item }: { item: PlazaItem }) => {
    const author = (item.creator as string | undefined) || t('plazaScreen.anonymous')
    const desc = (item.description as string | undefined) || ''
    const createdAt = (item.createdAt as string | undefined) || ''
    const closingTime = item['closingTime'] as string | undefined
    const cycle = item['cycle'] as string | undefined
    const cycleUnit = item['cycleUnit'] as string | undefined
    const lowestPrice = item['lowestPrice'] as string | number | undefined
    const peakPrice = item['peakPrice'] as string | number | undefined
    const itemStatus =
      (item.taskStatus as string | undefined) || (item.status as string | undefined) || ''
    const isCompleted = itemStatus === 'completed'
    const isDeveloping = itemStatus === 'developing'
    const isWaiting = itemStatus === 'waiting'

    // 需求图(兼容两种数据形态:imgs 逗号分隔串 / cover 单图 URL;无图不占位)
    const rawImgs = item['imgs']
    const rawCover = item['cover']
    const coverImage: string | undefined = (() => {
      if (typeof rawImgs === 'string' && rawImgs.trim()) {
        const first = rawImgs.split(',')[0]?.trim()
        if (first) return first
      }
      if (typeof rawCover === 'string' && rawCover.trim()) return rawCover.trim()
      return undefined
    })()

    return (
      <Tappable
        key={String(item.id)}
        style={styles.cardBox}
        onPress={() => onPressItem(item)}
        accessibilityRole="button"
        accessibilityLabel={item.title}
      >
        <View style={styles.card} testID={`plaza-card-${String(item.id)}`}>
          {coverImage ? (
            <AppImage source={{ uri: coverImage }} style={styles.cardImage} resizeMode="cover" />
          ) : null}
          <Text style={styles.cardTitle} numberOfLines={2}>
            {item.title}
          </Text>
          {desc ? (
            <Text style={styles.cardDesc} numberOfLines={3}>
              {desc}
            </Text>
          ) : null}
          <Text style={[styles.cardDate, scaleText(styles.cardDate)]} allowFontScaling={false}>
            {formatDateRange(createdAt, closingTime)}
          </Text>
          {cycle ? (
            <Text style={[styles.cardCycle, scaleText(styles.cardCycle)]} allowFontScaling={false}>
              {t('plazaScreen.cycleTime', {
                cycle: `${cycle}${
                  CYCLE_UNIT_KEYS[cycleUnit ?? ''] ? t(CYCLE_UNIT_KEYS[cycleUnit ?? ''] ?? '') : ''
                }`,
              })}
            </Text>
          ) : null}
          <View style={styles.cardMeta}>
            <Avatar
              size={'xs'}
              name={author}
              fallback={
                author.trim() ? undefined : (
                  <PLACEHOLDER_AVATAR size={ICON_SIZES.sm} color={tk.text.medium} />
                )
              }
            />
            <Text style={styles.author} numberOfLines={1}>
              {author}
            </Text>
          </View>
          <View style={styles.cardFooter}>
            <Text
              style={[styles.price, isCompleted ? styles.priceDone : null, scaleText(styles.price)]}
              allowFontScaling={false}
            >
              <Text style={styles.priceUnit}>￥</Text>
              {`${formatPrice(lowestPrice, t)}-${formatPrice(peakPrice, t)}`}
            </Text>
            {isWaiting ? (
              // 同上(守门 131):chatBtn 的 padding/底色档随 pressed 落内层;外层在 cardFooter
              // (row + alignItems center)里 hug 内容 ⇒ 按钮尺寸、位置与淡出范围均不变。
              <Button
                variant="default"
                size="mini"
                style={styles.chatBtn}
                onPress={() => {
                  if (onChatPress) {
                    onChatPress(item)
                  } else {
                    onPressItem(item)
                  }
                }}
                accessibilityLabel={t('plazaScreen.chat')}
              >
                <Text
                  style={[styles.chatBtnText, scaleText(styles.chatBtnText)]}
                  allowFontScaling={false}
                >
                  {t('plazaScreen.chat')}
                </Text>
              </Button>
            ) : isCompleted ? (
              <Text
                style={[styles.statusDone, scaleText(styles.statusDone)]}
                allowFontScaling={false}
              >
                {t('plazaScreen.projectCompleted')}
              </Text>
            ) : isDeveloping ? (
              <Text
                style={[styles.statusDev, scaleText(styles.statusDev)]}
                allowFontScaling={false}
              >
                {t('plazaScreen.developingDots')}
              </Text>
            ) : null}
          </View>
        </View>
      </Tappable>
    )
  }

  return (
    <View style={styles.container}>
      {/* NavChrome 是浮层（overlay）：搜索框和状态 chips 一起让出导航栏高度，
          否则展开搜索时会贴着/钻到标题栏下面（2026-12-06 用户实报）。 */}
      <View style={{ paddingTop: contentTopPadding + rnSpacingFor.pagePadTop }}>
        {showSearch ? (
          <View style={styles.searchBar}>
            <SearchInput
              value={search}
              onChangeText={onSearchChange}
              placeholder={t('plazaScreen.searchPlaceholder')}
              onSubmit={onSubmitSearch}
              colorScheme={colorScheme}
            />
          </View>
        ) : null}
        {/* 状态切换 chips */}
        <CategoryMenu
          items={statusChipItems}
          selectedId={status}
          onSelect={onStatusChange}
          colorScheme={colorScheme}
        />
      </View>
      {/* 列表 */}
      {initialLoading ? (
        <ScreenSkeleton variant="list" count={5} colorScheme={colorScheme} />
      ) : (
        <FlatList
          data={items.length > 0 ? COLUMN_ROW_DATA : []}
          keyExtractor={() => 'plaza-two-columns'}
          renderItem={renderColumns}
          contentContainerStyle={[styles.listContent, { paddingBottom: contentBottomPadding }]}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={
            error ? (
              <ErrorState
                message={error}
                onRetry={onRetry}
                retryLabel={t('plazaScreen.retry')}
                colorScheme={colorScheme}
              />
            ) : (
              <View style={styles.marketClaimWrap}>
                <Globe size={DISPLAY_GLYPH_SIZES.md} color={tk.text.medium} />
                <Text style={styles.marketClaimText}>{t('plazaScreen.marketCurrent')}</Text>
                <Text style={styles.marketClaimStrong}>{t('plazaScreen.marketBlank')}</Text>
                <Text style={styles.marketClaimText}>{t('plazaScreen.marketNoDev')}</Text>
                <Text style={styles.marketClaimText}>{t('plazaScreen.marketGrab')}</Text>
                <Button style={styles.marketClaimBtn} onPress={onPublish}>
                  {t('plazaScreen.publish')}
                </Button>
              </View>
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <Text style={styles.loadingMoreText}>{t('plazaScreen.loadingMore')}</Text>
            ) : null
          }
        />
      )}
      {/* 悬浮发布按钮:全宽 wrapper 居中(flex 居中,不用百分比/负 margin,各 Yoga 版本一致) + 内层 50dp 圆;wrapper pointerEvents 透传,触区仅圆钮 */}
      <View style={styles.fabWrap} pointerEvents="box-none">
        {/* button-exempt: 广场悬浮发布主钮保留 50×50 品牌圆钮几何，共享按钮尺寸档最大 40 */}
        <Button
          variant="default"
          size="icon-lg"
          onPress={onPublish}
          accessibilityLabel={t('plazaScreen.publish')}
          style={styles.fabCircle}
          pressedStyle={styles.fabPressed}
        >
          <Text style={styles.fabIcon}>＋</Text>
        </Button>
      </View>
      {/* 三段共享弹层(2026-11-05 上收):赛道分类抽屉 / 身份切换 / 详情居中弹层。
          RN 与小程序都传同一组 props(数据驱动),RN 真渲染 —— 不是小程序专属 prop。 */}
      {trackFilter ? (
        <CategoryMenu
          items={trackFilter.items}
          selectedId={trackFilter.selectedId}
          onSelect={trackFilter.onSelect}
          colorScheme={colorScheme}
          visible={trackFilter.visible}
          onVisibleChange={trackFilter.onVisibleChange}
          hideTrigger
          panelTitle={trackFilter.panelTitle}
          testID="plaza-track-dropdown"
        />
      ) : null}
      {identitySheet ? (
        <PlazaIdentitySheet t={t} colorScheme={colorScheme} {...identitySheet} />
      ) : null}
      {detail ? (
        <PlazaDetailModal
          t={t}
          colorScheme={colorScheme}
          visible={detail.item !== null}
          item={detail.item}
          onClose={detail.onClose}
          onOpenDetail={detail.onOpenDetail}
        />
      ) : null}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    } as ViewStyle,
    searchBar: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingBottom: rnSpacing.md,
    } as ViewStyle,
    listContent: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    } as ViewStyle,
    columnsRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.md,
    } as ViewStyle,
    column: {
      flex: 1,
    } as ViewStyle,
    loadingMoreText: {
      textAlign: 'center',
      paddingVertical: rnSpacing.lg,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    } as TextStyle,
    // 赛道营销文案块(当前赛道 / 千万级空白市场),不是列表空态,故不叫 empty*
    marketClaimWrap: {
      alignItems: 'center',
      paddingVertical: rnSpacing['5xl'],
      gap: rnSpacing.md,
    } as ViewStyle,
    marketClaimText: {
      fontSize: rnType.title.size,
      color: tk.text.secondary,
      textAlign: 'center',
    } as TextStyle,
    // 强调行:原项目 empty .font_big 是 40rpx bold #847CFF(紫),整段搬进本仓后,在暗档深底上
    // 就是一块扎眼的蓝紫发光体(2026-11-26 实拍 plaza2-dark 取证),与全站「黑白反转 + 品牌 CTA」
    // 体系正面冲突。归位到 ink 档:强调靠字号与字重,不靠色相。
    marketClaimStrong: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
    } as TextStyle,
    marketClaimBtn: { marginTop: rnSpacing.md } as ViewStyle,
    // 外层只留"在 column 里排下一张"的布局档;卡面档(内边距/圆角/底色/描边)在下面的 card,
    // 由内层 View 承载 —— 拆层是为了把按压态从 Pressable 的 style 上摘下来(守门 131 那一型)。
    cardBox: {
      marginBottom: rnSpacing.sm,
    } as ViewStyle,
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    } as ViewStyle,
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    } as TextStyle,
    cardImage: {
      width: '100%',
      height: rnSpacing['2xs'] * 80,
      borderRadius: rnRadiusFor.card,
      marginBottom: rnSpacing.sm,
    } as ImageStyle,
    cardDesc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    } as TextStyle,
    cardDate: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      marginBottom: rnSpacing.sm,
    } as TextStyle,
    cardCycle: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    } as TextStyle,
    cardMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    } as ViewStyle,
    author: {
      flex: 1,
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    } as TextStyle,
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    } as ViewStyle,
    price: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    priceUnit: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.regular,
    } as TextStyle,
    priceDone: {
      color: tk.success.deepText,
    } as TextStyle,
    chatBtn: {
      paddingHorizontal: rnSpacing['sm-loose'],
    } as ViewStyle,
    chatBtnText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    } as TextStyle,
    statusDone: {
      fontSize: rnType.caption.size,
      color: tk.success.deepText,
    } as TextStyle,
    statusDev: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    } as TextStyle,
    fabWrap: {
      position: 'absolute',
      bottom: rnSpacing['2xl'],
      left: rnSpacing.none,
      right: rnSpacing.none,
      alignItems: 'center',
    } as ViewStyle,
    fabPressed: {
      opacity: 0.6,
    } as ViewStyle,
    // button-exempt: 悬浮发布主钮保留 50×50 品牌圆钮几何，共享按钮尺寸档最大 40
    fabCircle: {
      width: rnSpacing['2xs'] * 25,
      height: rnSpacing['2xs'] * 25,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    } as ViewStyle,
    fabIcon: {
      color: tk.brand.ctaForeground,
      textAlign: 'center',
      lineHeight: rnType.displayXl.lineHeight,
      fontSize: ICON_SIZES['3xl'],
      fontWeight: FONT_WEIGHTS.light,
    } as TextStyle,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
