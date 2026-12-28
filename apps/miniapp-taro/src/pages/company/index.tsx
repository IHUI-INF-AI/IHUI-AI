// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { setNavigationBarTitle } from '@tarojs/taro'

import { COMPANY_DEPARTMENT_META } from '@ihui/shared/constants'
import { FONT_WEIGHTS, RADIUS_CSS_PX, taroType } from '@ihui/design-tokens'

import { WEB_BASE_URL } from '@/constants/web-portal'
import ThemeRoot from '@/components/ThemeRoot'
import { navigateToWebView } from '@/utils/open-webview'
import { Button } from '@ihui/ui-native'

/**
 * 小程序「公司」一级入口（2026-12-09 李总定稿）。
 *
 * 为什么不是一张空白 WebView:小程序主包受微信 2MB 硬上限,不能把 Web 公司页的
 * 100 能力 / 559 页面目录整包塞进来。这里做真实原生落点:10 个部门卡(2026-12-23 起
 * 直达壳承载部门页,与 RN CompanyDepartmentScreen 同源)+ 完整大厅入口(经 /pages/webview
 * 的 SSO 通道),能力零丢失。
 */
// 部门名称/摘要/短摘要统一取自 @ihui/shared/constants，手机端不再维护第二份副本。
const DEPARTMENTS = COMPANY_DEPARTMENT_META

const cardStyle = {
  background: 'var(--color-surface-card, #ffffff)',
  border: '2rpx solid var(--color-line-container)',
  borderRadius: RADIUS_CSS_PX.xl,
  padding: '14px 16px',
  marginBottom: '10px',
} as const

export default function CompanyPage() {
  useEffect(() => {
    setNavigationBarTitle({ title: '我的公司' })
  }, [])

  return (
    <ThemeRoot>
      <View
        style={{
          minHeight: '100vh',
          boxSizing: 'border-box',
          padding: '20px 16px 110px',
          background: 'var(--color-bg, #f7f9fb)',
          color: 'var(--color-text-primary, #1f2933)',
        }}
      >
        <Text
          style={{
            display: 'block',
            fontSize: taroType.headline.fontSize,
            fontWeight: FONT_WEIGHTS.bold,
          }}
        >
          我的公司
        </Text>
        <Text
          style={{
            display: 'block',
            marginTop: '6px',
            marginBottom: '16px',
            fontSize: taroType.bodySm.fontSize,
            lineHeight: 1.6,
            color: 'var(--color-text-secondary, #66727d)',
          }}
        >
          {COMPANY_DEPARTMENT_META.length} 个部门 · 全公司能力入口 · 原有页面与入口全部保留
        </Text>

        <Button
          variant="bare"
          className="justify-center"
          onClick={() => navigateToWebView(`${WEB_BASE_URL}/company`, '我的公司')}
          style={{
            background: 'var(--color-brand-accent-deep, #4a7a96)',
            color: '#fff',
            borderRadius: RADIUS_CSS_PX.xl,
            padding: '14px 16px',
            marginBottom: '16px',
            textAlign: 'center',
            fontSize: taroType.strong.fontSize,
            fontWeight: FONT_WEIGHTS.semibold,
          }}
        >
          进入完整公司大厅
        </Button>

        {DEPARTMENTS.map((department) => (
          <Button
            variant="bare"
            className="flex-col items-stretch justify-start"
            key={department.id}
            onClick={() =>
              void Taro.navigateTo({
                url: `/pages/distribution/company-department/index?deptId=${encodeURIComponent(department.id)}`,
              })
            }
            style={cardStyle}
          >
            <Text
              style={{
                display: 'block',
                fontSize: taroType.title.fontSize,
                fontWeight: FONT_WEIGHTS.semibold,
              }}
            >
              {department.name}
            </Text>
            <Text
              style={{
                display: 'block',
                marginTop: '4px',
                fontSize: taroType.label.fontSize,
                lineHeight: 1.6,
                color: 'var(--color-text-secondary, #66727d)',
              }}
            >
              {department.cardSummary}
            </Text>
          </Button>
        ))}
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
