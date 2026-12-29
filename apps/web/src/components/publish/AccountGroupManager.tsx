// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 账号分组管理组件(2026-08-01 新增)。
 *
 * 功能:
 * - 列出所有分组(含成员数)
 * - 创建 / 编辑 / 删除分组
 * - 添加账号到分组(从账号列表勾选)
 * - 从分组移除账号
 * - 查看 分组成员列表
 *
 * AGENTS.md §4:rounded-lg / 无分割线 / subtle 配色 / 禁渐变遮罩
 * AGENTS.md §3:禁 any,精确类型
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { Plus, Pencil, Users, ChevronRight, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import { cn } from '@/lib/utils'
import { splitDisplayNameParts } from '@/lib/publish/display-name'
import {
  listPublishGroups,
  createPublishGroup,
  updatePublishGroup,
  deletePublishGroup,
  addToPublishGroup,
  removeFromPublishGroup,
  listPublishGroupMembers,
  type PublishAccountGroup,
} from '@ihui/api-client'
import { useToast } from '@/hooks/use-toast'
import type { PublishAccount } from '@/hooks/use-publish-accounts'
import { PlatformIcon } from './platform-icon'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface AccountGroupManagerProps {
  readonly accounts: readonly PublishAccount[]
  readonly onGroupsChanged?: () => void
}

interface GroupWithMembers extends PublishAccountGroup {
  memberCount: number
}

export function AccountGroupManager({ accounts, onGroupsChanged }: AccountGroupManagerProps) {
  const t = useTranslations('publish')
  const tCommon = useTranslations('common')
  const toast = useToast()
  const [groups, setGroups] = React.useState<GroupWithMembers[]>([])
  const [loading, setLoading] = React.useState(true)
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const [memberIds, setMemberIds] = React.useState<number[]>([])
  const [createOpen, setCreateOpen] = React.useState(false)
  const [editTarget, setEditTarget] = React.useState<PublishAccountGroup | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<PublishAccountGroup | null>(null)
  const [addAccountsOpen, setAddAccountsOpen] = React.useState<string | null>(null)
  const [selectedAccountIds, setSelectedAccountIds] = React.useState<Set<number>>(new Set())
  const [formName, setFormName] = React.useState('')
  const [formDesc, setFormDesc] = React.useState('')
  const [saving, setSaving] = React.useState(false)

  const loadGroups = React.useCallback(async () => {
    setLoading(true)
    try {
      const r = await listPublishGroups()
      if (r.success && r.data) {
        const withCounts = r.data.items.map((g) => ({
          ...g,
          memberCount: g.account_ids.length,
        }))
        setGroups(withCounts)
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setLoading(false)
    }
  }, [toast])

  React.useEffect(() => {
    void loadGroups()
  }, [loadGroups])

  async function toggleExpand(groupId: string) {
    if (expandedId === groupId) {
      setExpandedId(null)
      setMemberIds([])
      return
    }
    setExpandedId(groupId)
    // 展开新分组必须**先清空**上一份成员清单:原实现只在 r.success 时写入 ⇒ 成员接口慢或
    // 失败时,B 分组下面显示的还是 A 分组的成员,此时点行上的 X 会执行
    // removeFromPublishGroup(B, [A 的账号]) 并回一句"已移除" —— 那是真的会删错数据。
    setMemberIds([])
    try {
      const r = await listPublishGroupMembers(groupId)
      if (r.success && r.data) {
        setMemberIds(r.data.account_ids)
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  function openCreate() {
    setFormName('')
    setFormDesc('')
    setEditTarget(null)
    setCreateOpen(true)
  }

  function openEdit(g: PublishAccountGroup) {
    setFormName(g.name)
    setFormDesc(g.description)
    setEditTarget(g)
    setCreateOpen(true)
  }

  async function submitGroup(e: React.FormEvent) {
    e.preventDefault()
    if (!formName.trim()) return
    setSaving(true)
    try {
      if (editTarget) {
        const r = await updatePublishGroup(editTarget.group_id, {
          name: formName,
          description: formDesc,
        })
        if (r.success) {
          toast.success(t('groups.updated'))
          await loadGroups()
          setCreateOpen(false)
        } else {
          toast.error(r.error || t('groups.updateFailed'))
        }
      } else {
        const r = await createPublishGroup({ name: formName, description: formDesc })
        if (r.success) {
          toast.success(t('groups.created'))
          await loadGroups()
          setCreateOpen(false)
          onGroupsChanged?.()
        } else {
          toast.error(r.error || t('groups.createFailed'))
        }
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      const r = await deletePublishGroup(deleteTarget.group_id)
      if (r.success) {
        toast.success(t('groups.deleted'))
        await loadGroups()
        onGroupsChanged?.()
      } else {
        toast.error(r.error || t('groups.deleteFailed'))
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setDeleteTarget(null)
    }
  }

  function openAddAccounts(groupId: string) {
    setAddAccountsOpen(groupId)
    setSelectedAccountIds(new Set())
  }

  async function submitAddAccounts() {
    if (!addAccountsOpen || selectedAccountIds.size === 0) return
    try {
      const r = await addToPublishGroup(addAccountsOpen, Array.from(selectedAccountIds))
      if (r.success) {
        toast.success(t('groups.accountsAdded', { count: r.data?.added ?? 0 }))
        await loadGroups()
        if (expandedId === addAccountsOpen) {
          const mr = await listPublishGroupMembers(addAccountsOpen)
          if (mr.success && mr.data) setMemberIds(mr.data.account_ids)
        }
        setAddAccountsOpen(null)
        onGroupsChanged?.()
      } else {
        toast.error(r.error || t('groups.addFailed'))
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  async function removeMember(accountId: number) {
    if (!expandedId) return
    try {
      const r = await removeFromPublishGroup(expandedId, [accountId])
      if (r.success) {
        toast.success(t('groups.accountRemoved'))
        setMemberIds((prev) => prev.filter((id) => id !== accountId))
        await loadGroups()
        onGroupsChanged?.()
      } else {
        toast.error(r.error || t('groups.removeFailed'))
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  const availableAccounts = React.useMemo(() => {
    if (!addAccountsOpen) return []
    const inGroup = new Set(memberIds)
    return accounts.filter((a) => !inGroup.has(a.id))
  }, [addAccountsOpen, accounts, memberIds])

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" />
          <h3 className="section-title-sm">{t('groups.title')}</h3>
          {groups.length > 0 && (
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
              {groups.length}
            </span>
          )}
        </div>
        <Button size="sm" variant="outline" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          {t('groups.create')}
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-4">
          <Loading iconOnly size="md" className="h-4 w-4 text-muted-foreground" />
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-lg p-3 text-center">
          <p className="text-label text-muted-foreground">{t('groups.empty')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {groups.map((g) => (
            <Card key={g.group_id} className="overflow-hidden">
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="flex flex-1 items-center gap-2 text-left"
                    onClick={() => toggleExpand(g.group_id)}
                  >
                    <ChevronRight
                      className={cn(
                        'h-4 w-4 text-muted-foreground transition-transform',
                        expandedId === g.group_id && 'rotate-90',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-body font-medium">{g.name}</div>
                      {g.description && (
                        <div className="truncate text-label text-muted-foreground">
                          {g.description}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-label font-medium text-primary">
                      {g.memberCount}
                    </span>
                  </Button>
                  <div className="flex gap-1">
                    <Button
                      size="xs"
                      variant="ghost"
                      className="px-2 text-label"
                      onClick={() => openAddAccounts(g.group_id)}
                    >
                      <Plus className="h-3 w-3" />
                      {t('groups.addAccount')}
                    </Button>
                    <Button
                      aria-label={t('groupEditLabel')}
                      size="icon-2xs"
                      variant="ghost"
                      className="text-label [&_svg]:size-3"
                      onClick={() => openEdit(g)}
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <RowDeleteButton
                      aria-label={t('groupDeleteLabel')}
                      size="xs"
                      onClick={() => setDeleteTarget(g)}
                      className="px-2 text-label"
                      iconClassName="h-3 w-3"
                    />
                  </div>
                </div>

                {expandedId === g.group_id && (
                  <div className="mt-2 space-y-1 pl-6">
                    {memberIds.length === 0 ? (
                      <p className="text-label text-muted-foreground">{t('groups.noMembers')}</p>
                    ) : (
                      memberIds.map((aid) => {
                        const acc = accounts.find((a) => a.id === aid)
                        return (
                          <div
                            key={aid}
                            className="flex items-center justify-between gap-2 rounded-md bg-muted/30 px-2 py-1"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <PlatformIcon
                                platform={acc?.platform ?? '?'}
                                platformName={acc?.platform}
                                size={20}
                              />
                              <span className="truncate text-label">
                                {acc ? splitDisplayNameParts(acc.displayName).name : `#${aid}`}
                              </span>
                              <span className="shrink-0 text-size-badge text-muted-foreground">
                                {acc?.platform ?? ''}
                              </span>
                            </div>
                            <Button
                              size="icon"
                              className="hover:text-destructive"
                              onClick={() => removeMember(aid)}
                              aria-label={t('groups.removeAccount')}
                              variant="icon-muted"
                            >
                              <X />
                            </Button>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 创建/编辑分组 */}
      <Dialog
        open={createOpen}
        onOpenChange={(o) => {
          // 保存中也要留一条关的出路(Esc / 遮罩 / 取消三条都走这里):
          // 原写法 `!saving && setCreateOpen(o)` 把它们同时封死 ⇒ 请求不返回就永久困在弹层里。
          // 重复提交的防护本来就在按钮的 disabled={saving} 上,不靠锁住关闭。
          setCreateOpen(o)
        }}
      >
        <DialogContent className="min-[640px]:max-w-sm">
          <form onSubmit={submitGroup} className="space-y-3">
            <DialogHeader>
              <DialogTitle>{editTarget ? t('groups.edit') : t('groups.create')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-1">
              <Label className="text-label">{t('groups.name')}</Label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
                className="h-8 text-label"
                placeholder={t('groups.namePlaceholder')}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-label">{t('groups.description')}</Label>
              <Input
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                className="h-8 text-label"
                placeholder={t('groups.descPlaceholder')}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="tertiary"
                onClick={() => setCreateOpen(false)}
                disabled={saving}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loading iconOnly size="md" className="h-4 w-4" />}
                {editTarget ? tCommon('save') : tCommon('create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 删除确认 */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="min-[640px]:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('groups.delete')}</DialogTitle>
          </DialogHeader>
          <p className="text-body text-muted-foreground">
            {t('groups.deleteConfirm', { name: deleteTarget?.name ?? '' })}
          </p>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setDeleteTarget(null)}>
              {tCommon('cancel')}
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              {tCommon('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 添加账号到分组 */}
      <Dialog open={!!addAccountsOpen} onOpenChange={(o) => !o && setAddAccountsOpen(null)}>
        <DialogContent className="min-[640px]:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('groups.addAccountTitle')}</DialogTitle>
          </DialogHeader>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {availableAccounts.length === 0 ? (
              <p className="py-4 text-center text-label text-muted-foreground">
                {t('groups.noAvailableAccounts')}
              </p>
            ) : (
              availableAccounts.map((a) => {
                const checked = selectedAccountIds.has(a.id)
                return (
                  <label
                    key={a.id}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent',
                      checked && 'bg-accent',
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={(value) => {
                        setSelectedAccountIds((prev) => {
                          const next = new Set(prev)
                          if (value) next.add(a.id)
                          else next.delete(a.id)
                          return next
                        })
                      }}
                      className="h-3.5 w-3.5"
                    />
                    <PlatformIcon platform={a.platform} platformName={a.platform} size={20} />
                    <span className="flex-1 truncate text-label">
                      {splitDisplayNameParts(a.displayName).name}
                    </span>
                    <span className="text-size-badge text-muted-foreground">{a.platform}</span>
                  </label>
                )
              })
            )}
          </div>
          <DialogFooter className="gap-2 min-[640px]:flex-nowrap">
            <Button
              variant="tertiary"
              onClick={() => setAddAccountsOpen(null)}
              className="shrink-0"
            >
              <span className="whitespace-nowrap">{tCommon('cancel')}</span>
            </Button>
            <Button
              onClick={submitAddAccounts}
              disabled={selectedAccountIds.size === 0}
              className="shrink-0 min-w-0"
            >
              <span className="min-w-0 flex-1 truncate">
                {t('groups.addSelected', { count: selectedAccountIds.size })}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
