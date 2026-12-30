// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rpx } from '@/utils/rpx'
import { aizhsUrl } from '@/constants/icon-urls'
import { useI18n } from '@/i18n'
import { logger } from '@/utils/logger'
import { View, Text, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState, useCallback, useMemo } from 'react'
import { getContact } from '@/api'
const telIcon = aizhsUrl('remote-images/tel_icon.png')
const qqIcon = aizhsUrl('remote-images/QQ.svg')
const wxIcon = aizhsUrl('remote-images/wx.svg')
const gongsiIcon = aizhsUrl('remote-images/gongsi.png')
const sandMsgIcon = aizhsUrl('remote-images/sand_msg.png')
import ThemeRoot from '@/components/ThemeRoot'
import EmptyState from '@/components/EmptyState'
import { onToast } from '@/host/on-toast'
import { Button as SharedButton } from '@ihui/ui-native'

function isImagePath(s: string): boolean {
  return /^(https?:)?\/\//.test(s) || s.startsWith('/') || s.startsWith('data:')
}

interface ContactInfo {
  phone: string
  email: string
  address: string
  qq?: string
  wechat?: string
}

interface ContactItem {
  key: string
  icon: string
  label: string
  value: string
  actionType: 'call' | 'copy'
}

export default function ContactPage() {
  const { t } = useI18n()
  const tt = useCallback(
    (k: string, fb: string) => {
      const v = t(k)
      return v === k ? fb : v
    },
    [t],
  )
  const [info, setInfo] = useState<ContactInfo>({ phone: '', email: '', address: '' })

  const load = useCallback(async () => {
    try {
      setInfo(await getContact())
    } catch (e) {
      logger.error('about/contact', '获取联系方式', e)
      onToast(tt('common.failed', '加载失败'), { kind: 'error' })
    }
  }, [tt])

  const call = useCallback(
    (phone: string) => {
      if (!phone) {
        onToast(tt('about.contact.noPhone', '暂无电话'), { kind: 'error' })
        return
      }
      Taro.makePhoneCall({ phoneNumber: phone })
    },
    [tt],
  )

  const copy = useCallback(
    (text: string, label: string) => {
      if (!text) {
        onToast(tt('about.contact.empty', '内容为空'), { kind: 'error' })
        return
      }
      Taro.setClipboardData({
        data: text,
        success: () => {
          onToast(`${label}${tt('about.contact.copied', '已复制')}`, { kind: 'info' })
        },
      })
    },
    [tt],
  )

  const openLocation = useCallback(
    (address: string) => {
      if (!address) return
      Taro.setClipboardData({
        data: address,
        success: () => {
          onToast(tt('about.contact.addressCopied', '地址已复制'), { kind: 'info' })
        },
      })
    },
    [tt],
  )

  const contactItems = useMemo<ContactItem[]>(() => {
    const items: ContactItem[] = [
      {
        key: 'phone',
        icon: telIcon,
        label: tt('about.contact.phone', '电话'),
        value: info.phone,
        actionType: 'call',
      },
      {
        key: 'email',
        icon: sandMsgIcon,
        label: tt('about.contact.email', '邮箱'),
        value: info.email,
        actionType: 'copy',
      },
      {
        key: 'qq',
        icon: qqIcon,
        label: tt('about.contact.qq', 'QQ'),
        value: info.qq || '',
        actionType: 'copy',
      },
      {
        key: 'wechat',
        icon: wxIcon,
        label: tt('about.contact.wechat', '微信'),
        value: info.wechat || '',
        actionType: 'copy',
      },
    ]
    return items.filter((item) => item.value)
  }, [info, tt])

  useDidShow(() => load())

  return (
    <ThemeRoot>
      <View className="min-h-screen bg-background px-[28rpx] pt-[28rpx] pb-[64rpx]">
        <View className="pt-[32rpx] px-[8rpx] pb-[32rpx] text-center">
          <Text className="block text-heading font-bold text-foreground">
            {tt('about.contact.title', '联系我们')}
          </Text>
          <Text className="block text-body text-muted-foreground mt-[12rpx]">
            {tt('about.contact.headerSub', '我们随时为您提供帮助')}
          </Text>
        </View>

        {contactItems.length > 0 ? (
          <View className="bg-card rounded-lg overflow-hidden mb-[24rpx]">
            {contactItems.map((item, idx) => (
              <SharedButton
                size="auto"
                variant="ghost"

                key={item.key}
                className={`flex items-center p-[28rpx]${idx > 0 ? ' mt-[16rpx]' : ''}`}
                onClick={() =>
                  item.actionType === 'call' ? call(item.value) : copy(item.value, item.label)
                }
                hoverClass="opacity-60"
              >
                {isImagePath(item.icon) ? (
                  <Image
                    src={item.icon}
                    className="w-[40rpx] h-[40rpx] flex-shrink-0"
                    mode="aspectFit"
                  />
                ) : (
                  <Text className="text-heading flex-shrink-0">{item.icon}</Text>
                )}
                <View className="flex-1 ml-[24rpx] mr-[16rpx]">
                  <Text className="block text-caption text-[var(--color-text-tertiary)]">
                    {item.label}
                  </Text>
                  <Text className="block text-body text-foreground mt-[4rpx] break-all">
                    {item.value}
                  </Text>
                </View>
                <Text className="text-body text-primary flex-shrink-0">
                  {item.actionType === 'call'
                    ? tt('about.contact.callBtn', '拨打')
                    : tt('about.contact.copyBtn', '复制')}
                </Text>
              </SharedButton>
            ))}
          </View>
        ) : (
          <EmptyState
            text={tt('about.contact.emptyList', '暂无联系方式')}
            aiPrompt="联系我们页没有加载出任何联系方式，帮我看看还能通过什么渠道联系智汇AI，或者帮我起草一条留言"
          />
        )}

        {info.address ? (
          <View className="bg-card rounded-lg overflow-hidden mb-[24rpx]">
            <SharedButton
              size="auto"
              variant="ghost"

              className="flex items-center p-[28rpx]"
              onClick={() => openLocation(info.address)}
              hoverClass="opacity-60"
            >
              <Image
                src={gongsiIcon}
                className="w-[40rpx] h-[40rpx] flex-shrink-0"
                mode="aspectFit"
              />
              <View className="flex-1 ml-[24rpx] mr-[16rpx]">
                <Text className="block text-caption text-[var(--color-text-tertiary)]">
                  {tt('about.contact.address', '地址')}
                </Text>
                <Text className="block text-body text-foreground mt-[4rpx] break-all">
                  {info.address}
                </Text>
              </View>
              <Text className="text-body text-primary flex-shrink-0">
                {tt('about.contact.copyBtn', '复制')}
              </Text>
            </SharedButton>
          </View>
        ) : null}

        <View className="bg-card rounded-lg overflow-hidden mb-[24rpx]">
          <View className="flex justify-between items-center py-[28rpx] px-[28rpx]">
            <Text className="text-body text-[var(--color-text-medium)]">
              {tt('about.contact.workTimeLabel', '工作时间')}
            </Text>
            <Text className="text-body text-[var(--color-text-tertiary)] text-right">
              {tt('about.contact.workTime', '周一至周五 9:00-18:00')}
            </Text>
          </View>
          <View className="flex justify-between items-center py-[28rpx] px-[28rpx] mt-[16rpx]">
            <Text className="text-body text-[var(--color-text-medium)]">
              {tt('about.contact.responseLabel', '响应时间')}
            </Text>
            <Text className="text-body text-[var(--color-text-tertiary)] text-right">
              {tt('about.contact.responseTime', '工作日内 24 小时内回复')}
            </Text>
          </View>
        </View>

        {info.phone ? (
          <View className="pt-[16rpx] pb-[16rpx]">
            <SharedButton
              size="auto"
              variant="bare"
              hoverClass="opacity-60"
              className="w-full bg-primary text-[var(--color-primary-foreground)] text-title font-semibold rounded-md m-none border-line-container after:border-0"
              onClick={() => call(info.phone)}
              style={{ height: rpx(80), lineHeight: rpx(80) }}
            >
              {tt('about.contact.callNow', '立即拨打客服')}
            </SharedButton>
          </View>
        ) : null}

        <View className="text-center pt-[16rpx]">
          <Text className="text-caption text-[var(--color-text-tertiary)]">
            {tt('about.contact.footer', '感谢您选择智汇 AI')}
          </Text>
        </View>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
