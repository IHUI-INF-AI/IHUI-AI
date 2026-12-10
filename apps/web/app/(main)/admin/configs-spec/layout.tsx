// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// [IHUI-AI-PROVENANCE]: 本文件为 IHUI-AI 原创代码，未经授权不得移除本声明。

import { notFound } from 'next/navigation'

/**
 * 配置演示页是早期 POC,不属于生产后台功能。
 * 开发环境保留用于验证 spec 渲染,生产环境直接 404,不再暴露给管理员。
 */
export default function ConfigsSpecLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound()
  return <>{children}</>
}
