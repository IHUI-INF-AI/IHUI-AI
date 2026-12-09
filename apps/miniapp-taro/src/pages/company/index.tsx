// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect } from 'react'
import { Text, View } from '@tarojs/components'
import { setNavigationBarTitle } from '@tarojs/taro'

import { WEB_BASE_URL } from '@/constants/web-portal'
import ThemeRoot from '@/components/ThemeRoot'
import { navigateToWebView } from '@/utils/open-webview'

/**
 * 小程序「公司」一级入口（2026-12-09 李总定稿）。
 *
 * 为什么不是一张空白 WebView:小程序主包受微信 2MB 硬上限,不能把 Web 公司页的
 * 100 能力 / 559 页面目录整包塞进来。这里做真实原生落点:10 个部门卡 + 完整大厅入口,
 * 每个部门/大厅都跳真实 /company 页面(经 /pages/webview 的 SSO 通道),能力零丢失。
 */
const DEPARTMENTS = [
  { id: 'gm', name: '总经办', summary: '看经营、定方向、管制度。' },
  { id: 'edu', name: '教育部', summary: '课程、直播、考试、教务与家校。' },
  { id: 'content', name: '内容部', summary: '选题、创作、发布与社区运营。' },
  { id: 'marketing', name: '市场部', summary: '增长、品牌、市场洞察与线索。' },
  { id: 'sales', name: '销售部', summary: '订单、会员、权益、佣金与成交。' },
  { id: 'finance', name: '财务部', summary: '账套、收支、发票、订阅与申报。' },
  { id: 'hr', name: '人事行政部', summary: '员工自助、人事全周期与行政。' },
  { id: 'tech', name: '技术研发部', summary: '开发平台、AI 工程、知识检索与运维。' },
  { id: 'ops', name: '平台运营部', summary: '经营看板、内容审核、社区与发布。' },
  { id: 'cs', name: '客服与合规部', summary: '工单、售后、退款、风控与合规。' },
] as const

const cardStyle = {
  background: 'var(--color-surface-card, #ffffff)',
  border: '1px solid var(--color-border-light, #e8edf2)',
  borderRadius: '14px',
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
        <Text style={{ display: 'block', fontSize: '22px', fontWeight: 700 }}>我的公司</Text>
        <Text
          style={{
            display: 'block',
            marginTop: '6px',
            marginBottom: '16px',
            fontSize: '13px',
            lineHeight: 1.6,
            color: 'var(--color-text-secondary, #66727d)',
          }}
        >
          10 个部门 · 全公司能力入口 · 页面一个不删、URL 一个不改
        </Text>

        <View
          onClick={() => navigateToWebView(`${WEB_BASE_URL}/company`, '我的公司')}
          style={{
            background: 'var(--color-brand-accent-deep, #4a7a96)',
            color: '#fff',
            borderRadius: '14px',
            padding: '14px 16px',
            marginBottom: '16px',
            textAlign: 'center',
            fontSize: '15px',
            fontWeight: 600,
          }}
        >
          进入完整公司大厅
        </View>

        {DEPARTMENTS.map((department) => (
          <View
            key={department.id}
            onClick={() =>
              navigateToWebView(
                `${WEB_BASE_URL}/company/departments/${department.id}`,
                department.name,
              )
            }
            style={cardStyle}
          >
            <Text style={{ display: 'block', fontSize: '16px', fontWeight: 600 }}>
              {department.name}
            </Text>
            <Text
              style={{
                display: 'block',
                marginTop: '4px',
                fontSize: '12px',
                lineHeight: 1.6,
                color: 'var(--color-text-secondary, #66727d)',
              }}
            >
              {department.summary}
            </Text>
          </View>
        ))}
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
