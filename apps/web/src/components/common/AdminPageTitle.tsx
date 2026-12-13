// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * 后台页面标题唯一实现（2026-12-13 二次收敛）。
 *
 * 此前 236 个后台页各写一份 `<h1 className="... page-title">`，图标尺寸、
 * 图标与文字间距、换行行为散落在每个 page.tsx。本组件只负责标题本身，
 * 右侧动作与副标题仍由 AdminPageHeader / 页面组合，避免把详情页、弹窗标题
 * 强行套进列表页骨架。
 */
export function AdminPageTitle({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h1 className={cn('page-title', className)} {...props}>
      {children}
    </h1>
  )
}

export default AdminPageTitle
