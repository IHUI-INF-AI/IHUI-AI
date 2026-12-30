// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { DISPLAY_GLYPH_SIZES, rnCssLight } from '@ihui/design-tokens'
import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { appAlert } from '../components/BottomPops'
import * as ImagePicker from '@/platform/image-picker'
import {
  fetchApi,
  getProfile,
  uploadBusinessCard,
  uploadFileMultipart,
  type AuthUser,
} from '@ihui/api-client'
import {
  BusinessCardScreen as SharedBusinessCardScreen,
  BusinessCardManageScreen,
  type BusinessCardItem,
  type BusinessCardManageItem,
} from '@ihui/rn-app'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { buildSiteShareUrl } from '@ihui/shared/share'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { resolveContentCoverUrl, resolveStoredFileUrl } from '../lib/api-asset-url'

import { useShare } from '../share/share-service'
import QRCode from 'react-native-qrcode-svg'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type BusinessCardRoute = RouteProp<RootStackParamList, 'BusinessCard'>

/** /api/business-card/list 返回的单条名片(仅取所需字段) */
interface BusinessCardListItem {
  id: string
  name: string
  title: string | null
  company: string | null
  wechat: string | null
  address: string | null
  avatar: string | null
  authorId: string
  authorAvatar: string | null
  intro: string | null
}

/** /api/business-card/mine 行(DB 行,含标题/公司/时间) */
interface MineCardRow {
  id: string
  name: string
  title: string | null
  company: string | null
  createdAt: string | null
}

/** /api/business-card/favorites 行(DB 行 + 作者信息) */
interface FavoriteCardRow {
  id: string
  name: string
  title: string | null
  company: string | null
  createdAt: string | null
}

function toManageItem(row: MineCardRow | FavoriteCardRow): BusinessCardManageItem {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    company: row.company,
    createdAt: row.createdAt,
  }
}

function buildShareMessage(card: BusinessCardItem, tr: (key: string) => string): string {
  return `${card.name} · ${card.position}\n${card.company}\n${tr('contact.phoneLabel')}${card.phone}  ${tr('contact.wechatLabel')}${card.wechat}`
}

/**
 * 名片管理(对齐 web `/business-card`):我的名片 + 收藏,支持新建/编辑/删除/分享/取消收藏。
 * 无 `userId` 参数时进入管理态;带 `userId` 时进入单卡展示态(旧电子名片阅读面)。
 */
export default function BusinessCardScreen() {
  const route = useRoute<BusinessCardRoute>()
  const userId = route.params?.userId
  return userId ? <BusinessCardDetail userId={userId} /> : <BusinessCardManage />
}

function BusinessCardManage() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const share = useShare()
  const navigation = useNavigation<NavigationProp>()
  const [cards, setCards] = useState<BusinessCardManageItem[]>([])
  const [favorites, setFavorites] = useState<BusinessCardManageItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [mineRes, favRes] = await Promise.all([
      fetchApi<{ list: MineCardRow[] }>('/api/business-card/mine?page=1&pageSize=100'),
      fetchApi<{ list: FavoriteCardRow[] }>('/api/business-card/favorites?page=1&pageSize=100'),
    ])
    if (!mineRes.success && !favRes.success) {
      setError(t('businesscard.loadFailBody'))
      setLoading(false)
      return
    }
    setCards(mineRes.success ? (mineRes.data.list ?? []).map(toManageItem) : [])
    setFavorites(favRes.success ? (favRes.data.list ?? []).map(toManageItem) : [])
    setLoading(false)
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const onDelete = useCallback(
    (id: string) => {
      appAlert(t('businesscard.delete'), t('businesscard.deleteConfirm'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('businesscard.delete'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const res = await fetchApi(`/api/business-card/${encodeURIComponent(id)}`, {
                method: 'DELETE',
              })
              if (!res.success) {
                appAlert(t('home.pubTip'), res.error || t('businesscard.deleteFail'))
                return
              }
              setCards((prev) => prev.filter((c) => c.id !== id))
            })()
          },
        },
      ])
    },
    [t],
  )

  const onUnfavorite = useCallback(async (id: string) => {
    const res = await fetchApi(`/api/business-card/favorites/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
    if (res.success) setFavorites((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const onShare = useCallback(
    async (id: string) => {
      await share({
        title: t('businesscard.title'),
        url: buildSiteShareUrl(`/business-card/share/${id}`),
      })
    },
    [share, t],
  )

  return (
    <BusinessCardManageScreen
      t={t}
      cards={cards}
      favorites={favorites}
      loading={loading}
      error={error}
      onBack={() => navigation.goBack()}
      onCreate={() => navigation.navigate('BusinessCardEdit')}
      onEdit={(id) => navigation.navigate('BusinessCardEdit', { id })}
      onDelete={onDelete}
      onShare={(id) => void onShare(id)}
      onUnfavorite={(id) => void onUnfavorite(id)}
      onRetry={() => void load()}
      formatDate={(iso) => iso.slice(0, 10)}
      colorScheme={resolvedTheme}
    />
  )
}

/** 单卡展示态:保留旧电子名片阅读面(带 userId 进入) */
function BusinessCardDetail({ userId }: { userId: string }) {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const share = useShare()
  const navigation = useNavigation<NavigationProp>()
  const [card, setCard] = useState<BusinessCardItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { reloadKey, reload } = useReloadKey()
  const [saved, setSaved] = useState(false)
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    Promise.all([
      getProfile(),
      fetchApi<{ list: BusinessCardListItem[] }>('/api/business-card/list?page=1&pageSize=100'),
    ])
      .then(([profileRes, listRes]) => {
        if (cancelled) return
        if (!profileRes.success) {
          setError(t('businesscard.loadFailBody'))
          return
        }
        const profile = profileRes.data
        const list = listRes.success ? listRes.data.list : []
        const target = list.find((item) => item.authorId === userId)
        if (target) {
          setCard({
            id: target.id,
            name: target.name,
            avatar:
              resolveContentCoverUrl(
                target.avatar ||
                  target.authorAvatar ||
                  (target.authorId === profile.id ? profile.avatar : ''),
              ) ?? undefined,
            position: target.title ?? '',
            company: target.company ?? '',
            phone: profile.phone ?? '',
            wechat: target.wechat ?? '',
            email: profile.email ?? '',
            location: target.address ?? '',
            bio: target.intro ?? '',
          })
        } else {
          setCard(buildDefaultCard(profile, t))
        }
      })
      .catch(() => {
        if (!cancelled) setError(t('businesscard.loadFailBody'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [t, reloadKey, userId])

  const cardPayload = () => {
    if (!card) return null
    return {
      title: t('businesscard.title'),
      text: buildShareMessage(card, t),
      url: card.id ? buildSiteShareUrl(`/business-card/share/${card.id}`) : undefined,
    }
  }

  const onShare = async () => {
    const payload = cardPayload()
    if (!payload) return
    await share(payload)
  }

  const onShareWechat = async () => {
    const payload = cardPayload()
    if (!payload) return
    await share(payload, { channel: 'wechat-session' })
  }

  const onShareMoments = async () => {
    const payload = cardPayload()
    if (!payload) return
    await share(payload, { channel: 'wechat-timeline' })
  }

  const onCustomize = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        base64: true,
      })
      if (result.canceled || result.assets.length === 0) return
      const asset = result.assets[0]!
      const fileName = `card-${Date.now()}.jpg`
      const up = await uploadFileMultipart({
        uri: asset.uri,
        type: asset.mimeType ?? 'image/jpeg',
        name: fileName,
      })
      if (!up.success || !up.data?.path) {
        appAlert(t('home.pubTip'), t('businesscard.uploadFail'))
        return
      }
      const cardRes = await uploadBusinessCard({
        imageUrl: resolveStoredFileUrl(up.data.path),
        name: card?.name ?? '',
        company: card?.company ?? '',
        title: card?.position ?? '',
        phone: card?.phone ?? '',
        email: card?.email ?? '',
      })
      if (cardRes.success) {
        appAlert(t('chat.toolOk'), t('businesscard.updated'))
        reload()
      } else {
        appAlert(t('home.pubTip'), t('businesscard.submitFail'))
      }
    } catch (e: unknown) {
      const detail = toFriendlyOr(e, typeof e === 'string' ? e : '')
      appAlert(
        t('home.pubTip'),
        detail.trim() ? toUserFriendlyMessage(e) : t('businesscard.customFail'),
      )
    }
  }

  const onSave = () => {
    setSaved(true)
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
    savedTimerRef.current = setTimeout(() => setSaved(false), 2000)
  }

  return (
    <SharedBusinessCardScreen
      t={t}
      card={card}
      loading={loading}
      error={error}
      saved={saved}
      onShare={onShare}
      onSave={onSave}
      onEdit={() => navigation.navigate('BusinessCardEdit', card?.id ? { id: card.id } : undefined)}
      onBack={() => navigation.goBack()}
      onCustomize={onCustomize}
      onShareWechat={onShareWechat}
      onShareMoments={onShareMoments}
      onRetry={reload}
      qrValue={card?.id ? buildSiteShareUrl(`/business-card/share/${card.id}`) : ''}
      renderQr={(value) => (
        <QRCode
          value={value}
          size={DISPLAY_GLYPH_SIZES.qrCanvas}
          color={rnCssLight.black}
          backgroundColor={rnCssLight.surfaceLight}
        />
      )}
      colorScheme={resolvedTheme}
    />
  )
}

/** 从 AuthUser 构造默认名片(用户尚未创建名片时的兜底) */
function buildDefaultCard(profile: AuthUser, tr: (key: string) => string): BusinessCardItem {
  return {
    id: '',
    name: profile.nickname || profile.username || tr('businesscard.unnamed'),
    avatar: resolveContentCoverUrl(profile.avatar) ?? undefined,
    position: '',
    company: '',
    phone: profile.phone ?? '',
    wechat: '',
    email: profile.email ?? '',
    location: '',
    bio: profile.bio ?? '',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
