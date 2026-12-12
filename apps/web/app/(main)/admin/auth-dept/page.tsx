// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { Building2 } from 'lucide-react'

import { AuthGrantPage } from '@/components/admin/auth-grant'
import type { ExportColumn } from '@/lib/export-utils'

const EXPORT_COLS: ExportColumn[] = [
  { key: 'id', title: 'ID' },
  { key: 'userId', title: '用户ID' },
  { key: 'deptId', title: '部门ID' },
  { key: 'createdAt', title: '创建时间' },
]

export default function AuthDeptPage() {
  return (
    <AuthGrantPage
      namespace="adminAuthDept"
      queryKey="auth-dept"
      resource="/api/admin/auth-dept"
      perm="auth:auth_dept"
      valueKey="deptId"
      valueColKey="colDeptId"
      icon={Building2}
      exportCols={EXPORT_COLS}
    />
  )
}
