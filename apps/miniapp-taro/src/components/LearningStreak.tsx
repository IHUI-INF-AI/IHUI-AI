// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, useI18n } from '@/i18n'
import { View, Text } from '@tarojs/components'
import LineIcon from '@/components/LineIcon'
import { Button } from '@ihui/ui-native'

interface StreakDay {
  date: string
  signed: boolean
  isToday: boolean
}

interface LearningStreakProps {
  streakDays: number
  totalSigned: number
  weekDays: StreakDay[]
  signedToday: boolean
  onSign?: () => void
}

export default function LearningStreak({
  streakDays,
  totalSigned,
  weekDays = [],
  signedToday,
  onSign,
}: LearningStreakProps) {
  const { t } = useI18n()
  const tt = useTt()
  return (
    <View className="bg-card rounded-lg px-lg py-lg">
      <View className="flex items-center justify-between mb-md">
        <View className="flex items-center">
          <Text className="text-title font-semibold text-foreground">
            {tt('streak.title', '学习连签')}
          </Text>
          <View className="ml-sm flex items-center gap-xs text-label text-warning">
            <LineIcon name="flame" size={24} color="var(--color-warning)" />
            <Text>{t('streak.continuousDays', { n: streakDays })}</Text>
          </View>
        </View>
        <Text className="text-label text-muted-foreground">
          {t('streak.totalDays', { n: totalSigned })}
        </Text>
      </View>

      <View className="flex justify-between mb-lg">
        {weekDays.map((day, idx) => (
          <View
            key={idx}
            className={`flex flex-col items-center justify-center w-[calc(var(--spacing-3xl)+var(--spacing-xs))] h-5xl rounded-lg ${
              day.signed
                ? 'bg-warning/10'
                : day.isToday
                  ? 'bg-muted border border-dashed border-line-container'
                  : 'bg-muted'
            }`}
          >
            <Text className={`text-badge ${day.signed ? 'text-warning' : 'text-muted-foreground'}`}>
              {day.date}
            </Text>
            {/* 已签到勾改为矢量图标(原载体是 U+2713 勾字符,当图标用);中点 U+00B7 是
                未签到的占位符、不是图标,按 §4 保留字符形态。size 28rpx = 原 text-body(14px)
                同档,color 取原类名三元里 signed 分支的 text-warning。 */}
            {day.signed ? (
              <LineIcon name="check" size={28} color="var(--color-warning)" className="mt-[4rpx]" />
            ) : (
              <Text className="text-body mt-[4rpx] text-muted-foreground">·</Text>
            )}
          </View>
        ))}
      </View>

      <Button
        variant="ghost"
        className={`w-full py-sm rounded-md text-center text-body ${
          signedToday
            ? 'bg-muted text-muted-foreground'
            : 'bg-gradient-to-r from-[var(--color-brand-accent)] to-[var(--color-danger)] text-[var(--color-brand-accent-foreground)]'
        }`}
        style={{ height: 'auto' }}
        onClick={() => !signedToday && onSign?.()}
        hoverClass="opacity-60"
      >
        <Text className="text-body">
          {signedToday
            ? tt('streak.signedToday', '今日已签到')
            : tt('streak.signNow', '立即签到 +5 积分')}
        </Text>
      </Button>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
