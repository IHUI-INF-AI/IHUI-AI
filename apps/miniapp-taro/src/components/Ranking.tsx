// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, t } from '@/i18n'
import { EmptyState } from '@/components/ScreenStates.taro'
import { View, Text, Image } from '@tarojs/components'
import LineIcon from '@/components/LineIcon'

export interface RankingItem {
  id: string | number
  nickname?: string
  name?: string
  avatar?: string
  score?: number
  value?: number
  commission?: number
  minutes?: number
}

interface RankingProps {
  list: RankingItem[]
  title?: string
  unit?: string
  loading?: boolean
}

const MEDALS = ['medal', 'medal', 'medal'] as const

function getValue(item: RankingItem): number {
  // ?? 而非 ||:0 分是榜上合法值,|| 链会把 0 吞成后备字段(与 RN/web 榜单同源语义)
  return item.score ?? item.value ?? item.commission ?? item.minutes ?? 0
}

function getName(item: RankingItem): string {
  return item.nickname || item.name || t('aiCircle.anonymous')
}

export default function Ranking({ list, title, unit = '', loading = false }: RankingProps) {
  const tt = useTt()
  if (loading) {
    return (
      <View className="px-md py-sm">
        {Array.from({ length: 5 }).map((_, i) => (
          <View key={i} className="flex items-center py-md animate-pulse">
            <View className="w-2xl h-lg mr-md bg-muted rounded-xs" />
            <View className="w-[calc(var(--spacing-3xl)+var(--spacing-xs))] h-[calc(var(--spacing-3xl)+var(--spacing-xs))] mr-md rounded-lg bg-muted" />
            <View className="flex-1 h-md bg-muted rounded" />
          </View>
        ))}
      </View>
    )
  }

  return (
    <View className="px-md py-sm">
      {title && <Text className="block text-title font-medium text-foreground mb-sm">{title}</Text>}
      {list.length === 0 ? (
        <EmptyState appearance="inline"
          title={tt('ranking.noData', '暂无排行数据')}
          aiPrompt="排行榜还没有数据，帮我看看怎么上榜或者提升排名"
        />
      ) : (
        list.map((item, idx) => (
          <View
            key={item.id}
            className={`flex items-center py-[20rpx] px-md mb-[12rpx] rounded-lg ${
              idx < 3 ? 'bg-[var(--color-warning-amber-light)]' : 'bg-card'
            }`}
          >
            <View className="flex items-center justify-center w-2xl mr-md">
              {idx < 3 ? (
                <LineIcon name={MEDALS[idx] ?? 'medal'} size={36} color="var(--color-warning)" />
              ) : (
                <Text className="text-body font-medium text-muted-foreground">{idx + 1}</Text>
              )}
            </View>
            {item.avatar ? (
              <Image
                className="w-[calc(var(--spacing-3xl)+var(--spacing-xs))] h-[calc(var(--spacing-3xl)+var(--spacing-xs))] mr-md rounded-lg bg-muted"
                src={item.avatar}
                mode="aspectFill"
              />
            ) : (
              <View className="flex items-center justify-center w-[calc(var(--spacing-3xl)+var(--spacing-xs))] h-[calc(var(--spacing-3xl)+var(--spacing-xs))] mr-md rounded-lg bg-muted">
                <Text className="text-label font-medium text-muted-foreground">
                  {getName(item).charAt(0)}
                </Text>
              </View>
            )}
            <Text className="flex-1 text-body text-foreground truncate">{getName(item)}</Text>
            <Text
              className={`text-body font-medium ${idx < 3 ? 'text-[var(--color-warning-amber)]' : 'text-foreground'}`}
            >
              {getValue(item)}
              {unit}
            </Text>
          </View>
        ))
      )}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠