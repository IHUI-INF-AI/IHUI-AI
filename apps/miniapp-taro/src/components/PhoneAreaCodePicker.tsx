// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, type TtFn } from '@/i18n'
import { PHONE_AREA_CODES, type PhoneAreaCodeKey } from '@ihui/types'
import { View, Text, ScrollView } from '@tarojs/components'
import { useState, type ReactElement } from 'react'
import { Button } from '@ihui/ui-native'
import { rpx } from '@/utils/rpx'

/**
 * 手机区号选择器共享组件 — 对齐 zhs_app-ZZ login.vue 的 xiaicc + nation-box
 * 6 国下拉(+86/+1/+886/+852/+82/+81),下拉背景 linear-gradient(180deg, #EEF4FF 0%, #409EFF 100%)
 * 用 Fragment 渲染 xiaicc + nation-box 兄弟节点,避免 nation-box 点击冒泡到 xiaicc 的 toggle
 * 样式由各页面 CSS 定义 .xiaicc / .nation-box 等类名(支持各页差异)
 */

interface PhoneAreaCodePickerProps {
  /** 当前区号,如 "+86" */
  value: string
  /** 选择区号回调 */
  onChange: (code: string) => void
  /** 父级输入框是否聚焦(影响右边框颜色) */
  focused?: boolean
}

interface NationItem {
  title: string
  content: string
  id: number
}

const NATION_META: Record<PhoneAreaCodeKey, { titleKey: string; fallback: string }> = {
  cn: { titleKey: 'PhoneAreaCodePicker.d1', fallback: '中国' },
  us: { titleKey: 'legal.supportedRegions.regionUS', fallback: '美国' },
  tw: { titleKey: 'legal.supportedRegions.regionTaiwan', fallback: '台湾' },
  hk: { titleKey: 'legal.supportedRegions.regionHongKong', fallback: '香港' },
  mo: { titleKey: 'loginCountry.mo', fallback: '中国澳门' },
  kr: { titleKey: 'legal.supportedRegions.regionKorea', fallback: '韩国' },
  jp: { titleKey: 'legal.supportedRegions.regionJapan', fallback: '日本' },
}

const NATION_DATA = (tt: TtFn): NationItem[] =>
  PHONE_AREA_CODES.filter((item) => item.key !== 'mo').map((item) => {
    const meta = NATION_META[item.key]
    return { title: tt(meta.titleKey, meta.fallback), content: item.dialCode, id: item.id }
  })

export default function PhoneAreaCodePicker({
  value,
  onChange,
  focused = false,
}: PhoneAreaCodePickerProps): ReactElement {
  const tt = useTt()
  const [nationShow, setNationShow] = useState(false)

  function selectnati(code: string): void {
    onChange(code)
    setNationShow(false)
  }

  return (
    <>
      <Button
        variant="bare"
        className={`xiaicc ${focused ? 'xiaicc-focused' : ''}`}
        onClick={() => setNationShow((v) => !v)}
        hoverClass="opacity-60"
      >
        <Text className="input-area-code">{value}</Text>
        <View className="xiaicc-img" />
      </Button>
      {nationShow ? (
        <View className="nation-box" catchMove>
          <View className="nation-boo">
            <ScrollView scrollY style={{ height: `${rpx(280)}` }}>
              {NATION_DATA(tt).map((item) => (
                <View className="nationInfo" key={item.id}>
                  <Button
                    variant="bare"
                    className="nation-info1"
                    onClick={() => selectnati(item.content)}
                    hoverClass="opacity-60"
                  >
                    <Text className="nation-name">{item.title}</Text>
                    <Text className="nation-code">{item.content}</Text>
                  </Button>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      ) : null}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
