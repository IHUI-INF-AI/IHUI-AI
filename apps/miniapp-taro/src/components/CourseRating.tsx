// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, useI18n } from '@/i18n'
import { View, Text } from '@tarojs/components'
import { FocusInput } from '@/components/FocusField'
import LineIcon from '@/components/LineIcon'
import { useState } from 'react'

export interface CourseRatingProps {
  initialRating?: number
  initialComment?: string
  onSubmit?: (rating: number, comment: string) => void
  visible?: boolean
}

export default function CourseRating({
  initialRating = 0,
  initialComment = '',
  onSubmit,
  visible = false,
}: CourseRatingProps) {
  const [rating, setRating] = useState(initialRating)
  const [comment, setComment] = useState(initialComment)
  const [hoverRating, setHoverRating] = useState(0)

  const { tList } = useI18n()
  const tt = useTt()

  if (!visible) return null

  const ratingLabels = tList('course.ratingLabels')
  const labels =
    ratingLabels.length > 0
      ? ratingLabels
      : [
          '',
          tt('course.rating1', '很差'),
          tt('course.rating2', '较差'),
          tt('course.rating3', '一般'),
          tt('course.rating4', '不错'),
          tt('course.rating5', '很好'),
        ]

  return (
    <View
      className="fixed inset-none z-[2000] flex items-center justify-center"
      onClick={() => onSubmit?.(rating, comment)}
      catchMove
    >
      <View className="absolute inset-none bg-[var(--color-black-50)]" />
      <View
        className="relative bg-card ui-panel rounded-xl mx-3xl px-2xl py-xl max-w-xs w-full"
        hoverClass="opacity-60"
        onClick={(e) => e.stopPropagation()}
      >
        <Text className="block text-title font-medium text-foreground mb-md text-center">
          {tt('course.ratingTitle', '评价课程')}
        </Text>

        <View className="flex justify-center mb-sm">
          {[1, 2, 3, 4, 5].map((star) => (
            // 命中区/间距留在包装 View 上(原 Text 的 mx-1 与三个触摸回调一字未动),
            // 载体换成 LineIcon:60rpx = 原 text-display-lg(30px)的同档取值。
            <View
              ariaRole="button"
              ariaLabel={tt('course.rated', '已评分 {n} 星', { n: star })}
              key={star}
              className="mx-xs"
              hoverClass="opacity-60"
              onClick={() => setRating(star)}
              onTouchStart={() => setHoverRating(star)}
              onTouchEnd={() => setHoverRating(0)}
            >
              <LineIcon
                name={(hoverRating || rating) >= star ? 'star-fill' : 'star'}
                size={60}
                color={
                  (hoverRating || rating) >= star
                    ? 'var(--color-warning-amber)'
                    : 'var(--color-muted-foreground)'
                }
              />
            </View>
          ))}
        </View>
        <Text className="block text-label text-muted-foreground text-center mb-lg">
          {labels[hoverRating || rating] || tt('course.ratingPlaceholder', '请评分')}
        </Text>

        <View className="bg-muted rounded-lg px-md py-sm mb-lg">
          <Text className="block text-label text-muted-foreground mb-xs">
            {tt('course.ratingDescLabel', '写下你的评价')}
          </Text>
          <FocusInput
            className="w-full text-body"
            placeholder={tt('course.ratingInputPlaceholder', '课程怎么样?分享你的感受...')}
            value={comment}
            onInput={(e) => setComment(e.detail.value)}
            maxlength={200}
          />
        </View>

        <View
          className="w-full py-[20rpx] rounded-md bg-primary text-center"
          hoverClass="opacity-60"
          onClick={() => onSubmit?.(rating, comment)}
        >
          <Text className="text-body text-primary-foreground">
            {tt('course.ratingSubmit', '提交评价')}
          </Text>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
