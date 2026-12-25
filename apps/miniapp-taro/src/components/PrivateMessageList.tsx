// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import EmptyState from '@/components/EmptyState'
import { View, Text, Image } from '@tarojs/components'

export interface PrivateMessageItem {
  id: string
  userId: string
  userName: string
  userAvatar?: string
  lastMessage: string
  lastTime: string
  unread: number
  online?: boolean
}

interface PrivateMessageListProps {
  list: PrivateMessageItem[]
  onClick?: (item: PrivateMessageItem) => void
}

export default function PrivateMessageList({ list, onClick }: PrivateMessageListProps) {
  const tt = useTt()
  if (!list.length) {
    return (
      <EmptyState
        text={tt('message.noPrivate', '暂无私信')}
        aiPrompt="还没有收到私信，帮我看看怎么开始一次对话或者怎么找人聊"
      />
    )
  }

  return (
    <View className="bg-card">
      {list.map((item) => (
        <View
          key={item.id}
          className="flex items-center px-md py-md mb-[12rpx]"
          onClick={() => onClick?.(item)}
          hoverClass="opacity-60"
        >
          <View className="relative mr-md">
            {item.userAvatar ? (
              <Image
                src={item.userAvatar}
                className="w-11 h-11 rounded-xl bg-muted"
                mode="aspectFill"
              />
            ) : (
              <View className="w-11 h-11 rounded-xl bg-muted flex items-center justify-center">
                <Text className="text-body text-muted-foreground">{item.userName.charAt(0)}</Text>
              </View>
            )}
            {item.online && (
              <View className="absolute bottom-none right-none w-[20rpx] h-[20rpx] rounded-full bg-primary border-2 border-line-inverse" />
            )}
          </View>
          <View className="flex-1 min-w-none">
            <View className="flex items-center">
              <Text className="text-body font-medium text-foreground truncate flex-1">
                {item.userName}
              </Text>
              <Text className="text-badge text-muted-foreground ml-sm">{item.lastTime}</Text>
            </View>
            <View className="flex items-center mt-[4rpx]">
              <Text className="text-label text-muted-foreground truncate flex-1">
                {item.lastMessage}
              </Text>
              {item.unread > 0 && (
                <View className="ml-sm min-w-[36rpx] h-[36rpx] px-xs rounded-md bg-destructive flex items-center justify-center">
                  <Text className="text-badge text-destructive-foreground">
                    {formatUnreadBadgeText(item.unread)}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      ))}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠