// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { PAGE_VISUAL_SIZE_RPX } from '@/styles/page-visual-size'
import { FONT_WEIGHTS, taroType, rnRadius, taroSpacing } from '@ihui/design-tokens'

import { useTt, t } from '@/i18n'
import { View, Text, ScrollView } from '@tarojs/components'
import { useState } from 'react'
import { rpx } from '@/utils/rpx'

/**
 * InterestTrackModal 兴趣赛道选择弹窗
 *
 * 对齐原项目 Interest-track-modal.vue(备用组件,原项目 share/index.vue 未实际 import)。
 * 底部弹出式多选弹窗,首次进入 share 页时显示(由 share/index.tsx 通过 storage 控制)。
 */

export interface TrackItem {
  id: string | number
  name: string
  desc?: string
  icon?: string
  selected?: boolean
}

export interface InterestTrackModalProps {
  visible?: boolean
  tracks?: TrackItem[]
  title?: string
  onConfirm?: (selectedTracks: TrackItem[]) => void
  onClose?: () => void
}

const DEFAULT_TRACKS: TrackItem[] = [
  { id: 'ai', name: t('shareInterestTrackModal.d1'), desc: t('shareInterestTrackModal.d2') },
  { id: 'web3', name: t('shareInterestTrackModal.d3'), desc: t('shareInterestTrackModal.d4') },
  { id: 'saas', name: t('shareInterestTrackModal.d5'), desc: t('shareInterestTrackModal.d6') },
  { id: 'ecommerce', name: t('shareInterestTrackModal.d7'), desc: t('shareInterestTrackModal.d8') },
  {
    id: 'education',
    name: t('shareInterestTrackModal.d9'),
    desc: t('shareInterestTrackModal.d10'),
  },
  { id: 'content', name: t('shareInterestTrackModal.d11'), desc: t('shareInterestTrackModal.d12') },
  { id: 'design', name: t('shareInterestTrackModal.d13'), desc: t('shareInterestTrackModal.d14') },
  {
    id: 'marketing',
    name: t('shareInterestTrackModal.d15'),
    desc: t('shareInterestTrackModal.d16'),
  },
]

export default function InterestTrackModal({
  visible = false,
  tracks = DEFAULT_TRACKS,
  title = t('shareInterestTrackModal.z1'),
  onConfirm,
  onClose,
}: InterestTrackModalProps) {
  const tt = useTt()
  const [selectedIds, setSelectedIds] = useState<Set<string | number>>(new Set())

  if (!visible) return null

  const toggleTrack = (track: TrackItem) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(track.id)) {
        next.delete(track.id)
      } else {
        next.add(track.id)
      }
      return next
    })
  }

  const handleConfirm = () => {
    const selected = tracks.filter((t) => selectedIds.has(t.id))
    onConfirm?.(selected)
  }

  return (
    <View
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 3000,
        display: 'flex',
        alignItems: 'flex-end',
      }}
      onClick={onClose}
      hoverClass="opacity-60"
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'var(--color-scrim)',
        }}
      />
      <View
        style={{
          position: 'relative',
          width: '100%',
          background: 'var(--color-card)',
          borderRadius: `${rpx(taroSpacing['lg'])} ${rpx(taroSpacing['lg'])} 0 0`,
          maxHeight: '80vh',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
        hoverClass="opacity-60"
      >
        {/* 头部 */}
        <View
          style={{
            padding: `${rpx(taroSpacing['lg'])} ${rpx(taroSpacing['lg'])} ${rpx(taroSpacing['sm'])}`,
          }}
        >
          <Text
            style={{
              fontSize: taroType.titleLg.fontSize,
              fontWeight: FONT_WEIGHTS.bold,
              color: 'var(--color-foreground)',
              display: 'block',
              textAlign: 'center',
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              fontSize: taroType.label.fontSize,
              color: 'var(--color-muted-foreground)',
              display: 'block',
              textAlign: 'center',
              marginTop: rpx(taroSpacing['xs']),
            }}
          >
            {tt('tail.14', '选择感兴趣的赛道,获取个性化推荐')}
          </Text>
        </View>

        {/* 赛道列表 */}
        <ScrollView
          scrollY
          style={{ flex: 1, padding: `${rpx(taroSpacing['sm'])} ${rpx(taroSpacing['lg'])}` }}
        >
          <View style={{ display: 'flex', flexWrap: 'wrap', gap: rpx(taroSpacing['sm']) }}>
            {tracks.map((track) => {
              const isSelected = selectedIds.has(track.id)
              return (
                <View
                  key={track.id}
                  style={{
                    width: `calc(50% - ${rpx(taroSpacing['xs'])})`,
                    padding: rpx(taroSpacing['sm-loose']),
                    borderRadius: rnRadius.lg,
                    borderWidth: '2rpx',
                    borderStyle: 'solid',
                    borderColor: isSelected
                      ? 'var(--color-stroke-selected)'
                      : 'var(--color-stroke-default)',
                    background: isSelected ? 'var(--color-primary)' : 'var(--color-muted)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: rpx(taroSpacing['xs']),
                  }}
                  onClick={() => toggleTrack(track)}
                  hoverClass="opacity-60"
                >
                  <Text
                    style={{
                      fontSize: taroType.body.fontSize,
                      fontWeight: FONT_WEIGHTS.medium,
                      color: isSelected ? 'var(--color-foreground)' : 'var(--color-foreground)',
                    }}
                  >
                    {track.name}
                  </Text>
                  {track.desc ? (
                    <Text
                      style={{
                        fontSize: taroType.caption.fontSize,
                        color: isSelected
                          ? 'var(--color-white-80)'
                          : 'var(--color-muted-foreground)',
                      }}
                    >
                      {track.desc}
                    </Text>
                  ) : null}
                </View>
              )
            })}
          </View>
        </ScrollView>

        {/* 底部按钮 */}
        <View
          style={{
            padding: `${rpx(taroSpacing['sm'])} ${rpx(taroSpacing['lg'])} ${rpx(taroSpacing['lg'])}`,
            display: 'flex',
            gap: rpx(taroSpacing['sm']),
          }}
        >
          <View
            style={{
              flex: 1,
              padding: `${rpx(taroSpacing['sm-loose'])} 0`,
              borderRadius: rnRadius.md,
              background: 'var(--color-muted)',
              textAlign: 'center',
            }}
            onClick={onClose}
            hoverClass="opacity-60"
          >
            <Text
              style={{ fontSize: taroType.body.fontSize, color: 'var(--color-muted-foreground)' }}
            >
              {tt('shareInterestTrackModal.text1', '跳过')}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              padding: `${rpx(taroSpacing['sm-loose'])} 0`,
              borderRadius: rnRadius.md,
              background: 'var(--color-primary)',
              textAlign: 'center',
            }}
            onClick={handleConfirm}
            hoverClass="opacity-60"
          >
            <Text
              style={{
                fontSize: taroType.body.fontSize,
                color: 'var(--color-foreground)',
                fontWeight: FONT_WEIGHTS.medium,
              }}
            >
              {tt('tail.20', '确认选择{count}', {
                count: selectedIds.size > 0 ? `(${selectedIds.size})` : '',
              })}
            </Text>
          </View>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
