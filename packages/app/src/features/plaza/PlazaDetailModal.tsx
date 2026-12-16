// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { useMemo } from 'react'
import { StyleSheet, Text, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import type { PlazaItem } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { AppImage, Button, DIALOG_HEIGHT_RATIOS, Dialog } from '@ihui/ui-native'

export interface PlazaDetailModalProps {
  t: TFunction
  visible: boolean
  item: PlazaItem | null
  colorScheme?: 'light' | 'dark'
  onClose: () => void
  onOpenDetail: (item: PlazaItem) => void
}

/** 卡片详情居中弹层共享实现(2026-11-05 自小程序页内联弹层上收,RN 同屏消费) */
export function PlazaDetailModal({
  t,
  visible,
  item,
  colorScheme = 'light',
  onClose,
  onOpenDetail,
}: PlazaDetailModalProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  if (!item) return null
  const tr = (key: string, fallback: string) => {
    const v = t(key)
    return v === key ? fallback : v
  }
  const rawImgs = item['imgs']
  const rawCover = item['cover']
  const cover =
    (typeof rawImgs === 'string' && rawImgs.trim() ? rawImgs.split(',')[0]?.trim() : undefined) ||
    (typeof rawCover === 'string' && rawCover.trim() ? rawCover.trim() : undefined)
  const desc = (item.description as string | undefined) ?? ''
  const track =
    (item['track'] as string | undefined) ?? (item['category'] as string | undefined) ?? '-'
  const rawStatus = item['taskStatus'] ?? item['status']
  const status =
    rawStatus === 'completed' || rawStatus === 2
      ? tr('plaza.index.tabDone', '已完成')
      : rawStatus === 'developing' || rawStatus === 1
        ? tr('plaza.index.tabOngoing', '进行中')
        : tr('plaza.index.tabAll', '全部')
  const author = item.creator || tr('plaza.index.anonymous', '匿名')
  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={item.title}
      titleLines={2}
      // 沿用旧值:卡宽 420 / 高度 78% 档 / 内边距 24 / 圆角 xl,只把容器换成共享底座
      maxWidth={420}
      heightRatio={DIALOG_HEIGHT_RATIOS.businessForm}
      padding={rnSpacing['2xl']}
      className="rounded-xl border-0"
      scroll
      footer={
        <Button
          variant="default"
          className="h-auto px-0"
          style={styles.btn}
          onPress={() => onOpenDetail(item)}
          accessibilityLabel={tr('plaza.index.viewDetail', '查看详情')}
        >
          <Text style={styles.btnText}>{tr('plaza.index.viewDetail', '查看详情')}</Text>
        </Button>
      }
    >
      {cover ? <AppImage source={{ uri: cover }} style={styles.cover} resizeMode="cover" /> : null}
      {desc ? <Text style={styles.desc}>{desc}</Text> : null}
      <Text style={styles.meta}>
        {tr('plaza.index.detailTrack', '赛道')}:{track}
      </Text>
      <Text style={styles.meta}>
        {tr('plaza.index.detailStatus', '状态')}:{status}
      </Text>
      <Text style={styles.meta}>
        {tr('plaza.index.detailAuthor', '发布人')}:{author}
      </Text>
    </Dialog>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    cover: {
      width: '100%',
      height: 160,
      borderRadius: rnRadiusFor.card,
    } as ImageStyle,
    desc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    } as TextStyle,
    meta: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
    } as TextStyle,
    btn: {
      marginTop: rnSpacing.sm,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
    } as ViewStyle,
    btnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    } as TextStyle,
  })
}
