// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'

import { PageShell } from './PageShell'

/**
 * 后台页面统一外壳（2026-12-13 收敛）。
 *
 * 全站 200+ 个后台页此前各自复制 `space-y-4 px-4 py-4 + <BackButton />` 三件套，
 * 留白、返回键位置和后续改版点散落在每个 page.tsx。本组件只保留后台语义，
 * 具体外壳复用 PageShell，避免后台与业务页各养一套。
 *
 * 用法：
 *   <AdminPageContainer>…页面标题、筛选、表格、弹窗…</AdminPageContainer>
 */
export function AdminPageContainer({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <PageShell adminSurface className={className}>
      {children}
    </PageShell>
  )
}

export default AdminPageContainer
