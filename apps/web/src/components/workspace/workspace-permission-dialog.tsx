// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  AlertTriangle,
  Check,
  Loader2,
  Plus,
  RotateCcw,
  Shield,
  Compass,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from 'lucide-react'

import { Button, Input, Label } from '@ihui/ui-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@ihui/ui-react'
import {
  addPermissionRule,
  deletePermissionRule,
  listPermissionRules,
  resetPermissionRules,
  setWorkspacePermission,
  type PermissionDecision,
  type PermissionRuleType,
  type WorkspacePermission,
  type WorkspacePermissionMode,
  type WorkspacePermissionRule,
} from '@ihui/api-client/endpoints/workspace'
import { cn } from '@/lib/utils'
import { permissionTierText } from '@/lib/permission-tier-text'
// 权限档取词(G-166):档位归一与词表键的共享真相源,见 packages/shared/src/chat/permission-tier.ts

interface WorkspacePermissionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspacePath: string
  workspaceName: string
  techStack?: string[]
  /** 已有权限(编辑场景);首次打开时为 undefined */
  existingPermission?: WorkspacePermission | null
  onSaved?: (perm: WorkspacePermission) => void
}

const MODE_OPTIONS: Array<{
  value: WorkspacePermissionMode
  icon: LucideIcon
  risk: 'low' | 'medium' | 'high'
}> = [
  { value: 'plan', icon: Compass, risk: 'low' },
  { value: 'default', icon: ShieldAlert, risk: 'low' },
  { value: 'accept-edits', icon: ShieldCheck, risk: 'medium' },
  { value: 'bypass-permissions', icon: Shield, risk: 'high' },
]

/** i18n 静态映射表 — 用于消除 `t(\`ruleType.${var}\`)` 动态拼接 */
// G-164:档位名/说明此前也是两张端内键表(MODE_TITLE_KEY / MODE_DESC_KEY),G-166 起
// 统一走上面的 permissionTierText() 共享词表;本弹窗可选哪几档只由 MODE_OPTIONS 决定。
const RULE_TYPE_KEY: Record<PermissionRuleType, string> = {
  path: 'ruleType.path',
  command: 'ruleType.command',
  tool: 'ruleType.tool',
}

/**
 * 工作区权限配置弹窗 — 用户首次打开本地项目文件夹时弹出。
 *
 * 三种模式:
 *   - default            全部人工审计(最安全)
 *   - accept-edits       白名单放行(预置安全模板,可自定义规则)
 *   - bypass-permissions 完全访问(风险最高)
 */
export function WorkspacePermissionDialog({
  open,
  onOpenChange,
  workspacePath,
  workspaceName,
  techStack,
  existingPermission,
  onSaved,
}: WorkspacePermissionDialogProps) {
  const t = useTranslations('workspace.permission')
  // G-166:档位名与说明走跨端共享词表(permissionTier),不再用 workspace.permission.mode.*
  const tTier = useTranslations()
  const queryClient = useQueryClient()

  const [selectedMode, setSelectedMode] = React.useState<WorkspacePermissionMode>(
    existingPermission?.mode ?? 'accept-edits',
  )
  const [showRulesPanel, setShowRulesPanel] = React.useState(false)

  // 拉取规则列表(仅 accept-edits 模式)
  const { data: rulesData, isLoading: rulesLoading } = useQuery({
    queryKey: ['workspace', 'permission-rules', workspacePath],
    queryFn: async () => {
      const res = await listPermissionRules(workspacePath)
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    enabled: open && selectedMode === 'accept-edits',
  })

  // 保存权限模式
  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await setWorkspacePermission({
        workspacePath,
        name: workspaceName,
        techStack: techStack?.join(','),
        mode: selectedMode,
        initializeDefaults: selectedMode === 'accept-edits' && !existingPermission,
      })
      if (!res.success) throw new Error(res.error)
      return res.data.permission
    },
    onSuccess: (perm) => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permission-rules'] })
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permissions'] })
      onSaved?.(perm)
      onOpenChange(false)
    },
  })

  const handleSave = () => {
    saveMutation.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span>{t('title')}</span>
          </DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        {/* 工作区信息 */}
        <div className="font-[weight:inherit] rounded-md bg-muted/40 px-3 py-2 text-label">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{t('path')}:</span>
            <span className="font-mono">{workspacePath}</span>
          </div>
          {techStack && techStack.length > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <span className="text-muted-foreground">{t('techStack')}:</span>
              <span>{techStack.join(' / ')}</span>
            </div>
          )}
        </div>

        {/* 三种模式卡片 */}
        <div className="space-y-2">
          <Label className="text-body font-medium">{t('selectMode')}</Label>
          <div className="grid grid-cols-1 gap-2">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const isSel = selectedMode === opt.value
              const tierText = permissionTierText(opt.value, tTier)
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedMode(opt.value)}
                  className={cn(
                    'flex items-start gap-3 rounded-md border p-3 text-left transition-colors',
                    isSel
                      ? 'outline outline-1 outline-border bg-primary/5'
                      : 'border-border hover:bg-muted/40',
                  )}
                >
                  <Icon
                    className={cn(
                      'mt-0.5 h-5 w-5 shrink-0',
                      isSel
                        ? 'text-primary'
                        : opt.risk === 'high'
                          ? 'text-amber-500'
                          : opt.risk === 'medium'
                            ? 'text-emerald-500'
                            : 'text-muted-foreground',
                    )}
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-body font-medium">{tierText.title}</span>
                      {opt.risk === 'high' && (
                        <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge font-medium text-amber-600 dark:text-amber-400">
                          {t('highRisk')}
                        </span>
                      )}
                      {isSel && <Check className="h-3.5 w-3.5 text-primary" />}
                    </div>
                    <p className="font-[weight:inherit] text-label text-muted-foreground">
                      {tierText.desc}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* 白名单规则管理入口(仅 accept-edits 模式) */}
        {selectedMode === 'accept-edits' && (
          <div className="rounded-lg border bg-card p-3">
            <div className="flex items-center justify-between">
              <div className="font-[weight:inherit] flex items-center gap-2 text-body">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <span className="font-medium">{t('whitelistRules')}</span>
                <span className="font-[weight:inherit] rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                  {rulesData?.rules.length ?? 0}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowRulesPanel((v) => !v)}
              >
                {showRulesPanel ? t('collapseRules') : t('manageRules')}
              </Button>
            </div>
            {showRulesPanel && (
              <RulesEditor
                workspacePath={workspacePath}
                rules={rulesData?.rules ?? []}
                loading={rulesLoading}
              />
            )}
          </div>
        )}

        {/* 风险提示 */}
        {selectedMode === 'bypass-permissions' && (
          <div className="font-[weight:inherit] flex items-start gap-2 rounded-md bg-amber-500/10 px-3 py-2 text-body text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t('bypassWarning')}</span>
          </div>
        )}

        {saveMutation.isError && (
          <div className="font-[weight:inherit] flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{(saveMutation.error as Error)?.message}</span>
          </div>
        )}

        <DialogFooter className="gap-2 min-[640px]:flex-nowrap">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saveMutation.isPending}
            className="shrink-0"
          >
            <span className="whitespace-nowrap">{t('cancel')}</span>
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="shrink-0"
          >
            {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
            <span className="whitespace-nowrap">
              {saveMutation.isPending ? t('saving') : t('saveAndOpen')}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// =============================================================================
// 白名单规则编辑器(子组件)
// =============================================================================

function RulesEditor({
  workspacePath,
  rules,
  loading,
}: {
  workspacePath: string
  rules: WorkspacePermissionRule[]
  loading: boolean
}) {
  const t = useTranslations('workspace.permission')
  const queryClient = useQueryClient()

  const [newPattern, setNewPattern] = React.useState('')
  const [newRuleType, setNewRuleType] = React.useState<PermissionRuleType>('path')
  const [newDecision, setNewDecision] = React.useState<PermissionDecision>('allow')

  const addMutation = useMutation({
    mutationFn: async () => {
      const res = await addPermissionRule({
        workspacePath,
        ruleType: newRuleType,
        pattern: newPattern,
        decision: newDecision,
      })
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permission-rules', workspacePath] })
      setNewPattern('')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await deletePermissionRule(id)
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permission-rules', workspacePath] })
    },
  })

  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await resetPermissionRules(workspacePath)
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'permission-rules', workspacePath] })
    },
  })

  const handleAdd = () => {
    if (!newPattern.trim()) return
    addMutation.mutate()
  }

  return (
    <div className="mt-3 space-y-3">
      {/* 添加规则 */}
      <div className="flex items-center gap-2">
        <select
          value={newRuleType}
          onChange={(e) => setNewRuleType(e.target.value as PermissionRuleType)}
          className="font-[weight:inherit] rounded-md border border-input bg-transparent px-2 py-1.5 text-label transition-colors hover:bg-muted/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
        >
          <option value="path">{t('ruleType.path')}</option>
          <option value="command">{t('ruleType.command')}</option>
          <option value="tool">{t('ruleType.tool')}</option>
        </select>
        <Input
          value={newPattern}
          onChange={(e) => setNewPattern(e.target.value)}
          placeholder={t('patternPlaceholder')}
          className="font-[weight:inherit] h-8 flex-1 text-label"
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd()
          }}
        />
        <select
          value={newDecision}
          onChange={(e) => setNewDecision(e.target.value as PermissionDecision)}
          className="font-[weight:inherit] rounded-md border border-input bg-transparent px-2 py-1.5 text-label transition-colors hover:bg-muted/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
        >
          <option value="allow">{t('decision.allow')}</option>
          <option value="deny">{t('decision.deny')}</option>
        </select>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleAdd}
          disabled={!newPattern.trim() || addMutation.isPending}
        >
          <Plus className="h-3 w-3" />
          {t('add')}
        </Button>
      </div>

      {/* 规则列表 */}
      {loading ? (
        <div className="font-[weight:inherit] flex items-center justify-center py-4 text-label text-muted-foreground">
          <Loader2 className="mr-2 h-3 w-3 animate-spin" />
          {t('loadingRules')}
        </div>
      ) : rules.length === 0 ? (
        <div className="font-[weight:inherit] py-4 text-center text-label text-muted-foreground">
          {t('noRules')}
        </div>
      ) : (
        <ul className="max-h-48 space-y-1 overflow-y-auto">
          {rules.map((rule) => (
            <li
              key={rule.id}
              className="font-[weight:inherit] flex items-center gap-2 rounded-md bg-background px-2 py-1.5 text-label"
            >
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                  rule.decision === 'allow'
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'bg-destructive/10 text-destructive',
                )}
              >
                {rule.decision === 'allow' ? t('decision.allow') : t('decision.deny')}
              </span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                {t(RULE_TYPE_KEY[rule.ruleType] ?? 'ruleType.unknown')}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono">{rule.pattern}</span>
              {rule.builtin && (
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                  {t('builtin')}
                </span>
              )}
              <button
                type="button"
                onClick={() => deleteMutation.mutate(rule.id)}
                className="text-muted-foreground transition-colors hover:text-destructive"
                aria-label={t('deleteRule')}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 重置为默认模板 */}
      <div className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => resetMutation.mutate()}
          disabled={resetMutation.isPending}
        >
          <RotateCcw className="h-3 w-3" />
          {t('resetToDefaults')}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
