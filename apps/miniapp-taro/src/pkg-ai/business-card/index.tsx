// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 独立业务页：小程序名片图片上传/保存/分享，与 RN 电子名片展示屏不是同一业务对象，不做共享屏镜像。
import { useTt } from '@/i18n'
import { View, Text, Image } from '@tarojs/components'
import { OpenTypeButton } from '@/components/FocusField'
import { Tappable, Button } from '@ihui/ui-native'
import LineIcon from '@/components/LineIcon'
import Taro, { useDidShow, useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import { useState, useCallback } from 'react'
import * as api from '@/api'
import { BUSINESS_CARD_DATA_KEY } from '@/constants/storage'
import ThemeRoot from '@/components/ThemeRoot'
import './index.css'
import { onToast } from '@/host/on-toast'

type StoredData = {
  uuid?: string
  thirdPartyAccounts?: { card?: string } & Record<string, unknown>
} & Record<string, unknown>

export default function BusinessCardIndex() {
  const tt = useTt()
  const [card, setCard] = useState('')
  const [isShow, setIsShow] = useState(false)
  const [uploading, setUploading] = useState(false)

  const loadCardData = useCallback(() => {
    const data = (Taro.getStorageSync(BUSINESS_CARD_DATA_KEY) || {}) as StoredData
    const cardUrl = data?.thirdPartyAccounts?.card || ''
    setCard(cardUrl)
    setIsShow(Boolean(cardUrl))
  }, [])

  useDidShow(loadCardData)

  const onUploadClick = useCallback(async () => {
    if (uploading) return
    setUploading(true)
    try {
      const res = await Taro.chooseImage({ count: 1, sizeType: ['compressed'] })
      const tempPath = res.tempFilePaths?.[0]
      if (!tempPath) return
      const data = (Taro.getStorageSync(BUSINESS_CARD_DATA_KEY) || {}) as StoredData
      const uuid = data.uuid || ''
      await api.updateBusinessCard({ uuid, card: tempPath })
      const merged: StoredData = {
        ...data,
        thirdPartyAccounts: { ...(data.thirdPartyAccounts || {}), card: tempPath },
      }
      Taro.setStorageSync(BUSINESS_CARD_DATA_KEY, merged)
      setCard(tempPath)
      setIsShow(true)
      onToast(tt('businessCardEditor.uploaded', '名片已上传'), { kind: 'success' })
    } catch {
      // ignore
    } finally {
      setUploading(false)
    }
  }, [uploading, tt])

  const onSaveAlbum = useCallback(async () => {
    if (!card) return
    try {
      await Taro.saveImageToPhotosAlbum({ filePath: card })
      onToast(tt('businessCardEditor.savedToAlbum', '已保存到相册'), { kind: 'success' })
    } catch {
      onToast(tt('businessCardEditor.saveFailed', '保存失败'), { kind: 'error' })
    }
  }, [card, tt])

  const buyToken = useCallback(() => {
    Taro.navigateTo({ url: '/pkg-shop/wallet/index' })
  }, [])

  const goManage = useCallback(() => {
    Taro.navigateTo({ url: '/pkg-ai/business-card-manage/index' })
  }, [])

  const shareTitle = tt('businessCardEditor.shareTitle', '我的社区名片')

  useShareAppMessage(() => ({
    title: shareTitle,
    path: '/pkg-ai/business-card/index',
    imageUrl: card,
  }))

  useShareTimeline(() => ({
    title: shareTitle,
    imageUrl: card,
  }))

  return (
    <ThemeRoot>
      <View className="card-page">
        <View className="page-header">
          <Text className="page-title">{tt('businessCardEditor.title', '我的社区名片')}</Text>
        </View>

        <Button
          size="auto"
          variant="ghost"
          className="card-entry"
          onClick={buyToken}
          hoverClass="opacity-85"
        >
          <LineIcon
            className="card-entry-icon"
            name="user"
            size={32}
            color="var(--color-muted-foreground)"
          />
          <Text className="card-entry-text">
            {tt('businessCardEditor.customEntry', '社区名片定制入口')}
          </Text>
          <LineIcon name="chevron-right" size={24} color="var(--color-muted-foreground)" />
        </Button>

        <Button
          size="auto"
          variant="ghost"
          className="card-entry"
          onClick={goManage}
          hoverClass="opacity-85"
        >
          <LineIcon
            className="card-entry-icon"
            name="user"
            size={32}
            color="var(--color-muted-foreground)"
          />
          <Text className="card-entry-text">{tt('businessCardEditor.manage', '名片管理')}</Text>
          <LineIcon name="chevron-right" size={24} color="var(--color-muted-foreground)" />
        </Button>

        <View className="card-content">
          {isShow && card ? (
            <View className="card-preview">
              <Image className="card-image" src={card} mode="widthFix" />
              <View className="card-actions">
                <OpenTypeButton
                  size="lg"
                  variant="outline"
                  className="w-full"
                  loading={uploading}
                  disabled={uploading}
                  onClick={onUploadClick}
                >
                  {tt('businessCardEditor.reupload', '重新上传')}
                </OpenTypeButton>
                <OpenTypeButton
                  size="lg"
                  variant="outline"
                  className="w-full"
                  onClick={onSaveAlbum}
                >
                  {tt('businessCardEditor.saveToAlbum', '保存到相册')}
                </OpenTypeButton>
                <OpenTypeButton size="lg" variant="outline" className="w-full" openType="share">
                  {tt('businessCardEditor.shareWx', '分享给好友')}
                </OpenTypeButton>
                <OpenTypeButton
                  size="lg"
                  variant="outline"
                  className="w-full"
                  openType={'shareTimeline' as 'share'}
                >
                  {tt('businessCardEditor.sharePyq', '分享到朋友圈')}
                </OpenTypeButton>
              </View>
            </View>
          ) : (
            <Tappable className="upload-placeholder" onClick={onUploadClick} hoverClass="opacity-85">
              <Text className="upload-icon">+</Text>
              <Text className="upload-text">
                {uploading
                  ? tt('businessCardEditor.uploading', '上传中…')
                  : tt('businessCardEditor.uploadPlaceholder', '上传名片')}
              </Text>
            </Tappable>
          )}
        </View>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
