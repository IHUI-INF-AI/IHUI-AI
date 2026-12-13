// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * 后台原生表格唯一实现（2026-12-13 二次收敛）。
 *
 * 此前 184 张后台表格各自写 `<table className="...">`，再由 147 个文件手工补
 * `admin-table` 类；一次并发合并就把这些类全部冲掉。现在标签本身收敛到本组件，
 * 视觉层由 admin-table.css 的 token 统一提供，页面不再手写表头字重、行分隔线、
 * 行悬停底色与单元格垂直对齐。
 */
export function AdminTable({
  className,
  children,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <table className={cn('admin-table w-full text-body', className)} {...props}>
      {children}
    </table>
  )
}

export default AdminTable
