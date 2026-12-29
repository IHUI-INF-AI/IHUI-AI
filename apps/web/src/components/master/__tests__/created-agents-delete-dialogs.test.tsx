import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { CreatedAgentsDeleteDialogs } from '../created-agents-delete-dialogs'
import type { CreatedAgentsCtx } from '../created-agents-data'

type DeleteKind = 'agent' | 'role' | 'workspace'

const KEYS: Record<
  DeleteKind,
  {
    target: 'deleteTarget' | 'roleDeleteTarget' | 'workspaceDeleteTarget'
    setTarget: 'setDeleteTarget' | 'setRoleDeleteTarget' | 'setWorkspaceDeleteTarget'
    busy: 'deleteBusy' | 'roleDeleteBusy' | 'workspaceDeleteBusy'
    error: 'deleteError' | 'roleDeleteError' | 'workspaceDeleteError'
    confirm: 'confirmDelete' | 'confirmRoleDelete' | 'confirmWorkspaceDelete'
  }
> = {
  agent: {
    target: 'deleteTarget',
    setTarget: 'setDeleteTarget',
    busy: 'deleteBusy',
    error: 'deleteError',
    confirm: 'confirmDelete',
  },
  role: {
    target: 'roleDeleteTarget',
    setTarget: 'setRoleDeleteTarget',
    busy: 'roleDeleteBusy',
    error: 'roleDeleteError',
    confirm: 'confirmRoleDelete',
  },
  workspace: {
    target: 'workspaceDeleteTarget',
    setTarget: 'setWorkspaceDeleteTarget',
    busy: 'workspaceDeleteBusy',
    error: 'workspaceDeleteError',
    confirm: 'confirmWorkspaceDelete',
  },
}

function DeleteHarness({ kind, busy = false }: { kind: DeleteKind; busy?: boolean }) {
  const [open, setOpen] = useState(false)
  const [dismissed, setDismissed] = useState(0)
  const keys = KEYS[kind]
  const ctx = {
    [keys.target]: open ? { displayName: '小助手' } : null,
    [keys.setTarget]: (next: unknown) => {
      if (!next) {
        setDismissed((count) => count + 1)
        setOpen(false)
      }
    },
    [keys.busy]: busy,
    [keys.error]: '',
    [keys.confirm]: (event: { preventDefault?: () => void }) => {
      event.preventDefault?.()
    },
  } as unknown as CreatedAgentsCtx
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        打开删除确认
      </button>
      <span data-testid="dismissed">{dismissed}</span>
      <CreatedAgentsDeleteDialogs ctx={ctx} />
    </>
  )
}

afterEach(() => {
  cleanup()
})

describe.each<DeleteKind>(['agent', 'role', 'workspace'])('删除确认框 %s', (kind) => {
  it('打开后焦点进框，Tab 圈在框内，Esc 只关这一层并把焦点还给触发按钮', () => {
    render(<DeleteHarness kind={kind} />)
    const trigger = screen.getByText('打开删除确认')
    trigger.focus()
    fireEvent.click(trigger)

    const dialog = screen.getByRole('dialog')
    expect(document.activeElement?.textContent).toBe('取消')
    const cancel = dialog.querySelector('button')!
    const buttons = dialog.querySelectorAll('button')
    const last = buttons[buttons.length - 1]!
    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement?.textContent).toBe('取消')

    fireEvent.keyDown(cancel, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('dismissed').textContent).toBe('1')
    expect(document.activeElement).toBe(trigger)
  })

  it('删除进行中按 Esc 不打断、不丢确认框', () => {
    render(<DeleteHarness kind={kind} busy />)
    fireEvent.click(screen.getByText('打开删除确认'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByTestId('dismissed').textContent).toBe('0')
  })
})
