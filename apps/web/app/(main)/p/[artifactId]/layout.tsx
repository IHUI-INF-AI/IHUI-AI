// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { Metadata } from 'next'

/** 项目页是用户私有内容,不进搜索索引;标题由页面内动态展示。 */
export const metadata: Metadata = {
  title: 'AI 页面',
  robots: { index: false, follow: false },
}

export default function ArtifactProjectLayout({ children }: { children: React.ReactNode }) {
  return children
}
