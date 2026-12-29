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

  it('卡片晚于作用域挂载时仍会接上(不会因 effect 只跑一次而永久回落 body)', async () => {
    const view = await render(
      <WorkspacePortalScope>
        <Probe />
      </WorkspacePortalScope>,
    )
    expect(view.host.querySelector('[data-testid="probe"]')?.textContent).toBe('none')
    const card = makeCard()
    // MutationObserver 回调是异步的：让出一个宏任务再断言
    await React.act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(view.host.querySelector('[data-testid="probe"]')?.textContent).toBe('card')
    await view.unmount()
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
      card.querySelector('[data-workspace-modal="true"][role="dialog"]'),
      '工作区模态应带抬升标记，供卡片层叠上下文抬到内置浏览器停靠面板之上',
    ).not.toBeNull()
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

  it('工作区弹层超出卡片时按卡片内缩自动限宽限高，未超出的弹层保持原档位不撑宽', async () => {
    const card = makeCard()
    Object.defineProperty(card, 'clientWidth', { value: 600, configurable: true })
    Object.defineProperty(card, 'clientHeight', { value: 480, configurable: true })
    const origWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')
    const origHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.getAttribute('role') !== 'dialog') return 0
        return this.getAttribute('data-testid') === 'small-dialog' ? 420 : 720
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.getAttribute('role') !== 'dialog') return 0
        return this.getAttribute('data-testid') === 'small-dialog' ? 200 : 700
      },
    })
    try {
      const wide = await render(
        <WorkspacePortalScope>
          <Dialog open>
            <DialogContent className="max-w-2xl">
              <DialogTitle>超宽弹层</DialogTitle>
            </DialogContent>
          </Dialog>
        </WorkspacePortalScope>,
      )
      const wideDialog = card.querySelector('[role="dialog"]') as HTMLElement
      expect(wideDialog.style.maxWidth).toBe('576px')
      expect(wideDialog.style.maxHeight).toBe('456px')
      expect(wideDialog.style.overflowY).toBe('auto')
      await wide.unmount()

      const small = await render(
        <WorkspacePortalScope>
          <Dialog open>
            <DialogContent className="max-w-sm" data-testid="small-dialog">
              <DialogTitle>小弹层</DialogTitle>
            </DialogContent>
          </Dialog>
        </WorkspacePortalScope>,
      )
      const smallDialog = card.querySelector('[data-testid="small-dialog"]') as HTMLElement
      expect(smallDialog.style.maxWidth).toBe('')
      expect(smallDialog.style.maxHeight).toBe('')
      await small.unmount()
    } finally {
      if (origWidth) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', origWidth)
      if (origHeight) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origHeight)
      card.remove()
    }
  })

  it('根部宿主经 portalContainer 入卡的弹窗，内容里的 popper 也拿到卡片边界', async () => {
    const card = makeCard()
    const view = await render(
      <Dialog open>
        <DialogContent portalContainer={card}>
          <DialogTitle>根部弹窗</DialogTitle>
          <BoundaryProbe />
        </DialogContent>
      </Dialog>,
    )
    expect(
      card.querySelector('[data-testid="boundary-probe"]')?.textContent,
      '工作区作用域之外的 React 树经 portalContainer 入卡后,弹窗内 popper 边界也应为卡片',
    ).toBe('card|none')
    await view.unmount()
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
    expect(document.body.querySelector(':scope > [role="dialog"][data-workspace-modal]')).toBeNull()
    await view.unmount()
    card.remove()
  })
})
