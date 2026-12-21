// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { OptionChip, type OptionChipPalette } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import { NEWS_CHANNELS, NEWS_CHANNEL_I18N_KEYS, type NewsChannelId } from '@ihui/shared/news'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

export interface NewsChannelBarProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  active: NewsChannelId
  onChange: (id: NewsChannelId) => void
}

/**
 * RN 资讯频道条（对标 Web NewsChannelBar / AIHOT 首页频道）：
 * 精选 / 全部 / 一手 / 模型 / 产品 / 行业 / 论文 / 教程 / 观点。
 * 目录（NEWS_CHANNELS）与文案键（NEWS_CHANNEL_I18N_KEYS）唯一源在 @ihui/shared/news，
 * 端内不得再抄第二份频道清单或文案映射。容器透明无底色，只有选中频道自身带反色实底。
 */
export function NewsChannelBar({
  t,
  colorScheme = 'light',
  active,
  onChange,
}: NewsChannelBarProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const palette: OptionChipPalette = {
    activeBg: tk.brand.cta,
    activeBorder: 'transparent',
    activeText: tk.brand.ctaForeground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: 'transparent',
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
  const activeSpec = NEWS_CHANNELS.find((item) => item.id === active) ?? NEWS_CHANNELS[0]!
  const activeKeys = NEWS_CHANNEL_I18N_KEYS[activeSpec.id]

  // 选中频道自动滚入可视区(真机深链 channel=paper 时曾半截裁在右缘):居中露出完整选中块
  const scrollRef = useRef<ScrollView>(null)
  const chipLayouts = useRef<Record<string, { x: number; width: number }>>({})
  const viewportRef = useRef(0)
  const scrollChannelIntoView = (id: string, animated: boolean) => {
    const layout = chipLayouts.current[id]
    const viewport = viewportRef.current
    if (!layout || viewport <= 0) return
    const x = Math.max(0, layout.x + layout.width / 2 - viewport / 2)
    scrollRef.current?.scrollTo?.({ x, y: 0, animated })
  }
  useEffect(() => {
    scrollChannelIntoView(activeSpec.id, false)
  }, [activeSpec.id])

  return (
    <View style={styles.wrap} testID="news-channel-bar">
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        onLayout={(e: LayoutChangeEvent) => {
          viewportRef.current = e.nativeEvent.layout.width
          scrollChannelIntoView(activeSpec.id, false)
        }}
        onContentSizeChange={() => scrollChannelIntoView(activeSpec.id, false)}
      >
        {NEWS_CHANNELS.map((channel) => {
          const keys = NEWS_CHANNEL_I18N_KEYS[channel.id]
          return (
            <View
              key={channel.id}
              onLayout={(e: LayoutChangeEvent) => {
                const { x, width } = e.nativeEvent.layout
                chipLayouts.current[channel.id] = { x, width }
                if (channel.id === activeSpec.id) scrollChannelIntoView(channel.id, false)
              }}
            >
              <OptionChip
                selected={channel.id === activeSpec.id}
                role="tab"
                variant="soft"
                bordered={false}
                onPress={() => onChange(channel.id)}
                label={t(`newsChannels.${keys.label}`)}
                accessibilityLabel={t(`newsChannels.${keys.label}`)}
                palette={palette}
                style={styles.chip}
                testID={`news-channel-${channel.id}`}
              />
            </View>
          )
        })}
      </ScrollView>
      <Text style={styles.caption}>{t(`newsChannels.${activeKeys.caption}`)}</Text>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    wrap: {
      gap: rnSpacing['2xs'],
      paddingBottom: rnSpacing.xs,
    },
    row: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    chip: {
      alignSelf: 'stretch',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
    },
    caption: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      paddingHorizontal: rnSpacing['2xs'],
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
