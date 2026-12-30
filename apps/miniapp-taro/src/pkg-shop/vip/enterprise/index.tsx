// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 企业版咨询（小程序原生宿主，对齐 RN `VipServiceScreen.tsx` 的 VipEnterpriseScreen）。
 * 同一份 `POST /api/vip/enterprise/lead` 询价表单；“专业服务”与“招募页”的询价入口都落到这里。
 */
import { useState } from 'react'
import Taro from '@tarojs/taro'
import { ScrollView, Text, View } from '@tarojs/components'
import { FocusInput as Input, FocusTextarea as Textarea } from '@/components/FocusField'
import { Button as SharedButton } from '@ihui/ui-native'

import { fetchApi } from '@ihui/api-client'
import { taroGeometry } from '@ihui/design-tokens'

import ThemeRoot from '@/components/ThemeRoot'
import LineIcon from '@/components/LineIcon'
import { useTt } from '@/i18n'

import './index.css'

export default function VipEnterprisePage() {
  const tt = useTt()
  const [company, setCompany] = useState('')
  const [contact, setContact] = useState('')
  const [way, setWay] = useState('')
  const [seats, setSeats] = useState('')
  const [needs, setNeeds] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')

  const submit = async () => {
    if (!company.trim() || !contact.trim() || !way.trim()) {
      setError(tt('vipService.requiredHint', '请先填写公司/团队名称、联系人和联系方式'))
      return
    }
    const seatsNumber = seats.trim() ? Number(seats.trim()) : undefined
    if (seatsNumber !== undefined && (!Number.isFinite(seatsNumber) || seatsNumber <= 0)) {
      setError(tt('vipService.seatsInvalid', '席位数量请填正整数'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await fetchApi<{ message?: string }>('/api/vip/enterprise/lead', {
        method: 'POST',
        body: JSON.stringify({
          companyName: company.trim(),
          contactName: contact.trim(),
          contactWay: way.trim(),
          seats: seatsNumber,
          needs: needs.trim() || undefined,
        }),
      })
      if (!res.success) throw new Error(res.error || 'submit failed')
      setDone(res.data?.message || tt('vipService.submitted', '已收到，我们会尽快联系你'))
    } catch {
      setError(tt('vipService.submitFailed', '提交失败，请稍后重试'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ThemeRoot>
      <ScrollView className="vip-enterprise-page" scrollY>
        <View className="vip-enterprise-body">
          <Text className="vip-enterprise-lead">
            {tt(
              'vipService.enterpriseLead',
              '告诉我们团队规模和需求，顾问会按席位给出企业版方案。',
            )}
          </Text>

          <View className="vip-enterprise-field">
            <Text className="vip-enterprise-label">
              {tt('vipService.company', '公司 / 团队名称')}
            </Text>
            <Input
              className="vip-enterprise-input"
              value={company}
              placeholder={tt('vipService.companyPlaceholder', '请输入公司或团队名称')}
              onInput={(e) => setCompany(e.detail.value)}
            />
          </View>
          <View className="vip-enterprise-field">
            <Text className="vip-enterprise-label">{tt('vipService.contact', '联系人')}</Text>
            <Input
              className="vip-enterprise-input"
              value={contact}
              placeholder={tt('vipService.contactPlaceholder', '怎么称呼您')}
              onInput={(e) => setContact(e.detail.value)}
            />
          </View>
          <View className="vip-enterprise-field">
            <Text className="vip-enterprise-label">{tt('vipService.way', '联系方式')}</Text>
            <Input
              className="vip-enterprise-input"
              value={way}
              placeholder={tt('vipService.wayPlaceholder', '手机号或工作邮箱')}
              onInput={(e) => setWay(e.detail.value)}
            />
          </View>
          <View className="vip-enterprise-field">
            <Text className="vip-enterprise-label">{tt('vipService.seats', '席位数量')}</Text>
            <Input
              className="vip-enterprise-input"
              type="number"
              value={seats}
              placeholder={tt('vipService.seatsPlaceholder', '选填，例如 20')}
              onInput={(e) => setSeats(e.detail.value)}
            />
          </View>
          <View className="vip-enterprise-field">
            <Text className="vip-enterprise-label">{tt('vipService.needs', '需求说明')}</Text>
            <Textarea
              className="vip-enterprise-textarea"
              value={needs}
              placeholder={tt('vipService.needsPlaceholder', '选填，例如使用场景、希望上线的时间')}
              maxlength={500}
              onInput={(e) => setNeeds(e.detail.value)}
            />
          </View>

          {error ? <Text className="vip-enterprise-error">{error}</Text> : null}
          {done ? (
            <View className="vip-enterprise-done">
              <Text className="vip-enterprise-done-text">{done}</Text>
              {/* back-label-exempt: 提交成功后的返回按钮，不是页头返回导航 */}
              <SharedButton
                size="lg"
                variant="secondary"
                hoverClass="opacity-60"
                className="w-full"
                onClick={() => {
                  if (Taro.getCurrentPages().length > 1) void Taro.navigateBack({ delta: 1 })
                  else void Taro.switchTab({ url: '/pages/index/index' })
                }}
              >
                <View
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 'var(--spacing-xs)',
                  }}
                >
                  <LineIcon
                    name="chevron-left"
                    size={taroGeometry.glyphSm}
                    color="var(--color-foreground)"
                  />
                  <Text className="text-sm text-foreground">{tt('common.back', '返回')}</Text>
                </View>
              </SharedButton>
            </View>
          ) : (
            <SharedButton
              size="lg"
              variant="default"
              hoverClass="opacity-60"
              className="w-full"
              disabled={busy}
              loading={busy}
              onClick={() => void submit()}
            >
              {busy ? tt('common.submitting', '提交中…') : tt('vipService.submit', '提交咨询')}
            </SharedButton>
          )}
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
