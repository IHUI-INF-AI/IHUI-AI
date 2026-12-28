// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 智能体对话页的小程序专属片段:共享 ChatRoomScreen 的输入栏与内联视频播放器。
// 由页面经工厂函数注入,页面本体保持薄壳形态。
import { View, Text, Video } from '@tarojs/components'
import type { ReactNode } from 'react'
import { FocusInput } from '@/components/FocusField'
import { Button } from '@ihui/ui-native'

export interface TaroChatComposerOptions {
  value: string
  placeholder: string
  sendLabel: string
  sending: boolean
  onInput: (e: { detail: { value: string } }) => void
  onSend: () => void
}

export function createTaroChatComposer(options: TaroChatComposerOptions): ReactNode {
  const { value, placeholder, sendLabel, sending, onInput, onSend } = options
  const disabled = !value.trim() || sending
  return (
    <View className="fixed bottom-none left-none right-none flex items-center gap-[16rpx] pt-[16rpx] px-[20rpx] pb-[calc(env(safe-area-inset-bottom)+16rpx)] bg-card z-[100]">
      <FocusInput
        className="flex-1 h-[100rpx] px-[24rpx] text-title text-foreground bg-[var(--color-muted)] border border-line-container rounded-md"
        placeholderStyle="color: var(--color-text-tertiary)"
        value={value}
        placeholder={placeholder}
        onInput={onInput}
        confirmType="send"
        onConfirm={onSend}
        cursorSpacing={44}
        adjustPosition={false}
        disabled={sending}
      />
      <Button
        variant="ghost"
        className={`h-[100rpx] px-[28rpx] bg-primary rounded-md flex items-center justify-center flex-shrink-0 ${disabled ? 'opacity-50' : ''}`}
        onClick={onSend}
        hoverClass="opacity-60"
      >
        <Text className="text-title font-semibold text-primary-foreground">{sendLabel}</Text>
      </Button>
    </View>
  )
}

export function createTaroVideoRenderer(): (url: string, poster?: string) => ReactNode {
  return (url: string, poster?: string) => (
    <Video
      className="max-w-[480rpx] max-h-[600rpx] ui-bubble rounded-2xl block"
      src={url}
      controls
      poster={poster || ''}
    />
  )
}
