// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'
import { BackButton } from './BackButton'
import { PageContainer } from './PageContainer'

/**
 * 后台页面统一外壳（2026-12-13 收敛）。
 *
 * 全站 200+ 个后台页此前各自复制 `space-y-4 px-4 py-4 + <BackButton />` 三件套，
 * 留白、返回键位置和后续改版点散落在每个 page.tsx。本组件把这段壳收成唯一实现：
 * 留白交给既有的 PageContainer，返回键只由这里渲染，页面本身只关心业务内容。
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
    <PageContainer data-admin-page className={cn('space-y-4', className)}>
      <BackButton />
      {children}
    </PageContainer>
  )
}

export default AdminPageContainer
