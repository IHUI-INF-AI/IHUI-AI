// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管身份卡（2026-11-28 按本机 TRAE 宝实机重做）。
 *
 * 实机 TRAE 宝的聊天页顶部是一枚白色身份卡：像素头像 + 名字 + 一句职责说明，
 * 不是深色工牌、也不是整块大胶囊。名字仍可内联改；改名只影响展示与自称，不改
 * master.md 的固定人格、五件治理工具和审批纪律。
 */
'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Pencil, RotateCcw } from 'lucide-react'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import { Button, Input } from '@ihui/ui-react'
import { MasterButton } from '@/components/master/master-button'
import { describeMasterError } from './master-error-text'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

const RENAME_OVERLAY_ID = 'master-identity-rename'

interface MasterIdentityHeaderProps {
  name: string
  defaultName?: string
  maxLength?: number
  onRename: (name: string) => Promise<void>
  onReset: () => Promise<void>
}

export function MasterIdentityHeader({
  name,
  defaultName,
  maxLength = 24,
  onRename,
  onReset,
}: MasterIdentityHeaderProps) {
  const t = useTranslations('masterCockpit')
  const resolvedDefaultName = defaultName ?? t('identityDefaultName')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const savingRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const renameButtonRef = useRef<HTMLButtonElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!editing) setDraft(name)
  }, [editing, name])

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  // 改名弹层：走总管共享的浮层陷阱，既圈住 Tab 焦点，又在捕获阶段只消费栈顶 Esc；
  // 保存中按 Esc 不打断，但同样不得外泄去关闭底层 AI 面板（由回调里的 saving 守卫负责）。
  useMasterOverlayTrap(
    RENAME_OVERLAY_ID,
    dialogRef,
    () => {
      if (saving) return
      setDraft(name)
      setError('')
      setEditing(false)
      renameButtonRef.current?.focus()
    },
    inputRef,
    editing,
  )

  // 点弹层外面就收起改名弹层，跟其它轻浮层一致；保存中不打断。
  useEffect(() => {
    if (!editing) return
    const onPointerDown = (event: PointerEvent) => {
      if (saving) return
      if (sectionRef.current?.contains(event.target as Node)) return
      // 焦点原本在改名弹层里时，点空白收起后把焦点还给「重命名」触发按钮，
      // 避免弹层卸载后焦点掉到 body，键盘用户要重新 Tab 一圈。
      const hadFocus = dialogRef.current?.contains(document.activeElement) ?? false
      setDraft(name)
      setError('')
      setEditing(false)
      if (hadFocus) renameButtonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [editing, saving, name])

  function beginEdit() {
    // 先让触发钮接管焦点，关闭时浮层陷阱记住的归还目标才是它（鼠标点开同理）。
    renameButtonRef.current?.focus()
    setDraft(name)
    setError('')
    setEditing(true)
  }

  function cancelEdit() {
    if (saving) return
    setDraft(name)
    setError('')
    setEditing(false)
    renameButtonRef.current?.focus()
  }

  async function save() {
    if (savingRef.current) return
    const next = draft.trim()
    if (!next) {
      setError(t('identityNameEmpty'))
      return
    }
    if (next === name) {
      setEditing(false)
      renameButtonRef.current?.focus()
      return
    }
    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      await onRename(next)
      setEditing(false)
      renameButtonRef.current?.focus()
    } catch (err) {
      setError(describeMasterError(err, t('identityRenameFailed')))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  async function reset() {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await onReset()
      setEditing(false)
      renameButtonRef.current?.focus()
    } catch (err) {
      setError(describeMasterError(err, t('identityResetFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section ref={sectionRef} className="relative flex shrink-0 flex-col items-center px-4 pt-5">
      <div className="group flex min-w-[250px] items-center gap-3 rounded-xl bg-master-surface py-2 pl-2.5 pr-4 shadow-elevation-md">
        <MasterPixelAvatar />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <TooltipProvider>
              <Tooltip content={name}>
                <h1 className="max-w-[280px] truncate text-size-heading-sm font-semibold leading-7 text-master-ink">
                  {name}
                </h1>
              </Tooltip>
            </TooltipProvider>
            <Button
              variant="bare"
              size="icon-3xs"
              ref={renameButtonRef}
              type="button"
              aria-label={t('identityRenameAria')}
              aria-haspopup="dialog"
              aria-expanded={editing}
              aria-controls={editing ? 'master-identity-rename-dialog' : undefined}
              onClick={beginEdit}
              className={`flex items-center justify-center rounded-md text-master-ink-faint opacity-60 transition hover:bg-master-soft-3 hover:text-master-ink-muted group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:bg-master-soft-3 focus-visible:text-master-ink-muted focus-visible:opacity-100 ${MASTER_FOCUS_RING}`}
            >
              <Pencil className="h-3 w-3" />
            </Button>
            {name !== resolvedDefaultName && (
              <Button
                variant="bare"
                size="icon-3xs"
                type="button"
                aria-label={t('identityResetAria')}
                disabled={saving}
                onClick={() => void reset()}
                className={`flex items-center justify-center rounded-md text-master-ink-faint transition hover:bg-master-soft-3 hover:text-master-ink-muted focus-visible:bg-master-soft-3 focus-visible:text-master-ink-muted focus-visible:opacity-100 disabled:opacity-40 ${MASTER_FOCUS_RING}`}
              >
                <RotateCcw className="h-3 w-3" />
              </Button>
            )}
          </div>
          <p className="text-size-body-sm leading-5 text-master-ink-subtle">
            {t('identityTagline')}
          </p>
        </div>
      </div>

      {editing && (
        <div
          ref={dialogRef}
          id="master-identity-rename-dialog"
          role="dialog"
          aria-label={t('identityDialogAria')}
          className="absolute left-1/2 top-full z-20 mt-2 w-[300px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-line-divider bg-master-surface p-3 text-left shadow-elevation-xl"
        >
          <p className="mb-1.5 text-size-caption text-master-ink-subtle">
            {t('identityDialogHint')}
          </p>
          <Input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void save()
              }
              // Esc 交给上面入层栈的 document 监听统一处理：只在栈顶时收起并归还焦点，
              // 避免在这里直接 setEditing(false) 抢先弹栈、连带触发底层 AI 面板的 Esc。
            }}
            maxLength={maxLength}
            aria-label={t('identityNameAria')}
            className={`w-full rounded-md border border-line-container bg-master-canvas px-3 py-2 text-size-body-sm text-master-ink placeholder:text-master-ink-faint ${MASTER_FOCUS_RING} h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
          />
          <div className="mt-2 flex items-center gap-2">
            <MasterButton
              tone="inkSolid"
              size="compact"
              disabled={saving}
              onClick={() => void save()}
            >
              {saving ? t('identitySaving') : t('identitySave')}
            </MasterButton>
            <Button
              variant="tertiary"
              type="button"
              disabled={saving}
              onClick={cancelEdit}
              className="h-auto rounded-md px-3 py-1.5 text-size-caption disabled:opacity-40"
            >
              {t('identityCancel')}
            </Button>
            <span className="ml-auto text-size-badge tabular-nums text-master-ink-faint">
              {draft.length}/{maxLength}
            </span>
          </div>
          {error && (
            <MasterInlineNotice tone="error" className="mt-2">
              {error}
            </MasterInlineNotice>
          )}
        </div>
      )}
    </section>
  )
}

/** 实机 TRAE 宝的像素机器人头像：深色方块 + 两个白点眼睛 + 一条浅绿嘴线。 */
function MasterPixelAvatar() {
  return (
    <span
      aria-hidden
      className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-md bg-master-avatar"
    >
      <span className="absolute left-[14px] top-[15px] h-[7px] w-[7px] rounded-xs bg-master-soft-2" />
      <span className="absolute left-[30px] top-[15px] h-[7px] w-[7px] rounded-xs bg-master-soft-2" />
      <span className="absolute left-[20px] top-[31px] h-[2px] w-[12px] rounded-xs bg-master-avatar-accent" />
    </span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
