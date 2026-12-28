// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { View, Text, Image } from '@tarojs/components'
import { FocusTextarea } from '@/components/FocusField'
import { Button } from '@ihui/ui-native'

export interface MessageDetailItem {
  id: string
  content: string
  createdAt: string
  self: boolean
}

interface MessageDetailProps {
  userName: string
  userAvatar?: string
  messages: MessageDetailItem[]
  inputValue: string
  onInput: (v: string) => void
  onSend: () => void
}

export default function MessageDetail({
  userName,
  userAvatar,
  messages = [],
  inputValue,
  onInput,
  onSend,
}: MessageDetailProps) {
  const tt = useTt()
  return (
    <View className="flex flex-col h-full bg-muted">
      <View className="flex-1 px-md py-md overflow-y-auto">
        {messages.length === 0 && (
          <View className="flex items-center justify-center py-5xl">
            <Text className="text-body text-muted-foreground">
              {tt('message.startConversation', '开始你们的对话')}
            </Text>
          </View>
        )}
        {messages.map((msg) => (
          <View key={msg.id} className={`flex mb-md ${msg.self ? 'flex-row-reverse' : 'flex-row'}`}>
            {!msg.self &&
              (userAvatar ? (
                <Image
                  src={userAvatar}
                  className="w-3xl h-3xl rounded-lg mr-sm bg-muted"
                  mode="aspectFill"
                />
              ) : (
                <View className="w-3xl h-3xl rounded-lg bg-muted flex items-center justify-center mr-sm">
                  <Text className="text-label text-muted-foreground">{userName.charAt(0)}</Text>
                </View>
              ))}
            <View className={`max-w-[70%] ${msg.self ? 'items-end' : 'items-start'}`}>
              <View
                className={`px-md py-sm rounded-2xl ${
                  msg.self
                    ? 'bg-cta text-cta-foreground rounded-tr-md'
                    : 'bg-card text-foreground rounded-tl-md'
                }`}
              >
                <Text className="text-body">{msg.content}</Text>
              </View>
              <Text className="text-badge text-muted-foreground mt-xs">{msg.createdAt}</Text>
            </View>
          </View>
        ))}
      </View>

      <View className="flex items-center px-md py-sm bg-card mt-sm">
        <FocusTextarea
          value={inputValue}
          onInput={(e) => onInput(e.detail.value)}
          placeholder={tt('message.inputPlaceholder', '输入消息...')}
          className="flex-1 bg-muted rounded-md px-lg py-sm text-body"
          maxlength={500}
          autoHeight
        />
        <Button
          variant="ghost"
          className={`ml-sm px-lg py-sm rounded-md text-body ${
            inputValue.trim() ? 'bg-cta text-cta-foreground' : 'bg-muted text-muted-foreground'
          }`}
          style={{ height: 'auto' }}
          onClick={() => inputValue.trim() && onSend()}
          hoverClass="opacity-60"
        >
          <Text className="text-body">{tt('message.sendBtn', '发送')}</Text>
        </Button>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
