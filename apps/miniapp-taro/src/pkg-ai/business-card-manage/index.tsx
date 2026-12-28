// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 名片管理(小程序壳)—— 与 RN `BusinessCardManage` 共用
 * `packages/app/src/features/business-card/BusinessCardManageScreen.tsx` 的两段渲染,
 * 本页只保留取数、删除/取消收藏/分享动作与平台提示。
 */
import { asString as textOf } from '@ihui/shared/utils/trim-string'
import { useCallback, useState } from 'react'
import { View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import {
  BusinessCardManageScreen,
  type BusinessCardManageItem,
} from '@ihui/rn-app/features/business-card/BusinessCardManageScreen'
import * as api from '@/api'
import { useI18n } from '@/i18n'
import ThemeRoot from '@/components/ThemeRoot'
import { useTheme } from '@/rn-compat/theme'
import { onToast } from '@/host/on-toast'
import { WEB_BASE_URL } from '@/constants/web-portal'

function toItem(row: Record<string, unknown>): BusinessCardManageItem {
  return {
    id: textOf(row.id),
    name: textOf(row.name) || '—',
    title: textOf(row.title) || null,
    company: textOf(row.company) || null,
    createdAt: textOf(row.createdAt) || null,
  }
}

export default function BusinessCardManagePage() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [cards, setCards] = useState<BusinessCardManageItem[]>([])
  const [favorites, setFavorites] = useState<BusinessCardManageItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [mine, fav] = await Promise.allSettled([
      api.getBusinessCardMine({ page: 1, pageSize: 100 }),
      api.getBusinessCardFavorites({ page: 1, pageSize: 100 }),
    ])
    if (mine.status === 'rejected' && fav.status === 'rejected') {
      setError(t('businessCardManage.loadFailBody'))
      setCards([])
      setFavorites([])
      setLoading(false)
      return
    }
    setCards(mine.status === 'fulfilled' ? (mine.value.list ?? []).map(toItem) : [])
    setFavorites(fav.status === 'fulfilled' ? (fav.value.list ?? []).map(toItem) : [])
    setLoading(false)
  }, [t])

  useDidShow(() => {
    void load()
  })

  const onDelete = useCallback(
    (id: string) => {
      void (async () => {
        const confirm = await Taro.showModal({
          title: t('businessCardManage.delete'),
          content: t('businessCardManage.deleteConfirm'),
          showCancel: true,
          cancelText: t('common.cancel'),
          confirmText: t('businessCardManage.delete'),
        })
        if (!confirm.confirm) return
        try {
          await api.deleteBusinessCardById(id)
          setCards((prev) => prev.filter((item) => item.id !== id))
          onToast(t('businessCardManage.delete'), { kind: 'success' })
        } catch {
          onToast(t('businessCardManage.deleteFail'), { kind: 'error' })
        }
      })()
    },
    [t],
  )

  const onUnfavorite = useCallback(
    (id: string) => {
      void (async () => {
        try {
          await api.unfavoriteBusinessCard(id)
          setFavorites((prev) => prev.filter((item) => item.id !== id))
        } catch {
          onToast(t('businessCardManage.unfavoriteFail'), { kind: 'error' })
        }
      })()
    },
    [t],
  )

  const onShare = useCallback(
    (id: string) => {
      void (async () => {
        try {
          await Taro.setClipboardData({
            data: `${WEB_BASE_URL}/business-card/share/${id}`,
          })
          onToast(t('businessCardManage.shareLinkCopied'), { kind: 'success' })
        } catch {
          onToast(t('businessCardManage.shareFail'), { kind: 'error' })
        }
      })()
    },
    [t],
  )

  return (
    <ThemeRoot>
      <View style={{ flex: 1 }}>
        <BusinessCardManageScreen
          t={t}
          cards={cards}
          favorites={favorites}
          loading={loading}
          error={error}
          onBack={() => Taro.navigateBack()}
          onCreate={() => Taro.navigateTo({ url: '/pkg-ai/business-card-edit/index' })}
          onEdit={(id) =>
            Taro.navigateTo({
              url: `/pkg-ai/business-card-edit/index?id=${encodeURIComponent(id)}`,
            })
          }
          onDelete={onDelete}
          onShare={onShare}
          onUnfavorite={onUnfavorite}
          onRetry={() => void load()}
          formatDate={(iso) => iso.slice(0, 10)}
          colorScheme={resolvedTheme}
        />
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
