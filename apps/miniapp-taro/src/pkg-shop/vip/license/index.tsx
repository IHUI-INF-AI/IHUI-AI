// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 授权与使用范围说明（小程序原生宿主，对齐 RN `VipLicenseScreen.tsx`）。
 * 静态条款页，不取业务数据，不走 WebView。
 */
import Taro from '@tarojs/taro'
import { ScrollView, Text, View } from '@tarojs/components'
import { Button as SharedButton } from '@ihui/ui-native'

import ThemeRoot from '@/components/ThemeRoot'

import '../service.css'

const SECTIONS = [
  {
    title: '免费版：个人学习与非商业使用',
    bullets: [
      '可以：自己学习、试用、做个人账号的非营利展示。',
      '不可以：把产出直接卖给客户、用于收费代运营、或作为付费产品的一部分。',
      '需要商用：升级任意付费订阅即可，不必额外签合同。',
    ],
  },
  {
    title: '付费订阅：订阅期内可商用',
    bullets: [
      '创作者版 / 专业版 / 企业版：订阅有效期内授予商业使用权。',
      '可商用范围：自己运营的账号、为客户代运营的项目、对外接单交付的内容。',
      '已交付的内容：订阅到期后仍可继续使用，不因停订而失效。',
      '内容代做包：交付成品使用权归客户，IHUI 仅保留匿名案例展示权。',
    ],
  },
  {
    title: '任何版本都禁止',
    bullets: [
      '转售、出租、共享账号，或把模型能力包装成自己的产品再卖。',
      '批量爬取、绕过限额、攻击服务，或用于违法与侵权内容。',
      '用 AI 产出冒充真人经历、资质或新闻事实对外发布。',
    ],
  },
]

export default function VipLicensePage() {
  return (
    <ThemeRoot>
      <ScrollView className="vip-service-page" scrollY>
        <View className="vip-service-body">
          <Text className="vip-service-lead">
            这份说明回答一个具体问题：您用 IHUI AI 产出的内容，能不能拿去赚钱。
          </Text>
          <Text className="vip-service-meta">最后更新：2026-12-14</Text>

          {SECTIONS.map((section) => (
            <View key={section.title} className="vip-service-card">
              <Text className="vip-service-card-title">{section.title}</Text>
              {section.bullets.map((line) => (
                <Text key={line} className="vip-service-meta">
                  · {line}
                </Text>
              ))}
            </View>
          ))}

          <View className="vip-service-card">
            <Text className="vip-service-card-title">退款与发票</Text>
            <Text className="vip-service-meta">
              退款规则见「退款说明」；需要发票请用下单手机号联系客服，按实付金额开具。
            </Text>
            <Text className="vip-service-meta">
              AI 产出需要您自行核对事实与合规；因未核对造成的损失由使用者承担。
            </Text>
          </View>

          <SharedButton
            size="auto"
            variant="bare"
            hoverClass="opacity-60"
            className="vip-service-secondary"
            onClick={() => void Taro.navigateTo({ url: '/pkg-shop/vip/refund/index' })}
          >
            查看退款说明
          </SharedButton>
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
