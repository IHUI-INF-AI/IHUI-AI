import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: '汇率参考与换算 · IHUI AI',
  description:
    '查询 25 个法币与 USDT 的参考汇率，支持金额换算、交叉汇率、7 至 365 天历史走势与分享链接；仅作参考，不构成交易报价。',
  alternates: {
    canonical: '/tools/exchange-rates',
  },
}

export default function ExchangeRatesLayout({ children }: { children: ReactNode }) {
  return children
}
