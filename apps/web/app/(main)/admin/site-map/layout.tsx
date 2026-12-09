// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '全站页面索引 · 管理后台',
  description: 'IHUI 全站页面只读索引：按路径深度与业务桶查找已有页面，链接全部指回原页面。',
}

export default function AdminSiteMapLayout({ children }: { children: React.ReactNode }) {
  return children
}
