// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 角色权限点配置弹窗:列出全部权限点供勾选,保存时全量替换该角色的关联(PUT role-permissions)

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'

import { apiOrThrow as api } from '@/lib/api'

const PERMISSIONS_RESOURCE = '/api/admin/permissions'
const ROLE_PERMISSIONS_RESOURCE = '/api/admin/role-permissions'

interface Permission {
  id: string
  name: string
  displayName: string
  description?: string | null
}

interface PermissionListData {
  list: Permission[]
}

interface Props {
  roleId: string
  onClose: () => void
}

export function RolePermissionDialog({ roleId, onClose }: Props) {
  const qc = useQueryClient()
  const [selected, setSelected] = React.useState<Set<string>>(new Set())

  const permsQuery = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: () => api<PermissionListData>(PERMISSIONS_RESOURCE),
  })
  const rolePermsQuery = useQuery({
    queryKey: ['admin', 'role-permissions', roleId],
    queryFn: () => api<PermissionListData>(`${ROLE_PERMISSIONS_RESOURCE}?roleId=${roleId}`),
  })

  // 角色已挂权限加载完成后初始化勾选状态(组件按 roleId 重新挂载,无需处理状态复用)
  React.useEffect(() => {
    setSelected(new Set((rolePermsQuery.data?.list ?? []).map((p) => p.id)))
  }, [rolePermsQuery.data])

  const saveMut = useMutation({
    mutationFn: () =>
      api(ROLE_PERMISSIONS_RESOURCE, {
        method: 'PUT',
        body: JSON.stringify({ roleId, permissionIds: Array.from(selected) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'role-permissions'] })
      toast.success('权限配置已保存')
      onClose()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const list = permsQuery.data?.list ?? []
  const loading = permsQuery.isLoading || rolePermsQuery.isLoading

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>权限配置</DialogTitle>
          <DialogDescription>勾选该角色持有的权限点（角色 ID：{roleId}）</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="px-1 py-10 text-center text-body text-muted-foreground">
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
            加载中...
          </div>
        ) : list.length === 0 ? (
          <div className="px-1 py-10 text-center text-body text-muted-foreground">暂无权限点</div>
        ) : (
          <div className="space-y-2">
            {list.map((p) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-stroke-default p-3 hover:bg-muted/30"
              >
                <Checkbox
                  className="mt-0.5"
                  checked={selected.has(p.id)}
                  onCheckedChange={() => toggle(p.id)}
                />
                <div className="min-w-0">
                  <div className="text-body font-medium">
                    {p.displayName}
                    <span className="ml-2 font-mono text-label text-muted-foreground">
                      {p.name}
                    </span>
                  </div>
                  {p.description && (
                    <div className="mt-0.5 text-label text-muted-foreground">{p.description}</div>
                  )}
                </div>
              </label>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={saveMut.isPending}>
            取消
          </Button>
          <Button
            type="button"
            disabled={saveMut.isPending || loading}
            onClick={() => saveMut.mutate()}
          >
            {saveMut.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
