// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 退款与发票说明（小程序原生宿主，对齐 RN `VipServiceScreen.tsx` 的 VipRefundScreen）。
 * 静态条款页，词条与 RN/Web 同一份 `refundPolicy` 命名空间。
 */
import Taro from '@tarojs/taro'
import { ScrollView, Text, View } from '@tarojs/components'
import { Button as SharedButton } from '@ihui/ui-native'

import ThemeRoot from '@/components/ThemeRoot'
import { useTt } from '@/i18n'

import '../service.css'

const REFUND_SECTIONS = [
  ['refundPolicy.sec1', ['s1b1', 's1b2', 's1b3', 's1b4']],
  ['refundPolicy.sec2', ['s2b1', 's2b2', 's2b3']],
  ['refundPolicy.sec3', ['s3b1', 's3b2']],
  ['refundPolicy.sec4', ['s4b1', 's4b2']],
  ['refundPolicy.invoice', ['invB1', 'invB2', 'invB3', 'invB4']],
] as const

export default function VipRefundPage() {
  const tt = useTt()

  return (
    <ThemeRoot>
      <ScrollView className="vip-service-page" scrollY>
        <View className="vip-service-body">
          <Text className="vip-service-lead">
            {tt('refundPolicy.intro', '这份说明长期有效，适用于本站所有会员、智汇值包与代做服务。')}
          </Text>
          {REFUND_SECTIONS.map(([section, bullets]) => (
            <View key={section} className="vip-service-card">
              <Text className="vip-service-card-title">{tt(section, section)}</Text>
              {bullets.map((b) => (
                <Text key={b} className="vip-service-meta">
                  · {tt(`refundPolicy.${b}`, b)}
                </Text>
              ))}
            </View>
          ))}
          <Text className="vip-service-meta">
            {tt('refundPolicy.contactBefore', '如有疑问请联系：')} 502319984@qq.com
            {tt('refundPolicy.contactAfter', '')}
          </Text>
          <SharedButton
            size="auto"
            variant="bare"
            hoverClass="opacity-60"
            className="vip-service-secondary"
            onClick={() => void Taro.navigateTo({ url: '/pkg-shop/vip/license/index' })}
          >
            {tt('vipService.licenseLink', '授权与使用范围说明')}
          </SharedButton>
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
