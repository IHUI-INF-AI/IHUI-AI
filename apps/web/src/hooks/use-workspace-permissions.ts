// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteWorkspacePermission,
  getWorkspacePermission,
  getWorkspacePermissionDefault,
  listAllWorkspacePermissions,
  setWorkspacePermission,
  setWorkspacePermissionDefault,
  type WorkspacePermission,
  type WorkspacePermissionMode,
} from '@ihui/api-client/endpoints/workspace'
import { useAuthStore } from '@/stores/auth'

/** 查询单个工作区权限 */
export function useWorkspacePermission(workspacePath: string | null) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return useQuery({
    queryKey: ['workspace', 'permission', workspacePath],
    queryFn: async () => {
      if (!workspacePath) return null
      const res = await getWorkspacePermission(workspacePath)
      if (!res.success) throw new Error(res.error)
      return res.data.permission
    },
    enabled: !!workspacePath && isAuthenticated,
  })
}

/** P3 3-3 权限继承:用户全局默认权限模式(工作区未显式配置时的回退值;未设置 = null) */
export function useWorkspacePermissionDefault(): WorkspacePermissionMode | null {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const query = useQuery({
    queryKey: ['workspace', 'permission-default'],
    queryFn: async () => {
      const res = await getWorkspacePermissionDefault()
      if (!res.success) throw new Error(res.error)
      return res.data.mode
    },
    // 未登录不发起请求,避免 401 控制台噪声(2026-10-14 控制台清零整改)
    enabled: isAuthenticated,
    staleTime: 60_000,
  })
  return query.data ?? null
}

/** P3 3-3 权限继承:设置用户全局默认权限模式 */
export function useSetWorkspacePermissionDefault() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (mode: WorkspacePermissionMode) => {
      const res = await setWorkspacePermissionDefault(mode)
      if (!res.success) throw new Error(res.error)
      return res.data.mode
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspace', 'permission-default'] })
    },
  })
}

/** 列出当前用户所有工作区权限 */
export function useAllWorkspacePermissions() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return useQuery({
    queryKey: ['workspace', 'permissions'],
    queryFn: async () => {
      const res = await listAllWorkspacePermissions()
      if (!res.success) throw new Error(res.error)
      return res.data.permissions
    },
    // 未登录不发起请求,避免 401 控制台噪声(2026-10-14 控制台清零整改)
    enabled: isAuthenticated,
  })
}

/** 设置/更新权限模式 */
export function useSetWorkspacePermission() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      workspacePath: string
      name: string
      techStack?: string
      mode: WorkspacePermissionMode
      initializeDefaults?: boolean
    }) => {
      const res = await setWorkspacePermission(input)
      if (!res.success) throw new Error(res.error)
      return res.data.permission
    },
    onSuccess: (perm: WorkspacePermission) => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permissions'] })
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permission', perm.workspacePath] })
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permission-rules'] })
    },
  })
}

/** 删除权限配置 */
export function useDeleteWorkspacePermission() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (workspacePath: string) => {
      const res = await deleteWorkspacePermission(workspacePath)
      return unwrapApiResult(res)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permissions'] })
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
