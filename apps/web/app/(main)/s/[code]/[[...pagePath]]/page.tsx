// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 生成式应用公开页路由占位：仍需登录，工作区由全局壳内的 GenAppWorkspaceHost 接管。

import type { Metadata } from 'next'

/**
 * 公开页默认不被搜索引擎收录(架构 9.1/15.2 的默认决策):
 * 公开页是“登录后可见”的平台内页面,不是匿名互联网页面;需要 SEO 时
 * 创建者再单独开启免登录摘要页,由摘要页承担收录。
 */
export const metadata: Metadata = {
  title: '应用 · 智汇AI',
  robots: { index: false, follow: false, nocache: true },
}

export default function GenAppPublicRoutePage() {
  return null
}
