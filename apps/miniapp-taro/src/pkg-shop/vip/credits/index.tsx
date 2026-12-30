// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智汇值包（小程序原生宿主，对齐 RN `VipServiceScreen.tsx` 的 VipCreditsScreen）。
 * 商品目录与 RN 同一接口 `/api/monetization/catalog`（过滤 kind === 'credits'）。
 */
import { useCallback, useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { ScrollView, Text, View } from '@tarojs/components'
import { Button as SharedButton } from '@ihui/ui-native'

import { fetchApi } from '@ihui/api-client'
import { formatPrice } from '@ihui/shared/utils/format'

import ThemeRoot from '@/components/ThemeRoot'
import { useTt } from '@/i18n'

import '../service.css'

interface CreditProduct {
  id: string
  name: string
  kind?: string
  priceCents: number
  pointsIncluded?: number
  promise: string
  deliverables?: string[]
  badge?: string
}

export default function VipCreditsPage() {
  const tt = useTt()
  const [products, setProducts] = useState<CreditProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<{ products?: CreditProduct[] }>('/api/monetization/catalog')
      if (!res.success) throw new Error(res.error || 'load failed')
      setProducts((res.data?.products ?? []).filter((p) => p.kind === 'credits'))
    } catch {
      setProducts([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <ThemeRoot>
      <ScrollView className="vip-service-page" scrollY>
        <View className="vip-service-body">
          {loading ? (
            <Text className="vip-service-hint">{tt('common.loading', '加载中…')}</Text>
          ) : error ? (
            <View className="vip-service-card">
              <Text className="vip-service-meta">{tt('common.loadFailed', '加载失败')}</Text>
              <SharedButton
                size="auto"
                variant="bare"
                hoverClass="opacity-60"
                className="vip-service-secondary"
                onClick={() => void load()}
              >
                {tt('common.retry', '重试')}
              </SharedButton>
            </View>
          ) : products.length === 0 ? (
            <Text className="vip-service-hint">
              {tt('common.empty', '暂时没有可购买的智汇值包')}
            </Text>
          ) : (
            <>
              {products.map((p) => (
                <View key={p.id} className="vip-service-card">
                  <View className="vip-service-card-head">
                    <Text className="vip-service-card-title">{p.name}</Text>
                    {p.badge ? <Text className="vip-service-badge">{p.badge}</Text> : null}
                  </View>
                  <Text className="vip-service-price">¥{formatPrice(p.priceCents)}</Text>
                  {p.pointsIncluded ? (
                    <Text className="vip-service-meta">
                      {tt('vipService.points', '含智汇值')} {p.pointsIncluded}
                    </Text>
                  ) : null}
                  <Text className="vip-service-meta">{p.promise}</Text>
                  {(p.deliverables ?? []).map((d) => (
                    <Text key={d} className="vip-service-meta">
                      · {d}
                    </Text>
                  ))}
                </View>
              ))}
              <Text className="vip-service-hint">
                {tt('vipService.buyHint', '如需购买，可在「充值」或「会员中心」完成。')}
              </Text>
              <View className="vip-service-row">
                <SharedButton
                  size="auto"
                  variant="bare"
                  hoverClass="opacity-60"
                  className="vip-service-primary"
                  onClick={() => void Taro.navigateTo({ url: '/pkg-shop/pay/index' })}
                >
                  {tt('vipService.goRecharge', '去充值')}
                </SharedButton>
                <SharedButton
                  size="auto"
                  variant="bare"
                  hoverClass="opacity-60"
                  className="vip-service-secondary"
                  onClick={() => void Taro.navigateTo({ url: '/pkg-shop/vip/index' })}
                >
                  {tt('vipService.goVip', '会员中心')}
                </SharedButton>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
