// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CommunityHomeScreen — 「智汇AI」社区首页(跨端共享屏,纯 UI、props 注入)。
 *
 * 单源化来源:小程序 `pages/community/index` 与 web `/community`(`PageClient.tsx`)。
 * 两端此前各写一份「标题 + 搜索 + 运营轮播 + 分类胶囊 + 最近使用 + 我的智能体 + 推荐」,
 * 本屏把区块结构与样式收口;取数/登录/支付/跳转仍由宿主负责(与 AgentMarketScreen 同约)。
 *
 * 宿主契约:
 *  - `labels` 由宿主按自己的 i18n 命名空间翻译后传入 —— 共享层不假设键名;
 *  - 各区块数据为空时按小程序语义处理:轮播/分类/我的智能体整块隐藏,最近使用显示空态文案;
 *  - 搜索防抖由宿主做(web 300ms),本屏只回调 `onKeywordChange` / `onSearch`。
 */

import { useMemo, useState } from 'react'
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import {
  FONT_WEIGHTS,
  GLYPH_BOX_SIZES,
  RADIUS_FULL,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'
import { COMMUNITY_BANNER_FALLBACK_TONES } from '@ihui/shared/ui/community-banner-spec'
import {
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Mic,
  Plus,
  Search,
  Sparkle,
} from 'lucide-react-native'

/**
 * banner 文案压暗层:1×128 的透明→黑 60% 竖向渐变 PNG(data URI)。
 * RN 没有 CSS 渐变;此前用 64px 纯黑60 + 上方 24px 黑25 两段矩形拼接,交界处会在
 * 实拍图(天空/海面)上留下明显横带,且与 web/小程序的 `from-black-60 via-black-20
 * to-transparent` 不同形。这里用同一组 alpha 停点生成位图,再横向拉伸铺满 banner,
 * 三端叠的是同一条渐变曲线。
 */
const BANNER_MASK_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAACACAYAAADK+QP0AAAA1UlEQVR4nD3E5yoFYAAA0GvvvffeeyUikZtIRCISkYhEJCKRiEQkIm+rU/rOjxOJ/ItRbChO8UpQYihJyUpRaihN6cpQZihL2cpRbihP+SpQYahIxSpRqcpC5apQpapC1apRrepC9WpQo5pCzWpRq9pC7epQp7pC3epRr/rUrwENakjDGtGoxjSuCU0qqilNa0azmtO8FrSoJS1rRata07o2tKktbWtHu9rTvg50qCMd60SnOtO5LnSpK13rRre6070e9KgnPetFr3rTuz70qS9960e/f60DH+9JbBAAAAAAAElFTkSuQmCC'

/**
 * 无图 banner 的深色兜底来自 @ihui/shared/ui/community-banner-spec（三端唯一源）；
 * 真图失败后不再回落浅品牌底，而用同组深底 + 白字 + 同心圆纹理。
 */

/**
 * 分类接口的 `icon` 是**语义图标名**(code/edit/image/book/megaphone),不是图片 URL。
 * 旧实现把它塞进 `<Image source={{uri}}>`,web/RN 都会渲染出 16px 空白占位,
 * 让胶囊文字前多一段幽灵留白。三端统一只渲染文字胶囊,不用这个字段当图源。
 */

import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { TextField } from '../../components/TextField'
import { CategoryMenu } from '../../components/category/CategoryMenu'

export type CommunityHomeLabelKey =
  | 'title'
  | 'subtitle'
  | 'posts'
  | 'searchPlaceholder'
  | 'banners'
  | 'categories'
  | 'recent'
  | 'recentHint'
  | 'recentEmpty'
  | 'myAgents'
  | 'recommended'
  /** 推荐区空态(可选;未传时回退中文「暂无推荐」) */
  | 'recommendedEmpty'
  | 'more'
  | 'unknownAgent'
  | 'voiceHint'
  | 'imageHint'
  | 'free'

export type CommunityHomeLabels = Record<
  Exclude<CommunityHomeLabelKey, 'free' | 'recommendedEmpty'>,
  string
> & {
  /** 免费徽标(可选;旧宿主未传时回退「免费」,避免破坏既有调用方) */
  free?: string
  /** 推荐区空态文案(可选;旧宿主未传时回退中文兜底,不阻塞首屏) */
  recommendedEmpty?: string
}

export interface CommunityHomeBanner {
  id: string
  title?: string
  description?: string
  image?: string
}

export interface CommunityHomeCategory {
  id: string
  name: string
  icon?: string
}

export interface CommunityHomeAgent {
  id: string
  name: string
  description?: string
  avatar?: string
  cover?: string
  isFree?: boolean
  price?: number
  isVipExclusive?: boolean
}

export interface CommunityHomeScreenProps {
  labels: CommunityHomeLabels
  colorScheme?: 'light' | 'dark'
  keyword: string
  onKeywordChange: (value: string) => void
  onSearch: () => void
  banners?: CommunityHomeBanner[]
  categories?: CommunityHomeCategory[]
  /** 当前选中的分类 id(可选;宿主在本地筛选时传入,用于高亮胶囊) */
  activeCategoryId?: string
  recent?: CommunityHomeAgent[]
  myAgents?: CommunityHomeAgent[]
  recommended?: CommunityHomeAgent[]
  recommendedLoading?: boolean
  onPressBanner?: (banner: CommunityHomeBanner) => void
  onPressCategory?: (category: CommunityHomeCategory) => void
  onPressRecent?: (agent: CommunityHomeAgent) => void
  onPressMyAgent?: (agent: CommunityHomeAgent) => void
  onPressRecommended?: (agent: CommunityHomeAgent) => void
  onPressPosts?: () => void
  onPressMore?: () => void
  /**
   * 「我的智能体」区头的更多入口（web 跳 /agents/my；不传则区头不渲染更多，
   * 与 RN 端现状完全一致 —— recent 与 recommended 仍共用 onPressMore）。
   */
  onPressMoreMyAgents?: () => void
  onVoiceHint?: () => void
  onImageHint?: () => void
  /**
   * 嵌入式模式:宿主已有自己的纵向滚动容器(如 RN 首页)时传 true,
   * 本屏只渲染内容片段、不再自带第二层 ScrollView(对齐 SharedHomeScreen 的 embedded 契约)。
   */
  embedded?: boolean
  /**
   * 底部内容留白(px)。默认 96(web 无悬浮 TabBar 时的档位);RN 宿主传
   * 180 —— 悬浮胶囊 + 其上方 90px 淡出层会盖住最后一排卡片的“免费”徽标,
   * 留白必须越过淡出层顶沿,否则滚到底仍有半张卡被吃掉。
   */
  contentPaddingBottom?: number
  /** 顶部内容留白(px,默认 0;RN 顶栏改悬浮后由宿主传顶栏高度)。 */
  contentPaddingTop?: number
}

function AvatarDot({
  agent,
  colorScheme,
  styles,
}: {
  agent: CommunityHomeAgent
  colorScheme: 'light' | 'dark'
  styles: ReturnType<typeof createStyles>
}) {
  const tk = getTokens(colorScheme)
  if (agent.avatar) {
    return <Image source={{ uri: agent.avatar }} style={styles.avatar} />
  }
  return (
    <View
      style={[
        styles.avatar,
        { alignItems: 'center', justifyContent: 'center', backgroundColor: tk.surface.muted },
      ]}
    >
      <Text
        style={{
          fontSize: rnType.caption.size,
          fontWeight: FONT_WEIGHTS.semibold,
          color: tk.text.secondary,
        }}
      >
        {(agent.name || '?').trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 底部留白必须覆盖悬浮 TabBar(约 62)+ 呼吸区(32):只留 20 时最后一行卡片在
    // 滚到底后仍有半张压在 TabBar 下面,三端横向对比时会被读成"卡片被截断"。
    container: { paddingBottom: rnSpacing['6xl'] + rnSpacing['3xl'] },
    header: { paddingHorizontal: rnSpacing.lg, paddingTop: rnSpacing.lg },
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
    title: { fontSize: rnType.display.size, lineHeight: 32, fontWeight: FONT_WEIGHTS.bold },
    subtitle: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
    },
    postsBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.regular,
      // 标题 24/32 的字形上缘比行盒低约 6px;按钮若贴行盒顶会显得浮在标题上方,
      // 统一下移 4px,让按钮视觉中心落到标题首行(web 同位置)。
      marginTop: rnSpacing.xs,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    searchField: { flex: 1, minWidth: 0, justifyContent: 'center' },
    /**
     * 左侧放大镜（2026-12-10 兼作提交入口）：原来框外还有一颗 40×40 品牌实底圆钮，
     * 与框内放大镜重复、又挤掉输入宽度（真机 h5 实拍李总点名）。
     * 现只在框内保留这一颗，点它=立即重查（keyword 本身 300ms 防抖已自动搜）。
     * paddingHorizontal 把 16 图标的点击热区撑到 32，符合最小可点尺寸。
     */
    searchLeading: {
      position: 'absolute',
      left: rnSpacing.sm,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.xs,
    },
    searchTrailing: {
      position: 'absolute',
      right: rnSpacing.xs,
      top: 0,
      bottom: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
    },
    input: {
      height: rnControlHeight.medium,
      minHeight: rnControlHeight.medium,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      borderRadius: rnRadius.md,
      paddingLeft: rnSpacing['3xl'] + rnSpacing.xs,
      paddingRight: rnSpacing.md,
      fontSize: rnType.body.size,
    },
    glyphBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.md,
    },
    section: { marginTop: rnSpacing['2xl'], paddingHorizontal: rnSpacing.lg },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: rnSpacing.md,
    },
    sectionTitle: {
      fontSize: rnType.heading.size,
      lineHeight: 28,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    more: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
    moreRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    bannerRow: { gap: rnSpacing.md, paddingVertical: rnSpacing['2xs'] },
    banner: {
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      overflow: 'hidden',
      justifyContent: 'flex-end',
    },
    bannerImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    bannerMask: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: '100%',
      height: '100%',
    },
    bannerSparkle: {
      position: 'absolute',
      right: rnSpacing.lg,
      top: rnSpacing.xs,
      fontSize: GLYPH_BOX_SIZES.lg,
      fontWeight: FONT_WEIGHTS.semibold,
      opacity: 0.1,
    },
    bannerRingLarge: {
      position: 'absolute',
      width: 88,
      height: 88,
      borderRadius: RADIUS_FULL,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.16)',
      right: -22,
      top: -26,
    },
    bannerRingSmall: {
      position: 'absolute',
      width: 46,
      height: 46,
      borderRadius: RADIUS_FULL,
      borderWidth: 1,
      borderColor: tk.stroke.inverse,
      right: 30,
      top: 26,
    },
    bannerText: { paddingHorizontal: rnSpacing.md, paddingVertical: rnSpacing.sm },
    bannerTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.gray['50'],
    },
    bannerSubtitle: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.gray['200'],
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.compact,
    },
    chipText: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
    empty: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
    /** 推荐区骨架条:高度取正文字号档,颜色由调用点按主题填 surface.muted */
    skeletonLine: { height: rnType.body.size, borderRadius: rnRadius.xs },
    avatar: { width: 32, height: 32, borderRadius: 16 },
    recentRow: { gap: rnSpacing.sm },
    recentCard: {
      width: 224,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      borderRadius: rnRadius.lg,
      padding: rnSpacing.sm,
    },
    recentName: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    recentHintRow: {
      marginTop: rnSpacing['2xs'],
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    recentHint: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'stretch',
      justifyContent: 'space-between',
      rowGap: rnSpacing.lg,
    },
    card: {
      flexGrow: 0,
      flexShrink: 1,
      minWidth: 0,
      minHeight: 264,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      borderRadius: rnRadius.lg,
      overflow: 'hidden',
    },
    cardCover: { height: 128, width: '100%' },
    cardCoverImg: { width: '100%', height: '100%' },
    cardCoverFallback: { alignItems: 'center', justifyContent: 'center' },
    cardAvatarLarge: { width: 64, height: 64, borderRadius: RADIUS_FULL },
    cardInitial: {
      width: 64,
      height: 64,
      borderRadius: RADIUS_FULL,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardBody: { flexGrow: 1, padding: rnSpacing.md, gap: rnSpacing['xs-loose'] },
    vipBadge: {
      backgroundColor: tk.brand.cta,
      color: tk.brand.ctaForeground,
      position: 'absolute',
      top: 8,
      left: 8,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
    },
    priceBadge: {
      alignSelf: 'flex-start',
      marginTop: 'auto',
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
    },
    cardName: {
      minWidth: 0,
      minHeight: 44,
      fontSize: rnType.title.size,
      lineHeight: 22,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    cardDesc: { minHeight: 36, minWidth: 0, fontSize: rnType.bodySm.size, lineHeight: 18 },
  })
}

export function CommunityHomeScreen({
  labels,
  colorScheme = 'light',
  keyword,
  onKeywordChange,
  onSearch,
  banners = [],
  categories = [],
  activeCategoryId,
  recent = [],
  myAgents = [],
  recommended = [],
  recommendedLoading = false,
  onPressBanner,
  onPressCategory,
  onPressRecent,
  onPressMyAgent,
  onPressRecommended,
  onPressPosts,
  onPressMore,
  onPressMoreMyAgents,
  onVoiceHint,
  onImageHint,
  embedded = false,
  contentPaddingBottom,
  contentPaddingTop,
}: CommunityHomeScreenProps) {
  const tk: AppThemeTokens = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tk), [tk])
  const txt = tk.text
  const surface = tk.surface
  const [failedBanners, setFailedBanners] = useState<Record<string, boolean>>({})
  const { width } = useWindowDimensions()
  const isWide = width >= 700
  const cardWidth = isWide ? '32%' : '48%'
  const cardMaxWidth = isWide ? '32.5%' : '49%'
  // 桌面面板实测约 790px:三张 240 宽的 banner + 两条 8px 缝正好落在 744px 内容区,
  // 不会再出现「第三张被右缘切一半」;移动端一张满宽,避免固定 260 宽在 390 屏的露边。
  const bannerWidth = isWide ? 240 : Math.max(240, width - 32)
  // web `h-32` / 小程序 128 / RN 同一档:三端 banner 都是 128 高,宽屏不再抬到 160。
  const bannerHeight = 128
  const containerStyle = [
    styles.container,
    contentPaddingTop === undefined ? null : { paddingTop: contentPaddingTop },
    contentPaddingBottom === undefined ? null : { paddingBottom: contentPaddingBottom },
  ]

  const content = (
    <>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, paddingRight: rnSpacing.md }}>
            <Text style={[styles.title, { color: txt.primary }]}>{labels.title}</Text>
            <Text style={[styles.subtitle, { color: txt.secondary }]}>{labels.subtitle}</Text>
          </View>
          {onPressPosts ? (
            <TouchableOpacity
              activeOpacity={0.6}
              style={[
                styles.postsBtn,
                { borderColor: tk.border.light, backgroundColor: surface.card },
              ]}
              onPress={onPressPosts}
              accessibilityRole="button"
            >
              <Plus size={16} color={txt.primary} />
              <Text
                style={{
                  fontSize: rnType.body.size,
                  lineHeight: rnType.body.lineHeight,
                  color: txt.primary,
                }}
              >
                {labels.posts}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <TextField
              colorScheme={colorScheme}
              style={[
                styles.input,
                { borderColor: tk.border.light, backgroundColor: surface.card },
                { color: txt.primary },
                onVoiceHint || onImageHint
                  ? { paddingRight: rnSpacing['6xl'] + rnSpacing.md }
                  : null,
              ]}
              value={keyword}
              onChangeText={onKeywordChange}
              placeholder={labels.searchPlaceholder}
              placeholderTextColor={txt.secondary}
              onSubmitEditing={onSearch}
              returnKeyType="search"
            />
            <TouchableOpacity
              activeOpacity={0.6}
              style={styles.searchLeading}
              onPress={onSearch}
              accessibilityRole="button"
              accessibilityLabel={labels.searchPlaceholder}
            >
              <Search size={16} color={txt.secondary} />
            </TouchableOpacity>
            {onVoiceHint || onImageHint ? (
              <View style={styles.searchTrailing}>
                {onVoiceHint ? (
                  <TouchableOpacity
                    activeOpacity={0.6}
                    style={styles.glyphBtn}
                    onPress={onVoiceHint}
                    accessibilityRole="button"
                    accessibilityLabel={labels.voiceHint}
                  >
                    <Mic size={16} color={txt.secondary} />
                  </TouchableOpacity>
                ) : null}
                {onImageHint ? (
                  <TouchableOpacity
                    activeOpacity={0.6}
                    style={styles.glyphBtn}
                    onPress={onImageHint}
                    accessibilityRole="button"
                    accessibilityLabel={labels.imageHint}
                  >
                    <ImageIcon size={16} color={txt.secondary} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {banners.length > 0 ? (
        <View style={styles.section}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.bannerRow}
          >
            {banners.slice(0, 6).map((b, index) => {
              const hasImage = !!b.image && !failedBanners[b.id]
              const fallbackTone =
                COMMUNITY_BANNER_FALLBACK_TONES[index % COMMUNITY_BANNER_FALLBACK_TONES.length]
              return (
                <TouchableOpacity
                  activeOpacity={0.6}
                  key={b.id}
                  style={[
                    styles.banner,
                    {
                      backgroundColor: fallbackTone,
                      borderColor: hasImage ? tk.border.light : 'rgba(255,255,255,0.18)',
                      width: bannerWidth,
                      height: bannerHeight,
                    },
                  ]}
                  onPress={() => onPressBanner?.(b)}
                  accessibilityRole="button"
                  accessibilityLabel={b.title || labels.banners}
                >
                  {!hasImage ? (
                    <>
                      <View style={styles.bannerRingLarge} />
                      <View style={styles.bannerRingSmall} />
                      {/* 2026-11-28:字符 ✦ → lucide 矢量图标(web PageClient 装饰星同型) */}
                      <View style={[styles.bannerSparkle, { opacity: 0.16 }]}>
                        <Sparkle
                          size={36}
                          color={tk.gray['50']}
                          fill={tk.gray['50']}
                          strokeWidth={0}
                        />
                      </View>
                    </>
                  ) : null}
                  {hasImage ? (
                    <Image
                      source={{ uri: b.image as string }}
                      style={styles.bannerImg}
                      onError={() => setFailedBanners((prev) => ({ ...prev, [b.id]: true }))}
                    />
                  ) : null}
                  {hasImage ? (
                    <Image
                      source={{ uri: BANNER_MASK_URI }}
                      style={styles.bannerMask}
                      resizeMode="stretch"
                    />
                  ) : null}
                  <View style={styles.bannerText}>
                    <Text style={styles.bannerTitle} numberOfLines={1}>
                      {b.title || labels.banners}
                    </Text>
                    {b.description ? (
                      <Text style={styles.bannerSubtitle} numberOfLines={1}>
                        {b.description}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>
      ) : null}

      {categories.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: txt.primary }]}>{labels.categories}</Text>
          </View>
          {/* 分类胶囊统一走 CategoryMenu(换行平铺);回调仍交回整个分类对象,口径不变 */}
          <CategoryMenu
            items={categories.slice(0, 12).map((c) => ({ id: c.id, label: c.name }))}
            selectedId={activeCategoryId ?? null}
            onSelect={(id) => {
              const c = categories.find((x) => x.id === id)
              if (c) onPressCategory?.(c)
            }}
            colorScheme={colorScheme}

            testID="community-home-category-bar"
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: txt.primary }]}>{labels.recent}</Text>
          {onPressMore ? (
            <TouchableOpacity
              activeOpacity={0.6}
              onPress={onPressMore}
              accessibilityRole="button"
              style={styles.moreRow}
            >
              <Text style={[styles.more, { color: txt.secondary }]}>{labels.more}</Text>
              <ChevronRight size={16} color={txt.secondary} />
            </TouchableOpacity>
          ) : null}
        </View>
        {recent.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentRow}
          >
            {recent.slice(0, 8).map((a) => (
              <TouchableOpacity
                activeOpacity={0.6}
                key={a.id}
                style={[
                  styles.recentCard,
                  { borderColor: tk.border.light, backgroundColor: surface.card },
                ]}
                onPress={() => onPressRecent?.(a)}
                accessibilityRole="button"
                accessibilityLabel={a.name}
              >
                <AvatarDot agent={a} colorScheme={colorScheme} styles={styles} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.recentName, { color: txt.primary }]} numberOfLines={1}>
                    {a.name}
                  </Text>
                  <View style={styles.recentHintRow}>
                    <Clock size={12} color={txt.secondary} />
                    <Text style={[styles.recentHint, { color: txt.secondary }]}>
                      {labels.recentHint}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <Text style={[styles.empty, { color: txt.secondary }]}>{labels.recentEmpty}</Text>
        )}
      </View>

      {myAgents.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: txt.primary }]}>{labels.myAgents}</Text>
            {onPressMoreMyAgents ? (
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={onPressMoreMyAgents}
                accessibilityRole="button"
                style={styles.moreRow}
              >
                <Text style={[styles.more, { color: txt.secondary }]}>{labels.more}</Text>
                <ChevronRight size={16} color={txt.secondary} />
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={styles.chipRow}>
            {myAgents.slice(0, 8).map((a) => (
              <TouchableOpacity
                activeOpacity={0.6}
                key={a.id}
                style={[
                  styles.chip,
                  { borderColor: tk.border.light, backgroundColor: surface.card },
                ]}
                onPress={() => onPressMyAgent?.(a)}
                accessibilityRole="button"
                accessibilityLabel={a.name}
              >
                <Text style={[styles.chipText, { color: txt.primary }]} numberOfLines={1}>
                  {a.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: txt.primary }]}>{labels.recommended}</Text>
          {onPressMore ? (
            <TouchableOpacity
              activeOpacity={0.6}
              onPress={onPressMore}
              accessibilityRole="button"
              style={styles.moreRow}
            >
              <Text style={[styles.more, { color: txt.secondary }]}>{labels.more}</Text>
              <ChevronRight size={16} color={txt.secondary} />
            </TouchableOpacity>
          ) : null}
        </View>
        {recommendedLoading && recommended.length === 0 ? (
          /* 骨架卡(2026-12-11):原实现只渲染一个「…」,真机上等于整片空白,
             和"接口挂了"读不出区别。两张与正式卡同尺寸的骨架卡让加载态可见。 */
          <View style={styles.grid}>
            {[0, 1].map((slot) => (
              <View
                key={`recommended-skeleton-${slot}`}
                style={[
                  styles.card,
                  {
                    backgroundColor: surface.card,
                    borderColor: tk.border.light,
                    width: cardWidth,
                    maxWidth: cardMaxWidth,
                  },
                ]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <View style={[styles.cardCover, { backgroundColor: surface.muted }]} />
                <View style={styles.cardBody}>
                  <View style={[styles.skeletonLine, { backgroundColor: surface.muted }]} />
                  <View
                    style={[styles.skeletonLine, { backgroundColor: surface.muted, width: '62%' }]}
                  />
                  <View
                    style={[styles.skeletonLine, { backgroundColor: surface.muted, width: '40%' }]}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : recommended.length === 0 ? (
          /* 空态(2026-12-11):筛选 / 搜索无结果或首拉失败都必须有一句话,
             不允许「智能体推荐」标题下整片空白 —— 真机实拍被读成渲染失败。 */
          <Text style={[styles.empty, { color: txt.secondary }]}>
            {labels.recommendedEmpty ?? '暂无推荐'}
          </Text>
        ) : (
          <View style={styles.grid}>
            {recommended.map((a) => (
              <Pressable
                key={a.id}
                style={[
                  styles.card,
                  {
                    borderColor: tk.border.light,
                    backgroundColor: surface.card,
                    width: cardWidth,
                    maxWidth: cardMaxWidth,
                  },
                ]}
                onPress={() => onPressRecommended?.(a)}
                accessibilityRole="button"
                accessibilityLabel={a.name}
              >
                <View style={[styles.cardCover, { backgroundColor: surface.muted }]}>
                  {a.cover ? (
                    <Image
                      source={{ uri: a.cover }}
                      style={styles.cardCoverImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[styles.cardCoverImg, styles.cardCoverFallback]}>
                      {a.avatar ? (
                        <Image source={{ uri: a.avatar }} style={styles.cardAvatarLarge} />
                      ) : (
                        <View style={[styles.cardInitial, { backgroundColor: surface.card }]}>
                          <Text
                            style={{
                              fontSize: rnType.display.size,
                              fontWeight: FONT_WEIGHTS.bold,
                              color: txt.primary,
                            }}
                          >
                            {(a.name || '?').trim().charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                  {a.isVipExclusive ? (
                    <View style={styles.vipBadge}>
                      <Text
                        style={{
                          fontSize: rnType.badge.size,
                          fontWeight: FONT_WEIGHTS.bold,
                          color: tk.brand.ctaForeground,
                        }}
                      >
                        VIP
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.cardBody}>
                  <Text style={[styles.cardName, { color: txt.primary }]} numberOfLines={2}>
                    {a.name}
                  </Text>
                  {a.description ? (
                    <Text style={[styles.cardDesc, { color: txt.secondary }]} numberOfLines={2}>
                      {a.description}
                    </Text>
                  ) : (
                    <View style={{ minHeight: 36 }} />
                  )}
                  <View
                    style={[
                      styles.priceBadge,
                      {
                        backgroundColor: a.isFree ? tk.success.lightest : surface.muted,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: rnType.label.size,
                        fontWeight: FONT_WEIGHTS.semibold,
                        color: a.isFree ? tk.success.deepText : tk.brand.cta,
                      }}
                    >
                      {a.isFree
                        ? (labels.free ?? '免费')
                        : typeof a.price === 'number'
                          ? `¥${(a.price / 100).toFixed(2)}`
                          : ''}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </>
  )

  if (embedded) {
    return <View style={[{ backgroundColor: surface.bg }, containerStyle]}>{content}</View>
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: surface.bg }}
      contentContainerStyle={containerStyle}
      keyboardShouldPersistTaps="handled"
    >
      {content}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
