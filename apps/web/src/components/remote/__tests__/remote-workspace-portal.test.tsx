// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

import { RemoteCommandsPanel } from '../RemoteCommandsPanel'
import { RemoteTuneupPanel } from '../RemoteTuneupPanel'

const noop = () => {}

describe('远程页工作区浮层:portal 进 [data-workspace-card] 封闭画框', () => {
  afterEach(() => {
    cleanup()
    document.body.innerHTML = ''
  })

  it('没有工作区卡片时回落到 body(非工作区/SSR 不崩,仍用令牌层级)', () => {
    render(
      <RemoteCommandsPanel
        open
        commands={[]}
        onClose={noop}
        onRemove={noop}
        onSave={async () => null}
      />,
    )
    const panel = document.body.querySelector('.z-overlay')
    expect(panel).not.toBeNull()
  })

  it('存在 [data-workspace-card] 时面板挂进卡片内:遮罩 z-sticky、面板 z-overlay、宽度按卡片收敛', () => {
    const card = document.createElement('div')
    card.setAttribute('data-workspace-card', '')
    document.body.appendChild(card)

    render(
      <RemoteCommandsPanel
        open
        commands={[]}
        onClose={noop}
        onRemove={noop}
        onSave={async () => null}
      />,
    )
    render(
      <RemoteTuneupPanel
        open
        hostname="pc"
        state={null}
        loading={false}
        applying={false}
        error={null}
        onClose={noop}
        onRefresh={noop}
        onApply={noop}
      />,
    )

    // 两个面板都是卡片子节点,不再是 body 直插(不再按整窗 fixed 定位/与整窗浮层抢 z)
    expect(card.querySelectorAll('.z-overlay').length).toBe(2)
    expect(card.querySelector('.z-sticky')).not.toBeNull()
    // body 下不应再出现带 z-overlay 的直接浮层
    const bodyLevel = Array.from(document.body.children).filter(
      (el) => el !== card && el.classList.contains('z-overlay'),
    )
    expect(bodyLevel.length).toBe(0)
    const panel = card.querySelector('.z-overlay')
    expect(panel?.className).toContain('fixed')
    expect(panel?.className).toContain('max-w-[calc(100%-3rem)]')
  })
})
