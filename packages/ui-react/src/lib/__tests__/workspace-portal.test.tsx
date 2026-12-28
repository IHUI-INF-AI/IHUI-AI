import { describe, expect, it } from 'vitest'
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Dialog, DialogContent, DialogTitle } from '../../components/dialog'
import {
  WorkspacePopperBoundaryScope,
  WorkspacePortalScope,
  useWorkspacePopperBoundary,
  useWorkspacePortalContainer,
} from '../workspace-portal'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function makeCard() {
  const card = document.createElement('div')
  card.setAttribute('data-workspace-card', '')
  document.body.appendChild(card)
  return card
}

function Probe() {
  const container = useWorkspacePortalContainer()
  return (
    <span data-testid="probe">
      {container?.hasAttribute('data-workspace-card') ? 'card' : 'none'}
    </span>
  )
}

function BoundaryProbe() {
  const popper = useWorkspacePopperBoundary()
  const modal = useWorkspacePortalContainer()
  const popperKind = popper ? (popper.getAttribute('data-scope') ?? 'card') : 'none'
  return (
    <span data-testid="boundary-probe">
      {popperKind}|{modal?.hasAttribute('data-workspace-card') ? 'card' : 'none'}
    </span>
  )
}

async function render(node: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await React.act(async () => {
    root.render(node)
  })
  return {
    host,
    unmount: async () => {
      await React.act(async () => root.unmount())
      host.remove()
    },
  }
}

describe('WorkspacePortalScope 工作区浮层宿主作用域', () => {
  it('作用域内拿得到工作区卡片,作用域外为 null', async () => {
    const card = makeCard()
    const inside = await render(
      <WorkspacePortalScope>
        <Probe />
      </WorkspacePortalScope>,
    )
    expect(inside.host.querySelector('[data-testid="probe"]')?.textContent).toBe('card')
    const outside = await render(<Probe />)
    expect(outside.host.querySelector('[data-testid="probe"]')?.textContent).toBe('none')
    await inside.unmount()
    await outside.unmount()
    card.remove()
  })

  it('作用域内的 Dialog 默认挂进工作区卡片,不再挂到 document.body 顶层', async () => {
    const card = makeCard()
    const view = await render(
      <WorkspacePortalScope>
        <Dialog open>
          <DialogContent>
            <DialogTitle>工作区弹层</DialogTitle>
            <p>内容</p>
          </DialogContent>
        </Dialog>
      </WorkspacePortalScope>,
    )
    expect(card.querySelector('[role="dialog"]'), '弹层应挂在工作区卡片内').not.toBeNull()
    expect(
      document.body.querySelector(':scope > [role="dialog"]'),
      '弹层不应再挂 body 顶层',
    ).toBeNull()
    await view.unmount()
    card.remove()
  })

  it('popper 局部边界作用域优先于工作区卡片,且不影响模态弹层的卡片宿主', async () => {
    const card = makeCard()
    const panel = document.createElement('div')
    panel.setAttribute('data-scope', 'panel')
    document.body.appendChild(panel)
    const scoped = await render(
      <WorkspacePortalScope>
        <WorkspacePopperBoundaryScope container={panel}>
          <BoundaryProbe />
        </WorkspacePopperBoundaryScope>
      </WorkspacePortalScope>,
    )
    expect(scoped.host.querySelector('[data-testid="boundary-probe"]')?.textContent).toBe(
      'panel|card',
    )
    const fallback = await render(
      <WorkspacePortalScope>
        <BoundaryProbe />
      </WorkspacePortalScope>,
    )
    expect(fallback.host.querySelector('[data-testid="boundary-probe"]')?.textContent).toBe(
      'card|card',
    )
    const outside = await render(<BoundaryProbe />)
    expect(outside.host.querySelector('[data-testid="boundary-probe"]')?.textContent).toBe(
      'none|none',
    )
    await scoped.unmount()
    await fallback.unmount()
    await outside.unmount()
    panel.remove()
    card.remove()
  })

  it('作用域外的全局 Dialog 仍挂到 document.body(登录/更新等全局层不变)', async () => {
    const card = makeCard()
    const view = await render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>全局弹层</DialogTitle>
        </DialogContent>
      </Dialog>,
    )
    expect(document.body.querySelector(':scope > [role="dialog"]')).not.toBeNull()
    expect(card.querySelector('[role="dialog"]')).toBeNull()
    await view.unmount()
    card.remove()
  })
})
