// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import { EmptyState } from './ScreenStates.taro'
import { Button } from '@ihui/ui-native'
import { FocusInput } from '@/components/FocusField'
import type { Agent } from '@ihui/api-client'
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

export function Catalog({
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
    return <EmptyState appearance="inline" title={tt('catalog.empty', '暂无章节')} />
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
          <View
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
          </View>
        )
      })}
    </ScrollView>
  )
}

export interface CommentItem {
  id: string
  content: string
  avatar?: string
  nickname?: string
  createdAt?: string
  replies?: CommentItem[]
}

interface CommentProps {
  comments?: CommentItem[]
  loading?: boolean
  inputVisible?: boolean
  inputValue?: string
  onInput?: (value: string) => void
  onSubmit?: () => void
  onReply?: (parentId: string) => void
  onReachBottom?: () => void
}

export function Comment({
  comments = [],
  loading = false,
  inputVisible = true,
  inputValue = '',
  onInput,
  onSubmit,
  onReply,
  onReachBottom,
}: CommentProps) {
  const tt = useTt()
  return (
    <View className="flex flex-col" style={{ height: '50vh', maxHeight: '50vh' }}>
      <ScrollView
        scrollY
        className="flex-1 px-md py-sm"
        style={{ minHeight: 0 }}
        onScrollToLower={() => onReachBottom?.()}
        lowerThreshold={50}
      >
        {loading ? (
          <View className="py-3xl text-center">
            <Text className="text-body text-muted-foreground">
              {tt('comment.loading', '加载中...')}
            </Text>
          </View>
        ) : comments.length === 0 ? (
          <EmptyState appearance="inline" title={tt('comment.empty', '暂无评论,快来抢沙发')} />
        ) : (
          comments.map((item) => (
            <View key={item.id} className="py-md mb-sm">
              <View className="flex items-start">
                <Image
                  className="w-3xl h-3xl mr-[20rpx] rounded-lg bg-muted"
                  src={item.avatar || '/static/default-avatar.png'}
                  mode="aspectFill"
                />
                <View className="flex-1 min-w-none">
                  <View className="flex items-center">
                    <Text className="text-body font-medium text-foreground">
                      {item.nickname || tt('comment.anonymous', '匿名')}
                    </Text>
                    <Text className="text-label text-muted-foreground ml-sm">{item.createdAt}</Text>
                  </View>
                  <Text className="block text-body text-foreground mt-xs leading-relaxed">
                    {item.content}
                  </Text>
                  <View className="flex justify-end mt-xs">
                                        <Button
                      size="xs"
                      variant="ghost"
                      hoverClass="opacity-60"
                      onClick={() => onReply?.(item.id)}
                    ><Text className="text-label text-primary">{tt('comment.reply', '回复')}</Text></Button>
                  </View>
                  {item.replies && item.replies.length > 0 && (
                    <View className="mt-sm ml-sm pl-md py-[12rpx] pr-sm bg-muted rounded-md">
                      {item.replies.map((reply) => (
                        <View key={reply.id} className="py-[12rpx]">
                          <Text className="text-label text-primary">
                            {reply.nickname || tt('comment.anonymous', '匿名')}
                          </Text>
                          <Text className="text-label text-muted-foreground">:{reply.content}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
      {inputVisible && (
        <View className="flex items-center px-md py-sm bg-card mt-sm">
          <FocusInput
            className="flex-1 px-md py-sm text-body bg-muted rounded-md"
            placeholder={tt('comment.placeholder', '写评论...')}
            value={inputValue}
            onInput={(e) => onInput?.(e.detail.value)}
            onConfirm={() => onSubmit?.()}
          />
          <Button
            size="default"
            variant={inputValue ? 'default' : 'tertiary'}
            className="ml-sm"
            onClick={() => inputValue && onSubmit?.()}
            hoverClass="opacity-60"
          >
            <Text className="text-body text-primary-foreground">{tt('comment.send', '发送')}</Text>
          </Button>
        </View>
      )}
    </View>
  )
}

/** 本地视图模型:契约主键是 Agent.agentId,本端沿用 id 承载(对齐 mobile-rn AgentShopItem.id) */
type AgentRef = Pick<Agent, 'name'> & { id: string }

interface IntroductionProps {
  content?: string
  agents?: AgentRef[]
  onAgentClick?: (agent: AgentRef) => void
}

export function Introduction({
  content = '',
  agents = [],
  onAgentClick,
}: IntroductionProps) {
  const tt = useTt()
  return (
    <View className="px-lg py-md">
      {content ? (
        <Text className="block text-body text-foreground leading-relaxed">{content}</Text>
      ) : (
        <EmptyState appearance="inline"
          title={tt('intro.empty', '暂无简介')}
          aiPrompt="这个智能体还没有简介，帮我看看它能做什么、适合用来解决什么问题"
        />
      )}
      {agents.length > 0 && (
        <View className="mt-md pt-md">
          <Text className="block text-label text-muted-foreground mb-sm">
            {tt('intro.relatedAI', '关联 AI 应用')}
          </Text>
          <View className="flex flex-wrap">
            {agents.map((agent) => (
              <Button
                size="xs"
                variant="brand-outline"
                key={agent.id}
                className="mr-sm mb-[12rpx]"
                onClick={() => onAgentClick?.(agent)}
                hoverClass="opacity-60"
              >
                {agent.name}
              </Button>
            ))}
          </View>
        </View>
      )}
    </View>
  )
}
