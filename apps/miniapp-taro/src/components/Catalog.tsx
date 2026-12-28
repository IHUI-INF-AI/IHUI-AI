// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import EmptyState from './EmptyState'
import { Button } from '@ihui/ui-native'

export interface ChapterItem {
  id: string
  title: string
  content?: string
  cover?: string
  duration?: string
  createdAt?: string
  watched?: boolean
}

interface CatalogProps {
  chapters?: ChapterItem[]
  currentId?: string
  loading?: boolean
  onSelect?: (chapter: ChapterItem) => void
  onReachBottom?: () => void
}

export default function Catalog({
  chapters = [],
  currentId = '',
  loading = false,
  onSelect,
  onReachBottom,
}: CatalogProps) {
  const tt = useTt()
  if (loading) {
    return (
      <View className="py-3xl text-center">
        <Text className="text-body text-muted-foreground">
          {tt('common.loadingShort', '加载中...')}
        </Text>
      </View>
    )
  }

  if (chapters.length === 0) {
    return <EmptyState text={tt('catalog.empty', '暂无章节')} />
  }

  return (
    <ScrollView
      scrollY
      className="px-md py-sm"
      style={{ maxHeight: '50vh' }}
      onScrollToLower={() => onReachBottom?.()}
      lowerThreshold={50}
    >
      {chapters.map((chapter, idx) => {
        const active = chapter.id === currentId
        return (
          <Button
            variant="bare"
            key={chapter.id}
            className={`flex py-[20rpx] px-md mb-sm rounded-md transition-colors ${
              active ? 'bg-primary/10' : 'bg-muted'
            } items-start justify-start`}
            onClick={() => onSelect?.(chapter)}
            hoverClass="opacity-60"
          >
            {chapter.cover ? (
              <Image
                className="mr-md rounded bg-muted"
                style={{ width: '120px', height: '68px' }}
                src={chapter.cover}
                mode="aspectFill"
              />
            ) : (
              <View
                className="flex items-center justify-center mr-md rounded bg-muted"
                style={{ width: '120px', height: '68px' }}
              >
                <Text className="text-label text-muted-foreground">
                  {tt('catalog.noCover', '无封面')}
                </Text>
              </View>
            )}
            <View className="flex-1 min-w-none">
              <Text className="block text-body font-medium text-foreground truncate">
                {idx + 1}. {chapter.title}
              </Text>
              {chapter.content && (
                <Text className="block text-label text-muted-foreground truncate mt-[4rpx]">
                  {chapter.content}
                </Text>
              )}
              <View className="flex items-center mt-xs">
                {chapter.duration && (
                  <Text className="text-label text-muted-foreground mr-sm">{chapter.duration}</Text>
                )}
                {chapter.watched && (
                  <Text className="text-label text-primary">{tt('catalog.watched', '已观看')}</Text>
                )}
                {active && (
                  <Text className="text-label text-primary ml-auto">
                    {tt('catalog.playing', '播放中')}
                  </Text>
                )}
              </View>
            </View>
          </Button>
        )
      })}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
