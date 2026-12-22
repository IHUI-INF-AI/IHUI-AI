// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 路由组编辑弹窗（2026-12-21）：基础字段 + 成员 + 规则 JSON + 会话保持 + 意图分类器。 */
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Switch,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { RoutingGroupBasicFields } from './routing-group-basic-fields'
import { RoutingGroupMembersEditor, type MemberDraft } from './routing-group-members-editor'
import { RoutingGroupRulesFields } from './routing-group-rules-fields'
import {
  ROUTING_GROUPS_ADMIN_KEY,
  ROUTING_GROUPS_VIEW_KEY,
  type EditorState,
  type RoutingStays,
  type RoutingStrategy,
} from './routing-group-types'

export function RoutingGroupEditorDialog({
  state,
  onClose,
}: {
  state: EditorState
  onClose: () => void
}) {
  const qc = useQueryClient()
  const { open, mode, group } = state
  const [slug, setSlug] = React.useState('')
  const [displayName, setDisplayName] = React.useState('')
  const [strategy, setStrategy] = React.useState<RoutingStrategy>('order')
  const [stays, setStays] = React.useState<RoutingStays>('auto')
  const [enabled, setEnabled] = React.useState(true)
  const [remark, setRemark] = React.useState('')
  const [classifier, setClassifier] = React.useState('')
  const [classifyPrompt, setClassifyPrompt] = React.useState('')
  const [classifyImage, setClassifyImage] = React.useState(false)
  const [classifyTimeout, setClassifyTimeout] = React.useState('15')
  const [members, setMembers] = React.useState<MemberDraft[]>([])
  const [rulesText, setRulesText] = React.useState('[]')

  React.useEffect(() => {
    if (!open) return
    setSlug(mode === 'copy' ? `${group?.slug ?? ''}-copy` : (group?.slug ?? ''))
    setDisplayName(
      mode === 'copy'
        ? `${group?.displayName ?? group?.slug ?? ''} 副本`
        : (group?.displayName ?? ''),
    )
    setStrategy((group?.strategy as RoutingStrategy) || 'order')
    setStays((group?.stays as RoutingStays) || 'auto')
    setEnabled(group?.enabled !== false)
    setRemark(group?.remark ?? '')
    setClassifier(group?.classifier ?? '')
    setClassifyPrompt(group?.classifyPrompt ?? '')
    setClassifyImage(group?.classifyImage === true)
    setClassifyTimeout(String(group?.classifyTimeout ?? 15))
    setRulesText(JSON.stringify(group?.rules ?? [], null, 2))
    setMembers(
      (group?.members ?? []).map((m) => ({
        model: m.model,
        priority: String(m.priority ?? 0),
        weight: String(m.weight ?? 1),
        enabled: m.enabled !== false,
      })),
    )
  }, [open, mode, group])

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!slug.trim()) throw new Error('请填写 slug')
      let rules: unknown
      try {
        rules = JSON.parse(rulesText.trim() || '[]') as unknown
      } catch {
        throw new Error('规则不是合法 JSON，请检查格式')
      }
      if (!Array.isArray(rules)) throw new Error('规则必须是 JSON 数组')
      const payload = {
        displayName: displayName.trim() || null,
        strategy,
        remark: remark.trim() || null,
        stays,
        classifier: classifier.trim() || null,
        classifyPrompt: classifyPrompt.trim() || null,
        classifyImage,
        classifyTimeout: Math.min(60, Math.max(1, Number(classifyTimeout) || 15)),
        rules,
        members: members
          .filter((m) => m.model.trim())
          .map((m) => ({
            model: m.model.trim(),
            priority: Number(m.priority) || 0,
            weight: Math.min(1000, Math.max(0, Number(m.weight) || 1)),
            enabled: m.enabled,
          })),
      }
      if (mode === 'edit' && group) {
        const r = await fetchApi(`/api/admin/relay/routing-groups/${group.id}`, {
          method: 'PUT',
          body: JSON.stringify({ ...payload, enabled }),
        })
        if (!r.success) throw apiFailureToError(r)
        return r.data
      }
      if (mode === 'create') {
        const r = await fetchApi('/api/admin/relay/routing-groups', {
          method: 'POST',
          body: JSON.stringify({ slug: slug.trim(), ...payload }),
        })
        if (!r.success) throw apiFailureToError(r)
        return r.data
      }
      const copied = await fetchApi<{ id: string }>(
        `/api/admin/relay/routing-groups/${group?.slug ?? ''}/copy`,
        {
          method: 'POST',
          body: JSON.stringify({ slug: slug.trim(), displayName: payload.displayName }),
        },
      )
      if (!copied.success) throw apiFailureToError(copied)
      const r = await fetchApi(`/api/admin/relay/routing-groups/${copied.data.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...payload, enabled }),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: () => {
      toast.success(
        mode === 'edit' ? '路由组已更新' : mode === 'copy' ? '路由组已复制' : '路由组已创建',
      )
      void qc.invalidateQueries({ queryKey: ROUTING_GROUPS_ADMIN_KEY })
      void qc.invalidateQueries({ queryKey: ROUTING_GROUPS_VIEW_KEY })
      onClose()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '保存失败'),
  })

  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? onClose() : undefined)}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === 'edit'
              ? `编辑路由组 ${group?.slug ?? ''}`
              : mode === 'copy'
                ? `复制路由组 ${group?.slug ?? ''}`
                : '新建路由组'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <RoutingGroupBasicFields
            slug={slug}
            onSlugChange={setSlug}
            slugDisabled={mode === 'edit'}
            displayName={displayName}
            onDisplayNameChange={setDisplayName}
            strategy={strategy}
            onStrategyChange={setStrategy}
            stays={stays}
            onStaysChange={setStays}
          />

          <RoutingGroupMembersEditor members={members} onChange={setMembers} />

          <RoutingGroupRulesFields
            rulesText={rulesText}
            onRulesChange={setRulesText}
            classifier={classifier}
            onClassifierChange={setClassifier}
            timeout={classifyTimeout}
            onTimeoutChange={setClassifyTimeout}
            prompt={classifyPrompt}
            onPromptChange={setClassifyPrompt}
          />

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-label" htmlFor="rg-classify-image">
              <Switch
                id="rg-classify-image"
                checked={classifyImage}
                onCheckedChange={setClassifyImage}
              />
              判断时附带首张小图
            </label>
            {mode !== 'create' ? (
              <label className="flex items-center gap-2 text-label" htmlFor="rg-enabled">
                <Switch id="rg-enabled" checked={enabled} onCheckedChange={setEnabled} />
                启用该路由组
              </label>
            ) : null}
            <div className="space-y-1">
              <Label htmlFor="rg-remark" className="sr-only">
                备注
              </Label>
              <Input
                id="rg-remark"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="备注（可空）"
                className="w-56"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button disabled={saveMut.isPending} onClick={() => saveMut.mutate()}>
            {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
