// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n } from '@/i18n'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import LineIcon from '@/components/LineIcon'
import { Button } from '@ihui/ui-native'
import { useCallback } from 'react'
import { formatDateByTemplate } from '@ihui/shared'
import DrawerComponent from './DrawerComponent'
import EmptyState from './EmptyState'
import { CategoryMenu } from '@ihui/rn-app/components/category/CategoryMenu'
import { icon } from '@/constants/remote-icons'

export type MaterialTab = 1 | 2 | 3 | 4

interface MaterialItem {
  id: string
  title: string
  thumbnail?: string
  createdAt?: string
  content?: string
  tab?: MaterialTab
}

interface MaterialPopupProps {
  visible?: boolean
  tab?: MaterialTab
  items?: MaterialItem[]
  loading?: boolean
  hasMore?: boolean
  selectedId?: string
  onTabChange?: (tab: MaterialTab) => void
  onSelect?: (item: MaterialItem) => void
  onClose?: () => void
  onUpload?: (tab: MaterialTab) => void
  onLoadMore?: () => void
}

const TABS: { key: MaterialTab; labelKey: string; icon: string }[] = [
  { key: 1, labelKey: 'aigc.list.catText', icon: icon('addText') },
  { key: 2, labelKey: 'aigc.list.catImage', icon: icon('addPicter') },
  { key: 3, labelKey: 'aigc.list.catVideo', icon: icon('addVideo') },
  { key: 4, labelKey: 'aigc.list.catAudio', icon: icon('addAudio') },
]

function formatTime(ts?: string): string {
  return formatDateByTemplate(ts, 'MM/DD')
}

export default function MaterialPopup({
  visible = false,
  tab = 1,
  items = [],
  loading = false,
  hasMore = false,
  selectedId = '',
  onTabChange,
  onSelect,
  onClose,
  onUpload,
  onLoadMore,
}: MaterialPopupProps) {
  const { t } = useI18n()
  const handleScrollToLower = useCallback(() => {
    if (hasMore && !loading && onLoadMore) onLoadMore()
  }, [hasMore, loading, onLoadMore])

  const handleUploadClick = useCallback(() => {
    onUpload?.(tab)
  }, [tab, onUpload])

  const isTextTab = tab === 1
  const isImageTab = tab === 2

  return (
    <DrawerComponent visible={visible} onClose={onClose} height="75vh">
      <View className="flex items-center justify-between px-lg py-md mb-sm">
        <Text className="text-title font-semibold text-foreground dark:text-muted-foreground">
          {t('ai.materialPopup.title')}
        </Text>
        {/* weapp 端不支持 CSS :active,active:bg-primary 为死样式,改用 hoverClass 提供按压反馈 */}
        <Button
          className="px-md py-xs text-label rounded-md bg-cta text-cta-foreground"
          style={{ height: 'auto' }}
          variant="ghost"
          hoverClass="opacity-60"
          onClick={handleUploadClick}
        >
          <Text>＋ {t('ai.materialPopup.upload')}</Text>
        </Button>
      </View>

      <View className="px-md py-sm mb-sm">
        <CategoryMenu
          items={TABS.map((tabItem) => ({
            id: String(tabItem.key),
            label: t(tabItem.labelKey),
            image: { uri: tabItem.icon },
          }))}
          selectedId={String(tab)}
          onSelect={(id) => onTabChange?.(Number(id) as MaterialTab)}
        />
      </View>

      <ScrollView
        scrollY
        className="flex-1"
        style={{ maxHeight: '55vh' }}
        onScrollToLower={handleScrollToLower}
        lowerThreshold={80}
      >
        {loading && !items.length ? (
          <View className="py-5xl text-center text-body text-muted-foreground">
            <Text>{t('ai.common.loading')}</Text>
          </View>
        ) : items.length ? (
          <View className="px-md py-sm">
            {isImageTab ? (
              <View className="grid grid-cols-3 gap-sm">
                {items.map((item) => (
                  <Button
                    variant="bare"
                    key={item.id}
                    /* weapp 端不支持 CSS :active,active:opacity-80 为死样式,精确翻译为 hoverClass */
                    className={`relative aspect-square rounded-md overflow-hidden bg-muted ${selectedId === item.id ? 'ring-2 ring-line-selected' : ''}`}
                    hoverClass="opacity-80"
                    onClick={() => onSelect?.(item)}
                  >
                    {item.thumbnail ? (
                      <Image className="w-full h-full" src={item.thumbnail} mode="aspectFill" />
                    ) : (
                      <View className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Image className="w-3xl h-3xl" src={icon('addPicter')} mode="aspectFit" />
                      </View>
                    )}
                    <View className="absolute bottom-none left-none right-none px-xs py-xs bg-[var(--color-black-40)]">
                      <Text className="block text-label text-[var(--color-white-98)] truncate">
                        {item.title}
                      </Text>
                    </View>
                  </Button>
                ))}
              </View>
            ) : (
              <View>
                {items.map((item) => (
                  <Button
                    variant="bare"
                    key={item.id}
                    className={`flex p-md mb-sm rounded-md ${selectedId === item.id ? 'bg-primary/10 border border-line-selected' : 'bg-muted'}`}
                    onClick={() => onSelect?.(item)}
                    hoverClass="opacity-60"
                  >
                    <View className="w-5xl h-5xl mr-md rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      {item.thumbnail ? null : (
                        <Image
                          className="w-xl h-xl"
                          src={
                            isTextTab
                              ? icon('addText')
                              : tab === 3
                                ? icon('addVideo')
                                : icon('addAudio')
                          }
                          mode="aspectFit"
                        />
                      )}
                    </View>
                    <View className="flex-1 min-w-none">
                      <View className="flex items-center">
                        <Text className="text-body font-medium text-foreground dark:text-muted-foreground truncate">
                          {item.title}
                        </Text>
                        {selectedId === item.id ? (
                          <LineIcon
                            name="check-success"
                            size="14px"
                            color="var(--color-success)"
                            className="ml-sm"
                          />
                        ) : null}
                      </View>
                      {isTextTab && item.content ? (
                        <Text className="block text-label text-muted-foreground dark:text-muted-foreground mt-xs line-clamp-2">
                          {item.content}
                        </Text>
                      ) : null}
                      {item.createdAt ? (
                        <Text className="block text-label text-muted-foreground mt-xs">
                          {formatTime(item.createdAt)}
                        </Text>
                      ) : null}
                    </View>
                  </Button>
                ))}
              </View>
            )}

            {loading && items.length ? (
              <View className="py-md text-center text-label text-muted-foreground">
                <Text>{t('ai.materialPopup.loadMore')}</Text>
              </View>
            ) : null}
            {!loading && !hasMore && items.length ? (
              <View className="py-md text-center text-label text-muted-foreground">
                <Text>{t('ai.materialPopup.noMore')}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <EmptyState text={t('ai.materialPopup.empty')} />
        )}
      </ScrollView>
    </DrawerComponent>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
