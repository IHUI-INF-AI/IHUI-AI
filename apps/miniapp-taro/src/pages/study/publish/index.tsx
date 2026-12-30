// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 独立业务页：小程序学习计划发布，与 RN 课程发布屏不是同一业务对象，不做共享屏镜像。
import { rpx } from '@/utils/rpx'
import { useI18n } from '@/i18n'
import { View, Text } from '@tarojs/components'
import { Button as SharedButton } from '@ihui/ui-native'
import { FormPicker } from '@/components/FormPicker'
import { FocusInput, FocusTextarea } from '@/components/FocusField'
import { logger } from '@/utils/logger'
import Taro from '@tarojs/taro'
import { useState, useCallback, useEffect, useRef } from 'react'
import { useUiField } from '@/lib/ui-field-registry'
import { post } from '@/api'
import ThemeRoot from '@/components/ThemeRoot'
import LineIcon from '@/components/LineIcon'
import { onToast } from '@/host/on-toast'

export default function StudyPublish() {
  const { t, tList } = useI18n()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState(0)
  const [visibility, setVisibility] = useState(0)
  const [tags, setTags] = useState('')
  const [saving, setSaving] = useState(false)
  // 发布成功后的延迟返回定时器:存引用以便卸载时取消,否则用户自行返回会多退一层页面
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current)
    },
    [],
  )
  // AI 操控通道(2026-09-21):学习计划表单的三个输入框(界面上无独立 label,placeholder 即屏上文案)。
  // 发布按钮不注册 submit —— 对外发布不可撤销,交回用户。
  useUiField({
    kind: 'input',
    label: t('study.publish.titlePlaceholder'),
    maxLength: 50,
    readValue: () => title,
    setValue: setTitle,
  })
  useUiField({
    kind: 'textarea',
    label: t('study.publish.contentPlaceholder'),
    maxLength: 2000,
    readValue: () => content,
    setValue: setContent,
  })
  useUiField({
    kind: 'input',
    label: t('study.publish.tagsPlaceholder'),
    readValue: () => tags,
    setValue: setTags,
  })

  const categories = tList('study.publish.categories')
  const visibilityOptions = tList('study.publish.visibilityOptions')

  const submit = useCallback(async () => {
    if (!title.trim()) {
      onToast(t('study.publish.enterTitle'), { kind: 'info' })
      return
    }
    if (!content.trim()) {
      onToast(t('study.publish.enterContent'), { kind: 'info' })
      return
    }
    setSaving(true)
    try {
      await post('/study/publish', {
        title: title.trim(),
        content: content.trim(),
        category: categories[category],
        visibility: visibilityOptions[visibility],
        tags: tags.trim(),
      })
      onToast(t('study.publish.published'), { kind: 'success' })
      navigateTimerRef.current = setTimeout(() => Taro.navigateBack(), 800)
    } catch (e) {
      logger.error('study/publish', 'submit', e)
      // 失败要有错误反馈:原 catch 只 logger 静默,按钮 loading 复位页面原地不动,用户无从判断失败还是没点上
      onToast(t('common.failed'), { kind: 'error' })
    } finally {
      setSaving(false)
    }
  }, [title, content, category, visibility, tags, categories, visibilityOptions, t])

  return (
    <ThemeRoot>
      {/* 对齐 RN StudyPublishScreen(共享屏):字段直接铺在 surface.bg 上(无白卡包裹),表单 content p14dp→28rpx / gap14dp→28rpx;
          input 语言:border light / radius 12dp→24rpx / h 50dp→100rpx / px 12dp→24rpx / bg surface.muted / 字号 16dp→32rpx;提交按钮 h 50dp→100rpx / radius 15dp→30rpx */}
      <View className="min-h-screen bg-background px-[28rpx] pt-[28rpx] pb-[180rpx] flex flex-col gap-[28rpx]">
        <FocusInput
          className="h-[100rpx] px-[24rpx] py-[20rpx] bg-muted border border-line-container rounded-md text-title text-foreground"
          placeholder={t('study.publish.titlePlaceholder')}
          maxlength={50}
          value={title}
          onInput={(e) => setTitle(e.detail.value)}
        />

        <View className="flex flex-col gap-[12rpx]">
          <FocusTextarea
            className="w-full min-h-[160rpx] px-[24rpx] py-[20rpx] bg-muted border border-line-container rounded-md text-title text-foreground"
            placeholder={t('study.publish.contentPlaceholder')}
            maxlength={2000}
            value={content}
            onInput={(e) => setContent(e.detail.value)}
          />
          <Text className="block text-right text-caption text-[var(--color-text-tertiary)]">
            {content.length}/2000
          </Text>
        </View>

        {/* 分类/可见范围/标签为业务字段(RN 端为赛道/阶段 chip),统一套用 RN input 字段视觉 */}
        <View className="flex flex-col gap-[16rpx]">
          <FormPicker
            mode="selector"
            range={categories}
            value={category}
            onChange={(e) => setCategory(Number(e.detail.value))}
          >
            <View className="flex items-center h-[100rpx] px-[24rpx] bg-muted border border-line-container rounded-xl">
              <Text className="text-body text-foreground w-[160rpx]">
                {t('study.publish.category')}
              </Text>
              <Text className="flex-1 text-body text-muted-foreground text-right">
                {categories[category]}
              </Text>
              <LineIcon name="chevron-right" size={32} className="ml-[16rpx]" />
            </View>
          </FormPicker>
          <FormPicker
            mode="selector"
            range={visibilityOptions}
            value={visibility}
            onChange={(e) => setVisibility(Number(e.detail.value))}
          >
            <View className="flex items-center h-[100rpx] px-[24rpx] bg-muted border border-line-container rounded-xl">
              <Text className="text-body text-foreground w-[160rpx]">
                {t('study.publish.visibility')}
              </Text>
              <Text className="flex-1 text-body text-muted-foreground text-right">
                {visibilityOptions[visibility]}
              </Text>
              <LineIcon name="chevron-right" size={32} className="ml-[16rpx]" />
            </View>
          </FormPicker>
          <FocusInput
            className="h-[100rpx] px-[24rpx] bg-muted border border-line-container rounded-md text-body text-foreground"
            placeholder={t('study.publish.tagsPlaceholder')}
            value={tags}
            onInput={(e) => setTags(e.detail.value)}
          />
        </View>

        <SharedButton
          size="auto"
          variant="bare"
          hoverClass="opacity-60"
          className="fixed bottom-[32rpx] left-[32rpx] right-[32rpx] bg-cta text-cta-foreground rounded-md text-title font-semibold text-center"
          loading={saving}
          onClick={submit}
          disabled={saving}
          style={{ height: rpx(80), lineHeight: rpx(80) }}
        >
          {t('study.publish.submit')}
        </SharedButton>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
