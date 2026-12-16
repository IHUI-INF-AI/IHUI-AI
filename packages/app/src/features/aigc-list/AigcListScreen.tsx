// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  ELEVATION_STEPS,
  rnSpacing,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AigcCategory, AigcFileType, AigcListItem, AigcListScreenProps } from '../../types'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { assertRequiredPort, isCapabilityOff, resolveOptionalPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { ErrorToast } from '../../components/ErrorToast'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { badgeBox, cardSurface, AppImage, Button, Tappable, Refreshable } from '@ihui/ui-native'
/** AIGC 作品类型 → 轮播图占位图标(0 图片 / 1 视频 / 3 音频 / 4 文案) */
const FILE_TYPE_ICON = {
  0: ImageIcon,
  1: Film,
  3: Music,
  4: FileText,
} satisfies Record<AigcFileType, LucideIcon>

/** AIGC 作品列表共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { AigcCategory, AigcListItem, AigcListScreenProps }

export function AigcListScreen({
  t,
  items,
  categories,
  category,
  loading,
  refreshing,
  error,
  onSelectCategory,
  onRefresh,
  onPressItem,
  onPublish,
  onBack,
  onLoadMore,
  colorScheme = 'light',
  onToast,
  audio,
  playingAudioId = null,
  onToggleAudio,
  video,
  carousel,
}: AigcListScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /** 音频端口缺省 = capability-off:显式失败提示,绝不假装播放成功 */
  const audioPort = resolveOptionalPort(audio)
  const playAudio = (item: AigcListItem) => {
    if (isCapabilityOff(audioPort)) {
      onToast(t('common.failed'))
      return
    }
    const url = item.audioUrl || item.fileUrl
    if (!url) {
      onToast(t('common.failed'))
      return
    }
    audioPort.play(url)
  }

  /** 播放/停止切换:宿主未注入切换端口时退回单向 play(不假装能停) */
  const toggleAudio = (item: AigcListItem) => {
    if (onToggleAudio) {
      onToggleAudio(item)
      return
    }
    playAudio(item)
  }

  const fileTypeForCategory = (key: AigcCategory): AigcFileType | undefined =>
    categories.find((c) => c.key === key)?.fileType

  const filtered =
    category === 'all' ? items : items.filter((w) => w.fileType === fileTypeForCategory(category))

  const renderItem = ({ item }: { item: AigcListItem }) => {
    if (item.fileType === 4) {
      return (
        <Tappable
          accessibilityRole="button"
          style={styles.textCard}
          onPress={() => onPressItem(item)}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.cardTime}>{item.createdAt}</Text>
          </View>
          {item.prompt ? (
            <Text style={styles.promptText} numberOfLines={1}>
              {t('aigcList.promptLabel')} {item.prompt}
            </Text>
          ) : null}
          {item.content ? (
            <Text style={styles.contentText} numberOfLines={3}>
              {item.content}
            </Text>
          ) : null}
        </Tappable>
      )
    }
    if (item.fileType === 3) {
      return (
        <Tappable
          accessibilityRole="button"
          style={styles.audioCard}
          onPress={() => onPressItem(item)}
        >
          <AppImage source={{ uri: item.coverUrl }} style={styles.audioCover} />
          <View style={styles.audioInfo}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.audioDuration}>{item.duration ?? '--:--'}</Text>
            <Tappable
              accessibilityRole="button"
              style={styles.audioPlayBtn}
              onPress={(event) => {
                // 阻止冒泡:点"播放"不应同时跳到作品详情
                event.stopPropagation()
                toggleAudio(item)
              }}
            >
              <Text style={styles.audioPlayText}>
                {playingAudioId === item.id ? t('ai.stop') : t('aigcList.playAudio')}
              </Text>
            </Tappable>
          </View>
        </Tappable>
      )
    }
    const isVideoPlaying = item.fileType === 1 && video?.playingId === item.id
    return (
      <Tappable
        accessibilityRole="button"
        style={styles.mediaCard}
        onPress={() => {
          if (item.fileType === 1 && video) {
            video.onToggle(item)
            return
          }
          onPressItem(item)
        }}
      >
        {isVideoPlaying && video && item.fileUrl ? (
          <View style={styles.mediaCover}>
            <video.Renderer uri={item.fileUrl} onError={() => video.onToggle(item)} />
          </View>
        ) : (
          <AppImage source={{ uri: item.coverUrl }} style={styles.mediaCover} resizeMode="cover" />
        )}
        {item.fileType === 1 ? (
          <View style={styles.videoBadge}>
            <Text style={styles.videoBadgeText}>{t('aigcList.videoBadge')}</Text>
          </View>
        ) : null}
        <View style={styles.mediaFooter}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {item.subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {item.subtitle}
            </Text>
          ) : null}
        </View>
      </Tappable>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('aigcList.title')}
      onBack={onBack}
      subtitle={t('aigcList.subtitle')}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {carousel && carousel.items.length > 0 ? (
        <ScrollView
          horizontal
          testID="aigc-list-carousel"
          showsHorizontalScrollIndicator={false}
          style={styles.carousel}
          contentContainerStyle={styles.carouselContent}
        >
          {carousel.items.map((item) => {
            const Icon = FILE_TYPE_ICON[item.fileType] ?? Sparkles
            return (
              <Tappable
                accessibilityRole="button"
                key={item.id}
                testID={`aigc-carousel-${item.id}`}
                style={styles.carouselCard}
                onPress={() => carousel.onPress(item)}
              >
                {item.coverUrl ? (
                  <AppImage source={{ uri: item.coverUrl }} style={styles.carouselCover} />
                ) : (
                  <View style={styles.carouselCover}>
                    <Icon size={ICON_SIZES['4xl']} color={tk.brand.DEFAULT} />
                  </View>
                )}
                <View style={styles.carouselInfo}>
                  <Text style={styles.carouselTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.carouselFree}>免费</Text>
                </View>
              </Tappable>
            )
          })}
        </ScrollView>
      ) : null}

      {/* 分类菜单统一走 CategoryMenu(台账「RN 分类菜单统一收口」),不再端内手搓 chip */}
      <CategoryMenu
        items={categories.map((c) => ({ id: c.key, label: c.label }))}
        selectedId={category}
        onSelect={(id) => onSelectCategory(id as AigcCategory)}
        colorScheme={colorScheme}

        style={styles.categoryBar}
        testID="aigc-category-bar"
      />

      <ErrorToast message={error} />

      <FlatList<AigcListItem>
        style={styles.list}
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="grid" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('aigcList.empty')} colorScheme={colorScheme} />
          )
        }
        renderItem={renderItem}
      />

      <Button style={styles.fab} onPress={onPublish}>
        <Text style={styles.fabText}>{t('aigcList.publish')}</Text>
      </Button>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    carousel: { flexGrow: 0, marginTop: rnSpacing.sm },
    carouselContent: {
      paddingHorizontal: rnSpacing['sm-loose'],
      gap: rnSpacing.sm,
    },
    carouselCard: {
      ...cardSurface(tk),
      width: 240,
      height: 144,
      overflow: 'hidden',
    },
    carouselCover: {
      width: '100%',
      height: 96,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    carouselInfo: { paddingHorizontal: rnSpacing.md, paddingVertical: rnSpacing.sm },
    carouselTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    carouselFree: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      color: tk.brand.DEFAULT,
    },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    categoryBar: { maxHeight: 48, paddingVertical: rnSpacing.sm },
    list: { flex: 1 },
    row: { gap: rnSpacing.md, marginBottom: rnSpacing.md },
    mediaCard: {
      ...cardSurface(tk),
      flex: 1,
      overflow: 'hidden',
    },
    mediaCover: { width: '100%', aspectRatio: 3 / 4, backgroundColor: tk.surface.muted },
    videoBadge: {
      ...badgeBox,
      position: 'absolute',
      top: 8,
      left: 8,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    videoBadgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.surface.light,
    },
    mediaFooter: { padding: rnSpacing.md },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    textCard: {
      ...cardSurface(tk),
      flex: 2,
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacing.md,
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTime: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    promptText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.DEFAULT,
    },
    contentText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.body.lineHeight,
    },
    audioCard: {
      ...cardSurface(tk),
      flex: 2,
      flexDirection: 'row',
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacing.md,
      alignItems: 'center',
    },
    audioCover: {
      width: 64,
      height: 64,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.muted,
    },
    audioInfo: { flex: 1, marginLeft: rnSpacing.md },
    audioDuration: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    // button-exempt: 音频播放入口用成功态浅绿底(tk.success.light),属状态色操作钮
    audioPlayBtn: {
      marginTop: rnSpacing.sm,
      alignSelf: 'flex-start',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.success.light,
    },
    audioPlayText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    errorBar: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    fab: {
      position: 'absolute',
      bottom: 24,
      left: '50%',
      transform: [{ translateX: -80 }],
      width: 160,
      height: 44,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
      ...ELEVATION_STEPS.lg,
    },
    fabText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
