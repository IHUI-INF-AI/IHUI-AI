// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, t } from '@/i18n'
import { View, ScrollView } from '@tarojs/components'
import ModelTypeButton, { type ModelType } from './ModelTypeButton'
import type { IconName } from '@/components/LineIcon'
import { semanticIconName } from '@/components/LineIcon/semantic-icons'
import { rpx } from '@/utils/rpx'
import { taroSpacing } from '@ihui/design-tokens'

export interface ModelTypeConfig {
  type: ModelType
  label: string
  /** LineIcon 图标名(对齐 RN 端 lucide 图标体系,随主题着色) */
  icon: IconName
}

const MODEL_TYPES: ModelTypeConfig[] = [
  { type: 'skills', label: t('ModelTypeButtonGroup.m1'), icon: semanticIconName('skill') },
  { type: 'talk', label: t('aigc.list.catText'), icon: 'message-square' },
  { type: 'image', label: t('modelPlaza.tabImage'), icon: 'image' },
  { type: 'video', label: t('aigc.list.catVideo'), icon: 'clapperboard' },
  { type: 'audio', label: t('ModelTypeButtonGroup.m2'), icon: 'music' },
  { type: 'videoa', label: t('ai.chatMessageItem.digitalHuman'), icon: 'video' },
  { type: 'other', label: t('ModelList.d2'), icon: 'cpu' },
  { type: 'sck', label: t('ModelTypeButtonGroup.m3'), icon: 'sparkles' },
]

const MODEL_TYPE_KEY: Record<string, string> = {
  skills: 'ModelTypeButtonGroup.m1',
  talk: 'aigc.list.catText',
  image: 'modelPlaza.tabImage',
  video: 'aigc.list.catVideo',
  audio: 'ModelTypeButtonGroup.m2',
  videoa: 'ai.chatMessageItem.digitalHuman',
  other: 'ModelList.d2',
  sck: 'ModelTypeButtonGroup.m3',
}

export interface ModelTypeButtonGroupProps {
  activeType?: ModelType | ''
  onSelect?: (type: ModelType) => void
  types?: ModelTypeConfig[]
  /** 按钮组样式:'compact' 紧凑纵向(旧)/ 'wide' 宽按钮横向(首页专用,对齐原项目 8 个 model-type-btn)*/
  variant?: 'compact' | 'wide'
}

/**
 * ModelTypeButtonGroup 模型类型按钮组(8 个:skills/talk/image/video/audio/videoa/other/sck)
 *
 * - 'compact'(默认):横向 scroll-x,纵向小按钮(图标+文字)
 * - 'wide'(首页专用):横向 scroll-x,宽按钮(图标+文字,muted 背景圆角,对齐 RN modelTypeBar)
 *   外层 flex + padding 12rpx 16rpx,scroll-view 内部 inline-flex 横向排列
 */
export default function ModelTypeButtonGroup({
  activeType = '',
  onSelect,
  types = MODEL_TYPES,
  variant = 'compact',
}: ModelTypeButtonGroupProps) {
  const tt = useTt()

  if (variant === 'wide') {
    // ===== wide 模式:对齐 RN HomeScreen modelTypeBar(8 个按钮横向滚动,
    //      bar 内边距 paddingHorizontal rpx(16) + paddingVertical rpx(12))=====
    return (
      <View
        className="flex flex-row"
        style={{
          marginBottom: rpx(10),
          paddingLeft: rpx(taroSpacing.sm),
          paddingRight: rpx(taroSpacing.sm),
          paddingTop: rpx(12),
          paddingBottom: rpx(12),
        }}
      >
        <ScrollView scrollX className="w-full whitespace-nowrap" enhanced showScrollbar={false}>
          <View className="inline-flex flex-row items-center">
            {types.map((cfg) => (
              <ModelTypeButton
                key={cfg.type}
                type={cfg.type}
                label={tt(MODEL_TYPE_KEY[cfg.type] ?? 'ModelList.d2', cfg.label)}
                icon={cfg.icon}
                active={activeType === cfg.type}
                onClick={onSelect}
                variant="wide"
              />
            ))}
          </View>
        </ScrollView>
      </View>
    )
  }

  // ===== compact 模式:兼容旧调用 =====
  return (
    <ScrollView scrollX className="w-full whitespace-nowrap" enhanced showScrollbar={false}>
      <View className="inline-flex flex-row items-center px-md py-sm">
        {types.map((cfg) => (
          <ModelTypeButton
            key={cfg.type}
            type={cfg.type}
            label={tt(MODEL_TYPE_KEY[cfg.type] ?? 'ModelList.d2', cfg.label)}
            icon={cfg.icon}
            active={activeType === cfg.type}
            onClick={onSelect}
          />
        ))}
      </View>
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
