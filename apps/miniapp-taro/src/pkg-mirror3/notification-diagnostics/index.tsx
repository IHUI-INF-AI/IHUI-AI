// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// RN NotificationDiagnostics 是 Android 原生通知通道/电池优化自检；
// 小程序通知走平台订阅消息，本页按同一信息结构改做可达性自检与授权/跳转入口。
import { useCallback, useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { Text, View } from '@tarojs/components'
import { Button as SharedButton } from '@ihui/ui-native'
import ThemeRoot from '@/components/ThemeRoot'
import { get } from '@/utils/api-bridge'
import { logger } from '@/utils/logger'
import { requestPushSubscription } from '@/utils/push-init'

interface ProviderInfo {
  provider?: string
  fcm?: boolean
  vendor?: Record<string, boolean>
}

function statusTone(ok: boolean): 'ok' | 'bad' {
  return ok ? 'ok' : 'bad'
}

export default function Page() {
  const [provider, setProvider] = useState<ProviderInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await get<ProviderInfo>('/push/provider').catch(() => null)
      if (data) setProvider(data)
    } catch (err: unknown) {
      logger.warn('notification-diagnostics', 'load-provider-fail', String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const onSubscribe = useCallback(async () => {
    setMessage('')
    const accepted = await requestPushSubscription()
    setMessage(
      accepted
        ? '已同意消息订阅；一次性订阅消耗后需再次点击授权。'
        : '未开启订阅，或当前未配置推送模板，可稍后重试。',
    )
  }, [])

  const onOpenSetting = useCallback(() => {
    Taro.openSetting({})
  }, [])

  const vendorEnabled = provider?.vendor
    ? Object.entries(provider.vendor)
        .filter(([, value]) => value)
        .map(([key]) => key)
    : []

  return (
    <ThemeRoot className="min-h-screen bg-background">
      <View className="p-lg space-y-lg">
        <Text className="text-title text-foreground">通知可达性自检</Text>

        <View className="card p-lg space-y-sm">
          <Text className="text-title text-foreground">本机状态</Text>
          <View className="flex justify-between">
            <Text className="text-muted-foreground">通知通道</Text>
            <Text className="text-foreground">平台订阅消息</Text>
          </View>
          <View className="flex justify-between">
            <Text className="text-muted-foreground">自检方式</Text>
            <Text className="text-foreground">小程序订阅授权</Text>
          </View>
          <Text className="text-caption text-muted-foreground">
            小程序通知由宿主平台统一管理，授权与模板时效以平台规则为准；系统通知开关请到宿主设置中查看。
          </Text>
        </View>

        <View className="card p-lg space-y-sm">
          <Text className="text-title text-foreground">服务端通道</Text>
          <View className="flex justify-between">
            <Text className="text-muted-foreground">当前通道</Text>
            <Text
              className={
                provider?.provider && provider.provider !== 'stub' ? 'text-success' : 'text-danger'
              }
            >
              {loading ? '读取中…' : (provider?.provider ?? '未获取')}
            </Text>
          </View>
          <View className="flex justify-between">
            <Text className="text-muted-foreground">FCM</Text>
            <Text className={provider?.fcm ? 'text-success' : 'text-danger'}>
              {provider?.fcm ? '已配置' : '未配置'}
            </Text>
          </View>
          <View className="flex justify-between">
            <Text className="text-muted-foreground">厂商通道</Text>
            <Text className={vendorEnabled.length > 0 ? 'text-success' : 'text-danger'}>
              {vendorEnabled.length > 0 ? vendorEnabled.join(' / ') : '未接入'}
            </Text>
          </View>
        </View>

        <View className="card p-lg space-y-sm">
          <Text className="text-title text-foreground">一键处理</Text>
          <SharedButton
            size="default"
            variant="ghost"
            hoverClass="opacity-60"
            className="w-full"
            onClick={() => void onSubscribe()}
          >
            授权订阅消息
          </SharedButton>
          <SharedButton
            size="default"
            variant="ghost"
            hoverClass="opacity-60"
            className="w-full"
            onClick={onOpenSetting}
          >
            打开小程序设置
          </SharedButton>
          <SharedButton
            size="default"
            variant="ghost"
            hoverClass="opacity-60"
            className="w-full"
            onClick={() => void Taro.navigateTo({ url: '/pages/setting/notification' })}
          >
            通知偏好设置
          </SharedButton>
          {message ? <Text className="text-body-sm text-muted-foreground">{message}</Text> : null}
        </View>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
