// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, type TtFn } from '@/i18n'
import EmptyState from '@/components/EmptyState'
import { View, Text, Image } from '@tarojs/components'
import { Button } from '@ihui/ui-native'

export interface SystemNoticeItem {
  id: string
  title: string
  content: string
  type?: 'system' | 'activity' | 'upgrade'
  createdAt: string
  read: boolean
  cover?: string
}

interface SystemNoticeProps {
  list: SystemNoticeItem[]
  onClick?: (item: SystemNoticeItem) => void
}

const TYPE_LABEL = (tt: TtFn): Record<string, string> => ({
  system: tt('message.tabs.system', '系统'),
  activity: tt('news.cat.activity', '活动'),
  upgrade: tt('SystemNotice.d1', '升级'),
})

const TYPE_STYLE: Record<string, string> = {
  system: 'bg-primary/10 text-primary',
  activity: 'bg-warning/10 text-warning',
  upgrade: 'bg-primary/10 text-primary',
}

export default function SystemNotice({ list, onClick }: SystemNoticeProps) {
  const tt = useTt()
  if (!list.length) {
    return (
      <EmptyState
        text={tt('message.noSystem', '暂无系统通知')}
        aiPrompt="没有系统通知，帮我看看最近平台有什么重要更新或者怎么设置通知提醒"
      />
    )
  }

  return (
    <View className="px-md py-sm">
      {list.map((item) => (
        <Button
          variant="bare"
          key={item.id}
          className="flex bg-card rounded-md p-md mb-sm items-start justify-start"
          onClick={() => onClick?.(item)}
          hoverClass="opacity-60"
        >
          {item.cover && (
            <Image
              src={item.cover}
              className="w-5xl h-5xl rounded-lg mr-md bg-muted"
              mode="aspectFill"
            />
          )}
          <View className="flex-1 min-w-none">
            <View className="flex items-center">
              {item.type && (
                <Text
                  className={`text-badge px-[12rpx] py-[4rpx] rounded mr-sm ${
                    TYPE_STYLE[item.type] || TYPE_STYLE.system
                  }`}
                >
                  {TYPE_LABEL(tt)[item.type] || tt('message.tabs.system', '系统')}
                </Text>
              )}
              <Text className="text-body font-medium text-foreground truncate flex-1">
                {item.title}
              </Text>
              {!item.read && <View className="w-sm h-sm rounded-full bg-destructive ml-sm" />}
            </View>
            <Text className="text-label text-muted-foreground mt-xs line-clamp-2">
              {item.content}
            </Text>
            <Text className="text-badge text-muted-foreground mt-xs">{item.createdAt}</Text>
          </View>
        </Button>
      ))}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
