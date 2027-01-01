// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 子智能体角色就地编辑弹层（2026-12-16）：
 * 「全部（三套）」里的自定义角色行原先只有删除、没有编辑（想改提示词得绕到派单弹窗里）。
 * 这里直接读 /api/subagents/roles/custom/{id}，改显示名、系统提示词、能力标签、擅长任务；
 * 角色标识 role 是派单认人的唯一键，只读展示、不提交改动。
 */
'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Pencil } from 'lucide-react'

import { TapTarget, Loading, Textarea, Input } from '@ihui/ui-react'
import { MasterButton } from './master-button'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'
import type { UnifiedAgentItem } from './master-types'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

const ROLE_EDIT_OVERLAY_ID = 'master-role-edit-dialog'

interface CustomRoleDetail {
  id: string
  role: string
  displayName: string
  systemPrompt: string
  skills: string[]
  recommendedTasks: string[]
}

/** 能力标签用逗号（中英文都认）分隔；空串过滤掉。 */
function splitSkills(raw: string): string[] {
  return raw
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

/** 擅长任务一行一条：任务描述里本来就可能带逗号，不能按逗号拆。 */
function splitTasks(raw: string): string[] {
  return raw
    .split(/\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function MasterRoleEditDialog({
  target,
  onClose,
  onSaved,
}: {
  target: UnifiedAgentItem
  onClose: () => void
  onSaved: (text: string) => void
}) {
  const t = useTranslations('createdAgentsOps')
  const roleLoadFailedText = t('roleLoadFailed')
  const [role, setRole] = useState('')
  const [displayName, setDisplayName] = useState(target.displayName || '')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [skillsText, setSkillsText] = useState('')
  const [tasksText, setTasksText] = useState('')
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const panelRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setLoaded(false)
      setError('')
      try {
        const payload = await masterApi<{ role?: CustomRoleDetail }>(
          `/api/subagents/roles/custom/${encodeURIComponent(target.id)}`,
        )
        const detail = payload?.role
        if (cancelled) return
        if (!detail) {
          setError(t('roleLoadMissing'))
          return
        }
        setRole(detail.role ?? '')
        setDisplayName(detail.displayName ?? '')
        setSystemPrompt(detail.systemPrompt ?? '')
        setSkillsText(Array.isArray(detail.skills) ? detail.skills.join('，') : '')
        setTasksText(
          Array.isArray(detail.recommendedTasks) ? detail.recommendedTasks.join('\n') : '',
        )
        setLoaded(true)
      } catch (err) {
        if (!cancelled) setError(describeMasterError(err, roleLoadFailedText))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [target.id, reloadKey, roleLoadFailedText])

  // Esc 由共享焦点陷阱接管：只退本弹层，不再连带关掉底层 AI 面板；保存中按 Esc 不打断。
  // Tab 圈在表单内循环，关闭后焦点归还触发按钮。
  useMasterOverlayTrap(ROLE_EDIT_OVERLAY_ID, panelRef, () => {
    if (!saving) onClose()
  })

  const canSave =
    loaded &&
    !loading &&
    !saving &&
    displayName.trim().length > 0 &&
    systemPrompt.trim().length > 0 &&
    role.length > 0

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!canSave) return
    setSaving(true)
    setError('')
    try {
      const nextName = displayName.trim()
      await masterApi<{ role?: CustomRoleDetail }>(
        `/api/subagents/roles/custom/${encodeURIComponent(target.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            role,
            displayName: nextName,
            systemPrompt: systemPrompt.trim(),
            skills: splitSkills(skillsText),
            recommendedTasks: splitTasks(tasksText),
          }),
        },
      )
      onSaved(t('roleSaved', { name: nextName }))
    } catch (err) {
      setError(describeMasterError(err, t('roleSaveFailed')))
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
      <TapTarget asChild><button
        
        
        type="button"
        aria-label={t('roleCloseAria')}
        className="absolute inset-0 rounded-none bg-black/35"
        onClick={() => {
          if (!saving) onClose()
        }}
      /></TapTarget>
      <form
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-role-title"
        onSubmit={(event) => void submit(event)}
        className="relative flex max-h-full w-full max-w-[560px] flex-col rounded-xl border border-line-divider bg-master-surface p-5 shadow-elevation-xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-soft-3">
            <Pencil className="h-4 w-4 text-master-ink-muted" />
          </span>
          <div className="min-w-0">
            <h3 id="edit-role-title" className="text-size-title font-semibold text-master-ink">
              {t('roleEditTitle', { name: target.displayName || target.name })}
            </h3>
            <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
              {role ? t('roleEditDescWithId', { role }) : t('roleEditDesc')}
            </p>
          </div>
        </div>

        {loading ? (
          <p className="mt-5 flex items-center gap-1.5 text-size-label text-master-ink-faint">
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            {t('roleLoading')}
          </p>
        ) : loaded ? (
          <div className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
            <label className="block">
              <span className="text-size-caption font-medium text-master-ink-muted">
                {t('roleDisplayName')}
              </span>
              <Input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={128}
                aria-label={t('roleDisplayNameAria')}
                className={`mt-1 h-9 w-full rounded-md border border-line-container bg-master-canvas px-2.5 text-size-label text-master-ink ${MASTER_FOCUS_RING} focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
              />
            </label>
            <label className="block">
              <span className="text-size-caption font-medium text-master-ink-muted">
                {t('roleSystemPrompt')}
              </span>
              <Textarea
                value={systemPrompt}
                onChange={(event) => setSystemPrompt(event.target.value)}
                rows={6}
                maxLength={8000}
                aria-label={t('roleSystemPromptAria')}
                className={`mt-1 w-full resize-y rounded-md border border-line-container bg-master-canvas px-2.5 py-2 text-size-label leading-5 text-master-ink ${MASTER_FOCUS_RING} focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
              />
            </label>
            <label className="block">
              <span className="text-size-caption font-medium text-master-ink-muted">
                {t('roleSkillsLabel')}
              </span>
              <Input
                value={skillsText}
                onChange={(event) => setSkillsText(event.target.value)}
                placeholder={t('roleSkillsPlaceholder')}
                aria-label={t('roleSkillsAria')}
                className={`mt-1 h-9 w-full rounded-md border border-line-container bg-master-canvas px-2.5 text-size-label text-master-ink placeholder:text-master-ink-faint ${MASTER_FOCUS_RING} focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
              />
            </label>
            <label className="block">
              <span className="text-size-caption font-medium text-master-ink-muted">
                {t('roleTasksLabel')}
              </span>
              <Textarea
                value={tasksText}
                onChange={(event) => setTasksText(event.target.value)}
                rows={3}
                placeholder={t('roleTasksPlaceholder')}
                aria-label={t('roleTasksAria')}
                className={`mt-1 w-full resize-y rounded-md border border-line-container bg-master-canvas px-2.5 py-2 text-size-label leading-5 text-master-ink placeholder:text-master-ink-faint ${MASTER_FOCUS_RING} focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
              />
            </label>
          </div>
        ) : null}

        {error && (
          <MasterInlineNotice tone="error" className="mt-2">
            {error}
          </MasterInlineNotice>
        )}

        <div className="mt-5 flex justify-end gap-2">
          {!loaded && !loading ? (
            <MasterButton size="label" onClick={() => setReloadKey((value) => value + 1)}>
              {t('roleReload')}
            </MasterButton>
          ) : null}
          <MasterButton size="label" onClick={onClose} disabled={saving}>
            {t('roleCancel')}
          </MasterButton>
          <MasterButton tone="inkSolid" size="label" type="submit" disabled={!canSave}>
            {saving && <Loading iconOnly size="md" className="h-3.5 w-3.5" />}
            {saving ? t('roleSaving') : t('roleSave')}
          </MasterButton>
        </div>
      </form>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
