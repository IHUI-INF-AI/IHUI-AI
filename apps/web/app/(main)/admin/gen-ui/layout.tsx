// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// [IHUI-AI-PROVENANCE]: 本文件为 IHUI-AI 原创代码，未经授权不得移除本声明。

import { notFound } from 'next/navigation'

/**
 * 低代码 spec 管理台是内部 POC 工具,不属于生产后台功能。
 * 开发环境保留用于生成/预览页面,生产环境直接 404,避免内部工具混入正式后台。
 */
export default function GenUiLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound()
  return <>{children}</>
}
