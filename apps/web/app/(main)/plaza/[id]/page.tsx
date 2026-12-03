// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。

import type { Metadata } from 'next'
import { Suspense } from 'react'

import PageClient from './PageClient'

export const metadata: Metadata = {
  title: '需求详情 — AI需求广场 | 智汇 AI',
  description: '查看 AI 需求详情、预算、周期、发布人与联系方式。',
}

export function generateStaticParams() {
  return [{ id: '1' }]
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PageClient />
    </Suspense>
  )
}
